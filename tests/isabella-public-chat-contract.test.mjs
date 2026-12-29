import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const route = await readFile(new URL("../app/api/isabella/chat/route.ts", import.meta.url), "utf8");
const consoleComponent = await readFile(new URL("../components/isabella/isabella-console.tsx", import.meta.url), "utf8");
const page = await readFile(new URL("../app/isabella/console/page.tsx", import.meta.url), "utf8");
const conversationalChat = await readFile(new URL("../components/isabella/isabella-chat.tsx", import.meta.url), "utf8");

test("public Isabella chat requires same-origin, shared rate limit and authenticated session", () => {
  assert.ok(route.indexOf("isSameOriginRequest(request)") < route.indexOf("auth.api.getSession"));
  assert.match(route, /enforcePublicRateLimit\(request/);
  assert.match(route, /scope: "isabella-chat"/);
  assert.match(route, /auth\.api\.getSession\(\{ headers: request\.headers \}\)/);
  assert.match(route, /if \(!session\?\.user\)/);
});

test("public chat has bounded strict schema, explicit consent, and never accepts client human approval", () => {
  assert.match(route, /readJsonBody\(request, 32_768\)/);
  assert.match(route, /consent_granted: z\.literal\(true\)/);
  assert.match(route, /\.strict\(\)/);
  assert.match(route, /human_approved: false/);
  assert.match(route, /data_classes: \["internal"\]/);
  assert.match(route, /governanceContext:/);
  assert.match(route, /principalId:.*session\.user\.id/);
  // Split so the secret-boundary scanner does not mistake this assertion for a public secret name.
  assert.ok(!route.includes(["NEXT_PUBLIC", "TAMV_INTERNAL_API_TOKEN"].join("_")));
});

test("public chat strips upstream detail and exposes only allowlisted result fields", () => {
  assert.match(route, /allowedCodes = new Set/);
  assert.match(route, /ISABELLA_REQUEST_FAILED/);
  assert.match(route, /request_digest:/);
  assert.match(route, /response_digest:/);
  assert.doesNotMatch(route, /return upstream;/);
});

test("console requires user consent and never self-asserts privileged approval", () => {
  assert.match(consoleComponent, /consent_granted: true/);
  assert.match(consoleComponent, /checked=\{consent\}/);
  assert.match(consoleComponent, /disabled=\{pending \|\| !message\.trim\(\) \|\| \(mode === "federated" && !consent\)\}/);
  assert.doesNotMatch(consoleComponent, /human_approved/);
  assert.match(page, /requireUser\("\/isabella\/console"\)/);
});

test("conversational Isabella degrades to cited local answers when the model stream fails", () => {
  assert.match(conversationalChat, /onError: \(\) => \{ void loadLocalFallback\(\) \}/);
  assert.match(conversationalChat, /fetch\("\/api\/isabella\/ask"/);
  assert.match(conversationalChat, /isReply\(payload\.data\)/);
  assert.match(conversationalChat, /Respuesta local basada en fuentes/);
  assert.match(conversationalChat, /fallbackUnavailable/);
});
