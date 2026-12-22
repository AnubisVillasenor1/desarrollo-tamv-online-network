import { z } from "zod";
import type { PoolClient } from "pg";
import { pool } from "@/lib/db";
import { authorizeMLRequest, mlJson, readMLJson } from "@/lib/isabella/ml-http";
import { sha256Canonical, verifyAibomSignature } from "@/lib/isabella/mlops-crypto";
import { appendMLReceipt } from "@/lib/isabella/mlops-store";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const manifestSchema=z.object({
  spdxId:z.string().trim().min(3).max(256),schemaVersion:z.literal("3.0.0-AI"),
  manifestJson:z.record(z.string(),z.unknown()),signedPayloadHash:z.string().regex(/^[a-f0-9]{64}$/),
  ed25519Signature:z.string().min(80).max(128),signerPublicKeyHex:z.string().regex(/^[a-f0-9]{64}$/),
}).strict();
const schema=z.object({
  modelId:z.string().uuid(),nativeModelId:z.string().trim().min(3).max(180).regex(/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/),modelName:z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/),
  version:z.string().trim().min(1).max(64).regex(/^[a-zA-Z0-9][a-zA-Z0-9.+_-]*$/),
  framework:z.string().trim().min(1).max(64).default("OpenFL-Native"),
  federationNodeOrigin:z.string().regex(/^F[1-7](_[A-Z0-9_]+)?$/).max(16).default("F5_ISABELLA"),
  manifest:manifestSchema,
}).strict();

export async function POST(request:Request){
  const limited=await enforcePublicRateLimit(request,{scope:"isabella-ml-registry",limit:10,windowMs:60_000});if(limited)return limited;
  const auth=authorizeMLRequest(request,"ISABELLA_ML_TRAIN_TOKEN");if(auth==="not_configured")return mlJson(503,{error:"ML_REGISTRY_NOT_CONFIGURED"});if(auth!=="ok")return mlJson(401,{error:"UNAUTHORIZED"});
  const body=await readMLJson(request,512_000);if(!body.ok)return mlJson(body.status,{error:body.code});
  const parsed=schema.safeParse(body.value);if(!parsed.success)return mlJson(400,{error:"ML_REGISTRY_INPUT_INVALID",issues:parsed.error.issues.map(i=>({path:i.path,code:i.code}))});
  const trustedKey=process.env.ISABELLA_ML_AIBOM_SIGNER_PUBLIC_KEY_HEX?.trim()||"";
  if(!/^[a-f0-9]{64}$/.test(trustedKey))return mlJson(503,{error:"AIBOM_TRUST_KEY_NOT_CONFIGURED"});
  const manifest=parsed.data.manifest.manifestJson;
  if(!Array.isArray(manifest["@graph"])||manifest["@graph"].length===0||manifest["@graph"].length>10000)return mlJson(422,{error:"AIBOM_JSONLD_GRAPH_REQUIRED"});
  const weightsUri="tamv-db://isabella_ml_models/"+parsed.data.nativeModelId;
  let client:PoolClient|undefined;
  try{
    client=await pool.connect();await client.query("BEGIN");
    const native=await client.query("SELECT model_id,model_hash,status FROM public.isabella_ml_models WHERE model_id=$1 FOR SHARE",[parsed.data.nativeModelId]);
    if(native.rowCount!==1){await client.query("ROLLBACK");return mlJson(404,{error:"NATIVE_ML_ARTIFACT_NOT_FOUND"});}
    if(native.rows[0].status!=="APPROVED"){await client.query("ROLLBACK");return mlJson(409,{error:"NATIVE_ML_ARTIFACT_REQUIRES_HUMAN_APPROVAL"});}
    const weightsSha256=String(native.rows[0].model_hash).trim();
    const verified=verifyAibomSignature({
      modelId:parsed.data.modelId,spdxId:parsed.data.manifest.spdxId,schemaVersion:parsed.data.manifest.schemaVersion,
      weightsSha256,weightsUri,manifestJson:manifest,signedPayloadHash:parsed.data.manifest.signedPayloadHash,
      ed25519Signature:parsed.data.manifest.ed25519Signature,signerPublicKeyHex:parsed.data.manifest.signerPublicKeyHex,
    },trustedKey);
    if(!verified.ok){await client.query("ROLLBACK");return mlJson(422,{error:verified.code});}
    const model=await client.query("INSERT INTO public.isabella_models (id,native_model_id,model_name,version,framework,weights_sha256,weights_uri,status,is_active,federation_node_origin) VALUES ($1,$2,$3,$4,$5,$6,$7,'DRAFT',false,$8) ON CONFLICT DO NOTHING RETURNING id",
      [parsed.data.modelId,parsed.data.nativeModelId,parsed.data.modelName,parsed.data.version,parsed.data.framework,weightsSha256,weightsUri,parsed.data.federationNodeOrigin]);
    if(model.rowCount!==1){await client.query("ROLLBACK");return mlJson(409,{error:"MODEL_VERSION_OR_ID_ALREADY_REGISTERED"});}
    const savedManifest=await client.query("INSERT INTO public.isabella_aibom_manifests (model_id,spdx_id,schema_version,manifest_json,signed_payload_hash,ed25519_signature,signer_public_key_hex,federation_node_id,verified_at) VALUES ($1,$2,$3,$4::jsonb,$5,$6,$7,$8,now()) RETURNING id",
      [parsed.data.modelId,parsed.data.manifest.spdxId,parsed.data.manifest.schemaVersion,JSON.stringify(manifest),parsed.data.manifest.signedPayloadHash,parsed.data.manifest.ed25519Signature,trustedKey,parsed.data.federationNodeOrigin]);
    const receipt=await appendMLReceipt(client,{receiptType:"EVALUATION",modelId:parsed.data.modelId,aibomManifestId:savedManifest.rows[0].id,
      inputHash:sha256Canonical({modelId:parsed.data.modelId,weightsSha256,manifestHash:parsed.data.manifest.signedPayloadHash}),
      outputHash:sha256Canonical({modelId:parsed.data.modelId,status:"DRAFT",verifiedAibom:true}),
      policyDecision:{action:"MODEL_REGISTRATION",decision:"ALLOW_DRAFT_ONLY",nativeStatus:native.rows[0].status,productionEligible:false},heptaQuorumValid:false});
    await client.query("COMMIT");
    return mlJson(201,{modelId:parsed.data.modelId,nativeModelId:parsed.data.nativeModelId,modelName:parsed.data.modelName,version:parsed.data.version,status:"DRAFT",isActive:false,
      weightsSha256,weightsUri,aibomManifestId:savedManifest.rows[0].id,aibomVerified:true,receiptHash:receipt.receiptHash,
      note:"Registro DRAFT persistido. No habilita inferencia ni producción."});
  }catch(error){try{if(client)await client.query("ROLLBACK");}catch{/* best effort */}
    return mlJson(503,{error:error instanceof Error&&error.message==="ML_RECEIPT_SIGNER_NOT_CONFIGURED"?"ML_RECEIPT_SIGNER_NOT_CONFIGURED":"ML_REGISTRY_UNAVAILABLE"});
  }finally{client?.release();}
}
