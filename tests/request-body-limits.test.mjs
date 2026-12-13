import assert from "node:assert/strict";
import test from "node:test";
import { readLimitedText } from "../lib/http/read-limited-text.ts";

function requestWithBody(chunks, headers = new Headers()) {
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
          async cancel() {},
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
