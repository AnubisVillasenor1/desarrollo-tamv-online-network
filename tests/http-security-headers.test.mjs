import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const config = await readFile(new URL("../next.config.mjs", import.meta.url), "utf8");

test("global response headers include baseline browser hardening", () => {
  const expected = [
    ["X-Content-Type-Options", "nosniff"],
    ["X-DNS-Prefetch-Control", "off"],
    ["X-Permitted-Cross-Domain-Policies", "none"],
    ["Origin-Agent-Cluster", "?1"],
    ["Referrer-Policy", "strict-origin-when-cross-origin"],
    ["Strict-Transport-Security", "max-age=63072000; includeSubDomains"],
    ["X-Frame-Options", "SAMEORIGIN"],
  ];
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  for (const [name, value] of expected) {
    assert.match(
      config,
      new RegExp("key: ['\"]" + esc(name) + "['\"],\\s*value: ['\"]" + esc(value) + "['\"]"),
      "missing or changed security header: " + name,
    );
  }
});

test("CSP remains report-only until deployed resource compatibility is measured", () => {
  assert.match(config, /Content-Security-Policy-Report-Only/);
  assert.doesNotMatch(config, /key:\s*['"]Content-Security-Policy['"]/);
  assert.match(config, /frame-ancestors 'self'/);
  assert.match(config, /object-src/);
});

test("private build evidence is not cached", () => {
  assert.match(config, /source: '\/build-evidence\.json'[\s\S]*?Cache-Control['"], value: 'no-store'/);
});
