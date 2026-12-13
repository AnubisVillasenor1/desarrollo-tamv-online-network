import assert from "node:assert/strict";
import test from "node:test";
import { readLimitedText } from "../lib/http/read-limited-text.ts";

function requestWithBody(chunks, headers = new Headers(), cancelReader = async () => {}) {
  let index = 0;
  return {
    headers,
    body: {
      getReader() {
        return {
          async read() {
            if (index >= chunks.length) return { done: true, value: undefined };
            return { done: false, value: chunks[index++] };
          },
          async cancel() { await cancelReader(); },
          releaseLock() {},
        };
      },
    },
  };
}

const bytes = (value) => new TextEncoder().encode(value);

test("bounded reader counts UTF-8 bytes and rejects oversized streaming bodies", async () => {
  const accepted = await readLimitedText(requestWithBody([bytes('{"x":"é"}')]), 10);
  assert.deepEqual(accepted, { ok: true, text: '{"x":"é"}' });

  const rejected = await readLimitedText(requestWithBody([bytes('{"x":"'), bytes("é"), bytes('"}')]), 9);
  assert.deepEqual(rejected, { ok: false, reason: "too_large" });
});

test("bounded reader rejects oversized and malformed declared lengths", async () => {
  const tooLarge = await readLimitedText(requestWithBody([], new Headers({ "content-length": "11" })), 10);
  assert.deepEqual(tooLarge, { ok: false, reason: "too_large" });

  const invalid = await readLimitedText(requestWithBody([], new Headers({ "content-length": "-1" })), 10);
  assert.deepEqual(invalid, { ok: false, reason: "invalid_length" });
});

test("bounded reader preserves 413 classification when stream cancellation fails", async () => {
  const rejected = await readLimitedText(
    requestWithBody([bytes("123456"), bytes("7890")], new Headers(), async () => {
      throw new Error("stream cancellation failed");
    }),
    8,
  );
  assert.deepEqual(rejected, { ok: false, reason: "too_large" });
});

test("bounded reader rejects unsafe declared lengths and invalid limits", async () => {
  const unsafe = await readLimitedText(
    requestWithBody([], new Headers({ "content-length": "9007199254740992" })),
    10,
  );
  assert.deepEqual(unsafe, { ok: false, reason: "invalid_length" });

  assert.deepEqual(await readLimitedText(requestWithBody([]), -1), {
    ok: false,
    reason: "unreadable",
  });
});
