import { spawn } from "node:child_process";

export interface CliResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export interface CliRunOptions {
  sessionId: string;
  allowedDomains: string[];
  timeoutMs: number;
}

export interface BrowserCli {
  run(command: string[], options: CliRunOptions): Promise<CliResult>;
}

function restrictedEnvironment(): NodeJS.ProcessEnv {
  const allowed = [
    "PATH", "HOME", "USERPROFILE", "HOMEDRIVE", "HOMEPATH", "TMPDIR", "TEMP", "TMP",
    "SYSTEMROOT", "ComSpec", "LANG", "LC_ALL", "TZ",
  ];
  const env: Record<string, string | undefined> = {};
  for (const key of allowed) if (process.env[key] !== undefined) env[key] = process.env[key];
  return env as NodeJS.ProcessEnv;
}

/** Invokes only the installed CLI. No shell, eval, profile restore or arbitrary global flags. */
export class AgentBrowserCli implements BrowserCli {
  private readonly binary: string;
  private readonly spawnProcess: typeof spawn;

  constructor(binary = "agent-browser", spawnProcess: typeof spawn = spawn) {
    this.binary = binary;
    this.spawnProcess = spawnProcess;
  }

  async run(command: string[], options: CliRunOptions): Promise<CliResult> {
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/u.test(options.sessionId)) {
      throw new Error("INVALID_SESSION_ID");
    }
    if (!options.allowedDomains.length || options.allowedDomains.some((d) => !/^(?:[a-z0-9-]+\.)+[a-z0-9-]+$/u.test(d))) {
      throw new Error("INVALID_DOMAIN_ALLOWLIST");
    }
    if (options.timeoutMs < 1 || options.timeoutMs > 120_000) throw new Error("INVALID_TIMEOUT");
    const argv = [
      "--session", options.sessionId,
      "--allowed-domains", options.allowedDomains.join(","),
      "--json",
      ...command,
    ];
    return new Promise((resolve, reject) => {
      let stdout = "";
      let stderr = "";
      let settled = false;
      const child = this.spawnProcess(this.binary, argv, {
        shell: false,
        windowsHide: true,
        env: restrictedEnvironment(),
        stdio: ["ignore", "pipe", "pipe"],
      });
      const finish = (fn: () => void) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        fn();
      };
      child.stdout?.on("data", (chunk: Buffer | string) => {
        stdout += chunk.toString();
        if (Buffer.byteLength(stdout, "utf8") > 2 * 1024 * 1024) child.kill("SIGKILL");
      });
      child.stderr?.on("data", (chunk: Buffer | string) => {
        stderr += chunk.toString();
        if (Buffer.byteLength(stderr, "utf8") > 256 * 1024) child.kill("SIGKILL");
      });
      child.on("error", () => finish(() => reject(new Error("AGENT_BROWSER_PROCESS_START_FAILED"))));
      child.on("close", (code) => finish(() => resolve({
        stdout: stdout.slice(0, 2 * 1024 * 1024),
        stderr: stderr.slice(0, 256 * 1024),
        exitCode: code ?? 1,
      })));
      const timer = setTimeout(() => {
        child.kill("SIGKILL");
        finish(() => reject(new Error("AGENT_BROWSER_COMMAND_TIMEOUT")));
      }, options.timeoutMs);
      timer.unref?.();
    });
  }
}
