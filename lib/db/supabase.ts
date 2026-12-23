import { resolveSupabaseConfig } from "./database-url.ts";

export type SupabaseClientLike = { from: (table: string) => unknown; auth?: unknown };

let _client: SupabaseClientLike | null = null;

export function getSupabaseConfig() {
  return resolveSupabaseConfig(process.env);
}

export async function getSupabaseClient(): Promise<SupabaseClientLike> {
  if (_client) return _client;
  const cfg = resolveSupabaseConfig(process.env);
  if (!cfg.url || !cfg.anonKey) throw new Error("SUPABASE_NOT_CONFIGURED");
  try {
    const mod = await import(/* webpackIgnore: true */ "@supabase/supabase-js" as string);
    const createClient = (mod as { createClient: (url: string, key: string) => SupabaseClientLike }).createClient;
    _client = createClient(cfg.url, cfg.serviceRoleKey ?? cfg.anonKey);
    return _client;
  } catch (cause) {
    const msg = cause instanceof Error ? cause.message : String(cause);
    throw new Error(`SUPABASE_CLIENT_UNAVAILABLE:${msg}`);
  }
}

export async function supabaseHealthcheck(): Promise<{ ok: boolean; configured: boolean; error?: string }> {
  const cfg = resolveSupabaseConfig(process.env);
  if (!cfg.url || (!cfg.anonKey && !cfg.serviceRoleKey)) return { ok: false, configured: false, error: "SUPABASE_NOT_CONFIGURED" };
  try {
    const client = await getSupabaseClient();
    // lightweight call; table-agnostic health check
    const anyClient = client as unknown as { from: (t: string) => { select: (s: string) => { limit: (n: number) => Promise<unknown> } } };
    await anyClient.from("pg_catalog.pg_tables").select("tablename").limit(1);
    return { ok: true, configured: true };
  } catch (cause) {
    return { ok: false, configured: true, error: cause instanceof Error ? cause.message : "SUPABASE_ERROR" };
  }
}
