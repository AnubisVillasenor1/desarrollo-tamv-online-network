import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8")

test("homepage includes the research MCP visual entry point", () => {
  const home = read("components/tamv-institutional-site.tsx")
  const spotlight = read("components/tamv-mcp-spotlight.tsx")
  const styles = read("components/tamv-mcp-spotlight.module.css")
  assert.match(home, /TamvMcpSpotlight/)
  assert.match(spotlight, /\/visuals\/tamv-pat-bridge\.svg/)
  assert.match(spotlight, /\/mcp/)
  assert.match(styles, /prefers-reduced-motion/)
})

test("MCP explainer distinguishes declared integration from verified deployment", () => {
  const page = read("app/mcp/page.tsx")
  const flow = read("public/visuals/alphaxiv-mcp-flow.svg")
  assert.ok(page.includes("api.alphaxiv.org/mcp/v1"))
  assert.match(page, /\/visuals\/tamv-research-atlas-evolved\.svg/)
  assert.match(page, /[Ee]l código por sí solo no demuestra que el despliegue público esté activo/)
  assert.match(page, /ALPHAXIV_MCP_API_KEY/)
  assert.match(page, /no implementa el inicio de sesión OAuth/)
  assert.match(flow, /La clave API permanece en el servidor/)
  assert.match(flow, /TAMV GOVERNED GATEWAY/)
})

test("alphaXiv client fixes the upstream URL and does not forward MCP session identifiers", () => {
  const client = read("services/isabella/src/mcp/alphaxiv-client.ts")
  const clientUrls = client.match(/https?:\/\/[^\s"'`<>)]+/g) ?? []
  assert.ok(clientUrls.some((href) => href.startsWith("https://api.alphaxiv.org/mcp/v1")))
  assert.match(client, /authorization:\s*'Bearer '\s*\+\s*options\.apiKey/)
  assert.match(client, /redirect:\s*'error'/)
  assert.doesNotMatch(client, /mcp-session-id['"]\s*:/i)
  assert.match(client, /MAX_RESPONSE_BYTES/)
  assert.match(client, /notifications\/initialized/)
  assert.match(client, /initialize.*protocolVersion/s)
})


test("alphaXiv write-tool policy defaults to disabled and can only be enabled explicitly", () => {
  const server = read("services/isabella/src/server.ts")
  const env = read("services/isabella/.env.example")
  const docs = read("docs/mcp/alphaxiv-mcp-bridge.md")
  assert.match(server, /ALPHAXIV_MCP_ALLOW_MUTATIONS === 'true'/)
  assert.match(server, /ALPHAXIV_READ_ONLY_TOOLS = new Set\(\[/)
  assert.match(server, /isAlphaXivToolExposed\(tool\.name\)/)
  assert.match(server, /ALPHAXIV_PRIVATE_TOOLS = new Set\(\[/)
  assert.match(server, /ALPHAXIV_MODEL_BUDGET_TOOLS = new Set\(\[\x27discover_papers\x27\]\)/)
  assert.match(server, /ALPHAXIV_MCP_ALLOW_PRIVATE_LIBRARY === \x27true\x27/)
  assert.match(server, /ALPHAXIV_MCP_ALLOW_MODEL_DISCOVERY === \x27true\x27/)
  assert.match(server, /if \(!alphaXivMutationsEnabled\(\) && !isAlphaXivReadOnlyTool\(name\)\)/)
  assert.match(env, /ALPHAXIV_MCP_ALLOW_MUTATIONS=false/)
  assert.match(env, /ALPHAXIV_MCP_ALLOW_PRIVATE_LIBRARY=false/)
  assert.match(env, /ALPHAXIV_MCP_ALLOW_MODEL_DISCOVERY=false/)
  assert.match(docs, /hidden and rejected by default/)
})


test("submission policy requires upload instructions, truthful AI disclosure, and default-deny account writes", () => {
  const page = read("app/mcp/page.tsx")
  const docs = read("docs/mcp/alphaxiv-mcp-bridge.md")
  assert.match(page, /mcp-submissions-heading/)
  assert.match(page, /get_upload_instructions/)
  assert.match(page, /50 MB/)
  assert.match(page, /ai_disclosure/)
  assert.match(page, /ALPHAXIV_MCP_ALLOW_MUTATIONS=true/)
  assert.match(page, /ALPHAXIV_MCP_ALLOW_PRIVATE_LIBRARY=true/)
  assert.match(page, /ALPHAXIV_MCP_ALLOW_MODEL_DISCOVERY=true/)
  assert.match(docs, /hidden and rejected by default/)
})

 
test("blog guidance distinguishes TAMV recommendations from alphaXiv capabilities", () => {
  const page = read("app/mcp/page.tsx")
  const docs = read("docs/mcp/alphaxiv-mcp-bridge.md")
  assert.match(page, /mcp-blog-format-heading/)
  assert.match(page, /no un formato oficial de alphaXiv/)
  assert.match(page, /no demuestra que TAMV pueda crear o publicar entradas de blog/)
  assert.match(docs, /TAMV editorial recommendation/)
  assert.match(docs, /get_upload_instructions/)
})

 
test("inbound MCP advertises modern stateless and legacy initialization modes", () => {
  const server = read("services/isabella/src/server.ts")
  const client = read("services/isabella/src/mcp/alphaxiv-client.ts")
  const page = read("app/mcp/page.tsx")
  const docs = read("docs/mcp/alphaxiv-mcp-bridge.md")
  assert.match(server, /TAMV_MCP_MODERN_PROTOCOL_VERSION = '2026-07-28'/)
  assert.match(server, /method === 'server\/discover'/)
  assert.match(server, /io\.modelcontextprotocol\/protocolVersion/)
  assert.match(server, /io\.modelcontextprotocol\/serverInfo/)
  assert.match(server, /method === 'initialize'/)
  assert.match(client, /ALPHAXIV_MCP_PROTOCOL_VERSION = '2025-11-25'/)
  assert.match(page, /2026-07-28 \(TAMV\) · 2025-11-25 \(alphaXiv\)/)
  assert.match(docs, /TAMV inbound server/)
  assert.match(docs, /alphaXiv upstream/)
})
