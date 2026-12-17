import assert from "node:assert/strict";
import test from "node:test";
import { buildFigshareClient, FigshareApiError } from "../lib/integrations/figshare-core.ts";

function response(value, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json" } });
}

test("tokenless client reports unconfigured and refuses requests", async () => {
  const client = buildFigshareClient({ token: "", fetchImpl: async () => { throw new Error("should not fetch"); } });
  assert.equal(client.isConfigured(), false);
  await assert.rejects(client.listMyArticles(), /FIGSHARE_TOKEN_NOT_CONFIGURED/);
});

test("account article listing uses Figshare token scheme and bounded pagination", async () => {
  let seen;
  const client = buildFigshareClient({
    token: "figshare-test-token-123456",
    fetchImpl: async (url, init) => { seen = { url: String(url), init }; return response([{ id: 8, title: "TAMV dataset" }]); },
  });
  const articles = await client.listMyArticles(2, 10);
  assert.equal(articles.length, 1);
  assert.equal(seen.url, "https://api.figshare.com/v2/account/articles?page=2&page_size=10");
  assert.equal(new Headers(seen.init.headers).get("authorization"), "token figshare-test-token-123456");
  await assert.rejects(client.listMyArticles(0, 10), /FIGSHARE_PAGE_INVALID/);
});

test("draft creation validates metadata and does not publish", async () => {
  let seen;
  const client = buildFigshareClient({
    token: "figshare-test-token-123456",
    fetchImpl: async (url, init) => { seen = { url: String(url), init }; return response({ id: 42, title: "TAMV corpus release" }, 201); },
  });
  const draft = await client.createDraft({
    title: "TAMV corpus release",
    description: "Curated research metadata for human review.",
    tags: ["TAMV", "open science"],
  });
  assert.equal(draft.id, 42);
  assert.equal(seen.url, "https://api.figshare.com/v2/account/articles");
  assert.equal(seen.init.method, "POST");
  assert.equal(JSON.parse(seen.init.body).defined_type, 3);
  await assert.rejects(client.createDraft({ title: "x", description: "short" }), /FIGSHARE_TITLE_INVALID/);
});

test("upstream failures are redacted and HTTPS host is constrained", async () => {
  const client = buildFigshareClient({
    token: "figshare-test-token-123456",
    fetchImpl: async () => new Response("secret-bearing body", { status: 401 }),
  });
  await assert.rejects(client.listMyArticles(), (error) => error instanceof FigshareApiError && error.code === "AUTHORIZATION_FAILED" && !error.message.includes("secret-bearing"));
  assert.throws(() => buildFigshareClient({ token: "figshare-test-token-123456", baseUrl: "http://localhost:3000" }), /FIGSHARE_BASE_URL_UNSAFE/);
  assert.throws(() => buildFigshareClient({ token: "figshare-test-token-123456", baseUrl: "https://attacker.example/api" }), /FIGSHARE_BASE_URL_UNSAFE/);
});
