import { betterAuth } from "better-auth"
import { after } from "next/server"
import { pool } from "@/lib/db"
import { assertAuthRuntimeConfig, createAuthRuntimeConfig, isGitHubOAuthConfigured } from "@/lib/auth-runtime-config"
import { sendAuthMail } from "@/lib/email/auth-mail"

const isDevelopment = process.env.NODE_ENV === "development"
const isProduction = process.env.NODE_ENV === "production"
const authRuntime = createAuthRuntimeConfig()

function scheduleAuthMail(input: Parameters<typeof sendAuthMail>[0]): void {
  after(async () => {
    try {
      await sendAuthMail(input)
    } catch (error) {
      // Never log recipient addresses, action URLs, tokens, or provider response bodies.
      console.error("TAMV auth email delivery failed", {
        kind: input.kind,
        error: error instanceof Error ? error.name : "UnknownError",
      })
    }
  })
}

function trustedOrigin(value?: string): string | null {
  if (!value) return null
  try {
    const url = new URL(value.includes("://") ? value : `https://${value}`)
    const isLocalDevelopmentOrigin =
      isDevelopment &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1") &&
      url.protocol === "http:"
    if (url.protocol !== "https:" && !isLocalDevelopmentOrigin) return null
    if (url.username || url.password) return null
    return url.origin
  } catch {
    return null
  }
}

const configuredTrustedOrigins = [
  ...(isDevelopment ? ["http://localhost:3000", process.env.V0_RUNTIME_URL, process.env.V0_DEV_APP_URL, process.env.V0_BUILD_URL, process.env.V0_SANDBOX_URL] : []),
  ...(authRuntime.placeholderBaseURL ? [] : [authRuntime.baseURL]),
  process.env.APP_URL,
  process.env.BETTER_AUTH_URL,
  ...(isProduction ? [process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL] : []),
]
const trustedOrigins = [...new Set(configuredTrustedOrigins.map(trustedOrigin).filter((origin): origin is string => origin !== null))]

/**
 * Better Auth is constructed with an explicit random secret and canonical
 * base URL. Any call that can issue, read or mutate a session is guarded so a
 * production deployment without configured secrets fails closed instead of
 * silently using Better Auth's public default signing secret.
 */
function withRuntimeGuard<T extends object>(instance: T): T {
  return new Proxy(instance, {
    get(target, property, receiver) {
      const value: unknown = Reflect.get(target, property, receiver);

      if (property === "api" && value !== null && typeof value === "object") {
        return new Proxy(value as Record<string, unknown>, {
          get(apiTarget, apiProperty, apiReceiver) {
            const apiValue: unknown = Reflect.get(apiTarget, apiProperty, apiReceiver);
            if (typeof apiValue !== "function") return apiValue;
            return (...args: unknown[]) => {
              assertAuthRuntimeConfig();
              return (apiValue as (...args: unknown[]) => unknown).apply(apiTarget, args);
            };
          },
        });
      }

      if (property === "handler" && typeof value === "function") {
        return (...args: unknown[]) => {
          assertAuthRuntimeConfig();
          return (value as (...args: unknown[]) => unknown).apply(target, args);
        };
      }

      return value;
    },
  }) as T;
}

export const auth = withRuntimeGuard(betterAuth({
  database: pool,
  secret: authRuntime.secret,
  baseURL: authRuntime.baseURL,
  account: {
    accountLinking: {
      enabled: true,
      disableImplicitLinking: true,
    },
  },
  socialProviders: isGitHubOAuthConfigured(process.env)
    ? {
        github: {
          clientId: process.env.GITHUB_OAUTH_CLIENT_ID!.trim(),
          clientSecret: process.env.GITHUB_OAUTH_CLIENT_SECRET!.trim(),
          requireEmailVerification: true,
        },
      }
    : {},
  emailAndPassword: {
    enabled: true,
    // A successful password reset must invalidate all outstanding sessions.
    revokeSessionsOnPasswordReset: true,
    autoSignIn: false,
    requireEmailVerification: true,
    sendResetPassword: async ({ user, url }) => {
      scheduleAuthMail({ kind: "reset-password", to: user.email, actionUrl: url })
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60,
    sendVerificationEmail: async ({ user, url }) => {
      scheduleAuthMail({ kind: "verify-email", to: user.email, actionUrl: url })
    },
  },
  trustedOrigins,
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  advanced: {
    defaultCookieAttributes: {
      httpOnly: true,
      secure: true,
      sameSite: isDevelopment ? ("none" as const) : ("lax" as const),
      path: "/",
    },
  },
}))
