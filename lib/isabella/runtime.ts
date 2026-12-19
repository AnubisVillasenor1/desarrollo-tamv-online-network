// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
import type { KeyObject } from "node:crypto";
import { importPrivateKeyB64, importPublicKeyB64, keyIdOf, type SpdxAibomDocument } from "./aibom-generator.ts";
import type { FederationId } from "./failure-flow-map.ts";
import type { Grant, Operation } from "./policy-evaluator.ts";
import { GrantsSchema, OperationSchema } from "./schemas.ts";

export const FEDERATIONS: readonly FederationId[] = ["F1", "F2", "F3", "F4", "F5", "F6", "F7"];

export interface RuntimeConfig {
  readonly federatedExecution: boolean;
  readonly audience: string;
  readonly aibomTrusted: ReadonlyMap<string, KeyObject>;
  readonly aibomSigner: KeyObject | null;
  readonly actorTrusted: ReadonlyMap<string, KeyObject>;
  readonly msrSigner: KeyObject;
  readonly nodeKeys: ReadonlyMap<FederationId, KeyObject>;
  readonly grants: readonly Grant[];
  readonly prohibited: readonly Operation[];
}

function need(env: NodeJS.ProcessEnv, ...names: string[]): string {
  for (const n of names) {
    const v = env[n];
    if (v && v.length > 0) return v;
  }
  throw new Error(`Variable de entorno requerida ausente: ${names.join(" | ")}`);
}

function parseProhibited(raw: string): Operation[] {
  const out: Operation[] = [];
  for (const token of raw.split(",")) {
    const value = token.trim();
    if (value.length === 0) continue;
    const parsed = OperationSchema.safeParse(value);
    if (!parsed.success) throw new Error(`Operación prohibida inválida: ${value}`);
    out.push(parsed.data);
  }
  return out;
}

export function loadRuntimeConfig(env: NodeJS.ProcessEnv = process.env): RuntimeConfig {
  const aibomPub = importPublicKeyB64(need(env, "ISABELLA_AIBOM_PUBLIC_KEY_B64"));
  const aibomPrivRaw = env["ISABELLA_AIBOM_PRIVATE_KEY_B64"];
  const passPub = importPublicKeyB64(need(env, "TAMV_PASS_PUBLIC_KEY_B64"));
  const nodeKeys = new Map<FederationId, KeyObject>();
  const actorTrusted = new Map<string, KeyObject>([[keyIdOf(passPub), passPub]]);
  for (const f of FEDERATIONS) {
    const pub = importPublicKeyB64(need(env, `TAMV_${f}_NODE_PUBLIC_KEY_B64`));
    nodeKeys.set(f, pub);
    actorTrusted.set(keyIdOf(pub), pub);
  }
  const grantsRaw = env["ISABELLA_GRANTS_JSON"] ?? "[]";
  const prohibitedRaw = env["ISABELLA_PROHIBITED_OPERATIONS"] ?? "";
  let grantsJson: unknown;
  try {
    grantsJson = JSON.parse(grantsRaw);
  } catch {
    throw new Error("ISABELLA_GRANTS_JSON no es JSON válido");
  }
  const grants = GrantsSchema.parse(grantsJson) as Grant[];
  return {
    federatedExecution: env["TAMV_ISABELLA_FEDERATED_EXECUTION"] === "true",
    audience: env["ISABELLA_AUDIENCE"] ?? "isabella-api",
    aibomTrusted: new Map([[keyIdOf(aibomPub), aibomPub]]),
    aibomSigner: aibomPrivRaw ? importPrivateKeyB64(aibomPrivRaw) : null,
    actorTrusted,
    // gitleaks:allow — this is an environment-variable NAME, not a credential value.
    msrSigner: importPrivateKeyB64(need(env, "MSR_V2_SIGNING_PRIVATE_KEY_B64", "MSR_V2_SIGNING_PRIVATE_KEY")),
    nodeKeys,
    grants,
    prohibited: parseProhibited(prohibitedRaw),
  };
}

let cached: RuntimeConfig | null = null;
export function getRuntimeConfig(): RuntimeConfig | null {
  if (cached) return cached;
  try {
    cached = loadRuntimeConfig();
    return cached;
  } catch {
    return null;
  }
}

export function extractSvpDigest(document: SpdxAibomDocument): string | null {
  const graph = document["@graph"];
  if (!Array.isArray(graph)) return null;
  for (const node of graph) {
    if (typeof node !== "object" || node === null || Array.isArray(node) || node["type"] !== "ai_AIPackage") continue;
    const c = node["comment"];
    if (typeof c !== "string") continue;
    const matches = c
      .split(" | ")
      .map((segment) => /^svp=([0-9a-f]{64})$/u.exec(segment))
      .filter((m): m is RegExpExecArray => m !== null);
    if (matches.length === 1 && matches[0]?.[1]) return matches[0][1];
  }
  return null;
}
