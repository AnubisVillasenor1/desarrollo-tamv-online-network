/**
 * Bus de eventos federativos compatible con Kafka (Confluent REST Proxy v2).
 *
 * - La cola durable es el ledger append-only de eventos (`FederationEventRow`).
 * - El publicador usa la API REST oficial de Kafka (Confluent REST Proxy),
 *   autenticada con API key/secret cuando existe, y falla cerrado si falta
 *   configuración: devuelve `configured:false` sin simular entrega.
 * - Cada mensaje lleva clave estable (`profileId:federationCode`) y sobre
 *   versionado con el digest del evento para deduplicación aguas abajo.
 * - Un fallo permanente se enruta a la cola de descarte (`*.dlq`) y se reporta
 *   para reintento manual; nunca se marca publicado sin offset confirmado.
 */
import { canonicalJson, sha256Hex } from "../msr/v2/canonical.ts";
import type { FederationEventRow } from "./event-ledger.ts";

export const KAFKA_ENVELOPE_SCHEMA = "tamv.kafka.federation-envelope/v1" as const;

export interface KafkaBridgeConfig {
  restUrl: string;
  apiKey?: string;
  apiSecret?: string;
  topicPrefix?: string;
}

export function readKafkaConfig(env: Readonly<Record<string, string | undefined>>): KafkaBridgeConfig | null {
  const restUrl = env.KAFKA_REST_URL?.trim();
  if (!restUrl) return null;
  let parsed: URL;
  try { parsed = new URL(restUrl); } catch { return null; }
  if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && ["localhost", "127.0.0.1"].includes(parsed.hostname))) {
    return null;
  }
  if (!restUrl.startsWith("https://") && env.NODE_ENV === "production") return null;
  return {
    restUrl: restUrl.replace(/\/+$/, ""),
    apiKey: env.KAFKA_API_KEY?.trim() || undefined,
    apiSecret: env.KAFKA_API_SECRET?.trim() || undefined,
    topicPrefix: env.KAFKA_TOPIC_PREFIX?.trim() || "tamv.federation",
  };
}

export function federationTopic(prefix: string, federationCode: string): string {
  const safe = federationCode.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `${prefix}.${safe}.events`.toLowerCase();
}

export interface KafkaEnvelope {
  schema: typeof KAFKA_ENVELOPE_SCHEMA;
  topic: string;
  key: string;
  event: FederationEventRow;
  envelopeSha256: string;
}

export function buildKafkaEnvelope(input: {
  profileId: string;
  federationCode: string;
  topic: string;
  event: FederationEventRow;
}): KafkaEnvelope {
  const body = {
    schema: KAFKA_ENVELOPE_SCHEMA,
    topic: input.topic,
    key: `${input.profileId}:${input.federationCode}:${input.event.event_id}`,
    event: input.event,
  };
  return { ...body, envelopeSha256: sha256Hex(canonicalJson(body)) };
}

export type KafkaFetch = (url: string, init: { method: string; headers: Record<string, string>; body: string }) =>
  Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

export interface PublishResult {
  published: Array<{ eventId: string; topic: string; offset?: unknown }>;
  failed: Array<{ eventId: string; reason: string; permanent: boolean }>;
  configured: boolean;
}

export async function publishEnvelope(
  config: KafkaBridgeConfig,
  envelope: KafkaEnvelope,
  fetchFn: KafkaFetch,
): Promise<{ ok: true; offset?: unknown } | { ok: false; reason: string; permanent: boolean }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/vnd.kafka.json.v2+json",
    Accept: "application/vnd.kafka.v2+json",
    "Idempotency-Key": envelope.envelopeSha256,
  };
  if (config.apiKey && config.apiSecret) {
    headers.Authorization = `Basic ${Buffer.from(`${config.apiKey}:${config.apiSecret}`).toString("base64")}`;
  }
  let response: Awaited<ReturnType<KafkaFetch>>;
  try {
    response = await fetchFn(`${config.restUrl}/topics/${encodeURIComponent(envelope.topic)}/records`, {
      method: "POST",
      headers,
      body: JSON.stringify({ records: [{ key: envelope.key, value: envelope }] }),
    });
  } catch {
    return { ok: false, reason: "KAFKA_UNREACHABLE", permanent: false };
  }
  const text = await response.text().catch(() => "");
  if (!response.ok) {
    const permanent = response.status >= 400 && response.status < 500 && response.status !== 408 && response.status !== 429;
    return { ok: false, reason: `KAFKA_HTTP_${response.status}:${text.slice(0, 200)}`, permanent };
  }
  if (!text.includes("offsets")) return { ok: false, reason: "KAFKA_WITHOUT_OFFSET_CONFIRMATION", permanent: false };
  try {
    const parsed = JSON.parse(text) as { offsets?: Array<{ offset?: unknown }> };
    return { ok: true, offset: parsed.offsets?.[0]?.offset };
  } catch {
    return { ok: false, reason: "KAFKA_INVALID_RESPONSE", permanent: false };
  }
}

export async function publishFederationEvents(input: {
  env: Readonly<Record<string, string | undefined>>;
  profileId: string;
  federationCode: string;
  events: readonly FederationEventRow[];
  fetchFn?: KafkaFetch;
  dlqTopic?: string;
}): Promise<PublishResult> {
  const config = readKafkaConfig(input.env);
  if (!config) {
    return {
      configured: false,
      published: [],
      failed: input.events.map((event) => ({ eventId: event.event_id, reason: "KAFKA_NOT_CONFIGURED", permanent: false })),
    };
  }
  const fetchFn = input.fetchFn ?? ((url, init) => globalThis.fetch(url, init) as never);
  const topic = federationTopic(config.topicPrefix!, input.federationCode);
  const dlqTopic = input.dlqTopic ?? `${config.topicPrefix}.dlq`;
  const result: PublishResult = { configured: true, published: [], failed: [] };

  for (const event of input.events) {
    const envelope = buildKafkaEnvelope({ profileId: input.profileId, federationCode: input.federationCode, topic, event });
    const outcome = await publishEnvelope(config, envelope, fetchFn);
    if (outcome.ok) {
      result.published.push({ eventId: event.event_id, topic, offset: outcome.offset });
      continue;
    }
    if (outcome.permanent) {
      const dlqEnvelope = buildKafkaEnvelope({ profileId: input.profileId, federationCode: input.federationCode, topic: dlqTopic, event });
      await publishEnvelope(config, dlqEnvelope, fetchFn).catch(() => null);
    }
    result.failed.push({ eventId: event.event_id, reason: outcome.reason, permanent: outcome.permanent });
  }
  return result;
}

export function kafkaBridgeStatus(env: Readonly<Record<string, string | undefined>>) {
  const config = readKafkaConfig(env);
  return {
    configured: !!config,
    mode: "confluent-rest-proxy-v2",
    topicPrefix: config?.topicPrefix ?? null,
    authenticated: !!(config?.apiKey && config?.apiSecret),
    missing: config ? [] : ["KAFKA_REST_URL"],
    note: "Sin KAFKA_REST_URL el bus falla cerrado; la cola durable sigue siendo el ledger federativo.",
  };
}
