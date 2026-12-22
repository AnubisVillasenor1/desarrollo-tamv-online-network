import { Pool } from "pg"
import { getPoolMax } from "./pool-config.ts"
import { resolveDatabaseUrl } from "./database-url.ts"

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
