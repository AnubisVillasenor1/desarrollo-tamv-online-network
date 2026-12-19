import { z } from "zod";
import type { PoolClient } from "pg";
import { pool } from "@/lib/db";
import { authorizeMLRequest, mlJson, readMLJson } from "@/lib/isabella/ml-http";
import { verifyAibomSignature, verifyHeptaQuorum, type ActiveFederationNode, type HeptaVote, type ModelLifecycleStatus, sha256Canonical } from "@/lib/isabella/mlops-crypto";
import { appendMLReceipt } from "@/lib/isabella/mlops-store";
import { evaluateMLOpsPolicy, inspectMLOpsOperationalSafety } from "@/lib/isabella/mlops-policy";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const voteSchema=z.object({federationCode:z.enum(["F1","F2","F3","F4","F5","F6","F7"]),nodeId:z.string().min(3).max(128),issuedAt:z.string().datetime(),signatureBase64:z.string().length(88)}).strict();
const schema=z.object({targetStatus:z.enum(["STAGING","CANARY","PRODUCTION","DEPRECATED","QUARANTINED","ROLLED_BACK"]),manifestId:z.string().uuid(),rationale:z.string().trim().min(12).max(2000),votes:z.array(voteSchema).max(7).default([])}).strict();
const transitions:Record<string,ModelLifecycleStatus[]>={DRAFT:["STAGING","QUARANTINED"],STAGING:["CANARY","DEPRECATED","QUARANTINED"],CANARY:["PRODUCTION","DEPRECATED","QUARANTINED","ROLLED_BACK"],PRODUCTION:["DEPRECATED","QUARANTINED","ROLLED_BACK"],DEPRECATED:["PRODUCTION","QUARANTINED"],QUARANTINED:["STAGING","DEPRECATED","ROLLED_BACK"],ROLLED_BACK:["STAGING","DEPRECATED"]};

export async function POST(request:Request,context:{params:Promise<{id:string}>}){
  const limited=await enforcePublicRateLimit(request,{scope:"isabella-ml-promote",limit:8,windowMs:60_000});if(limited)return limited;
  const auth=authorizeMLRequest(request,"ISABELLA_ML_REVIEW_TOKEN");if(auth==="not_configured")return mlJson(503,{error:"ML_REVIEW_NOT_CONFIGURED"});if(auth!=="ok")return mlJson(401,{error:"UNAUTHORIZED"});
  const id=(await context.params).id;if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return mlJson(400,{error:"MODEL_ID_INVALID"});
  const reviewerId=process.env.ISABELLA_ML_REVIEWER_ID?.trim()||"",trustedKey=process.env.ISABELLA_ML_AIBOM_SIGNER_PUBLIC_KEY_HEX?.trim()||"";
  if(reviewerId.length<3)return mlJson(503,{error:"ML_REVIEWER_ID_NOT_CONFIGURED"});if(!/^[a-f0-9]{64}$/.test(trustedKey))return mlJson(503,{error:"AIBOM_TRUST_KEY_NOT_CONFIGURED"});
  const body=await readMLJson(request,64_000);if(!body.ok)return mlJson(body.status,{error:body.code});const parsed=schema.safeParse(body.value);if(!parsed.success)return mlJson(400,{error:"ML_PROMOTION_INPUT_INVALID"});
  let client:PoolClient|undefined;
  try{
    client=await pool.connect();await client.query("BEGIN");
    const result=await client.query("SELECT * FROM public.isabella_models WHERE id=$1 FOR UPDATE",[id]);
    if(result.rowCount!==1){await client.query("ROLLBACK");return mlJson(404,{error:"ML_MODEL_NOT_FOUND"});}
    const model=result.rows[0],from=String(model.status) as ModelLifecycleStatus,target=parsed.data.targetStatus;
    if(!transitions[from]?.includes(target)){await client.query("ROLLBACK");return mlJson(409,{error:"ML_MODEL_TRANSITION_NOT_ALLOWED",currentStatus:from,targetStatus:target});}
    const mr=await client.query("SELECT * FROM public.isabella_aibom_manifests WHERE id=$1 AND model_id=$2 AND verified_at IS NOT NULL FOR SHARE",[parsed.data.manifestId,id]);
    if(mr.rowCount!==1){await client.query("ROLLBACK");return mlJson(403,{error:"VERIFIED_AIBOM_REQUIRED"});}
    const manifest=mr.rows[0],weightsSha256=String(model.weights_sha256).trim();
    const verification=verifyAibomSignature({modelId:id,spdxId:manifest.spdx_id,schemaVersion:manifest.schema_version,weightsSha256,weightsUri:model.weights_uri,
      manifestJson:manifest.manifest_json,signedPayloadHash:String(manifest.signed_payload_hash).trim(),ed25519Signature:manifest.ed25519_signature,
      signerPublicKeyHex:String(manifest.signer_public_key_hex).trim()},trustedKey);
    if(!verification.ok){await client.query("ROLLBACK");return mlJson(422,{error:verification.code});}
    let quorumValid=false;const quorumNeeded=["CANARY","PRODUCTION","ROLLED_BACK"].includes(target);
    if(quorumNeeded){
      const rows=await client.query("SELECT n.federation_code,n.node_id,encode(n.public_key,'hex') AS public_key_hex FROM public.tamv_federation_nodes n JOIN public.tamv_federation_domains d ON d.profile_id=n.profile_id AND d.federation_code=n.federation_code WHERE n.profile_id='tamv-hepta-operational-v2' AND d.status='active' AND n.status='active'");
      const activeNodes:ActiveFederationNode[]=rows.rows.map(r=>({federationCode:r.federation_code,nodeId:r.node_id,publicKeyHex:r.public_key_hex}));
      const quorum=verifyHeptaQuorum(parsed.data.votes as HeptaVote[],activeNodes,{modelId:id,weightsSha256,manifestId:parsed.data.manifestId,targetStatus:target});
      if(!quorum.ok){await client.query("ROLLBACK");return mlJson(403,{error:quorum.code,quorumRequired:true,requiredFederations:7});}
      quorumValid=true;
    }
    if(target==="PRODUCTION"){
      if(typeof model.native_model_id!=="string"||!model.native_model_id){await client.query("ROLLBACK");return mlJson(403,{error:"PRODUCTION_REQUIRES_LINKED_NATIVE_ARTIFACT"});}
      const native=await client.query("SELECT model_hash,status FROM public.isabella_ml_models WHERE model_id=$1 FOR SHARE",[model.native_model_id]);
      if(native.rowCount!==1||native.rows[0].status!=="APPROVED"||String(native.rows[0].model_hash).trim()!==weightsSha256){
        await client.query("ROLLBACK");return mlJson(403,{error:"PRODUCTION_REQUIRES_APPROVED_HASH_MATCHING_NATIVE_MODEL"});
      }
      const safety=await inspectMLOpsOperationalSafety(client,id);
      const verdict=evaluateMLOpsPolicy({identityVerified:true,authorityGranted:true,policyCompliant:true,evidenceValidated:true,safetyPassed:safety.allowed,safetyReasons:safety.reasons});
      if(!verdict.allowed){await client.query("ROLLBACK");return mlJson(403,{error:"ML_OPERATIONAL_SAFETY_BLOCKED",verdict,safety});}
      await client.query("UPDATE public.isabella_models SET status='DEPRECATED',is_active=false,updated_at=now() WHERE model_name=$1 AND is_active IS TRUE AND id<>$2",[model.model_name,id]);
    }
    await client.query("UPDATE public.isabella_models SET is_active=false WHERE id=$1",[id]);
    await client.query("UPDATE public.isabella_models SET status=$2,is_active=($2='PRODUCTION'),updated_at=now() WHERE id=$1",[id,target]);
    let rolledBackTo:string|null=null;
    if(target==="ROLLED_BACK"){
      const old=await client.query("SELECT m.id,m.native_model_id,m.weights_sha256 FROM public.isabella_models m WHERE m.model_name=$1 AND m.id<>$2 AND m.status='DEPRECATED' AND EXISTS (SELECT 1 FROM public.isabella_aibom_manifests a WHERE a.model_id=m.id AND a.verified_at IS NOT NULL) ORDER BY m.created_at DESC,m.id DESC LIMIT 1 FOR UPDATE",[model.model_name,id]);
      if(old.rowCount===1){
        const oldNative=old.rows[0].native_model_id ? await client.query("SELECT model_hash,status FROM public.isabella_ml_models WHERE model_id=$1 FOR SHARE",[old.rows[0].native_model_id]) : {rowCount:0,rows:[]};
        if(oldNative.rowCount===1&&oldNative.rows[0].status==="APPROVED"&&String(oldNative.rows[0].model_hash).trim()===String(old.rows[0].weights_sha256).trim()){
          rolledBackTo=old.rows[0].id;await client.query("UPDATE public.isabella_models SET status='PRODUCTION',is_active=true,updated_at=now() WHERE id=$1",[rolledBackTo]);
        }
      }
    }
    const receiptType=target==="ROLLED_BACK"?"ROLLBACK":target==="QUARANTINED"?"QUARANTINE_TRIGGER":"EVALUATION";
    const receipt=await appendMLReceipt(client,{receiptType,modelId:id,aibomManifestId:parsed.data.manifestId,
      inputHash:sha256Canonical({modelId:id,from,manifestId:parsed.data.manifestId}),
      outputHash:sha256Canonical({modelId:id,targetStatus:target,active:target==="PRODUCTION",rolledBackTo}),
      policyDecision:{action:"MODEL_LIFECYCLE_TRANSITION",reviewerId,rationale:parsed.data.rationale,from,to:target,heptaQuorumValid:quorumValid,verifiedAibom:true,rolledBackTo},
      heptaQuorumValid:quorumValid});
    await client.query("COMMIT");
    return mlJson(200,{modelId:id,from,status:target,isActive:target==="PRODUCTION",heptaQuorumValid:quorumValid,receiptHash:receipt.receiptHash,rolledBackTo});
  }catch(error){try{if(client)await client.query("ROLLBACK");}catch{/* best effort */}
    return mlJson(503,{error:error instanceof Error&&error.message==="ML_RECEIPT_SIGNER_NOT_CONFIGURED"?"ML_RECEIPT_SIGNER_NOT_CONFIGURED":"ML_MODEL_LIFECYCLE_UNAVAILABLE"});
  }finally{client?.release();}
}
