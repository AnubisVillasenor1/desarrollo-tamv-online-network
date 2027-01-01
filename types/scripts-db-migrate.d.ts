declare module "@/scripts/db-migrate.mjs" {
  export interface MigrationLogger {
    log(line: string): void;
    error(line: string): void;
    warn(line: string): void;
  }

  export interface MigrationDatabaseIdentity {
    database: string;
    role: string;
    schema: string;
    serverAddress: string;
    serverPort: number | null;
  }

  export interface MigrationRunResult {
    mode: "plan" | "apply";
    target: MigrationDatabaseIdentity;
    trackingTableExists: boolean;
    total: number;
    appliedCount: number;
    pendingCount: number;
    planDigest: string;
    migrations: Array<{ name: string; sha256: string; applied: boolean }>;
    applied: string[];
    baselineMode: "tracked" | "bootstrap" | null;
    verification: { appliedCount: number; pendingCount: number; planDigest?: string } | null;
  }

  export function runDatabaseMigrations(options: {
    databaseUrl: string;
    apply?: boolean;
    bootstrapOnly?: boolean;
    expectedDigest?: string;
    migrationsDirectory?: string;
    preflightScriptPath?: string;
    logger?: MigrationLogger;
  }): Promise<MigrationRunResult>;

  export function runMigrationCli(argv?: string[], env?: Record<string, string | undefined>): Promise<void>;
}
