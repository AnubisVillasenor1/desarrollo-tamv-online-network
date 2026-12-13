export function parseOffset(value) {
  const offset = Number(value ?? 0);
  return Number.isSafeInteger(offset) && offset >= 0 ? Math.min(offset, 100000) : 0;
}
