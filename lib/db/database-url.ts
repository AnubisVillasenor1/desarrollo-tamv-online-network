export type DatabaseEnvironment = Readonly<Record<string, string | undefined>>

export function resolveDatabaseUrl(env: DatabaseEnvironment = process.env): string | undefined {
  return [
    env.DATABASE_URL,
    env.POSTGRES_URL,
    env.POSTGRES_PRISMA_URL,
    env.POSTGRES_URL_NON_POOLING,
    env.SUPABASE_DB_URL,
  ].find((value) => typeof value === "string" && value.trim().length > 0)?.trim()
}

export function resolveTursoConfig(env: DatabaseEnvironment = process.env): { url: string; authToken?: string } | null {
  const url = env.TURSO_DATABASE_URL?.trim();
  if (!url) return null;
  const authToken = env.TURSO_AUTH_TOKEN?.trim();
  return authToken ? { url, authToken } : { url };
}

export function resolveSupabaseConfig(env: DatabaseEnvironment = process.env): {
  url?: string;
  anonKey?: string;
  serviceRoleKey?: string;
  jwtSecret?: string;
  dbUrl?: string;
} {
  const pick = (v: string | undefined) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
  return {
    url: pick(env.SUPABASE_URL) ?? pick(env.NEXT_PUBLIC_SUPABASE_URL),
    anonKey: pick(env.SUPABASE_ANON_KEY) ?? pick(env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    serviceRoleKey: pick(env.SUPABASE_SERVICE_ROLE_KEY),
    jwtSecret: pick(env.SUPABASE_JWT_SECRET),
    dbUrl: pick(env.SUPABASE_DB_URL),
  };
}
