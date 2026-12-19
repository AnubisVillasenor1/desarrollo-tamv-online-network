import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import { getPoolMax } from "./pool-config"
import { resolveDatabaseUrl } from "./database-url"
import * as schema from "./schema"
import * as agentSessionSchema from "./schema/agent-session"
import * as msrV2Schema from "./schema/msr-v2"
import * as isabellaMLSchema from "./schema/isabella-ml"
import * as isabellaRuntimeSchema from "./schema/isabella-runtime"

const globalForPool = globalThis as typeof globalThis & { tamvPool?: Pool }

export const pool =
  globalForPool.tamvPool ??
  new Pool({
    connectionString: resolveDatabaseUrl(),
    max: getPoolMax(process.env.PG_POOL_MAX),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  })

if (process.env.NODE_ENV !== "production") globalForPool.tamvPool = pool

export const db = drizzle(pool, { schema: { ...schema, ...agentSessionSchema, ...msrV2Schema, ...isabellaMLSchema, ...isabellaRuntimeSchema } })
