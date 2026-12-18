/**
 * MSR v2: evidencia verificable y gobernanza ejecutable.
 *
 * Estado honesto del módulo:
 *  - Implementado y probado: canonicalización, Merkle con separación de
 *    dominio, checkpoints firmados, recibos, verificador determinista, motor
 *    de políticas, máquina de estados e idempotencia en un proceso.
 *  - MSR-F runtime implementado: persistencia PostgreSQL SERIALIZABLE,
 *    votos Ed25519, certificados de quórum, aristas y HWM monotónico mediante
 *    lib/msr/v2/federation-runtime.ts y /api/v2/msr/federation/*.
 *  - Pendiente de infraestructura: gossip entre nodos, anclaje monotónico
 *    externo/hardware, ML-DSA/SLH-DSA y consenso entre procesos independientes.
 */
export {
  MSR_CANONICALIZATION,
  MSR_DOMAIN,
  CanonicalizationError,
  canonicalJson,
  domainDigest,
  isDigest,
  sha256Hex,
  signableBytes,
} from "./canonical.ts";
export {
  DECLARED_UNSUPPORTED_SCHEMES,
  SUPPORTED_SIGNATURE_SCHEMES,
  findKey,
  isSupportedScheme,
  keyEligibility,
  signMsrValue,
  signWithKey,
  verifyMsrValue,
  verifySignatureSet,
  verifyWithKey,
} from "./crypto.ts";
export type {
  KeyEligibility,
  KeyStatus,
  MsrKeyEntry,
  MsrKeyManifest,
  MsrSignature,
  SignatureAcceptance,
  SignatureCheck,
  SignatureSetResult,
} from "./crypto.ts";
export {
  CHECKPOINT_PURPOSE,
  CHECKPOINT_VERSION,
  checkpointBody,
  leafHash,
  merkleProof,
  merkleRoot,
  recomputeRoot,
  signCheckpoint,
  verifyCheckpoint,
  verifyMerkleProof,
} from "./merkle.ts";
export type {
  CheckpointVerification,
  MerkleProof,
  MerkleStep,
  MsrCheckpoint,
} from "./merkle.ts";
export {
  ACTION_RANK,
  POLICY_PURPOSE,
  POLICY_SCHEMA,
  canonicalPolicy,
  evaluateCondition,
  evaluatePolicy,
  getField,
  policyBody,
  policyContentDigest,
  sealPolicy,
  validatePolicy,
} from "./policy.ts";
export {
  MAX_REGISTRY_BYTES,
  MAX_REGISTRY_KEYS,
  MAX_REGISTRY_POLICIES,
  POLICY_REGISTRY_SCHEMA,
  loadTrustedPolicyRegistry,
  parsePolicyRegistry,
  receiptStateForPolicyAction,
  resolvePolicyEvaluation,
} from "./policy-registry.ts";
export type {
  LoadPolicyRegistryResult,
  ParsePolicyRegistryResult,
  PolicyReference,
  PolicyRegistryErrorCode,
  PolicyResolution,
  TrustedPolicyRegistry,
} from "./policy-registry.ts";
export type {
  Condition,
  ConditionOperator,
  DecisionClass,
  EvaluatePolicyOptions,
  MsrPolicy,
  MsrPolicyRequirements,
  MsrPolicyScope,
  MsrRule,
  PolicyAction,
  PolicyDocument,
  PolicyEvaluation,
  PolicyStatus,
} from "./policy.ts";
export {
  FINALITY_LEVELS,
  RECEIPT_DIGEST_PURPOSE,
  RECEIPT_PURPOSE,
  RECEIPT_VERSION,
  canonicalReceipt,
  compactJson,
  isReceiptShape,
  receiptContentDigest,
  receiptDigestBody,
  receiptSignable,
  scanReceiptPrivacy,
  sealReceipt,
} from "./receipts.ts";
export type {
  MsrReceipt,
  ReceiptAcceptance,
  ReceiptAnchor,
  ReceiptCheckpointRef,
  ReceiptDraft,
  ReceiptPolicyEvaluation,
  ReceiptPolicyRef,
  ReceiptState,
  ReceiptVerification,
  ReceiptWitness,
} from "./receipts.ts";
export { VERIFIER_VERSION, finalityRank, verifyReceipt } from "./verifier.ts";
export {
  MSR_F_DOMAIN,
  hlcCompare,
  hlcReceive,
  hlcSend,
  verifyEd25519Hex,
  quorumCertSignableBytes,
  verifyValidatorVote,
  verifyMerkleProof as verifyFederatedMerkleProof,
  verifyQuorumCert,
} from "./receipt.ts";
export type { Hlc, Membership, ProofStep, QuorumCert, ReceiptBody, SigAlg, SigEntry, VerifyResult } from "./receipt.ts";
export {
  MemoryOracleStore,
  PostgresOracleStore,
  TokenOracle,
  computeChildReceiptHash,
} from "./token-oracle.ts";
export type {
  ConsumeResult,
  Lane,
  NewToken,
  OracleStore,
  OracleTransaction,
  PolicyInput,
  ReservationInput,
  Token,
  TokenOracleOptions,
  TokenRow,
} from "./token-oracle.ts";
export {
  MSR_F_WATERMARK_DOMAIN,
  assessWatermark,
  verifyWatermarkAttestation,
  watermarkSignableBytes,
} from "./watermark.ts";
export type {
  WatermarkAssessment,
  WatermarkAttestation,
  WatermarkBody,
  WatermarkMembership,
  WatermarkPoint,
  WatermarkStatus,
} from "./watermark.ts";
export type {
  ReceiptVerificationReport,
  VerificationCheck,
  VerificationResult,
  VerifyReceiptOptions,
} from "./verifier.ts";
export {
  OPERATION_STATES,
  TERMINAL_STATES,
  TRANSITIONS,
  canTransition,
  createOperation,
  finalityForState,
  transitionOperation,
  verifyOperationEvents,
} from "./state.ts";
export type {
  CreateOperationInput,
  FinalityLevel,
  OperationEvent,
  OperationRecord,
  OperationState,
  TransitionContext,
} from "./state.ts";
export {
  IdempotencyRegistry,
  MemoryIdempotencyStore,
  assertIdempotent,
  compositeIdempotencyKey,
} from "./idempotency.ts";
export type {
  IdempotencyEntry,
  IdempotencyInput,
  IdempotencyOutcome,
  IdempotencyStore,
} from "./idempotency.ts";
export {
  PROBLEM_BASE,
  MsrProblem,
  problemResponse,
  toProblemDetails,
} from "./errors.ts";
export type { MsrErrorCode, ProblemDetails } from "./errors.ts";


/** PostgreSQL-backed MSR-F runtime and peer anti-rollback assessment. */
export {
  FederationRuntimeError,
  recordFederatedVote,
  certifyFederatedVotes,
  recordWatermarkHead,
  assessFederationWatermark,
  readFederationRuntimeStatus,
} from "./federation-runtime.ts";
export type {
  FederatedVoteInput,
  FederatedWriteResult,
  WatermarkWriteResult,
  FederationWatermarkAssessmentInput,
  FederationWatermarkAssessmentResult,
} from "./federation-runtime.ts";

/** Durable BookPI transactional outbox worker contract. */
export {
  BookPiOutboxError,
  leaseBookPiOutbox,
  ackBookPiOutbox,
  failBookPiOutbox,
} from "./bookpi-outbox.ts";
export type {
  BookPiOutboxEvent,
  BookPiOutboxEventType,
  BookPiOutboxFailureStatus,
} from "./bookpi-outbox.ts";

/** Compatible BookPI ledger sink and atomic outbox dispatcher. */
export {
  BookPiSinkError,
  dispatchBookPiOutboxBatch,
} from "./bookpi-sink.ts";
export type {
  BookPiDispatchInput,
  BookPiDispatchItem,
  BookPiDispatchResult,
} from "./bookpi-sink.ts";
