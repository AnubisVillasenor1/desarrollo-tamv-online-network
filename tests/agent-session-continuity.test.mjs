import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

import {
  AGENT_SESSION_CHANNELS,
  AgentSessionError,
  REQUIRED_AGENT_SESSION_CHANNELS,
  agentSessionChannelUri,
  agentSessionDigest,
  agentSessionIntentDigest,
  agentSessionView,
  applyAgentSessionAction,
  createAgentSessionChannels,
  emptyAgentSessionState,
  isValidAgentSessionId,
  parseAgentSessionChannelUri,
  resumeAgentSessionEvents,
  validateAgentSessionAction,
  validateAgentSessionIntent,
  verifyAgentSessionEventChain,
} from "../lib/agent-session/protocol.ts";

const SESSION_ID = "ses-2026-12-17-0001";
const ACTOR_ID = "user-1";
const NOW = new Date("2026-12-17T12:00:00.000Z");

const INTENT = {
  objective: "Mantener la intención y las acciones ordenadas al reconectar.",
  acceptance_criteria: [
    "La intención no cambia entre reconexiones.",
    "Cada acción queda encadenada por digest.",
  ],
  constraints: ["Sin red desde el núcleo", "Replay idempotente por action_id"],
};

function baseSession(overrides = {}) {
  const intent = validateAgentSessionIntent(INTENT);
  const intentDigest = agentSessionIntentDigest(intent);
  return {
    id: SESSION_ID,
    owner_id: ACTOR_ID,
    status: "active",
    intent,
    intent_digest: intentDigest,
    channels: createAgentSessionChannels(SESSION_ID, ["terminal", "mcp", "telemetry"]),
    state: emptyAgentSessionState(intent, intentDigest),
    version: 0,
    head_digest: null,
    created_at: NOW.toISOString(),
    updated_at: NOW.toISOString(),
    ...overrides,
  };
}

function action(overrides = {}) {
  return {
    action_id: "act-1",
    expected_version: 0,
    channel: "chat",
    type: "chat.message.append",
    payload: { role: "user", text: "hola" },
    client_id: "client-web-1",
    device_id: "device-1",
    ...overrides,
  };
}

function apply(session, rawAction, at = NOW) {
  const validated = validateAgentSessionAction(rawAction, session);
  return applyAgentSessionAction(session, validated, ACTOR_ID, at);
}

test("rechaza sesiones con identificadores inválidos y exige canales raíz válidos", () => {
  assert.equal(isValidAgentSessionId(SESSION_ID), true);
  assert.equal(isValidAgentSessionId("../otra"), false);
  assert.equal(isValidAgentSessionId(""), false);

  const channels = createAgentSessionChannels(SESSION_ID, [
    "chat",
    "terminal",
    "telemetry",
    agentSessionChannelUri(SESSION_ID, "mcp"),
  ]);
  assert.deepEqual(
    channels,
    AGENT_SESSION_CHANNELS.map((channel) => agentSessionChannelUri(SESSION_ID, channel)),
  );
  for (const required of REQUIRED_AGENT_SESSION_CHANNELS) {
    assert.ok(channels.includes(agentSessionChannelUri(SESSION_ID, required)), required);
  }

  assert.throws(
    () => createAgentSessionChannels(SESSION_ID, [agentSessionChannelUri("otra-sesion", "chat")]),
    (error) => error instanceof AgentSessionError && error.code === "CHANNELS_INVALID",
  );
  assert.throws(
    () => parseAgentSessionChannelUri("tamv://agent-session/x/root?token=1"),
    (error) => error instanceof AgentSessionError && error.code === "CHANNEL_URI_INVALID",
  );
});

test("la intención es estricta, determinista y su digest encadena la sesión", () => {
  const first = validateAgentSessionIntent(INTENT);
  const second = validateAgentSessionIntent({ ...INTENT, constraints: [...INTENT.constraints] });
  assert.deepEqual(first, second);
  assert.equal(agentSessionIntentDigest(first), agentSessionIntentDigest(second));
  assert.match(agentSessionIntentDigest(first), /^sha256:[a-f0-9]{64}$/u);

  assert.throws(
    () => validateAgentSessionIntent({ ...INTENT, acceptance_criteria: [] }),
    (error) => error instanceof AgentSessionError && error.code === "INTENT_INVALID",
  );
  assert.throws(
    () => validateAgentSessionIntent({ ...INTENT, objective: "x".repeat(2_001) }),
    (error) => error instanceof AgentSessionError && error.code === "INTENT_INVALID",
  );
  assert.throws(
    () => validateAgentSessionIntent({ ...INTENT, extra: true }),
    (error) => error instanceof AgentSessionError && error.code === "INTENT_INVALID",
  );
});

test("las acciones requieren versión esperada, canal disponible y payload normalizado", () => {
  const session = baseSession();
  const validated = validateAgentSessionAction(action(), session);
  assert.equal(validated.channel, "chat");
  assert.match(validated.payload_digest, /^sha256:[a-f0-9]{64}$/u);

  assert.throws(
    () => validateAgentSessionAction(action({ channel: "mcp", type: "mcp.tool.call", payload: { tool: "buscar", status: "requested" } }), { ...session, channels: createAgentSessionChannels(SESSION_ID) }),
    (error) => error instanceof AgentSessionError && error.code === "CHANNEL_NOT_AVAILABLE",
  );
  assert.throws(
    () => validateAgentSessionAction(action({ expected_version: -1 }), session),
    (error) => error instanceof AgentSessionError && error.code === "ACTION_INVALID",
  );
  assert.throws(
    () => validateAgentSessionAction(action({ payload: { role: "user", text: "" } }), session),
    (error) => error instanceof AgentSessionError && error.code === "ACTION_INVALID",
  );
  assert.throws(
    () => validateAgentSessionAction(action({ payload: JSON.parse('{"role":"user","text":"x","__proto__":{"polluted":true}}') }), session),
    (error) => error instanceof AgentSessionError && error.code === "UNSAFE_OBJECT_KEY",
  );
  assert.throws(
    () => validateAgentSessionAction(action({ type: "session.checkpoint" }), session),
    (error) => error instanceof AgentSessionError && error.code === "ACTION_INVALID",
  );
});

test("las acciones se ordenan por versión y la cadena de digests es verificable", () => {
  let session = baseSession();
  const actions = [
    action({ action_id: "act-confirm", channel: "root", type: "root.intent.confirm", payload: { intent_digest: session.intent_digest } }),
    action({ action_id: "act-chat", expected_version: 1, payload: { role: "assistant", text: "Listo" } }),
    action({ action_id: "act-checkpoint", expected_version: 2, channel: "session", type: "session.checkpoint", payload: { label: "primer corte" } }),
    action({ action_id: "act-terminal", expected_version: 3, channel: "terminal", type: "terminal.output.append", payload: { stream: "stdout", text: "ok" } }),
    action({ action_id: "act-mcp", expected_version: 4, channel: "mcp", type: "mcp.tool.call", payload: { tool: "buscar", status: "succeeded" } }),
    action({ action_id: "act-telemetry", expected_version: 5, channel: "telemetry", type: "telemetry.span.record", payload: { name: "replay", status: "ok", duration_ms: 12 } }),
  ];
  const events = [];
  for (const item of actions) {
    const now = new Date(NOW.getTime() + events.length * 1_000);
    const result = apply(session, item, now);
    assert.equal(result.session.version, session.version + 1);
    assert.equal(result.event.sequence, result.session.version);
    assert.equal(result.event.previous_event_digest, session.head_digest);
    assert.equal(result.event.channel_uri, agentSessionChannelUri(SESSION_ID, result.event.channel));
    session = result.session;
    events.push(result.event);
  }

  assert.equal(session.state.root.confirmed, true);
  assert.equal(session.state.session.checkpoints, 1);
  assert.equal(session.state.session.last_checkpoint, events[2].event_digest);
  assert.equal(session.state.chat.messages.length, 1);
  assert.equal(session.state.terminal.entries[0].text, "ok");
  assert.equal(session.state.mcp.calls[0].tool, "buscar");
  assert.equal(session.state.telemetry.spans[0].duration_ms, 12);

  assert.deepEqual(verifyAgentSessionEventChain(events, SESSION_ID, session.intent_digest), { ok: true, failure: null });

  const tampered = structuredClone(events);
  tampered[2].payload.label = "alterado";
  assert.equal(verifyAgentSessionEventChain(tampered, SESSION_ID, session.intent_digest).ok, false);

  const view = agentSessionView(session);
  assert.equal(view.session_digest, agentSessionDigest(session));
  assert.equal(view.intent_digest, session.intent_digest);
  assert.deepEqual(view.intent, session.intent);
});

test("una versión obsoleta produce conflicto y una sesión cerrada rechaza acciones", () => {
  let session = baseSession();
  const first = apply(session, action({ action_id: "act-1" }));
  session = first.session;

  assert.throws(
    () => apply(session, action({ action_id: "act-2", expected_version: 0 })),
    (error) => error instanceof AgentSessionError && error.code === "VERSION_CONFLICT" && error.status === 409,
  );
  assert.throws(
    () => apply({ ...session, status: "closed" }, action({ action_id: "act-3", expected_version: 1 })),
    (error) => error instanceof AgentSessionError && error.code === "SESSION_NOT_ACTIVE" && error.status === 409,
  );
  assert.throws(
    () => apply(session, action({ action_id: "act-confirm", expected_version: 1, channel: "root", type: "root.intent.confirm", payload: {} })),
    (error) => error instanceof AgentSessionError && error.code === "ACTION_INVALID",
  );
});

test("la reanudación pagina eventos después de un cursor y filtra por canal", () => {
  let session = baseSession();
  const raw = [
    action({ action_id: "a1" }),
    action({ action_id: "a2", expected_version: 1, channel: "session", type: "session.checkpoint", payload: {} }),
    action({ action_id: "a3", expected_version: 2 }),
    action({ action_id: "a4", expected_version: 3 }),
  ];
  const events = [];
  for (const item of raw) {
    const result = apply(session, item);
    session = result.session;
    events.push(result.event);
  }

  const firstPage = resumeAgentSessionEvents(events, 0, 2);
  assert.deepEqual(firstPage.events.map((event) => event.sequence), [1, 2]);
  assert.equal(firstPage.next_after, 2);
  assert.equal(firstPage.has_more, true);

  const secondPage = resumeAgentSessionEvents(events, firstPage.next_after, 2);
  assert.deepEqual(secondPage.events.map((event) => event.sequence), [3, 4]);
  assert.equal(secondPage.has_more, false);

  const chatOnly = resumeAgentSessionEvents(events, 0, 10, "chat");
  assert.deepEqual(chatOnly.events.map((event) => event.action_id), ["a1", "a3", "a4"]);
  assert.equal(chatOnly.events.every((event) => event.channel === "chat"), true);

  assert.throws(
    () => resumeAgentSessionEvents(events, 0, 500),
    (error) => error instanceof AgentSessionError && error.code === "ACTION_INVALID",
  );
});

test("los reductores acotan las colecciones para sesiones largas", () => {
  let session = baseSession();
  for (let index = 0; index < 105; index += 1) {
    const result = apply(session, action({
      action_id: `chat-${index}`,
      expected_version: index,
      payload: { role: "user", text: `mensaje ${index}` },
    }), new Date(NOW.getTime() + index * 1_000));
    session = result.session;
  }
  assert.equal(session.state.chat.messages.length, 100);
  assert.equal(session.state.chat.messages[0].text, "mensaje 5");
  assert.equal(session.state.chat.messages[99].text, "mensaje 104");
});

test("contrato del host: la ruta de acciones bloquea la fila y deduplica action_id", () => {
  const source = readFileSync(
    resolve(process.cwd(), "app/api/v2/agent-sessions/[id]/actions/route.ts"),
    "utf8",
  );
  assert.match(source, /db\.transaction\(/u);
  assert.match(source, /\.for\("update"\)/u);
  assert.match(source, /eq\(agentSessionEvents\.actionId, /u);
  assert.match(source, /ACTION_ID_REUSED/u);
  assert.match(source, /replayed:\s*true/u);

  const migration = readFileSync(
    resolve(process.cwd(), "migrations/0051_agent_sessions.sql"),
    "utf8",
  );
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.agent_sessions/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.agent_session_events/u);
  assert.match(migration, /intent_digest varchar\(71\) NOT NULL/u);
  assert.match(migration, /UNIQUE INDEX IF NOT EXISTS idx_agent_session_events_action_uq/u);

  const schema = readFileSync(resolve(process.cwd(), "lib/db/schema/agent-session.ts"), "utf8");
  assert.match(schema, /export const agentSessions = pgTable/u);
  assert.match(schema, /export const agentSessionEvents = pgTable/u);

  const dbIndex = readFileSync(resolve(process.cwd(), "lib/db/index.ts"), "utf8");
  assert.match(dbIndex, /import \* as agentSessionSchema from "\.\/schema\/agent-session"/u);
  assert.match(dbIndex, /schema: \{[^}]*\.\.\.agentSessionSchema[^}]*\}/u);
});
