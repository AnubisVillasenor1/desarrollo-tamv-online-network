import type { PoolClient } from "pg";

import { sha256Canonical } from "./mlops-crypto.ts";
import { appendMLReceipt } from "./mlops-store.ts";

/**
 * MLOpsWorker — in-process durable queue operations for Isabella ML.
 *
 * Mirrors the SQL used by POST /api/v1/isabella/ml/jobs so a worker can run
 * inside the same process as the app without an HTTP hop. Claims use
 * FOR UPDATE SKIP LOCKED, leases expire, and completion writes a chained
 * Ed25519 receipt when the job is bound to a governed model.
 */

export interface ClaimedMLJob {
  id: string;
  job_type: string;
  model_id: string | null;
  payload: Record<string, unknown>;
  attempts: number;
  max_attempts: number;
  lease_owner: string;
  lease_token: string;
  leased_until: string;
}

export interface MLJobCompletion {
  jobId: string;
  workerId: string;
  leaseToken: string;
  result: Record<string, unknown>;
}

export interface MLJobFailure {
  jobId: string;
  workerId: string;
  leaseToken: string;
  errorCode: string;
}

export interface MLJobFailureResult {
  id: string;
  status: string;
  attempts: number;
  max_attempts: number;
  scheduled_at: string;
}

const WORKER_ID = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{2,127}$/;
const ERROR_CODE = /^[A-Z0-9_:-]{3,128}$/;

export class MLOpsWorker {
  public static readonly DEFAULT_LEASE_SECONDS = 90;

  public static async claimNextJob(
    client: PoolClient,
    workerId: string,
    leaseSeconds = MLOpsWorker.DEFAULT_LEASE_SECONDS,
  ): Promise<ClaimedMLJob | null> {
    if (typeof workerId !== "string" || !WORKER_ID.test(workerId)) throw new TypeError("ML_WORKER_ID_INVALID");
    if (!Number.isInteger(leaseSeconds) || leaseSeconds < 10 || leaseSeconds > 900) {
      throw new TypeError("ML_WORKER_LEASE_INVALID");
    }
    await client.query(
      "UPDATE public.isabella_ml_jobs SET status='DEAD_LETTER',lease_owner=NULL,lease_token=NULL,leased_until=NULL,completed_at=now(),last_error=COALESCE(last_error,'LEASE_EXHAUSTED') WHERE status='LEASED' AND leased_until<=now() AND attempts>=max_attempts",
    );
    const result = await client.query(
      "WITH candidate AS (SELECT id FROM public.isabella_ml_jobs WHERE scheduled_at<=now() AND attempts<max_attempts AND (status='PENDING' OR (status='LEASED' AND leased_until<=now())) ORDER BY scheduled_at,created_at,id FOR UPDATE SKIP LOCKED LIMIT 1) UPDATE public.isabella_ml_jobs j SET status='LEASED',lease_owner=$1,lease_token=gen_random_uuid(),leased_until=now()+($2::double precision*interval '1 second'),attempts=j.attempts+1,completed_at=NULL,last_error=NULL,result=NULL,result_sha256=NULL FROM candidate WHERE j.id=candidate.id RETURNING j.id,j.job_type,j.model_id,j.payload,j.attempts,j.max_attempts,j.lease_owner,j.lease_token,j.leased_until",
      [workerId, leaseSeconds],
    );
    return (result.rows[0] as ClaimedMLJob | undefined) ?? null;
  }

  public static async completeJob(
    client: PoolClient,
    completion: MLJobCompletion,
  ): Promise<{ receiptHash: string | null }> {
    if (typeof completion.workerId !== "string" || !WORKER_ID.test(completion.workerId)) {
      throw new TypeError("ML_WORKER_ID_INVALID");
    }
    const digest = sha256Canonical(completion.result);
    const result = await client.query(
      "UPDATE public.isabella_ml_jobs SET status='COMPLETED',lease_owner=NULL,lease_token=NULL,leased_until=NULL,completed_at=now(),last_error=NULL,result=$4::jsonb,result_sha256=$5 WHERE id=$1 AND status='LEASED' AND lease_owner=$2 AND lease_token=$3 AND leased_until>now() RETURNING id,job_type,model_id,payload,result_sha256",
      [completion.jobId, completion.workerId, completion.leaseToken, JSON.stringify(completion.result), digest],
    );
    if (result.rowCount !== 1) throw new Error("ML_JOB_LEASE_LOST");
    const job = result.rows[0];
    let receiptHash: string | null = null;
    if (job.model_id) {
      const receiptType: "INFERENCE" | "RETRAINING" | "EVALUATION" =
        job.job_type === "INFERENCE"
          ? "INFERENCE"
          : job.job_type === "TRAIN" || job.job_type === "RETRAINING"
            ? "RETRAINING"
            : "EVALUATION";
      const receipt = await appendMLReceipt(client, {
        receiptType,
        modelId: job.model_id,
        aibomManifestId: null,
        inputHash: sha256Canonical(job.payload),
        outputHash: digest,
        policyDecision: {
          action: "ML_JOB_COMPLETED",
          jobId: job.id,
          jobType: job.job_type,
          workerId: completion.workerId,
        },
        heptaQuorumValid: false,
      });
      receiptHash = receipt.receiptHash;
    }
    return { receiptHash };
  }

  public static async failJob(client: PoolClient, failure: MLJobFailure): Promise<MLJobFailureResult> {
    if (typeof failure.workerId !== "string" || !WORKER_ID.test(failure.workerId)) {
      throw new TypeError("ML_WORKER_ID_INVALID");
    }
    if (typeof failure.errorCode !== "string" || !ERROR_CODE.test(failure.errorCode)) {
      throw new TypeError("ML_WORKER_ERROR_CODE_INVALID");
    }
    const result = await client.query(
      "UPDATE public.isabella_ml_jobs SET status=CASE WHEN attempts>=max_attempts THEN 'DEAD_LETTER'::public.isabella_job_status ELSE 'PENDING'::public.isabella_job_status END,lease_owner=NULL,lease_token=NULL,leased_until=NULL,completed_at=CASE WHEN attempts>=max_attempts THEN now() ELSE NULL END,scheduled_at=CASE WHEN attempts>=max_attempts THEN scheduled_at ELSE now()+(LEAST(3600,power(2,LEAST(attempts,10)))::double precision*interval '1 second') END,last_error=$4 WHERE id=$1 AND status='LEASED' AND lease_owner=$2 AND lease_token=$3 AND leased_until>now() RETURNING id,status,attempts,max_attempts,scheduled_at",
      [failure.jobId, failure.workerId, failure.leaseToken, failure.errorCode],
    );
    if (result.rowCount !== 1) throw new Error("ML_JOB_LEASE_LOST");
    return result.rows[0] as MLJobFailureResult;
  }
}
