import { validateVapidConfig } from "../push/vapid-gate.ts";

export type ConfigCheck = { name: string; ready: boolean; detail: string };
export type ProductionConfigReport = { ready: boolean; checks: ConfigCheck[] };

function validCanonicalBase64Bytes(value: string | undefined, expectedBytes: number): boolean {
  if (!value || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) return false;
  try {
    const decoded = Buffer.from(value, "base64");
    return decoded.length === expectedBytes && decoded.toString("base64") === value;
  } catch {
    return false;
  }
}

/** Checks presence/shape only. Never returns or logs secret values. */
export function inspectProductionConfig(env: NodeJS.ProcessEnv = process.env): ProductionConfigReport {
  const seedReady = validCanonicalBase64Bytes(env.TOIP_LOG_SEED_B64, 32);
  const vapid = validateVapidConfig({
    publicKey: env.TAMV_VAPID_PUBLIC_KEY,
    privateKey: env.TAMV_VAPID_PRIVATE_KEY,
    subject: env.TAMV_VAPID_SUBJECT,
  });
  const checks: ConfigCheck[] = [
    {
      name: "TOIP_LOG_SEED_B64",
      ready: seedReady,
      detail: seedReady ? "present; canonical base64 for 32 bytes" : "missing or invalid; expected canonical base64 encoding of exactly 32 random bytes",
    },
    {
      name: "TAMV_VAPID_PUBLIC_KEY",
      ready: !vapid.blockedBy.some((issue) => issue.startsWith("TAMV_VAPID_PUBLIC_KEY:")),
      detail: vapid.blockedBy.find((issue) => issue.startsWith("TAMV_VAPID_PUBLIC_KEY:")) ?? "shape valid",
    },
    {
      name: "TAMV_VAPID_PRIVATE_KEY",
      ready: !vapid.blockedBy.some((issue) => issue.startsWith("TAMV_VAPID_PRIVATE_KEY:")),
      detail: vapid.blockedBy.find((issue) => issue.startsWith("TAMV_VAPID_PRIVATE_KEY:")) ?? "shape valid",
    },
    {
      name: "TAMV_VAPID_SUBJECT",
      ready: !vapid.blockedBy.some((issue) => issue.startsWith("TAMV_VAPID_SUBJECT:")),
      detail: vapid.blockedBy.find((issue) => issue.startsWith("TAMV_VAPID_SUBJECT:")) ?? "shape valid",
    },
  ];
  return { ready: checks.every((check) => check.ready), checks };
}
