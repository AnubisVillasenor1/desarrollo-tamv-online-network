import assert from "node:assert/strict";
import test from "node:test";

import { dispatchToNetwork } from "../lib/social-relay-dispatchers.ts";

const text = "Evidencia TAMV: publicación verificable.";

function fakeFetch(handler) {
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push({ url, init });
    return handler(url, init);
  };
  return { calls, fetchFn };
}

function jsonResponse(status, body, headers = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    headers: { get: (name) => headers[name.toLowerCase()] ?? null },
  };
}

test("cada red sin credenciales bloquea con las variables exactas y no marca publicado", async () => {
  const expected = {
    telegram: "TAMV_SOCIAL_TELEGRAM_BOT_TOKEN",
    x: "TAMV_SOCIAL_X_ACCESS_TOKEN",
    linkedin: "TAMV_SOCIAL_LINKEDIN_ACCESS_TOKEN",
    reddit: "TAMV_SOCIAL_REDDIT_ACCESS_TOKEN",
    threads: "TAMV_SOCIAL_THREADS_ACCESS_TOKEN",
    instagram: null,
  };
  for (const [network, varName] of Object.entries(expected)) {
    const result = await dispatchToNetwork(network, {
      text, env: {}, fetchFn: async () => { throw new Error("no debe llamar a la red"); },
    });
    assert.equal(result.ok, false, network);
    assert.equal(result.verifiedByPlatform, false);
    if (varName) {
      assert.equal(result.code, "BLOCKED_MISSING_CREDENTIALS", network);
      assert.ok(result.blockedBy.includes(varName), `${network} debe nombrar ${varName}`);
    } else {
      assert.equal(result.code, "BLOCKED_PRODUCT_DECISION", network);
    }
  }
});

test("Telegram publica con sendMessage y construye URL verificable del canal", async () => {
  const { calls, fetchFn } = fakeFetch(() => jsonResponse(200, { ok: true, result: { message_id: 42 } }));
  const result = await dispatchToNetwork("telegram", {
    text, env: {
      TAMV_SOCIAL_TELEGRAM_BOT_TOKEN: "123:abc",
      TAMV_SOCIAL_TELEGRAM_CHAT_ID: "-1001234567890",
      TAMV_SOCIAL_TELEGRAM_CHANNEL_USERNAME: "@tamv_online",
    }, fetchFn,
  });
  assert.equal(result.ok, true);
  assert.equal(result.externalUrl, "https://t.me/tamv_online/42");
  assert.equal(calls[0].url, "https://api.telegram.org/bot123%3Aabc/sendMessage");
  assert.deepEqual(JSON.parse(calls[0].init.body).chat_id, "-1001234567890");
});

test("X publica con OAuth Bearer y usa el id devuelto por la plataforma", async () => {
  const { calls, fetchFn } = fakeFetch(() => jsonResponse(201, { data: { id: "1842" } }));
  const result = await dispatchToNetwork("x", {
    text: "x".repeat(400), env: { TAMV_SOCIAL_X_ACCESS_TOKEN: "tok" }, fetchFn,
  });
  assert.equal(result.ok, true);
  assert.equal(result.externalUrl, "https://x.com/i/web/status/1842");
  assert.equal(calls[0].init.headers.Authorization, "Bearer tok");
  assert.equal(JSON.parse(calls[0].init.body).text.length, 280);
});

test("LinkedIn usa la cabecera x-restli-id como identificador de plataforma", async () => {
  const { calls, fetchFn } = fakeFetch(() => jsonResponse(201, {}, { "x-restli-id": "urn:li:share:987" }));
  const result = await dispatchToNetwork("linkedin", {
    text, env: {
      TAMV_SOCIAL_LINKEDIN_ACCESS_TOKEN: "tok", TAMV_SOCIAL_LINKEDIN_AUTHOR_URN: "urn:li:person:abc",
    }, fetchFn,
  });
  assert.equal(result.ok, true);
  assert.equal(result.externalUrl, "https://www.linkedin.com/feed/update/urn:li:share:987");
  assert.equal(calls[0].init.headers["LinkedIn-Version"], "202401");
});

test("Reddit rechaza si la API devuelve errores y publica si devuelve id", async () => {
  const denied = await dispatchToNetwork("reddit", {
    text, title: "TAMV", env: { TAMV_SOCIAL_REDDIT_ACCESS_TOKEN: "tok", TAMV_SOCIAL_REDDIT_SUBREDDIT: "r/tamv" },
    fetchFn: async () => jsonResponse(200, { json: { errors: [["RATELIMIT", "too fast"]] } }),
  });
  assert.equal(denied.ok, false);
  assert.equal(denied.code, "PLATFORM_REJECTED");

  const okFetch = fakeFetch(() => jsonResponse(200, { json: { errors: [], data: { id: "abc", url: "https://www.reddit.com/r/tamv/comments/abc" } } }));
  const ok = await dispatchToNetwork("reddit", {
    text, title: "TAMV", env: { TAMV_SOCIAL_REDDIT_ACCESS_TOKEN: "tok", TAMV_SOCIAL_REDDIT_SUBREDDIT: "r/tamv" }, fetchFn: okFetch.fetchFn,
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.externalPostId, "abc");
});

test("Threads crea el contenedor y solo publica con creación confirmada", async () => {
  const { calls, fetchFn } = fakeFetch((url) => {
    if (url.endsWith("/threads")) return jsonResponse(200, { id: "container-1" });
    return jsonResponse(200, { id: "post-77" });
  });
  const result = await dispatchToNetwork("threads", {
    text, env: {
      TAMV_SOCIAL_THREADS_ACCESS_TOKEN: "tok", TAMV_SOCIAL_THREADS_USER_ID: "u1", TAMV_SOCIAL_THREADS_USERNAME: "tamv",
    }, fetchFn,
  });
  assert.equal(result.ok, true);
  assert.equal(result.externalUrl, "https://www.threads.net/@tamv/post/post-77");
  assert.equal(calls.length, 2);
  assert.match(calls[1].init.body, /creation_id=container-1/);
});

test("un fallo de red no equivale a publicación", async () => {
  const result = await dispatchToNetwork("telegram", {
    text, env: { TAMV_SOCIAL_TELEGRAM_BOT_TOKEN: "t", TAMV_SOCIAL_TELEGRAM_CHAT_ID: "1" },
    fetchFn: async () => { throw new Error("down"); },
  });
  assert.equal(result.ok, false);
  assert.equal(result.code, "PLATFORM_UNREACHABLE");
});
