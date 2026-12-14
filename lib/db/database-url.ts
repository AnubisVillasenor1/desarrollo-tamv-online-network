export type DatabaseEnvironment = Readonly<Record<string, string | undefined>>

export function resolveDatabaseUrl(env: DatabaseEnvironment = process.env): string | undefined {
  return [
    env.DATABASE_URL,
    env.POSTGRES_URL,
    env.POSTGRES_PRISMA_URL,
    env.POSTGRES_URL_NON_POOLING,
  ].find((value) => typeof value === "string" && value.trim().length > 0)?.trim()
}
