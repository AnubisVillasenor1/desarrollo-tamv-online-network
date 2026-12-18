/**
 * Fail-closed configuration guard for authentication.
 *
 * The module is deliberately independent of Better Auth, the database and the
 * network so it can be unit-tested without a deployment. Builds may construct
 * a placeholder configuration; every actual auth request must first pass
 * `assertAuthRuntimeConfig()`, which rejects a production deployment that
 * lacks a high-entropy secret or a canonical HTTPS origin.
 */

import { randomBytes } from "node:crypto";

export const AUTH_SECRET_MIN_LENGTH = 32;
const PLACEHOLDER_BASE_URL = "https://auth.invalid.localhost";

export class AuthConfigurationError extends Error {
  override readonly name = "AuthConfigurationError";
}

export type AuthEnvironment = Readonly<{
  NODE_ENV?: string | undefined;
  APP_URL?: string | undefined;
  BETTER_AUTH_URL?: string | undefined;
  VERCEL_URL?: string | undefined;
  VERCEL_PROJECT_PRODUCTION_URL?: string | undefined;
  V0_RUNTIME_URL?: string | undefined;
  BETTER_AUTH_SECRET?: string | undefined;
  GITHUB_OAUTH_CLIENT_ID?: string | undefined;
  GITHUB_OAUTH_CLIENT_SECRET?: string | undefined;
}>;

export function isGitHubOAuthConfigured(env: AuthEnvironment = process.env): boolean {
  return Boolean(env.GITHUB_OAUTH_CLIENT_ID?.trim() && env.GITHUB_OAUTH_CLIENT_SECRET?.trim());
}

export interface AuthRuntimeConfig {
  secret: string;
  baseURL: string;
  ephemeralSecret: boolean;
  placeholderBaseURL: boolean;
}

export function isProductionEnvironment(env: AuthEnvironment): boolean {
  return env.NODE_ENV === "production";
}

export function isDevelopmentEnvironment(env: AuthEnvironment): boolean {
  return env.NODE_ENV === "development";
}

function normalizeOrigin(value: string | undefined, allowLocalhost: boolean): string | null {
  if (typeof value !== "string" || value.trim().length === 0) return null;
  const candidate = value.trim().includes("://") ? value.trim() : `https://${value.trim()}`;
  try {
    const url = new URL(candidate);
    const localHttp =
      allowLocalhost &&
      url.protocol === "http:" &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1");
    if (url.protocol !== "https:" && !localHttp) return null;
    if (url.username || url.password) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function resolveAuthBaseURL(env: AuthEnvironment): string | null {
  const allowLocalhost = isDevelopmentEnvironment(env);
  const candidates = [
    env.APP_URL,
    env.BETTER_AUTH_URL,
    env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined,
    env.VERCEL_URL ? `https://${env.VERCEL_URL}` : undefined,
    env.V0_RUNTIME_URL,
  ];
  for (const candidate of candidates) {
    const origin = normalizeOrigin(candidate, allowLocalhost);
    if (origin) return origin;
  }
  return allowLocalhost ? "http://localhost:3000" : null;
}

/**
 * Produces a construction-time config. A missing production secret is replaced
 * by an ephemeral random value so Better Auth never falls back to its public
 * default; the request guard still rejects the deployment.
 */
export function createAuthRuntimeConfig(env: AuthEnvironment = process.env): AuthRuntimeConfig {
  const configuredSecret = typeof env.BETTER_AUTH_SECRET === "string"
    ? env.BETTER_AUTH_SECRET.trim()
    : "";
  const hasValidSecret = configuredSecret.length >= AUTH_SECRET_MIN_LENGTH;
  const secret = hasValidSecret
    ? configuredSecret
    : randomBytes(32).toString("base64url");
  const baseURL = resolveAuthBaseURL(env);

  return {
    secret,
    baseURL: baseURL ?? PLACEHOLDER_BASE_URL,
    ephemeralSecret: !hasValidSecret,
    placeholderBaseURL: baseURL === null,
  };
}

/** Call before every auth session lookup or auth handler invocation. */
export function assertAuthRuntimeConfig(env: AuthEnvironment = process.env): void {
  if (!isProductionEnvironment(env)) return;

  const configuredSecret = typeof env.BETTER_AUTH_SECRET === "string"
    ? env.BETTER_AUTH_SECRET.trim()
    : "";
  if (configuredSecret.length < AUTH_SECRET_MIN_LENGTH) {
    throw new AuthConfigurationError(
      `BETTER_AUTH_SECRET must contain at least ${AUTH_SECRET_MIN_LENGTH} characters in production.`,
    );
  }
  if (resolveAuthBaseURL(env) === null) {
    throw new AuthConfigurationError(
      "Define APP_URL or BETTER_AUTH_URL with a canonical HTTPS origin in production.",
    );
  }
}
