/**
 * TAMV Agent Session Continuity — núcleo determinista.
 *
 * Este módulo adopta las ideas útiles del Agent Host Protocol (AHP) sin
 * declararse compatible con él: la sesión pertenece al host, no al cliente; los
 * clientes envían acciones ordenadas; el host es la autoridad del estado; la
 * reconexión reanuda desde un cursor; y cada acción queda encadenada a la
 * intención original.
 *
 * Invariantes:
 *  - La intención (objetivo, criterios de aceptación y restricciones) es
 *    inmutable y su digest se fija al crear la sesión.
 *  - Cada acción incluye la versión esperada; el host rechaza escrituras
 *    perdidas en lugar de sobrescribirlas.
 *  - Cada evento incluye el digest de su payload, el digest del evento
 *    anterior y el digest de la intención. La cadena es verificable sin red.
 *  - Los canales se identifican por URI `tamv://agent-session/<id>/<canal>`.
 *    `root`, `session` y `chat` son obligatorios; `terminal`, `mcp` y
 *    `telemetry` son opcionales.
 *  - No hay red, persistencia, firma criptográfica ni ejecución de herramientas
 *    en este módulo. La persistencia y autenticación viven en la ruta HTTP.
 *
 * Límites honestos: esto no es una implementación completa de AHP, no prueba
 * interoperabilidad con VS Code/GitHub y no sustituye un recibo MSR firmado.
 */
import { canonicalJson, sha256Hex } from "../msr/v2/canonical.ts";

export const AGENT_SESSION_SCHEMA = "tamv-agent-session/v1" as const;
export const AGENT_SESSION_DOMAIN = "TAMV-AGENT-SESSION-V1" as const;
export const AGENT_SESSION_INTENT_PURPOSE = "AGENT_SESSION_INTENT" as const;
export const AGENT_SESSION_ACTION_PURPOSE = "AGENT_SESSION_ACTION_PAYLOAD" as const;
export const AGENT_SESSION_EVENT_PURPOSE = "AGENT_SESSION_EVENT" as const;
export const AGENT_SESSION_STATE_PURPOSE = "AGENT_SESSION_STATE" as const;

export const REQUIRED_AGENT_SESSION_CHANNELS = ["root", "session", "chat"] as const;
export const OPTIONAL_AGENT_SESSION_CHANNELS = ["terminal", "mcp", "telemetry"] as const;
export const AGENT_SESSION_CHANNELS = [
  ...REQUIRED_AGENT_SESSION_CHANNELS,
  ...OPTIONAL_AGENT_SESSION_CHANNELS,
] as const;

export const MAX_AGENT_SESSION_OBJECTIVE_LENGTH = 2_000;
export const MAX_AGENT_SESSION_CRITERIA = 20;
export const MAX_AGENT_SESSION_CRITERION_LENGTH = 500;
export const MAX_AGENT_SESSION_CONSTRAINTS = 20;
export const MAX_AGENT_SESSION_ACTION_PAYLOAD_BYTES = 64 * 1024;
export const MAX_AGENT_SESSION_EVENTS = 10_000;
export const MAX_AGENT_SESSION_RESUME_EVENTS = 200;
export const MAX_AGENT_SESSION_CHAT_MESSAGES = 100;
export const MAX_AGENT_SESSION_TERMINAL_ENTRIES = 200;
export const MAX_AGENT_SESSION_MCP_CALLS = 200;
export const MAX_AGENT_SESSION_TELEMETRY_SPANS = 200;

export type AgentSessionChannel = (typeof AGENT_SESSION_CHANNELS)[number];
export type AgentSessionStatus = "active" | "closed";

export interface AgentSessionIntent {
  objective: string;
  acceptance_criteria: string[];
  constraints: string[];
}

export interface AgentSessionChatEntry {
  role: "user" | "assistant" | "system";
  text: string;
  at: string;
  sequence: number;
}

export interface AgentSessionTerminalEntry {
  stream: "stdout" | "stderr";
  text: string;
  at: string;
  sequence: number;
}

export interface AgentSessionMcpCall {
  tool: string;
  status: "requested" | "succeeded" | "failed";
  at: string;
  sequence: number;
}

export interface AgentSessionTelemetrySpan {
  name: string;
  status: "ok" | "error";
  duration_ms: number | null;
  at: string;
  sequence: number;
}

export interface AgentSessionState {
  root: {
    objective: string;
    intent_digest: string;
    confirmed: boolean;
  };
  session: {
    checkpoints: number;
    last_checkpoint: string | null;
  };
  chat: {
    messages: AgentSessionChatEntry[];
  };
  terminal: {
    entries: AgentSessionTerminalEntry[];
  };
  mcp: {
    calls: AgentSessionMcpCall[];
  };
  telemetry: {
    spans: AgentSessionTelemetrySpan[];
  };
}

export interface AgentSessionRecord {
  id: string;
  owner_id: string;
  status: AgentSessionStatus;
  intent: AgentSessionIntent;
  intent_digest: string;
  channels: string[];
  state: AgentSessionState;
  version: number;
  head_digest: string | null;
  created_at: string;
  updated_at: string;
}

export interface AgentSessionActionInput {
  action_id: string;
  expected_version: number;
  channel: AgentSessionChannel;
  type: string;
  payload: Record<string, unknown>;
  payload_digest: string;
  client_id: string;
  device_id: string | null;
}

export interface AgentSessionEvent {
  sequence: number;
  action_id: string;
  channel: AgentSessionChannel;
  channel_uri: string;
  type: string;
  payload: Record<string, unknown>;
  payload_digest: string;
  actor_id: string;
  client_id: string;
  device_id: string | null;
  previous_event_digest: string | null;
  event_digest: string;
  created_at: string;
}

export interface AgentSessionView {
  session_id: string;
  status: AgentSessionStatus;
  intent: AgentSessionIntent;
  intent_digest: string;
  channels: string[];
  state: AgentSessionState;
  version: number;
  head_digest: string | null;
  session_digest: string;
  created_at: string;
  updated_at: string;
}

export type AgentSessionErrorCode =
  | "INTENT_INVALID"
  | "CHANNELS_INVALID"
  | "CHANNEL_URI_INVALID"
  | "CHANNEL_NOT_AVAILABLE"
  | "SESSION_NOT_FOUND"
  | "SESSION_NOT_ACTIVE"
  | "ACTION_INVALID"
  | "ACTION_ID_REUSED"
  | "VERSION_CONFLICT"
  | "EVENT_LIMIT"
  | "STATE_INVALID"
  | "UNSAFE_OBJECT_KEY";

export class AgentSessionError extends Error {
  readonly code: AgentSessionErrorCode;
  readonly status: number;

  constructor(code: AgentSessionErrorCode, message: string, status = 400) {
    super(message);
    this.name = "AgentSessionError";
    this.code = code;
    this.status = status;
  }
}

const SESSION_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/u;
const ACTION_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/u;
const CLIENT_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/u;
const TOOL_ID = /^[a-z][a-z0-9._:-]{0,79}$/u;
const CHANNEL_URI = /^tamv:\/\/agent-session\/([A-Za-z0-9][A-Za-z0-9._:-]{0,127})\/(root|session|chat|terminal|mcp|telemetry)$/u;

const ACTION_TYPES: Record<AgentSessionChannel, readonly string[]> = {
  root: ["root.intent.confirm"],
  session: ["session.checkpoint"],
  chat: ["chat.message.append"],
  terminal: ["terminal.output.append"],
  mcp: ["mcp.tool.call"],
  telemetry: ["telemetry.span.record"],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasPrototypeMutationKey(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some(hasPrototypeMutationKey);
  return Object.entries(value as Record<string, unknown>).some(
    ([key, child]) => key === "__proto__" || key === "constructor" || key === "prototype" || hasPrototypeMutationKey(child),
  );
}

function assertOnlyKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
  field: string,
  code: AgentSessionErrorCode = "ACTION_INVALID",
): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      throw new AgentSessionError(code, `${field} contiene un campo no admitido: ${key}.`);
    }
  }
}

function requiredString(
  value: unknown,
  field: string,
  min: number,
  max: number,
  code: AgentSessionErrorCode = "ACTION_INVALID",
): string {
  if (typeof value !== "string") {
    throw new AgentSessionError(code, `${field} debe ser texto.`);
  }
  const normalized = value.trim();
  if (normalized.length < min || normalized.length > max) {
    throw new AgentSessionError(code, `${field} debe tener entre ${min} y ${max} caracteres.`);
  }
  return normalized;
}

function optionalString(value: unknown, field: string, max: number): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    throw new AgentSessionError("ACTION_INVALID", `${field} debe ser texto.`);
  }
  const normalized = value.trim();
  if (normalized.length === 0) return null;
  if (normalized.length > max) {
    throw new AgentSessionError("ACTION_INVALID", `${field} supera ${max} caracteres.`);
  }
  return normalized;
}

function digest(purpose: string, value: unknown): string {
  return `sha256:${sha256Hex(canonicalJson({
    domain: AGENT_SESSION_DOMAIN,
    purpose,
    schema: AGENT_SESSION_SCHEMA,
    value,
  }))}`;
}

export function validateAgentSessionIntent(value: unknown): AgentSessionIntent {
  if (!isRecord(value)) {
    throw new AgentSessionError("INTENT_INVALID", "intent debe ser un objeto.");
  }
  if (hasPrototypeMutationKey(value)) {
    throw new AgentSessionError("UNSAFE_OBJECT_KEY", "intent contiene una clave de objeto no admitida.");
  }
  assertOnlyKeys(value, ["objective", "acceptance_criteria", "constraints"], "intent", "INTENT_INVALID");
  const objective = requiredString(
    value.objective,
    "intent.objective",
    1,
    MAX_AGENT_SESSION_OBJECTIVE_LENGTH,
    "INTENT_INVALID",
  );
  const rawCriteria = value.acceptance_criteria;
  if (!Array.isArray(rawCriteria) || rawCriteria.length === 0 || rawCriteria.length > MAX_AGENT_SESSION_CRITERIA) {
    throw new AgentSessionError(
      "INTENT_INVALID",
      `intent.acceptance_criteria debe contener entre 1 y ${MAX_AGENT_SESSION_CRITERIA} entradas.`,
    );
  }
  const acceptanceCriteria = rawCriteria.map((criterion, index) =>
    requiredString(
      criterion,
      `intent.acceptance_criteria[${index}]`,
      1,
      MAX_AGENT_SESSION_CRITERION_LENGTH,
      "INTENT_INVALID",
    ),
  );
  const rawConstraints = value.constraints;
  let constraints: string[] = [];
  if (rawConstraints !== undefined) {
    if (!Array.isArray(rawConstraints) || rawConstraints.length > MAX_AGENT_SESSION_CONSTRAINTS) {
      throw new AgentSessionError(
        "INTENT_INVALID",
        `intent.constraints debe ser un arreglo de hasta ${MAX_AGENT_SESSION_CONSTRAINTS} entradas.`,
      );
    }
    constraints = rawConstraints.map((constraint, index) =>
      requiredString(
        constraint,
        `intent.constraints[${index}]`,
        1,
        MAX_AGENT_SESSION_CRITERION_LENGTH,
        "INTENT_INVALID",
      ),
    );
  }
  return { objective, acceptance_criteria: acceptanceCriteria, constraints };
}

export function agentSessionIntentDigest(intent: AgentSessionIntent): string {
  return digest(AGENT_SESSION_INTENT_PURPOSE, intent);
}

export function isValidAgentSessionId(value: unknown): value is string {
  return typeof value === "string" && SESSION_ID.test(value);
}

export function agentSessionChannelUri(sessionId: string, channel: AgentSessionChannel): string {
  if (!isValidAgentSessionId(sessionId)) {
    throw new AgentSessionError("CHANNEL_URI_INVALID", "session_id es inválido.");
  }
  return `tamv://agent-session/${sessionId}/${channel}`;
}

export function parseAgentSessionChannelUri(value: unknown): { session_id: string; channel: AgentSessionChannel } {
  if (typeof value !== "string") {
    throw new AgentSessionError("CHANNEL_URI_INVALID", "El canal debe ser una URI de texto.");
  }
  const match = CHANNEL_URI.exec(value);
  if (!match) {
    throw new AgentSessionError(
      "CHANNEL_URI_INVALID",
      "El canal debe usar tamv://agent-session/<session_id>/<canal> sin credenciales, query ni fragmento.",
    );
  }
  return { session_id: match[1], channel: match[2] as AgentSessionChannel };
}

export function createAgentSessionChannels(sessionId: string, requested?: unknown): string[] {
  if (requested !== undefined && !Array.isArray(requested)) {
    throw new AgentSessionError("CHANNELS_INVALID", "channels debe ser un arreglo de nombres o URIs de canal.");
  }
  const selected = new Set<AgentSessionChannel>(REQUIRED_AGENT_SESSION_CHANNELS);
  for (const [index, raw] of (requested ?? []).entries()) {
    if (typeof raw !== "string") {
      throw new AgentSessionError("CHANNELS_INVALID", `channels[${index}] debe ser texto.`);
    }
    const candidate = raw.trim();
    if ((AGENT_SESSION_CHANNELS as readonly string[]).includes(candidate)) {
      selected.add(candidate as AgentSessionChannel);
      continue;
    }
    const parsed = parseAgentSessionChannelUri(candidate);
    if (parsed.session_id !== sessionId) {
      throw new AgentSessionError("CHANNELS_INVALID", `channels[${index}] pertenece a otra sesión.`);
    }
    selected.add(parsed.channel);
  }
  return AGENT_SESSION_CHANNELS
    .filter((channel) => selected.has(channel))
    .map((channel) => agentSessionChannelUri(sessionId, channel));
}

export function agentSessionChannelNames(channels: readonly string[]): AgentSessionChannel[] {
  return channels.map((channel) => parseAgentSessionChannelUri(channel).channel);
}

export function emptyAgentSessionState(intent: AgentSessionIntent, intentDigest: string): AgentSessionState {
  return {
    root: {
      objective: intent.objective,
      intent_digest: intentDigest,
      confirmed: false,
    },
    session: {
      checkpoints: 0,
      last_checkpoint: null,
    },
    chat: { messages: [] },
    terminal: { entries: [] },
    mcp: { calls: [] },
    telemetry: { spans: [] },
  };
}

function isAgentSessionState(value: unknown): value is AgentSessionState {
  if (!isRecord(value)) return false;
  const root = value.root;
  const session = value.session;
  const chat = value.chat;
  const terminal = value.terminal;
  const mcp = value.mcp;
  const telemetry = value.telemetry;
  return (
    isRecord(root) &&
    typeof root.objective === "string" &&
    typeof root.intent_digest === "string" &&
    typeof root.confirmed === "boolean" &&
    isRecord(session) &&
    typeof session.checkpoints === "number" &&
    (session.last_checkpoint === null || typeof session.last_checkpoint === "string") &&
    isRecord(chat) && Array.isArray(chat.messages) &&
    isRecord(terminal) && Array.isArray(terminal.entries) &&
    isRecord(mcp) && Array.isArray(mcp.calls) &&
    isRecord(telemetry) && Array.isArray(telemetry.spans)
  );
}

function requireState(value: unknown): AgentSessionState {
  if (!isAgentSessionState(value)) {
    throw new AgentSessionError("STATE_INVALID", "El estado de la sesión no tiene la forma esperada.", 500);
  }
  return value;
}

function normalizePayload(
  channel: AgentSessionChannel,
  type: string,
  payload: unknown,
  session: Pick<AgentSessionRecord, "intent_digest">,
): Record<string, unknown> {
  if (!isRecord(payload)) {
    throw new AgentSessionError("ACTION_INVALID", "payload debe ser un objeto.");
  }
  if (hasPrototypeMutationKey(payload)) {
    throw new AgentSessionError("UNSAFE_OBJECT_KEY", "payload contiene una clave de objeto no admitida.");
  }

  if (type === "root.intent.confirm") {
    assertOnlyKeys(payload, ["intent_digest"], "payload");
    const provided = optionalString(payload.intent_digest, "payload.intent_digest", 71);
    if (provided === null) {
      throw new AgentSessionError("ACTION_INVALID", "payload.intent_digest es obligatorio para confirmar la intención.");
    }
    if (provided !== session.intent_digest) {
      throw new AgentSessionError("ACTION_INVALID", "payload.intent_digest no coincide con la intención de la sesión.");
    }
    return { intent_digest: session.intent_digest };
  }

  if (type === "session.checkpoint") {
    assertOnlyKeys(payload, ["label", "summary"], "payload");
    const label = optionalString(payload.label, "payload.label", 200);
    const summary = optionalString(payload.summary, "payload.summary", 2_000);
    return {
      ...(label === null ? {} : { label }),
      ...(summary === null ? {} : { summary }),
    };
  }

  if (type === "chat.message.append") {
    assertOnlyKeys(payload, ["role", "text"], "payload");
    if (!["user", "assistant", "system"].includes(payload.role as string)) {
      throw new AgentSessionError("ACTION_INVALID", "payload.role debe ser user, assistant o system.");
    }
    return {
      role: payload.role as string,
      text: requiredString(payload.text, "payload.text", 1, 4_000),
    };
  }

  if (type === "terminal.output.append") {
    assertOnlyKeys(payload, ["stream", "text"], "payload");
    if (!["stdout", "stderr"].includes(payload.stream as string)) {
      throw new AgentSessionError("ACTION_INVALID", "payload.stream debe ser stdout o stderr.");
    }
    return {
      stream: payload.stream as string,
      text: requiredString(payload.text, "payload.text", 1, 4_000),
    };
  }

  if (type === "mcp.tool.call") {
    assertOnlyKeys(payload, ["tool", "status"], "payload");
    const tool = requiredString(payload.tool, "payload.tool", 1, 80);
    if (!TOOL_ID.test(tool)) {
      throw new AgentSessionError("ACTION_INVALID", "payload.tool no es un identificador válido.");
    }
    if (!["requested", "succeeded", "failed"].includes(payload.status as string)) {
      throw new AgentSessionError("ACTION_INVALID", "payload.status debe ser requested, succeeded o failed.");
    }
    return { tool, status: payload.status as string };
  }

  if (type === "telemetry.span.record") {
    assertOnlyKeys(payload, ["name", "status", "duration_ms"], "payload");
    const name = requiredString(payload.name, "payload.name", 1, 200);
    if (!["ok", "error"].includes(payload.status as string)) {
      throw new AgentSessionError("ACTION_INVALID", "payload.status debe ser ok o error.");
    }
    let duration: number | null = null;
    if (payload.duration_ms !== undefined && payload.duration_ms !== null) {
      if (!Number.isInteger(payload.duration_ms) || (payload.duration_ms as number) < 0 || (payload.duration_ms as number) > 86_400_000) {
        throw new AgentSessionError("ACTION_INVALID", "payload.duration_ms debe ser un entero entre 0 y 86400000.");
      }
      duration = payload.duration_ms as number;
    }
    return { name, status: payload.status as string, ...(duration === null ? {} : { duration_ms: duration }) };
  }

  throw new AgentSessionError("ACTION_INVALID", `El tipo ${type} no pertenece al canal ${channel}.`);
}

export function validateAgentSessionAction(
  value: unknown,
  session: Pick<AgentSessionRecord, "id" | "status" | "version" | "intent_digest" | "channels">,
): AgentSessionActionInput {
  if (!isRecord(value)) {
    throw new AgentSessionError("ACTION_INVALID", "La acción debe ser un objeto.");
  }
  if (hasPrototypeMutationKey(value)) {
    throw new AgentSessionError("UNSAFE_OBJECT_KEY", "La acción contiene una clave de objeto no admitida.");
  }
  assertOnlyKeys(value, ["action_id", "expected_version", "channel", "type", "payload", "client_id", "device_id"], "action");
  const actionId = requiredString(value.action_id, "action_id", 1, 128);
  if (!ACTION_ID.test(actionId)) {
    throw new AgentSessionError("ACTION_INVALID", "action_id no es un identificador válido.");
  }
  if (!Number.isInteger(value.expected_version) || (value.expected_version as number) < 0) {
    throw new AgentSessionError("ACTION_INVALID", "expected_version debe ser un entero no negativo.");
  }
  const channel = value.channel;
  if (typeof channel !== "string" || !(AGENT_SESSION_CHANNELS as readonly string[]).includes(channel)) {
    throw new AgentSessionError("ACTION_INVALID", "channel no es un canal admitido.");
  }
  const available = agentSessionChannelNames(session.channels);
  if (!available.includes(channel as AgentSessionChannel)) {
    throw new AgentSessionError("CHANNEL_NOT_AVAILABLE", `El canal ${channel} no está habilitado en esta sesión.`);
  }
  const type = requiredString(value.type, "type", 1, 128);
  if (!ACTION_TYPES[channel as AgentSessionChannel].includes(type)) {
    throw new AgentSessionError("ACTION_INVALID", `El tipo ${type} no pertenece al canal ${channel}.`);
  }
  const payload = normalizePayload(
    channel as AgentSessionChannel,
    type,
    value.payload,
    session,
  );
  let payloadDigest: string;
  try {
    const canonical = canonicalJson(payload);
    if (Buffer.byteLength(canonical, "utf8") > MAX_AGENT_SESSION_ACTION_PAYLOAD_BYTES) {
      throw new AgentSessionError("ACTION_INVALID", "payload supera el límite de 64 KiB.");
    }
    payloadDigest = digest(AGENT_SESSION_ACTION_PURPOSE, payload);
  } catch (error) {
    if (error instanceof AgentSessionError) throw error;
    throw new AgentSessionError("ACTION_INVALID", "payload no es serializable como JSON determinista.");
  }
  const clientId = requiredString(value.client_id, "client_id", 1, 128);
  if (!CLIENT_ID.test(clientId)) {
    throw new AgentSessionError("ACTION_INVALID", "client_id no es un identificador válido.");
  }
  const deviceId = optionalString(value.device_id, "device_id", 128);
  return {
    action_id: actionId,
    expected_version: value.expected_version as number,
    channel: channel as AgentSessionChannel,
    type,
    payload,
    payload_digest: payloadDigest,
    client_id: clientId,
    device_id: deviceId,
  };
}

export function computeAgentSessionEventDigest(
  event: Omit<AgentSessionEvent, "event_digest">,
  sessionId: string,
  intentDigest: string,
): string {
  return digest(AGENT_SESSION_EVENT_PURPOSE, {
    session_id: sessionId,
    intent_digest: intentDigest,
    sequence: event.sequence,
    action_id: event.action_id,
    channel_uri: event.channel_uri,
    type: event.type,
    payload_digest: event.payload_digest,
    actor_id: event.actor_id,
    client_id: event.client_id,
    device_id: event.device_id,
    previous_event_digest: event.previous_event_digest,
    created_at: event.created_at,
  });
}

export function reduceAgentSessionState(
  state: AgentSessionState,
  event: AgentSessionEvent,
): AgentSessionState {
  const current = requireState(state);
  const next: AgentSessionState = {
    root: { ...current.root },
    session: { ...current.session },
    chat: { messages: [...current.chat.messages] },
    terminal: { entries: [...current.terminal.entries] },
    mcp: { calls: [...current.mcp.calls] },
    telemetry: { spans: [...current.telemetry.spans] },
  };

  if (event.type === "root.intent.confirm") {
    if (event.payload.intent_digest !== current.root.intent_digest) {
      throw new AgentSessionError("ACTION_INVALID", "La confirmación no coincide con la intención de la sesión.");
    }
    next.root.confirmed = true;
    return next;
  }

  if (event.type === "session.checkpoint") {
    next.session.checkpoints += 1;
    next.session.last_checkpoint = event.event_digest;
    return next;
  }

  if (event.type === "chat.message.append") {
    next.chat.messages.push({
      role: event.payload.role as AgentSessionChatEntry["role"],
      text: event.payload.text as string,
      at: event.created_at,
      sequence: event.sequence,
    });
    if (next.chat.messages.length > MAX_AGENT_SESSION_CHAT_MESSAGES) {
      next.chat.messages.splice(0, next.chat.messages.length - MAX_AGENT_SESSION_CHAT_MESSAGES);
    }
    return next;
  }

  if (event.type === "terminal.output.append") {
    next.terminal.entries.push({
      stream: event.payload.stream as AgentSessionTerminalEntry["stream"],
      text: event.payload.text as string,
      at: event.created_at,
      sequence: event.sequence,
    });
    if (next.terminal.entries.length > MAX_AGENT_SESSION_TERMINAL_ENTRIES) {
      next.terminal.entries.splice(0, next.terminal.entries.length - MAX_AGENT_SESSION_TERMINAL_ENTRIES);
    }
    return next;
  }

  if (event.type === "mcp.tool.call") {
    next.mcp.calls.push({
      tool: event.payload.tool as string,
      status: event.payload.status as AgentSessionMcpCall["status"],
      at: event.created_at,
      sequence: event.sequence,
    });
    if (next.mcp.calls.length > MAX_AGENT_SESSION_MCP_CALLS) {
      next.mcp.calls.splice(0, next.mcp.calls.length - MAX_AGENT_SESSION_MCP_CALLS);
    }
    return next;
  }

  if (event.type === "telemetry.span.record") {
    next.telemetry.spans.push({
      name: event.payload.name as string,
      status: event.payload.status as AgentSessionTelemetrySpan["status"],
      duration_ms: typeof event.payload.duration_ms === "number" ? event.payload.duration_ms : null,
      at: event.created_at,
      sequence: event.sequence,
    });
    if (next.telemetry.spans.length > MAX_AGENT_SESSION_TELEMETRY_SPANS) {
      next.telemetry.spans.splice(0, next.telemetry.spans.length - MAX_AGENT_SESSION_TELEMETRY_SPANS);
    }
    return next;
  }

  throw new AgentSessionError("ACTION_INVALID", `El tipo ${event.type} no tiene reducer.`);
}

export function applyAgentSessionAction(
  session: AgentSessionRecord,
  action: AgentSessionActionInput,
  actorId: string,
  now: Date,
): { session: AgentSessionRecord; event: AgentSessionEvent } {
  if (session.status !== "active") {
    throw new AgentSessionError("SESSION_NOT_ACTIVE", "La sesión no está activa.", 409);
  }
  if (!Number.isInteger(session.version) || session.version < 0) {
    throw new AgentSessionError("STATE_INVALID", "La versión de la sesión es inválida.", 500);
  }
  if (action.expected_version !== session.version) {
    throw new AgentSessionError(
      "VERSION_CONFLICT",
      `La versión esperada ${action.expected_version} no coincide con la versión actual ${session.version}.`,
      409,
    );
  }
  if (session.version >= MAX_AGENT_SESSION_EVENTS) {
    throw new AgentSessionError("EVENT_LIMIT", "La sesión alcanzó el límite de eventos.", 409);
  }
  if (typeof actorId !== "string" || actorId.trim().length === 0 || actorId.length > 128) {
    throw new AgentSessionError("ACTION_INVALID", "actor_id es inválido.");
  }
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new AgentSessionError("ACTION_INVALID", "now debe ser una fecha válida.");
  }

  const sequence = session.version + 1;
  const createdAt = now.toISOString();
  const channelUri = agentSessionChannelUri(session.id, action.channel);
  const body: Omit<AgentSessionEvent, "event_digest"> = {
    sequence,
    action_id: action.action_id,
    channel: action.channel,
    channel_uri: channelUri,
    type: action.type,
    payload: action.payload,
    payload_digest: action.payload_digest,
    actor_id: actorId,
    client_id: action.client_id,
    device_id: action.device_id,
    previous_event_digest: session.head_digest,
    created_at: createdAt,
  };
  const event: AgentSessionEvent = {
    ...body,
    event_digest: computeAgentSessionEventDigest(body, session.id, session.intent_digest),
  };
  const state = reduceAgentSessionState(session.state, event);
  return {
    session: {
      ...session,
      state,
      version: sequence,
      head_digest: event.event_digest,
      updated_at: createdAt,
    },
    event,
  };
}

export function agentSessionDigest(
  session: Pick<AgentSessionRecord, "id" | "status" | "intent_digest" | "version" | "head_digest">,
): string {
  return digest(AGENT_SESSION_STATE_PURPOSE, {
    session_id: session.id,
    status: session.status,
    intent_digest: session.intent_digest,
    version: session.version,
    head_digest: session.head_digest,
  });
}

export function agentSessionView(session: AgentSessionRecord): AgentSessionView {
  return {
    session_id: session.id,
    status: session.status,
    intent: session.intent,
    intent_digest: session.intent_digest,
    channels: [...session.channels],
    state: session.state,
    version: session.version,
    head_digest: session.head_digest,
    session_digest: agentSessionDigest(session),
    created_at: session.created_at,
    updated_at: session.updated_at,
  };
}

export function resumeAgentSessionEvents(
  events: readonly AgentSessionEvent[],
  after: number,
  limit = MAX_AGENT_SESSION_RESUME_EVENTS,
  channel?: AgentSessionChannel,
): { events: AgentSessionEvent[]; next_after: number; has_more: boolean } {
  if (!Number.isInteger(after) || after < 0) {
    throw new AgentSessionError("ACTION_INVALID", "after debe ser un entero no negativo.");
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_AGENT_SESSION_RESUME_EVENTS) {
    throw new AgentSessionError("ACTION_INVALID", `limit debe estar entre 1 y ${MAX_AGENT_SESSION_RESUME_EVENTS}.`);
  }
  const filtered = events
    .filter((event) => event.sequence > after)
    .filter((event) => channel === undefined || event.channel === channel)
    .sort((left, right) => left.sequence - right.sequence);
  const page = filtered.slice(0, limit);
  return {
    events: page,
    next_after: page.length === 0 ? after : page[page.length - 1].sequence,
    has_more: filtered.length > page.length,
  };
}

export function verifyAgentSessionEventChain(
  events: readonly AgentSessionEvent[],
  sessionId: string,
  intentDigest: string,
): { ok: boolean; failure: string | null } {
  let previous: string | null = null;
  let expectedSequence = 1;
  for (const event of events) {
    if (event.sequence !== expectedSequence) {
      return { ok: false, failure: `Se esperaba la secuencia ${expectedSequence} y se encontró ${event.sequence}.` };
    }
    if (event.previous_event_digest !== previous) {
      return { ok: false, failure: `El evento ${event.sequence} no enlaza con el digest anterior.` };
    }
    let expectedChannelUri: string;
    try {
      expectedChannelUri = agentSessionChannelUri(sessionId, event.channel);
    } catch {
      return { ok: false, failure: `El evento ${event.sequence} tiene un canal inválido.` };
    }
    if (event.channel_uri !== expectedChannelUri) {
      return { ok: false, failure: `El evento ${event.sequence} no corresponde al canal declarado de la sesión.` };
    }
    let expectedPayloadDigest: string;
    try {
      expectedPayloadDigest = digest(AGENT_SESSION_ACTION_PURPOSE, event.payload);
    } catch {
      return { ok: false, failure: `El payload del evento ${event.sequence} no es canonicalizable.` };
    }
    if (expectedPayloadDigest !== event.payload_digest) {
      return { ok: false, failure: `El payload del evento ${event.sequence} no coincide con su digest.` };
    }
    const computed = computeAgentSessionEventDigest(event, sessionId, intentDigest);
    if (computed !== event.event_digest) {
      return { ok: false, failure: `El digest del evento ${event.sequence} no coincide.` };
    }
    previous = event.event_digest;
    expectedSequence += 1;
  }
  return { ok: true, failure: null };
}
