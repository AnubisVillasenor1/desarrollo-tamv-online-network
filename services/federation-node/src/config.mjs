/**
 * Strict parsing for bounded integer environment configuration.
 * Missing values use the declared default; malformed values fail startup rather
 * than silently propagating NaN into timers, sockets, or quorum logic.
 */
export function boundedIntegerEnv(name, fallback, minimum, maximum) {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  if (!/^-?\d+$/u.test(raw.trim())) {
    throw new Error("CONFIG_INTEGER_INVALID_" + name);
  }
  const value = Number(raw.trim());
  if (!Number.isSafeInteger(value)) {
    throw new Error("CONFIG_INTEGER_INVALID_" + name);
  }
  return Math.max(minimum, Math.min(maximum, value));
}
