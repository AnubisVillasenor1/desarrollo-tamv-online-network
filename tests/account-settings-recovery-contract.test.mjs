import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { resolve } from "node:path"

const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8")

test("password recovery routes are wired to Better Auth's request and reset APIs", () => {
  const form = read("components/password-recovery-form.tsx")
  const requestPage = read("app/forgot-password/page.tsx")
  const resetPage = read("app/reset-password/page.tsx")
  const auth = read("lib/auth.ts")
  const signIn = read("components/auth-form.tsx")

  assert.match(form, /authClient\.requestPasswordReset/u)
  assert.match(form, /authClient\.resetPassword/u)
  assert.match(form, /redirectTo: \`\$\{window\.location\.origin\}\/reset-password\`/u)
  assert.match(form, /Use the same confirmation regardless of whether the account exists/u)
  assert.match(requestPage, /PasswordRecoveryForm locale=\{locale\}/u)
  assert.match(resetPage, /token=\{params\.token\}/u)
  assert.match(auth, /revokeSessionsOnPasswordReset: true/u)
  assert.match(signIn, /forgot-password/u)
})

test("account profile settings are authenticated and use the Better Auth profile update API", () => {
  const page = read("app/ajustes/page.tsx")
  const form = read("components/account-settings-form.tsx")
  const shell = read("components/tamv-app-shell.tsx")

  assert.match(page, /getServerSession/u)
  assert.match(page, /if \(!session\?\.user\) redirect/u)
  assert.match(form, /authClient\.updateUser\(\{ name: normalizedName \}\)/u)
  assert.match(form, /normalizedName\.length < 2 \|\| normalizedName\.length > 100/u)
  assert.match(shell, /localizedPath\("\/ajustes", locale\)/u)
})

test("account deletion remains blocked until restrictive audit and collaboration foreign keys have a tested erasure policy", () => {
  const form = read("components/account-settings-form.tsx")
  const schema = read("lib/db/schema.ts")

  assert.match(form, /Account erasure is not exposed until/u)
  assert.match(schema, /actorUserId: text\("actor_user_id"\)\.notNull\(\)\.references\(\(\) => user\.id, \{ onDelete: "restrict" \}\)/u)
  assert.match(schema, /id: text\("id"\)\.primaryKey\(\)\.references\(\(\) => user\.id, \{ onDelete: "restrict" \}\)/u)
})
