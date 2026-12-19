import { z } from "zod";
import type { PoolClient } from "pg";
import { pool } from "@/lib/db";
import { authorizeMLRequest, mlJson, readMLJson } from "@/lib/isabella/ml-http";
import { computeDistributionDrift } from "@/lib/isabella/mlops-metrics";
import { sha256Canonical } from "@/lib/isabella/mlops-crypto";
import { appendMLReceipt } from "@/lib/isabella/mlops-store";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime="nodejs";export const dynamic="force-dynamic";
const schema=z.object({modelId:z.string().uuid(),featureNames:z.array(z.string().trim().min(1).max(128)).min(1).max(32),
  reference:z.array(z.array(z.number().finite()).min(1).max(32)).min(2).max(300),current:z.array(z.array(z.number().finite()).min(1).max(32)).min(2).max(300),
  psiThreshold:z.number().positive().max(0.25).optional(),ksAlpha:z.number().positive().max(0.01).optional()}).strict();
export async function POST(request:Request){
  const limited=await enforcePublicRateLimit(request,{scope:"isabella-ml-drift",limit:12,windowMs:60_000});if(limited)return limited;
  const auth=authorizeMLRequest(request,"ISABELLA_ML_REVIEW_TOKEN");if(auth==="not_configured")return mlJson(503,{error:"ML_REVIEW_NOT_CONFIGURED"});if(auth!=="ok")return mlJson(401,{error:"UNAUTHORIZED"});
  const body=await readMLJson(request,1_000_000);if(!body.ok)return mlJson(body.status,{error:body.code});const parsed=schema.safeParse(body.value);if(!parsed.success)return mlJson(400,{error:"ML_DRIFT_INPUT_INVALID"});
  if(parsed.data.reference.some(r=>r.length!==parsed.data.featureNames.length)||parsed.data.current.some(r=>r.length!==parsed.data.featureNames.length))return mlJson(422,{error:"ML_DRIFT_FEATURE_SCHEMA_MISMATCH"});
  let client:PoolClient|undefined;
  try{
    client=await pool.connect();await client.query("BEGIN");
    const found=await client.query("SELECT id,status,is_active FROM public.isabella_models WHERE id=$1 FOR UPDATE",[parsed.data.modelId]);
    if(found.rowCount!==1){await client.query("ROLLBACK");return mlJson(404,{error:"ML_MODEL_NOT_FOUND"});}
    const model=found.rows[0],metrics=computeDistributionDrift(parsed.data);
    for(const m of metrics)await client.query("INSERT INTO public.isabella_drift_events (model_id,feature_name,ks_statistic,ks_p_value,psi_score,mmd_distance,drift_detected,sample_size_reference,sample_size_current) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
      [parsed.data.modelId,m.featureName,m.ksStatistic,m.ksPValue,m.psiScore,m.mmdDistance,m.driftDetected,m.sampleSizeReference,m.sampleSizeCurrent]);
    const driftDetected=metrics.some(m=>m.driftDetected);
    if(driftDetected)await client.query("UPDATE public.isabella_models SET status='QUARANTINED',is_active=false,updated_at=now() WHERE id=$1",[parsed.data.modelId]);
    const receipt=await appendMLReceipt(client,{receiptType:driftDetected?"QUARANTINE_TRIGGER":"EVALUATION",modelId:parsed.data.modelId,aibomManifestId:null,
      inputHash:sha256Canonical({reference:parsed.data.reference,current:parsed.data.current,featureNames:parsed.data.featureNames}),outputHash:sha256Canonical(metrics),
      policyDecision:{action:"STATISTICAL_DRIFT_CHECK",driftDetected,quarantineApplied:driftDetected,previousStatus:model.status,finalStatus:driftDetected?"QUARANTINED":model.status,
        thresholds:{psi:parsed.data.psiThreshold??0.25,ksAlpha:parsed.data.ksAlpha??0.01}},heptaQuorumValid:false});
    await client.query("COMMIT");
    return mlJson(200,{modelId:parsed.data.modelId,previousStatus:model.status,status:driftDetected?"QUARANTINED":model.status,isActive:driftDetected?false:model.is_active,
      driftDetected,features:metrics,receiptHash:receipt.receiptHash});
  }catch(error){try{if(client)await client.query("ROLLBACK");}catch{/* best effort */}
    const known=["ML_RECEIPT_SIGNER_NOT_CONFIGURED","DRIFT_SAMPLE_SIZE_INVALID","DRIFT_FEATURE_SCHEMA_INVALID","DRIFT_FEATURE_NAMES_INVALID","DRIFT_THRESHOLD_INVALID"];
    return mlJson(503,{error:error instanceof Error&&known.includes(error.message)?error.message:"ML_DRIFT_UNAVAILABLE"});
  }finally{client?.release();}
}
