import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import test from "node:test"

const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8")
const workflow = read(".github/workflows/vercel-actions.yml")
const ci = read(".github/workflows/ci.yml")

test("Vercel automation is manual-only and production requires explicit confirmation", () => {
  assert.match(workflow, /^on:\n {2}workflow_dispatch:/m)
  assert.doesNotMatch(workflow, /^ {2}push:/m)
  assert.doesNotMatch(workflow, /^ {2}pull_request:/m)
  assert.match(workflow, /confirm_production:/)
  assert.match(workflow, /CONFIRM_PRODUCTION" = "DEPLOY"/)
  assert.match(workflow, /environment:.*production/)
})

test("every external action in the Vercel workflow is pinned to a full commit SHA", () => {
  const references = [...workflow.matchAll(/^\s*uses:\s*([^\s#]+)/gmu)].map((match) => match[1])
  assert.ok(references.length >= 5)
  for (const reference of references) {
    assert.match(
      reference,
      /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+@[a-f0-9]{40}$/u,
      `unpinned or local action: ${reference}`,
    )
  }
  assert.ok(references.some((reference) => reference.startsWith("HackzCompany/vercel-env-push-action@")))
  assert.ok(references.some((reference) => reference.startsWith("vercel/ai-action@")))
  assert.ok(references.some((reference) => reference.startsWith("nexterias/actions-vercel@")))
  assert.ok(references.some((reference) => reference.startsWith("PieterDePauw/mdx-embeddings-actions@")))
})

test("Vercel automation never reuses the production database or exposes public secrets", () => {
  assert.doesNotMatch(workflow, /secrets\.DATABASE_URL/u)
  assert.doesNotMatch(workflow, /NEXT_PUBLIC_/u)
  assert.match(workflow, /secrets\.EMBEDDINGS_DATABASE_URL/u)
  assert.match(workflow, /env_type: plain/u)
  assert.doesNotMatch(workflow, /env_type: (?:encrypted|secret)/u)
})

test("preflight reports missing configuration by name and fails closed per operation", () => {
  assert.match(workflow, /missing_deploy\+=/)
  assert.match(workflow, /missing_embeddings\+=/)
  assert.match(workflow, /\[ "\$deploy_ready" = "true" \] \|\| \{ echo "::error::/)
  assert.match(workflow, /\[ "\$embeddings_ready" = "true" \] \|\| \{ echo "::error::/)
  assert.doesNotMatch(workflow, /echo[^\n]*\$\{?(?:VERCEL_TOKEN|OPENAI_API_KEY|EMBEDDINGS_DATABASE_URL)\b/u)
})

test("each mutating job depends on preflight", () => {
  for (const job of ["deploy", "sync-public-env", "embeddings", "ai-release-notes"]) {
    const block = workflow.split(new RegExp(`^  ${job}:`, "m"))[1]
    assert.ok(block, `missing job ${job}`)
    assert.match(block.split(/^ {2}[a-z-]+:/m)[0], /needs: preflight/u)
  }
})

test("Turbo caching stays inert until a turbo pipeline exists", () => {
  assert.match(ci, /hashFiles\('turbo\.json'\)/)
  assert.match(ci, /dtinth\/setup-github-actions-caching-for-turbo@[a-f0-9]{40}/u)
})

test("the Vercel automation runbook states the unresolved boundaries", () => {
  const docs = read("docs/production/vercel-actions.md")
  assert.match(docs, /does not run on push or pull request/u)
  assert.match(docs, /Never the membership or production `DATABASE_URL`/u)
  assert.match(docs, /not a certification, audit, release\s+approval or deployment evidence/u)
  assert.match(docs, /blocked on this repository by account billing/u)
})
