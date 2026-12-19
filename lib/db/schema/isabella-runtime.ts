// Isabella ML runtime state schema (mirrors migrations/0058_isabella_runtime_state.sql).
// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses.
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  pgTable,
  primaryKey,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

export const isabellaReplayNonces = pgTable(
  "isabella_replay_nonces",
  {
    scope: varchar("scope", { length: 160 }).notNull(),
    nonce: varchar("nonce", { length: 128 }).notNull(),
    seenAt: timestamp("seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.scope, t.nonce] }),
    index("idx_isabella_replay_seen").on(t.seenAt),
    check("chk_isabella_replay_scope_nonempty", sql`length(btrim(${t.scope})) > 0`),
    check("chk_isabella_replay_nonce_nonempty", sql`length(btrim(${t.nonce})) > 0`),
  ],
);

export const isabellaFederationState = pgTable(
  "isabella_federation_state",
  {
    federation: varchar("federation", { length: 2 }).primaryKey(),
    lastVerifiedAt: timestamp("last_verified_at", { withTimezone: true }).notNull(),
    lastSeq: bigint("last_seq", { mode: "number" }).notNull().default(0),
    operational: boolean("operational").notNull().default(true),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_isabella_fed_state_operational").on(t.operational, t.lastVerifiedAt),
    check("chk_isabella_fed_state_id", sql`${t.federation} ~ '^F[1-7]$'`),
    check("chk_isabella_fed_state_seq", sql`${t.lastSeq} >= 0`),
  ],
);

export type IsabellaReplayNonce = typeof isabellaReplayNonces.$inferSelect;
export type NewIsabellaReplayNonce = typeof isabellaReplayNonces.$inferInsert;
export type IsabellaFederationStateRow = typeof isabellaFederationState.$inferSelect;
export type NewIsabellaFederationStateRow = typeof isabellaFederationState.$inferInsert;
