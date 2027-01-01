import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8");

function getRoutes(directory = resolve(process.cwd(), "app"), found = []) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) getRoutes(path, found);
    else if (entry.name === "route.ts" && /export (async )?function GET/.test(readFileSync(path, "utf8"))) {
      found.push("/" + relative(resolve(process.cwd(), "app"), path)
        .split(sep).join("/").replace(/\/route\.ts$/, ""));
    }
  }
  return found;
}

function hasOpenApiOperation(spec, path, method) {
  const lines = spec.split(/\r?\n/);
  const start = lines.indexOf(`  ${path}:`);
  if (start < 0) return false;
  const nextPath = lines.findIndex((line, index) => index > start && (/^ {2}\/.*:$/.test(line) || line === "components:"));
  const section = lines.slice(start + 1, nextPath < 0 ? lines.length : nextPath);
  return section.some((line) => new RegExp(`^    ${method}:\\s*`).test(line));
}

function documentedPaths(spec) {
  return [...spec.matchAll(/^ {2}(\/[^:]+):$/gm)].map((match) => match[1]);
}

// Next.js uses [id] for dynamic segments; OpenAPI uses {id}.
function toOpenApiPath(path) {
  return path.replace(/\[([^\]]+)\]/g, "{$1}");
}

test("published OpenAPI contract documents implemented public GET endpoints", () => {
  const spec = read("public/openapi.yaml");
  for (const path of [
    "/api/v1/research/topics:",
    "/api/v1/research/projects:",
    "/api/v1/researchers:",
    "/api/v1/hcu/graph:",
    "/api/v1/exports/research:",
    "/api/v1/huggingface:",
  ]) {
    assert.ok(spec.includes(path), "missing OpenAPI path " + path);
  }
  assert.match(spec, /openapi: 3\.1\.0/);
  assert.match(spec, /503/);
  assert.match(spec, /not a causally validated model|not causally validated/i);
  assert.doesNotMatch(spec, /\/api\/v1\/research\/proposals:\s*\n\s+post:/);
});

test("developer onboarding links the API contract and the sitemap includes public entry routes", () => {
  const page = read("app/desarrolladores/page.tsx");
  const guide = read("docs/api/public-api-quickstart.md");
  const sitemap = read("app/sitemap.ts");
  const robots = read("app/robots.ts");
  assert.match(page, /openapi\.yaml/);
  assert.match(guide, /OpenAPI 3\.1 specification/);
  assert.match(sitemap, /"\/desarrolladores"/);
  assert.match(sitemap, /"\/hcu"/);
  assert.match(sitemap, /lang=en/);
  assert.match(robots, /sitemap\.xml/);
  assert.match(robots, /\/portal\//);
});

test("public research and HCU queries fail closed at deterministic operational limits", () => {
  const queries = read("lib/research/queries.ts");
  assert.match(queries, /PUBLIC_RESEARCH_RECORD_LIMIT = 250/);
  assert.match(queries, /PUBLIC_HCU_DOMAIN_LIMIT = 50/);
  assert.match(queries, /class PublicCollectionLimitError extends Error/);
  assert.match(queries, /if \(records\.length > limit\) throw new PublicCollectionLimitError\(collection\)/);
  assert.equal((queries.match(/\.limit\(PUBLIC_RESEARCH_RECORD_LIMIT \+ 1\)/g) ?? []).length, 4);
  assert.match(queries, /\.limit\(PUBLIC_HCU_DOMAIN_LIMIT \+ 1\)/);
  assert.match(queries, /\.limit\(MAX_PUBLIC_HCU_ATOMS \+ 1\)/);
  assert.match(queries, /\.limit\(MAX_PUBLIC_HCU_EDGES \+ 1\)/);
  assert.match(queries, /researchTopics\.area, researchTopics\.titleEs, researchTopics\.id/);
  assert.match(queries, /researchProjects\.category, researchProjects\.titleEs, researchProjects\.id/);
  assert.match(queries, /desc\(researchProposals\.publishedAt\), researchProposals\.id/);
  assert.match(queries, /hcuDomains\.sortOrder, hcuDomains\.id/);
  assert.match(queries, /hcuAtoms\.nameEs, hcuAtoms\.id/);
  assert.match(queries, /hcuHyperedges\.createdAt, hcuHyperedges\.id/);
});

test("bounded APIs disclose overflow and exports use the configured canonical origin", () => {
  const graph = read("app/api/v1/hcu/graph/route.ts");
  const topics = read("app/api/v1/research/topics/route.ts");
  const projects = read("app/api/v1/research/projects/route.ts");
  const exporter = read("app/api/v1/exports/research/route.ts");
  const spec = read("public/openapi.yaml");
  assert.match(graph, /error instanceof PublicCollectionLimitError/);
  assert.match(graph, /hcu_public_limit_exceeded/);
  assert.match(graph, /no se devuelve un grafo truncado/);
  assert.match(graph, /limits: \{ domains: PUBLIC_HCU_DOMAIN_LIMIT, atoms: MAX_PUBLIC_HCU_ATOMS, edges: MAX_PUBLIC_HCU_EDGES \}/);
  assert.match(topics, /public_collection_limit_exceeded/);
  assert.match(projects, /public_collection_limit_exceeded/);
  assert.match(exporter, /public_collection_limit_exceeded/);
  assert.match(exporter, /const origin = getSiteOrigin\(\)/);
  assert.match(exporter, /\{ tamv: `\$\{origin\}\/vocab\/` \}/);
  assert.doesNotMatch(exporter, /https:\/\/tamv\.online/);
  assert.match(spec, /maxItems: 250/);
  assert.match(spec, /maxItems: 50/);
  assert.match(spec, /maxItems: 1000/);
  assert.match(spec, /recordLimitPerCollection:/);
  assert.match(spec, /exceeded its operational record limit/);
});

test("the public contract uses an explicit allowlist for every GET route", () => {
  const spec = read("public/openapi.yaml");
  const paths = documentedPaths(spec);
  assert.equal(new Set(paths).size, paths.length, "OpenAPI paths must be unique");

  const publicGets = new Set([
    "/.well-known/jwks.json",
    "/api/health",
    "/api/health/ready",
    "/api/federation/heartbeat",
    "/api/isabella/status",
    "/api/isabella/eval",
    "/api/isabella-cero",
    "/api/v1/isabella/byte-runtime",
    "/api/v1/capabilities",
    "/api/public/knowledge-cells",
    "/api/public/knowledge-graph",
    "/api/push/status",
    "/api/public/atlas-cognitivo",
    "/api/public/atlas-live",
    "/api/public/atlas-cognitivo",
    "/api/public/document-archive",
    "/api/push/status",
    "/api/v1/evidence/timestamp",
    "/api/v1/research/doi",
    "/api/v1/observability/orchestrator",
    "/api/tamv-pass/metadata",
    "/api/community/chats",
    "/api/community/chats/[id]/messages",
    "/api/community/groups",
    "/api/community/groups/[id]",
    "/api/v1/hcu/community",
    "/api/public/atlas-cognitivo",
    "/api/push/status",
    "/api/forum/topics",
    "/api/forum/topics/[id]",
    "/api/forum/topics/[id]/replies",
    "/api/forum/attachments/[id]",
    "/api/forum/tags",
    "/api/forum/contributors",
    "/api/forum/topics/[id]/revisions",
    "/api/forum/topics/[id]/citation",
    "/api/v1/achievements",
    "/api/v1/community/status",
    "/api/v1/community/modules",
    "/api/v1/community/nexus",
    "/api/v1/community/members",
    "/api/v1/ecosystem",
    "/api/v1/ecosystem/metadata",
    "/api/v1/exports/research",
    "/api/v1/governance/provenance",
    "/api/v1/hcu/activity",
    "/api/v1/hcu/graph",
    "/api/v1/hcu/seed",
    "/api/v1/hcu/spec",
    "/api/v1/huggingface",
    "/api/v1/observability",
    "/api/v1/observability/insights",
    "/api/v1/observability/metrics",
    "/api/v1/observability/status",
    "/api/v1/isabella/ihdr/contract",
    "/api/v1/isabella/isrk/status",
    "/api/v1/trki/contract",
    "/api/telemetry/vitals/summary",
    "/api/v1/research/projects",
    "/api/v1/research/topics",
    "/api/v1/researchers",
    "/api/v1/standard",
    "/api/v1/standard/references",
    "/api/v1/standard/schema",
    "/api/v1/toip/health",
    "/api/v1/toip/lineage/[id]",
    "/api/v1/toip/log/checkpoint",
    "/api/v1/toip/log/integrity",
    "/api/v1/toip/records/[id]",
    "/api/v1/toip/records/[id]/proof",
    "/api/public/knowledge-cells",
    "/api/public/knowledge-graph",
  ]);
  const privateGets = new Set([
    "/api/auth/[...all]",
    "/api/account/export",
    "/api/admin/ai-usage",
    "/api/forum/moderation",
    "/api/forum/reports",
    "/api/forum/notifications",
    "/api/v1/attachments/evaluate",
    "/api/forum/notifications/preferences",
    "/api/cron/notifications",
    "/api/forum/me",
    "/api/forum/me/export",
    "/api/forum/topics/[id]/moderation",
    "/api/encyclopedia/private",
    "/api/encyclopedia/private/[slug]",
    "/api/encyclopedia/private/admin",
    "/api/v1/governance/evidence",
    "/api/v1/governance/creator",
    "/api/v1/governance/evolution",
    "/api/v1/governance/muo-tamv",
    "/api/evolution-engine/health",
    "/api/cron/evolution-engine",
    "/api/cron/federation-relay",
    "/api/v2/bookpi/evidence",
    "/api/isabella/local-lm",
    "/api/v1/governance/operations/[id]",
    "/api/v1/governance/operations/by-idempotency-key/[key]",
    "/api/v1/isabella/[...path]",
    "/api/v1/security/pqc/status",
    "/api/v1/opencode/models",
    "/api/v1/opencode/status",
    "/api/v1/opencode/usage",
    "/api/v1/isabella/hypercore/health",
    "/api/v1/isabella/hypercore/metrics",
    "/api/v1/msr/[...path]",
    "/api/v1/tts-ledger/[...path]",
    "/api/billing/me",
    "/api/marketplace/connect",
    "/api/marketplace/products",
    "/api/v1/community/membership",
    "/api/encyclopedia/private",
    "/api/encyclopedia/private/[slug]",
    "/api/encyclopedia/private/admin",
    "/api/lgs/audit",
    "/api/memberships/course-progress",
    "/api/social-relay/publications",
    "/api/social-relay/publications/[id]/image",
    "/api/v2/msr/federation/status",
    "/api/v1/federation/status",
    "/api/v1/federation/domains",
    "/api/v1/federation/domains/[code]/audit/verify",
    "/api/v1/federation/events",
    "/api/v1/federation/nodes",
    "/api/v1/federation/jobs/[jobId]",
    "/api/v1/citemesh/monitoring",
    "/api/v1/citemesh/rooms",
    "/api/v1/citemesh/internal/maintenance",
    "/api/v2/msr/checkpoints",
    "/api/v2/msr/checkpoints/[id]/proof",
    "/api/v2/msr/receipts/[id]",
    "/api/v2/msr/isabella",
    "/api/v2/msr/isabella/aibom",
    "/api/v2/msr/isabella/heartbeat",
    "/api/v2/agent-sessions",
    "/api/v2/agent-sessions/[id]",
    "/api/v2/agent-sessions/[id]/events",
    "/api/v1/citemesh/internal/maintenance",
    "/api/v1/citemesh/monitoring",
    "/api/v1/citemesh/rooms",
    "/api/v1/collaboration/contributions",
    "/api/v1/collaboration/contributions/[id]",
    "/api/v1/collaboration/events",
    "/api/v1/collaboration/events/verify",
    "/api/v1/collaboration/github/oauth/callback",
    "/api/v1/collaboration/grants",
    "/api/v1/collaboration/identity",
    "/api/v1/collaboration/migrations",
    "/api/v1/collaboration/projects",
    "/api/v1/collaboration/promotions",
    "/api/v1/hcu/runs",
    "/api/v1/hcu/runs/[id]/export",
    "/api/v1/orcid/connection",
    "/api/v1/zenodo/connection",
    "/api/v1/zenodo/oauth/callback",
    "/api/v1/orcid/oauth/callback",
    "/api/v1/orcid/coauthor-invitations",
    "/api/v1/orcid/works/[proposalId]",
    "/api/v1/research/proposals",
    "/api/v1/research/proposals/[id]/evidence",
    "/api/v1/researcher-profile",
    "/api/forum/notifications",
    "/api/v1/pat/audit",
    "/api/v1/pat/maps",
    "/api/v1/pat/privacy/requests",
    "/api/integrations/figshare/status",
    "/api/integrations/figshare/articles",
    "/api/integrations/figshare/articles/[id]",
    "/api/v1/citemesh/internal/maintenance",
    "/api/v1/citemesh/monitoring",
    "/api/v1/citemesh/rooms",
    "/api/v1/economy",
  ]);

  const allGets = getRoutes().sort();
  assert.deepEqual(
    allGets.filter((path) => !publicGets.has(path) && !privateGets.has(path)),
    [],
    "every GET route must be classified explicitly",
  );
  for (const path of publicGets) {
    const openApiPath = toOpenApiPath(path);
    assert.ok(paths.includes(openApiPath), "undocumented public GET route: " + path);
    assert.ok(hasOpenApiOperation(spec, openApiPath, "get"), "OpenAPI path lacks GET operation: " + path);
  }
  for (const path of privateGets) {
    assert.equal(paths.includes(toOpenApiPath(path)), false, "private GET route must not be published: " + path);
  }

  assert.ok(paths.includes("/api/v1/tamv-pass/verify"));
  assert.match(spec, /post:\s*\n\s*operationId: verifyTamvPassAccessTokenOffline/);
  for (const schema of ["RuntimeProvenanceStatus", "HcuSeedSummary", "TamvPassVerification"]) {
    assert.match(spec, new RegExp(`#/components/schemas/${schema}`));
    assert.match(spec, new RegExp(`    ${schema}:`));
  }
});
