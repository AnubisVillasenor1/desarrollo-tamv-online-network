import { z } from "zod";
import type { PoolClient } from "pg";
import { pool } from "@/lib/db";
import { authorizeMLRequest, mlJson, readMLJson } from "@/lib/isabella/ml-http";
import { sha256Canonical } from "@/lib/isabella/mlops-crypto";
import { appendMLReceipt } from "@/lib/isabella/mlops-store";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime="nodejs";export const dynamic="force-dynamic";
const MODEL_BOUND_JOB_TYPES = ["EVALUATION", "DRIFT_CHECK", "INFERENCE"] as const;
const enqueueSchema=z.object({action:z.literal("enqueue"),jobType:z.enum(["TRAIN","RETRAINING","EVALUATION","DRIFT_CHECK","INFERENCE"]),modelId:z.string().uuid().optional(),
  payload:z.record(z.string(),z.unknown()).default({}),scheduledAt:z.string().datetime().optional(),maxAttempts:z.number().int().min(1).max(20).default(5)}).strict().superRefine((job,ctx)=>{
    if((MODEL_BOUND_JOB_TYPES as readonly string[]).includes(job.jobType)&&!job.modelId){
      ctx.addIssue({code:"custom",path:["modelId"],message:"MODEL_ID_REQUIRED_FOR_JOB_TYPE"});
    }
    const payloadModelId=job.payload.modelId;
    if(job.modelId&&typeof payloadModelId==="string"&&payloadModelId!==job.modelId){
      ctx.addIssue({code:"custom",path:["payload","modelId"],message:"ML_JOB_MODEL_ID_MISMATCH"});
    }
  });
const claimSchema=z.object({action:z.literal("claim"),workerId:z.string().trim().min(3).max(128).regex(/^[a-zA-Z0-9][a-zA-Z0-9._:-]+$/),leaseSeconds:z.number().int().min(10).max(900).default(90)}).strict();
const completeSchema=z.object({action:z.literal("complete"),jobId:z.string().uuid(),workerId:z.string().trim().min(3).max(128),leaseToken:z.string().uuid(),result:z.record(z.string(),z.unknown())}).strict();
const failSchema=z.object({action:z.literal("fail"),jobId:z.string().uuid(),workerId:z.string().trim().min(3).max(128),leaseToken:z.string().uuid(),errorCode:z.string().trim().min(3).max(128).regex(/^[A-Z0-9_:-]+$/)}).strict();

export async function POST(request:Request){
  const limited=await enforcePublicRateLimit(request,{scope:"isabella-ml-jobs",limit:60,windowMs:60_000});if(limited)return limited;
  const body=await readMLJson(request,256_000);if(!body.ok)return mlJson(body.status,{error:body.code});
  if(!body.value||typeof body.value!=="object"||Array.isArray(body.value)||!("action" in body.value))return mlJson(400,{error:"ML_JOB_ACTION_REQUIRED"});
  const action=(body.value as {action?:unknown}).action;
  const parsed=action==="enqueue"?enqueueSchema.safeParse(body.value):action==="claim"?claimSchema.safeParse(body.value):action==="complete"?completeSchema.safeParse(body.value):action==="fail"?failSchema.safeParse(body.value):null;
  if(!parsed||!parsed.success)return mlJson(400,{error:"ML_JOB_INPUT_INVALID"});
  const credential = parsed.data.action === "enqueue" ? "ISABELLA_ML_TRAIN_TOKEN" : "ISABELLA_ML_WORKER_TOKEN";
  const auth=authorizeMLRequest(request,credential);
  if(auth==="not_configured")return mlJson(503,{error:credential+"_NOT_CONFIGURED"});
  if(auth!=="ok")return mlJson(401,{error:"UNAUTHORIZED"});
  let client:PoolClient|undefined;
  try{
    if(parsed.data.action==="enqueue"){
      const record=await pool.query("INSERT INTO public.isabella_ml_jobs (job_type,model_id,payload,scheduled_at,max_attempts) VALUES ($1,$2,$3::jsonb,COALESCE($4::timestamptz,now()),$5) RETURNING id,status,scheduled_at,created_at",
        [parsed.data.jobType,parsed.data.modelId??null,JSON.stringify(parsed.data.payload),parsed.data.scheduledAt??null,parsed.data.maxAttempts]);
      return mlJson(201,{job:record.rows[0]});
    }
    client=await pool.connect();await client.query("BEGIN");
    if(parsed.data.action==="claim"){
      await client.query("UPDATE public.isabella_ml_jobs SET status='DEAD_LETTER',lease_owner=NULL,lease_token=NULL,leased_until=NULL,completed_at=now(),last_error=COALESCE(last_error,'LEASE_EXHAUSTED') WHERE status='LEASED' AND leased_until<=now() AND attempts>=max_attempts");
      const r=await client.query("WITH candidate AS (SELECT id FROM public.isabella_ml_jobs WHERE scheduled_at<=now() AND attempts<max_attempts AND (status='PENDING' OR (status='LEASED' AND leased_until<=now())) ORDER BY scheduled_at,created_at,id FOR UPDATE SKIP LOCKED LIMIT 1) UPDATE public.isabella_ml_jobs j SET status='LEASED',lease_owner=$1,lease_token=gen_random_uuid(),leased_until=now()+($2::double precision*interval '1 second'),attempts=j.attempts+1,completed_at=NULL,last_error=NULL,result=NULL,result_sha256=NULL FROM candidate WHERE j.id=candidate.id RETURNING j.id,j.job_type,j.model_id,j.payload,j.attempts,j.max_attempts,j.lease_owner,j.lease_token,j.leased_until",
        [parsed.data.workerId,parsed.data.leaseSeconds]);
      await client.query("COMMIT");return mlJson(200,{job:r.rows[0]??null,empty:r.rowCount===0});
    }
    if(parsed.data.action==="complete"){
      const digest=sha256Canonical(parsed.data.result),serialized=JSON.stringify(parsed.data.result);
      const r=await client.query("UPDATE public.isabella_ml_jobs SET status='COMPLETED',lease_owner=NULL,lease_token=NULL,leased_until=NULL,completed_at=now(),last_error=NULL,result=$4::jsonb,result_sha256=$5 WHERE id=$1 AND status='LEASED' AND lease_owner=$2 AND lease_token=$3 AND leased_until>now() RETURNING id,job_type,model_id,payload,result_sha256",
        [parsed.data.jobId,parsed.data.workerId,parsed.data.leaseToken,serialized,digest]);
      if(r.rowCount!==1){await client.query("ROLLBACK");return mlJson(409,{error:"ML_JOB_LEASE_LOST"});}
      const job=r.rows[0];let receiptHash:string|null=null;
      if(job.model_id){
        const receiptType=job.job_type==="INFERENCE"?"INFERENCE":job.job_type==="TRAIN"||job.job_type==="RETRAINING"?"RETRAINING":"EVALUATION";
        const receipt=await appendMLReceipt(client,{receiptType,modelId:job.model_id,aibomManifestId:null,inputHash:sha256Canonical(job.payload),
          outputHash:digest,policyDecision:{action:"ML_JOB_COMPLETED",jobId:job.id,jobType:job.job_type,workerId:parsed.data.workerId},heptaQuorumValid:false});
        receiptHash=receipt.receiptHash;
      }
      await client.query("COMMIT");return mlJson(200,{jobId:job.id,status:"COMPLETED",resultSha256:digest,receiptHash});
    }
    const failed=await client.query("UPDATE public.isabella_ml_jobs SET status=CASE WHEN attempts>=max_attempts THEN 'DEAD_LETTER'::public.isabella_job_status ELSE 'PENDING'::public.isabella_job_status END,lease_owner=NULL,lease_token=NULL,leased_until=NULL,completed_at=CASE WHEN attempts>=max_attempts THEN now() ELSE NULL END,scheduled_at=CASE WHEN attempts>=max_attempts THEN scheduled_at ELSE now()+(LEAST(3600,power(2,LEAST(attempts,10)))::double precision*interval '1 second') END,last_error=$4 WHERE id=$1 AND status='LEASED' AND lease_owner=$2 AND lease_token=$3 AND leased_until>now() RETURNING id,status,attempts,max_attempts,scheduled_at",
      [parsed.data.jobId,parsed.data.workerId,parsed.data.leaseToken,parsed.data.errorCode]);
    if(failed.rowCount!==1){await client.query("ROLLBACK");return mlJson(409,{error:"ML_JOB_LEASE_LOST"});}
    await client.query("COMMIT");return mlJson(200,{job:failed.rows[0]});
  }catch(error){try{if(client)await client.query("ROLLBACK");}catch{/* best effort */}
    return mlJson(503,{error:error instanceof Error&&error.message==="ML_RECEIPT_SIGNER_NOT_CONFIGURED"?"ML_RECEIPT_SIGNER_NOT_CONFIGURED":"ML_JOB_QUEUE_UNAVAILABLE"});
  }finally{client?.release();}
}
