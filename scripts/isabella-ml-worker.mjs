#!/usr/bin/env node
/**
 * Isabella durable MLOps worker.
 * Runs only when invoked as a process; never starts as an import side effect.
 * Secrets are read from the environment and are never printed.
 */
import { hostname } from "node:os";
import { pathToFileURL } from "node:url";

const JOBS_PATH = "/api/v1/isabella/ml/jobs";
const EXECUTORS = Object.freeze({
  TRAIN: { path: "/api/v1/isabella/ml/train", token: "ISABELLA_ML_TRAIN_TOKEN" },
  RETRAINING: { path: "/api/v1/isabella/ml/train", token: "ISABELLA_ML_TRAIN_TOKEN" },
  EVALUATION: { path: "/api/v1/isabella/ml/evaluate", token: "ISABELLA_ML_REVIEW_TOKEN" },
  DRIFT_CHECK: { path: "/api/v1/isabella/ml/drift", token: "ISABELLA_ML_REVIEW_TOKEN" },
  INFERENCE: { path: "/api/v1/isabella/ml/predict", token: "ISABELLA_ML_INFERENCE_TOKEN" },
});
const MODEL_BOUND_JOB_TYPES = new Set(["EVALUATION", "DRIFT_CHECK", "INFERENCE"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function localHost(host) {
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}

export function validateWorkerConfig(env = process.env) {
  const rawBase = env.ISABELLA_ML_API_BASE_URL;
  if (!rawBase) throw new Error("ML_WORKER_BASE_URL_NOT_CONFIGURED");
  let base;
  try { base = new URL(rawBase); } catch { throw new Error("ML_WORKER_BASE_URL_INVALID"); }
  if (base.username || base.password || base.search || base.hash || base.pathname !== "/") {
    throw new Error("ML_WORKER_BASE_URL_INVALID");
  }
  if (base.protocol !== "https:" && !(base.protocol === "http:" && env.NODE_ENV !== "production" && localHost(base.hostname))) {
    throw new Error("ML_WORKER_BASE_URL_MUST_USE_HTTPS");
  }
  const required = ["ISABELLA_ML_WORKER_TOKEN", "ISABELLA_ML_TRAIN_TOKEN", "ISABELLA_ML_REVIEW_TOKEN", "ISABELLA_ML_INFERENCE_TOKEN"];
  for (const key of required) if (typeof env[key] !== "string" || env[key].length < 32) throw new Error(key + "_NOT_CONFIGURED");
  const workerId = env.ISABELLA_ML_WORKER_ID || ("tamv-ml-" + hostname().toLowerCase().replace(/[^a-z0-9._:-]/g, "-"));
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{2,127}$/.test(workerId)) throw new Error("ML_WORKER_ID_INVALID");
  const pollMs = Number(env.ISABELLA_ML_WORKER_POLL_MS ?? 1500);
  if (!Number.isInteger(pollMs) || pollMs < 250 || pollMs > 60_000) throw new Error("ML_WORKER_POLL_INTERVAL_INVALID");
  return { baseUrl: base.origin, workerId, pollMs, tokens: Object.fromEntries(required.map((key) => [key, env[key]])) };
}

export function executorForJob(jobType) {
  return EXECUTORS[jobType] ?? null;
}

function safeErrorCode(error) {
  const candidate = error instanceof Error ? error.message.toUpperCase() : "";
  // Only emit machine-readable error codes. Free-form exception messages may
  // contain URLs, credentials, payload fragments, or provider response bodies.
  return /^[A-Z0-9][A-Z0-9_:-]{2,119}$/.test(candidate)
    ? candidate
    : "ML_JOB_EXECUTION_FAILED";
}

async function postJson(url, token, body, timeoutMs = 35_000) {
  const response = await fetch(url, {
    method: "POST",
    headers: { authorization: "Bearer " + token, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
    redirect: "error",
    cache: "no-store",
  });
  const raw = await response.text();
  let parsed;
  try { parsed = raw ? JSON.parse(raw) : {}; } catch { throw new Error("ML_EXECUTOR_INVALID_JSON"); }
  if (!response.ok) {
    const code = parsed && typeof parsed.error === "string" && /^[A-Z0-9_:-]{3,128}$/.test(parsed.error)
      ? parsed.error : "HTTP_" + response.status;
    throw new Error("ML_EXECUTOR_" + response.status + "_" + code);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("ML_EXECUTOR_RESPONSE_INVALID");
  return parsed;
}

export function buildExecutorPayload(job) {
  if (!job || typeof job !== "object" || !job.payload || typeof job.payload !== "object" || Array.isArray(job.payload)) {
    throw new Error("ML_JOB_PAYLOAD_INVALID");
  }
  const payload = { ...job.payload };
  if (MODEL_BOUND_JOB_TYPES.has(job.job_type)) {
    if (typeof job.model_id !== "string" || !UUID.test(job.model_id)) {
      throw new Error("ML_JOB_MODEL_ID_REQUIRED");
    }
    if (payload.modelId !== undefined && payload.modelId !== job.model_id) {
      throw new Error("ML_JOB_MODEL_ID_MISMATCH");
    }
    payload.modelId = job.model_id;
  }
  return payload;
}

export async function executeMLJob(job, config, request = postJson) {
  if (!job || typeof job !== "object" || typeof job.id !== "string" || typeof job.lease_token !== "string" ||
      typeof job.lease_owner !== "string" || job.lease_owner !== config.workerId || !job.payload || typeof job.payload !== "object" || Array.isArray(job.payload)) {
    throw new Error("ML_JOB_CLAIM_INVALID");
  }
  const executor = executorForJob(job.job_type);
  if (!executor) throw new Error("ML_JOB_TYPE_UNSUPPORTED");
  const token = config.tokens[executor.token];
  if (!token) throw new Error("ML_EXECUTOR_TOKEN_NOT_CONFIGURED");
  const payload = buildExecutorPayload(job);
  return request(new URL(executor.path, config.baseUrl).toString(), token, payload);
}

export async function processOneMLJob(config, request = postJson) {
  const jobsUrl = new URL(JOBS_PATH, config.baseUrl).toString();
  const claimed = await request(jobsUrl, config.tokens.ISABELLA_ML_WORKER_TOKEN, {
    action: "claim", workerId: config.workerId, leaseSeconds: 90,
  });
  if (!claimed.job) return { state: "empty" };
  const job = claimed.job;

  let result;
  try {
    result = await executeMLJob(job, config, request);
  } catch (error) {
    const errorCode = safeErrorCode(error);
    await request(jobsUrl, config.tokens.ISABELLA_ML_WORKER_TOKEN, {
      action: "fail", jobId: job.id, workerId: config.workerId, leaseToken: job.lease_token, errorCode,
    });
    return { state: "failed", jobId: job.id, jobType: job.job_type, errorCode };
  }

  // Completion is deliberately outside the executor catch. If the completion
  // request times out, the server may already have committed it. Do not send a
  // contradictory "fail" mutation; surface an unconfirmed completion instead.
  try {
    const acknowledgement = await request(jobsUrl, config.tokens.ISABELLA_ML_WORKER_TOKEN, {
      action: "complete", jobId: job.id, workerId: config.workerId, leaseToken: job.lease_token, result,
    });
    if (acknowledgement?.status !== "COMPLETED" || acknowledgement.jobId !== job.id) {
      throw new Error("ML_JOB_COMPLETION_UNCONFIRMED");
    }
  } catch {
    throw new Error("ML_JOB_COMPLETION_UNCONFIRMED");
  }
  return { state: "completed", jobId: job.id, jobType: job.job_type };
}

function sleep(ms, signal) {
  if (signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    }
    signal?.addEventListener("abort", done, { once: true });
  });
}

export async function runWorker(env = process.env, {
  once = process.argv.includes("--once"),
  signal,
  request = postJson,
  write = (line) => process.stdout.write(line + "\\n"),
  sleepFn = sleep,
} = {}) {
  const config = validateWorkerConfig(env);
  let consecutiveFailures = 0;
  while (!signal?.aborted) {
    try {
      const result = await processOneMLJob(config, request);
      consecutiveFailures = 0;
      write(JSON.stringify({ component: "isabella-ml-worker", ...result }));
      if (once) return result;
      if (result.state === "empty") await sleepFn(config.pollMs, signal);
    } catch (error) {
      if (once) throw error;
      consecutiveFailures += 1;
      const errorCode = safeErrorCode(error);
      write(JSON.stringify({ component: "isabella-ml-worker", state: "retrying", errorCode, attempt: consecutiveFailures }));
      const backoffMs = Math.min(30_000, config.pollMs * (2 ** Math.min(consecutiveFailures - 1, 5)));
      await sleepFn(backoffMs, signal);
    }
  }
  return { state: "stopped" };
}

const invokedPath = process.argv[1] ? pathToFileURL(process.argv[1]).href : "";
if (invokedPath === import.meta.url) {
  runWorker().catch((error) => {
    const code = safeErrorCode(error);
    process.stderr.write(JSON.stringify({ component: "isabella-ml-worker", state: "fatal", errorCode: code }) + "\n");
    process.exitCode = 1;
  });
}
