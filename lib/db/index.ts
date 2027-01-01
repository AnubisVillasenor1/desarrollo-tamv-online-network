import { drizzle } from "drizzle-orm/node-postgres"
import { pool } from "./pool.ts"
import * as schema from "./schema"
import * as agentSessionSchema from "./schema/agent-session"
import * as msrV2Schema from "./schema/msr-v2"
import * as isabellaMLSchema from "./schema/isabella-ml"
import * as biblioGraphSchema from "./schema/biblio-graph"
import * as economySchema from "./schema/economy"

export { pool }
export const db = drizzle(pool, { schema: { ...schema, ...agentSessionSchema, ...msrV2Schema, ...isabellaMLSchema, ...biblioGraphSchema, ...economySchema } })
