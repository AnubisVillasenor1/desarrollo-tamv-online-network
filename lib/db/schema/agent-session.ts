import {
  bigint,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

import type {
  AgentSessionChannel,
  AgentSessionIntent,
  AgentSessionState,
  AgentSessionStatus,
} from "../../agent-session/protocol.ts";
import { user } from "../schema";

const timestamptz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

/**
 * Durable host state for AHP-inspired agent sessions.
 *
 * The intent is immutable after creation. `version` is the host sequence and
 * `head_digest` is the last event digest, so a client can resume from a cursor
 * and verify the chain without trusting another client's copy.
 */
export const agentSessions = pgTable(
  "agent_sessions",
  {
    id: varchar("id", { length: 128 }).primaryKey(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: varchar("status", { length: 16 })
      .$type<AgentSessionStatus>()
      .notNull()
      .default("active"),
    intent: jsonb("intent").$type<AgentSessionIntent>().notNull(),
    intentDigest: varchar("intent_digest", { length: 71 }).notNull(),
    channels: jsonb("channels").$type<string[]>().notNull(),
    state: jsonb("state").$type<AgentSessionState>().notNull(),
    version: bigint("version", { mode: "number" }).notNull().default(0),
    headDigest: varchar("head_digest", { length: 71 }),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("agent_sessions_owner_updated_idx").on(table.ownerId, table.updatedAt.desc()),
    index("agent_sessions_status_updated_idx").on(table.status, table.updatedAt.desc()),
  ],
);

/**
 * Append-only ordered action log. `sequence` is assigned by the host inside the
 * same transaction that locks the session row; `action_id` is the client
 * idempotency key scoped to the session.
 */
export const agentSessionEvents = pgTable(
  "agent_session_events",
  {
    id: text("id").primaryKey(),
    sessionId: varchar("session_id", { length: 128 })
      .notNull()
      .references(() => agentSessions.id, { onDelete: "cascade" }),
    sequence: bigint("sequence", { mode: "number" }).notNull(),
    actionId: varchar("action_id", { length: 128 }).notNull(),
    channel: varchar("channel", { length: 32 }).$type<AgentSessionChannel>().notNull(),
    channelUri: text("channel_uri").notNull(),
    type: varchar("type", { length: 128 }).notNull(),
    actorId: text("actor_id").notNull(),
    clientId: varchar("client_id", { length: 128 }).notNull(),
    deviceId: varchar("device_id", { length: 128 }),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    payloadDigest: varchar("payload_digest", { length: 71 }).notNull(),
    previousEventDigest: varchar("previous_event_digest", { length: 71 }),
    eventDigest: varchar("event_digest", { length: 71 }).notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("agent_session_events_sequence_uq").on(table.sessionId, table.sequence),
    uniqueIndex("agent_session_events_action_uq").on(table.sessionId, table.actionId),
    index("agent_session_events_resume_idx").on(table.sessionId, table.channel, table.sequence),
  ],
);
