// Captures the original Error out-of-band so server.ts can recover the stack
// when h3 has already swallowed the throw into a generic 500 Response.

let lastCapturedError: { error: unknown; at: number } | undefined;
const TTL_MS = 5_000;

function record(error: unknown) {
  lastCapturedError = { error, at: Date.now() };
}

// Error messages, stacks, causes, and arbitrary console arguments may contain
// request data or credentials. Keep this logger deliberately content-free.
export function describeError(error: unknown): string {
  return error instanceof Error ? 'Error details withheld' : 'Diagnostic details withheld';
}

function isErrorLike(value: unknown): value is Error {
  return value instanceof Error;
}

// Preserve Error values for in-process recovery, but never forward request-controlled
// messages, stacks, or other arguments to the log pipeline.
const originalConsoleError = console.error.bind(console);
console.error = (...args: unknown[]) => {
  let errorCount = 0;
  for (const arg of args) {
    if (!isErrorLike(arg)) continue;
    record(arg);
    errorCount += 1;
  }
  originalConsoleError('[Genesis] error captured; details withheld', { errorCount });
};

if (typeof globalThis.addEventListener === 'function') {
  globalThis.addEventListener('error', (event) => record((event as ErrorEvent).error ?? event));
  globalThis.addEventListener('unhandledrejection', (event) =>
    record((event as PromiseRejectionEvent).reason)
  );
}

export function consumeLastCapturedError(): unknown {
  if (!lastCapturedError) return undefined;
  if (Date.now() - lastCapturedError.at > TTL_MS) {
    lastCapturedError = undefined;
    return undefined;
  }
  const { error } = lastCapturedError;
  lastCapturedError = undefined;
  return error;
}
