import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { createSignedReceipt, sha256Canonical, sha256Hex, type ReceiptInput } from "@/lib/isabella/mlops-crypto";

const GENESIS="0".repeat(64);
function signer():{privateKeyPem:string;signerNode:string}{
  const privateKeyPem=process.env.ISABELLA_ML_SIGNING_PRIVATE_KEY_PEM?.replace(/\\n/g,"\n").trim();
  const signerNode=process.env.ISABELLA_ML_SIGNER_NODE?.trim()||"F5_ISABELLA";
  if(!privateKeyPem||privateKeyPem.length<80)throw new Error("ML_RECEIPT_SIGNER_NOT_CONFIGURED");
  if(!/^F[1-7]_[A-Z0-9_]{1,11}$/.test(signerNode))throw new Error("ML_RECEIPT_SIGNER_NODE_INVALID");
  return {privateKeyPem,signerNode};
}
export async function appendMLReceipt(client:PoolClient,input:Omit<ReceiptInput,"id"|"signerNode"|"prevReceiptHash"|"createdAt">):Promise<{id:string;receiptHash:string;signatureBase64:string;createdAt:string}>{
  const config=signer();
  await client.query("SELECT pg_advisory_xact_lock($1,$2)",[720055,1]);
  const previous=await client.query("SELECT receipt_hash FROM public.isabella_cryptographic_receipts ORDER BY created_at DESC,id DESC LIMIT 1");
  const prevReceiptHash=previous.rows[0]?.receipt_hash?.trim()||GENESIS;
  const id=randomUUID(),createdAt=new Date().toISOString();
  const payload:ReceiptInput={...input,id,signerNode:config.signerNode,prevReceiptHash,createdAt};
  const signed=createSignedReceipt(payload,config.privateKeyPem);
  await client.query("INSERT INTO public.isabella_cryptographic_receipts (id,receipt_type,model_id,aibom_manifest_id,input_hash,output_hash,policy_decision,hepta_quorum_valid,ed25519_signature,signer_node,prev_receipt_hash,receipt_hash,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12,$13)",
    [id,input.receiptType,input.modelId,input.aibomManifestId,input.inputHash,input.outputHash,JSON.stringify(input.policyDecision),input.heptaQuorumValid,signed.signatureBase64,config.signerNode,prevReceiptHash,signed.receiptHash,createdAt]);
  return {id,receiptHash:signed.receiptHash,signatureBase64:signed.signatureBase64,createdAt};
}
export function hashMLValue(value:unknown):string{return sha256Canonical(value);}
export function hashMLText(value:string):string{return sha256Hex(value);}
