export type LimitedTextResult =
  | { ok: true; text: string }
  | { ok: false; reason: "too_large" | "invalid_length" | "unreadable" };

async function cancelRequestBody(request: Request): Promise<void> {
  try {
    await request.body?.cancel();
  } catch {
    // Cancellation is best-effort; preserve the original validation result.
  }
}

export async function readLimitedText(request: Request, maxBytes: number): Promise<LimitedTextResult> {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 0) {
    return { ok: false, reason: "unreadable" };
  }

  const declared = request.headers.get("content-length");
  if (declared !== null) {
    if (!/^\\d+$/.test(declared) || !Number.isSafeInteger(Number(declared))) {
      await cancelRequestBody(request);
      return { ok: false, reason: "invalid_length" };
    }
    if (Number(declared) > maxBytes) {
      await cancelRequestBody(request);
      return { ok: false, reason: "too_large" };
    }
  }

  const reader = request.body?.getReader();
  if (!reader) return { ok: true, text: "" };

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        try {
          await reader.cancel();
        } catch {
          // Do not downgrade an established size violation if cancellation fails.
        }
        return { ok: false, reason: "too_large" };
      }
      chunks.push(value);
    }

    const bytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return { ok: true, text: new TextDecoder("utf-8", { fatal: true }).decode(bytes) };
  } catch {
    return { ok: false, reason: "unreadable" };
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // A broken stream must not mask the established result.
    }
  }
}
