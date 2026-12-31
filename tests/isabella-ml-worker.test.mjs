import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { executeMLJob, executorForJob, processOneMLJob, runWorker, validateWorkerConfig } from "../scripts/isabella-ml-worker.mjs";

const env = (overrides = {}) => ({
  NODE_ENV: "test",
  ISABELLA_ML_API_BASE_URL: "https://isabella.example.test/",
  ISABELLA_ML_WORKER_TOKEN: "w".repeat(40),
  ISABELLA_ML_TRAIN_TOKEN: "t".repeat(40),
  ISABELLA_ML_REVIEW_TOKEN: "r".repeat(40),
  ISABELLA_ML_INFERENCE_TOKEN: "i".repeat(40),
  ISABELLA_ML_WORKER_ID: "worker-test-01",
  ...overrides,
});

test("worker config requires separate server-side credentials and HTTPS", () => {
  assert.equal(validateWorkerConfig(env()).workerId, "worker-test-01");
  assert.throws(() => validateWorkerConfig(env({ ISABELLA_ML_WORKER_TOKEN: "" })), /ISABELLA_ML_WORKER_TOKEN_NOT_CONFIGURED/);
  assert.throws(() => validateWorkerConfig(env({ ISABELLA_ML_API_BASE_URL: "https://user:pass@isabella.example.test/" })), /BASE_URL_INVALID/);
  assert.throws(() => validateWorkerConfig(env({ ISABELLA_ML_API_BASE_URL: "http://isabella.example.test/", NODE_ENV: "production" })), /MUST_USE_HTTPS/);
  assert.equal(validateWorkerConfig(env({ ISABELLA_ML_API_BASE_URL: "http://127.0.0.1/" })).baseUrl, "http://127.0.0.1");
});

test("worker maps each durable job type to a concrete governed executor", () => {
  assert.equal(executorForJob("TRAIN").path, "/api/v1/isabella/ml/train");
  assert.equal(executorForJob("RETRAINING").path, "/api/v1/isabella/ml/train");
  assert.equal(executorForJob("EVALUATION").path, "/api/v1/isabella/ml/evaluate");
  assert.equal(executorForJob("DRIFT_CHECK").path, "/api/v1/isabella/ml/drift");
  assert.equal(executorForJob("INFERENCE").path, "/api/v1/isabella/ml/predict");
  assert.equal(executorForJob("UNKNOWN"), null);
});

test("worker dispatches only the claimed payload and uses executor-specific credentials", async () => {
  const config = validateWorkerConfig(env());
  const calls = [];
  const request = async (url, token, body) => { calls.push({ url, token, body }); return { accepted: true }; };
  const result = await executeMLJob({ id: "job-1", lease_token: "lease", lease_owner: config.workerId, job_type: "TRAIN", payload: { datasetId: "dataset-1" } }, config, request);
  assert.deepEqual(result, { accepted: true });
  assert.equal(calls[0].token, "t".repeat(40));
  assert.deepEqual(calls[0].body, { datasetId: "dataset-1" });
});

test("worker completes or safely fails a lease without logging payloads", async () => {
  const config = validateWorkerConfig(env());
  const job = { id: "job-1", lease_token: "lease-1", lease_owner: config.workerId, job_type: "INFERENCE", payload: { modelId: "m-1" } };
  const calls = [];
  const request = async (_url, _token, body) => {
    calls.push(body);
    if (body.action === "claim") return { job };
    if (body.action === "complete") return { status: "COMPLETED", jobId: job.id };
    return {};
  };
  const completed = await processOneMLJob(config, request);
  assert.equal(completed.state, "completed");
  assert.equal(calls.at(-1).action, "complete");

  const failedCalls = [];
  const failingRequest = async (_url, _token, body) => {
    failedCalls.push(body);
    if (body.action === "claim") return { job: { ...job, job_type: "INVALID" } };
    return {};
  };
  const failed = await processOneMLJob(config, failingRequest);
  assert.equal(failed.state, "failed");
  assert.equal(failed.errorCode, "ML_JOB_TYPE_UNSUPPORTED");
  assert.equal(failedCalls.at(-1).action, "fail");
});


test("worker rejects a lease claimed by a different worker identity", async () => {
  const config = validateWorkerConfig(env());
  await assert.rejects(() => executeMLJob({ id: "job-2", lease_token: "lease-2", lease_owner: "other-worker", job_type: "TRAIN", payload: {} }, config, async () => ({ ok: true })), /ML_JOB_CLAIM_INVALID/);
});


test("queue API separates producer and worker credentials and retains fencing checks", async () => {
  const route = await readFile(new URL("../app/api/v1/isabella/ml/jobs/route.ts", import.meta.url), "utf8");
  assert.match(route, /ISABELLA_ML_TRAIN_TOKEN/);
  assert.match(route, /ISABELLA_ML_WORKER_TOKEN/);
  assert.match(route, /FOR UPDATE SKIP LOCKED/);
  assert.match(route, /lease_token=\$3/);
  assert.match(route, /ML_JOB_LEASE_LOST/);
});

test("worker never sends fail when executor succeeded but completion acknowledgement is uncertain", async () => {
  const config = validateWorkerConfig(env());
  const job = { id: "job-1", lease_token: "lease-1", lease_owner: config.workerId, job_type: "INFERENCE", payload: { modelId: "m-1" } };
  const actions = [];
  const request = async (_url, _token, body) => {
    actions.push(body.action);
    if (body.action === "claim") return { job };
    if (body.action === "complete") throw new Error("network timeout");
    if (body.action === "fail") throw new Error("unexpected fail mutation");
    return { result: "ok" };
  };
  await assert.rejects(() => processOneMLJob(config, request), /ML_JOB_COMPLETION_UNCONFIRMED/);
  assert.deepEqual(actions, ["claim", undefined, "complete"]);
  assert.equal(actions.includes("fail"), false);
});

test("worker retries transient queue errors with sanitized logs and exits on abort", async () => {
  const controller = new AbortController();
  const logs = [];
  const waits = [];
  let calls = 0;
  const request = async () => {
    calls += 1;
    throw new Error("socket timeout secret-token-never-log");
  };
  const result = await runWorker(env(), {
    signal: controller.signal,
    request,
    write: (line) => logs.push(line),
    sleepFn: async (ms) => { waits.push(ms); controller.abort(); },
  });
  assert.deepEqual(result, { state: "stopped" });
  assert.equal(calls, 1);
  assert.equal(waits.length, 1);
  assert.match(logs[0], /"state":"retrying"/);
  assert.equal(logs.join("\\n").includes("secret-token-never-log"), false);
});

test("worker treats a mismatched completion acknowledgement as unconfirmed without sending fail", async () => {
  const config = validateWorkerConfig(env());
  const job = { id: "job-3", lease_token: "lease-3", lease_owner: config.workerId, job_type: "INFERENCE", payload: { modelId: "m-3" } };
  const actions = [];
  const request = async (_url, _token, body) => {
    actions.push(body.action ?? "execute");
    if (body.action === "claim") return { job };
    if (body.action === "complete") return { status: "COMPLETED", jobId: "different-job" };
    if (body.action === "fail") throw new Error("must not mutate failed after uncertain completion");
    return { output: "ok" };
  };
  await assert.rejects(() => processOneMLJob(config, request), /ML_JOB_COMPLETION_UNCONFIRMED/);
  assert.deepEqual(actions, ["claim", "execute", "complete"]);
});
