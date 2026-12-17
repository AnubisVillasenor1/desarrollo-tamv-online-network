#!/usr/bin/env node
import {
  createHash,
  createPrivateKey,
  randomBytes,
  sign as signMessage,
} from "node:crypto";
import { readFileSync } from "node:fs";
import os from "node:os";

const PROFILE = "tamv-hepta-operational-v2";
const TASKS = ["runtime.health", "federation.echo", "knowledge.lookup", "isabella.inference"];
const CONTROL_PATHS = {
  heartbeat: "/api/v1/federation/nodes/heartbeat",
  claim: "/api/v1/federation/jobs/claim",
};

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error("CONFIG_REQUIRED_" + name);
  return value;
}

function validFederation(value) {
  return ["F1", "F2", "F3", "F4", "F5", "F6", "F7"].includes(value);
}

function resolveAllowedUrl(value, name) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("CONFIG_URL_INVALID_" + name);
  }
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) ||
      url.username || url.password || url.hash) {
    throw new Error("CONFIG_URL_MUST_BE_HTTPS_" + name);
  }
  return url;
}

const controlPlane = resolveAllowedUrl(required("TAMV_CONTROL_PLANE_URL"), "TAMV_CONTROL_PLANE_URL");
const nodeId = required("TAMV_NODE_ID");
const federationCode = required("TAMV_FEDERATION_CODE");
if (!validFederation(federationCode)) throw new Error("CONFIG_FEDERATION_CODE_INVALID");
const privateKeyPath = required("TAMV_NODE_PRIVATE_KEY_FILE");
const privateKey = createPrivateKey(readFileSync(privateKeyPath));
if (privateKey.asymmetricKeyType !== "ed25519") throw new Error("NODE_PRIVATE_KEY_MUST_BE_ED25519");

const pollIntervalMs = Math.max(1_000, Math.min(30_000, Number(process.env.TAMV_FEDERATION_POLL_INTERVAL_MS ?? 4_000)));
const executorTimeoutMs = Math.max(5_000, Math.min(120_000, Number(process.env.TAMV_FEDERATION_EXECUTOR_TIMEOUT_MS ?? 45_000)));
const agentVersion = "1.0.0";

function supportedTasks() {
  const result = ["runtime.health", "federation.echo"];
  if (process.env.TAMV_KNOWLEDGE_EXECUTOR_URL && process.env.TAMV_KNOWLEDGE_EXECUTOR_TOKEN) {
    result.push("knowledge.lookup");
  }
  if (process.env.TAMV_ISABELLA_EXECUTOR_URL && process.env.TAMV_ISABELLA_EXECUTOR_TOKEN) {
    result.push("isabella.inference");
  }
  return result;
}

function requestBytes(method, path, timestamp, nonce, bodyHash) {
  return Buffer.from([
    "TAMV:FEDERATION-NODE:REQUEST:V1",
    method.toUpperCase(),
    path,
    timestamp,
    nonce,
    nodeId,
    bodyHash,
  ].join("\n"), "utf8");
}

async function signedRequest(path, payload) {
  const target = new URL(path, controlPlane);
  if (target.origin !== controlPlane.origin) throw new Error("CONTROL_PLANE_ORIGIN_CHANGED");
  const body = JSON.stringify(payload);
  const timestamp = String(Date.now());
  const nonce = randomBytes(24).toString("base64url");
  const bodyHash = createHash("sha256").update(body, "utf8").digest("hex");
  const signature = signMessage(
    null,
    requestBytes("POST", target.pathname, timestamp, nonce, bodyHash),
    privateKey,
  ).toString("base64url");

  const response = await fetch(target, {
    method: "POST",
    redirect: "error",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
      "x-tamv-node-id": nodeId,
      "x-tamv-timestamp": timestamp,
      "x-tamv-nonce": nonce,
      "x-tamv-signature": signature,
    },
    body,
    signal: AbortSignal.timeout(15_000),
  });
  const responseText = await response.text();
  if (Buffer.byteLength(responseText, "utf8") > 64 * 1024) throw new Error("CONTROL_PLANE_RESPONSE_TOO_LARGE");
  let data;
  try {
    data = JSON.parse(responseText);
  } catch {
    throw new Error("CONTROL_PLANE_RESPONSE_INVALID_JSON");
  }
  if (!response.ok) {
    const code = typeof data?.code === "string" ? data.code : "HTTP_" + response.status;
    const error = new Error("CONTROL_PLANE_" + code);
    error.code = code;
    error.status = response.status;
    throw error;
  }
  return data?.data ?? data;
}

function canonicalHash(value) {
  const stable = (input) => {
    if (Array.isArray(input)) return input.map(stable);
    if (input && typeof input === "object") {
      return Object.fromEntries(Object.keys(input).sort().map((key) => [key, stable(input[key])]));
    }
    return input;
  };
  return createHash("sha256").update(JSON.stringify(stable(value)), "utf8").digest("hex");
}

function validateExecutorUrl(raw, label) {
  if (!raw) throw new Error(label + "_NOT_CONFIGURED");
  return resolveAllowedUrl(raw, label);
}

async function callExecutor(rawUrl, token, label, payload) {
  const url = validateExecutorUrl(rawUrl, label);
  if (!token || token.length < 32) throw new Error(label + "_TOKEN_NOT_CONFIGURED");
  const response = await fetch(url, {
    method: "POST",
    redirect: "error",
    headers: {
      authorization: "Bearer " + token,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(executorTimeoutMs),
  });
  const text = await response.text();
  if (Buffer.byteLength(text, "utf8") > 32 * 1024) throw new Error(label + "_RESPONSE_TOO_LARGE");
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(label + "_RESPONSE_INVALID_JSON");
  }
  if (!response.ok) throw new Error(label + "_HTTP_" + response.status);
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error(label + "_RESPONSE_SCHEMA_INVALID");
  return data;
}

async function execute(job) {
  const payload = job.payload && typeof job.payload === "object" ? job.payload : {};
  switch (job.taskType) {
    case "runtime.health":
      return {
        status: "healthy",
        profile: PROFILE,
        nodeId,
        federationCode,
        agentVersion,
        nodeVersion: process.version,
        platform: process.platform,
        architecture: process.arch,
        uptimeSeconds: Math.floor(os.uptime()),
        processUptimeSeconds: Math.floor(process.uptime()),
        memoryBytes: process.memoryUsage(),
        checkedAt: new Date().toISOString(),
      };
    case "federation.echo":
      return {
        accepted: true,
        federationCode,
        nodeId,
        message: typeof payload.message === "string" ? payload.message.slice(0, 2_000) : null,
        payloadSha256: canonicalHash(payload),
        completedAt: new Date().toISOString(),
      };
    case "knowledge.lookup":
      return callExecutor(
        process.env.TAMV_KNOWLEDGE_EXECUTOR_URL,
        process.env.TAMV_KNOWLEDGE_EXECUTOR_TOKEN,
        "TAMV_KNOWLEDGE_EXECUTOR",
        payload,
      );
    case "isabella.inference":
      return callExecutor(
        process.env.TAMV_ISABELLA_EXECUTOR_URL,
        process.env.TAMV_ISABELLA_EXECUTOR_TOKEN,
        "TAMV_ISABELLA_EXECUTOR",
        payload,
      );
    default:
      throw new Error("TASK_NOT_SUPPORTED");
  }
}

function errorCode(error) {
  if (error && typeof error.code === "string" && /^[A-Z0-9._:-]{1,128}$/.test(error.code)) return error.code;
  const message = error instanceof Error ? error.message : "";
  if (/^[A-Z0-9._:-]{1,128}$/.test(message)) return message;
  return "NODE_TASK_EXECUTION_FAILED";
}

async function runJob(job) {
  try {
    const result = await execute(job);
    await signedRequest("/api/v1/federation/jobs/" + encodeURIComponent(job.jobId) + "/complete", {
      leaseToken: job.leaseToken,
      succeeded: true,
      result,
    });
  } catch (error) {
    await signedRequest("/api/v1/federation/jobs/" + encodeURIComponent(job.jobId) + "/complete", {
      leaseToken: job.leaseToken,
      succeeded: false,
      errorCode: errorCode(error),
    });
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const tasks = supportedTasks();
  let nextHeartbeat = 0;
  let backoffMs = 2_000;
  process.stdout.write("TAMV federation node online: " + nodeId + " / " + federationCode + "\n");
  while (true) {
    try {
      if (Date.now() >= nextHeartbeat) {
        await signedRequest(CONTROL_PATHS.heartbeat, {
          agentVersion,
          supportedTasks: tasks,
          capabilities: {
            platform: process.platform,
            architecture: process.arch,
            nodeVersion: process.version,
          },
        });
        nextHeartbeat = Date.now() + 30_000;
      }
      const claim = await signedRequest(CONTROL_PATHS.claim, {
        limit: 1,
        supportedTasks: tasks,
      });
      const job = claim ?? null;
      if (job) {
        await runJob(job);
        backoffMs = 2_000;
        continue;
      }
      await sleep(pollIntervalMs);
    } catch (error) {
      const code = errorCode(error);
      process.stderr.write("TAMV federation node transport error: " + code + "\n");
      await sleep(backoffMs);
      backoffMs = Math.min(60_000, Math.round(backoffMs * 1.8));
    }
  }
}

main().catch((error) => {
  process.stderr.write("TAMV federation node startup failed: " + errorCode(error) + "\n");
  process.exit(1);
});
