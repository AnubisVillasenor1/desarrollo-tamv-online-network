import { createHash, createPrivateKey, createPublicKey, sign as cryptoSign, timingSafeEqual, verify as cryptoVerify, type KeyObject } from "node:crypto";

export const HEPTA_CODES = ["F1","F2","F3","F4","F5","F6","F7"] as const;
export type HeptaCode = typeof HEPTA_CODES[number];
export type ModelLifecycleStatus = "DRAFT"|"STAGING"|"CANARY"|"PRODUCTION"|"DEPRECATED"|"QUARANTINED"|"ROLLED_BACK";

export interface AibomSignatureInput {
  modelId:string; spdxId:string; schemaVersion:string; weightsSha256:string; weightsUri:string;
  manifestJson:Record<string,unknown>; signedPayloadHash:string; ed25519Signature:string; signerPublicKeyHex:string;
}
export interface HeptaVote { federationCode:HeptaCode; nodeId:string; issuedAt:string; signatureBase64:string }
export interface ActiveFederationNode { federationCode:HeptaCode; nodeId:string; publicKeyHex:string }
export interface HeptaVoteSubject { modelId:string; weightsSha256:string; manifestId:string; targetStatus:ModelLifecycleStatus }

export function canonicalJson(value:unknown):string {
  const normalize=(input:unknown,seen:Set<object>):unknown=>{
    if(input===null||typeof input==="string"||typeof input==="boolean")return input;
    if(typeof input==="number"){if(!Number.isFinite(input))throw new TypeError("CANONICAL_NUMBER_NOT_FINITE");return Object.is(input,-0)?0:input;}
    if(Array.isArray(input)){if(seen.has(input))throw new TypeError("CANONICAL_CIRCULAR_REFERENCE");seen.add(input);const out=input.map(v=>normalize(v,seen));seen.delete(input);return out;}
    if(typeof input==="object"&&input!==null){
      const proto=Object.getPrototypeOf(input);if(proto!==Object.prototype&&proto!==null)throw new TypeError("CANONICAL_OBJECT_PROTOTYPE_INVALID");
      if(seen.has(input))throw new TypeError("CANONICAL_CIRCULAR_REFERENCE");seen.add(input);const out:Record<string,unknown>=Object.create(null) as Record<string,unknown>;
      for(const key of Object.keys(input as object).sort()){const v=(input as Record<string,unknown>)[key];if(v===undefined||["__proto__","constructor","prototype"].includes(key))throw new TypeError("CANONICAL_OBJECT_KEY_INVALID");out[key]=normalize(v,seen);}
      seen.delete(input);return out;
    }
    throw new TypeError("CANONICAL_VALUE_INVALID");
  };
  return JSON.stringify(normalize(value,new Set<object>()));
}
export function sha256Hex(value:string|Buffer):string{return createHash("sha256").update(value).digest("hex");}
export function sha256Canonical(value:unknown):string{return sha256Hex(canonicalJson(value));}

function rawPublicKey(hex:string):KeyObject{
  if(!/^[a-f0-9]{64}$/.test(hex))throw new TypeError("ED25519_PUBLIC_KEY_INVALID");
  return createPublicKey({key:Buffer.concat([Buffer.from("302a300506032b6570032100","hex"),Buffer.from(hex,"hex")]),format:"der",type:"spki"});
}
export function aibomSigningPayload(input:Pick<AibomSignatureInput,"modelId"|"spdxId"|"schemaVersion"|"weightsSha256"|"weightsUri"|"manifestJson">):string{
  return canonicalJson({schema:"tamv.isabella.aibom-signature.v1",modelId:input.modelId,spdxId:input.spdxId,schemaVersion:input.schemaVersion,
    weightsSha256:input.weightsSha256,weightsUri:input.weightsUri,manifestJson:input.manifestJson});
}
export function manifestHasJsonLdShape(m:Record<string,unknown>):boolean{
  const c=m["@context"],g=m["@graph"];
  return c!==undefined&&(typeof c==="string"||Array.isArray(c)||(typeof c==="object"&&c!==null))&&Array.isArray(g)&&g.length>0&&g.length<=10_000;
}
export function manifestContainsDigest(value:unknown,digest:string):boolean{
  if(typeof value==="string")return value===digest;
  if(Array.isArray(value))return value.some(v=>manifestContainsDigest(v,digest));
  if(typeof value!=="object"||value===null)return false;
  return Object.values(value as Record<string,unknown>).some(v=>manifestContainsDigest(v,digest));
}
export function verifyAibomSignature(input:AibomSignatureInput,trustedPublicKeyHex:string):{ok:true;payload:string}|{ok:false;code:string}{
  try{
    if(!/^[a-f0-9]{64}$/.test(input.weightsSha256)||!/^[a-f0-9]{64}$/.test(input.signedPayloadHash)||
       !manifestHasJsonLdShape(input.manifestJson)||!manifestContainsDigest(input.manifestJson,input.weightsSha256))return {ok:false,code:"AIBOM_SCHEMA_OR_MODEL_DIGEST_INVALID"};
    if(!/^[a-f0-9]{64}$/.test(trustedPublicKeyHex))return {ok:false,code:"AIBOM_TRUST_KEY_NOT_CONFIGURED"};
    const presented=Buffer.from(input.signerPublicKeyHex,"hex"),trusted=Buffer.from(trustedPublicKeyHex,"hex");
    if(presented.length!==trusted.length||!timingSafeEqual(presented,trusted))return {ok:false,code:"AIBOM_SIGNER_NOT_TRUSTED"};
    const payload=aibomSigningPayload(input),actual=Buffer.from(sha256Hex(payload),"hex"),expected=Buffer.from(input.signedPayloadHash,"hex");
    if(!timingSafeEqual(expected,actual))return {ok:false,code:"AIBOM_PAYLOAD_HASH_MISMATCH"};
    const signature=Buffer.from(input.ed25519Signature,"base64");
    if(signature.length!==64||signature.toString("base64")!==input.ed25519Signature)return {ok:false,code:"AIBOM_SIGNATURE_FORMAT_INVALID"};
    const ok=cryptoVerify(null,Buffer.from(payload,"utf8"),rawPublicKey(trustedPublicKeyHex),signature);
    return ok?{ok:true,payload}:{ok:false,code:"AIBOM_SIGNATURE_INVALID"};
  }catch{return {ok:false,code:"AIBOM_SIGNATURE_VALIDATION_FAILED"};}
}
export function verifyEd25519Signature(payload:string,signatureBase64:string,publicKeyHex:string):boolean{
  try{
    if(!/^[a-f0-9]{64}$/.test(publicKeyHex))return false;
    const signature=Buffer.from(signatureBase64,"base64");
    if(signature.length!==64||signature.toString("base64")!==signatureBase64)return false;
    return cryptoVerify(null,Buffer.from(payload,"utf8"),rawPublicKey(publicKeyHex),signature);
  }catch{return false;}
}
export function heptaVotePayload(subject:HeptaVoteSubject,vote:Pick<HeptaVote,"federationCode"|"nodeId"|"issuedAt">):string{
  return canonicalJson({schema:"tamv.isabella.hepta-vote.v1",modelId:subject.modelId,weightsSha256:subject.weightsSha256,
    manifestId:subject.manifestId,targetStatus:subject.targetStatus,federationCode:vote.federationCode,nodeId:vote.nodeId,issuedAt:vote.issuedAt});
}
export function verifyHeptaQuorum(votes:HeptaVote[],nodes:ActiveFederationNode[],subject:HeptaVoteSubject,nowMs=Date.now()):{ok:true;verifiedFederations:HeptaCode[]}|{ok:false;code:string}{
  if(votes.length!==7)return {ok:false,code:"HEPTA_QUORUM_REQUIRES_SEVEN_VOTES"};
  const federations=new Set<string>(),nodeIds=new Set<string>();
  for(const vote of votes){
    if(!HEPTA_CODES.includes(vote.federationCode)||federations.has(vote.federationCode)||nodeIds.has(vote.nodeId))return {ok:false,code:"HEPTA_VOTE_DUPLICATE_OR_INVALID"};
    federations.add(vote.federationCode);nodeIds.add(vote.nodeId);
    const active=nodes.find(n=>n.federationCode===vote.federationCode&&n.nodeId===vote.nodeId);
    if(!active)return {ok:false,code:"HEPTA_NODE_NOT_ACTIVE"};
    const issued=Date.parse(vote.issuedAt);if(!Number.isFinite(issued)||issued>nowMs+30_000||nowMs-issued>5*60_000)return {ok:false,code:"HEPTA_VOTE_EXPIRED"};
    try{const sig=Buffer.from(vote.signatureBase64,"base64");if(sig.length!==64||sig.toString("base64")!==vote.signatureBase64)return {ok:false,code:"HEPTA_SIGNATURE_FORMAT_INVALID"};
      if(!cryptoVerify(null,Buffer.from(heptaVotePayload(subject,vote),"utf8"),rawPublicKey(active.publicKeyHex),sig))return {ok:false,code:"HEPTA_SIGNATURE_INVALID"};
    }catch{return {ok:false,code:"HEPTA_SIGNATURE_VALIDATION_FAILED"};}
  }
  if(federations.size!==7||!HEPTA_CODES.every(f=>federations.has(f)))return {ok:false,code:"HEPTA_QUORUM_INCOMPLETE"};
  return {ok:true,verifiedFederations:[...HEPTA_CODES]};
}
export interface ReceiptInput {
  id:string;receiptType:"INFERENCE"|"RETRAINING"|"EVALUATION"|"ROLLBACK"|"QUARANTINE_TRIGGER";
  modelId:string;aibomManifestId:string|null;inputHash:string;outputHash:string;policyDecision:Record<string,unknown>;
  heptaQuorumValid:boolean;signerNode:string;prevReceiptHash:string;createdAt:string;
}
export function createSignedReceipt(input:ReceiptInput,privateKeyPem:string):{signatureBase64:string;receiptHash:string;payloadHash:string}{
  for(const hash of [input.inputHash,input.outputHash,input.prevReceiptHash])if(!/^[a-f0-9]{64}$/.test(hash))throw new TypeError("RECEIPT_DIGEST_INVALID");
  const payloadHash=sha256Canonical(input),signatureBase64=cryptoSign(null,Buffer.from(payloadHash,"hex"),createPrivateKey(privateKeyPem)).toString("base64");
  return {signatureBase64,receiptHash:sha256Canonical({payload:input,payloadHash,signatureBase64}),payloadHash};
}
