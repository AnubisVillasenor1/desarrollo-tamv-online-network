import { resolveTursoConfig } from "./database-url.ts";

export type TursoClientLike = {
  execute: (stmt: unknown) => Promise<unknown>;
  batch?: (stmts: unknown[], mode?: unknown) => Promise<unknown>;
  close?: () => void;
};

let _client: TursoClientLike | null = null;

export async function getTursoClient(): Promise<TursoClientLike> {
  if (_client) return _client;
  const cfg = resolveTursoConfig(process.env);
  if (!cfg) throw new Error("TURSO_NOT_CONFIGURED");
  try {
    const mod = await import(/* webpackIgnore: true */ "@libsql/client" as string);
    const createClient = (mod as { createClient: (opts: { url: string; authToken?: string }) => TursoClientLike }).createClient;
    _client = createClient(cfg);
    return _client;
  } catch (cause) {
    const msg = cause instanceof Error ? cause.message : String(cause);
    throw new Error(`TURSO_CLIENT_UNAVAILABLE:${msg}`);
  }
}

export async function tursoHealthcheck(): Promise<{ ok: boolean; configured: boolean; error?: string }> {
  const cfg = resolveTursoConfig(process.env);
  if (!cfg) return { ok: false, configured: false, error: "TURSO_NOT_CONFIGURED" };
  try {
    const client = await getTursoClient();
    await client.execute("SELECT 1");
    return { ok: true, configured: true };
  } catch (cause) {
    return { ok: false, configured: true, error: cause instanceof Error ? cause.message : "TURSO_ERROR" };
  }
}
