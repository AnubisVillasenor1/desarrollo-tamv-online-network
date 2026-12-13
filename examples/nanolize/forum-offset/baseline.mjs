export function parseOffset(value) {
  if (value === null || value === undefined) {
    return 0;
  }
  const offset = Number(value);
  const isSafe = Number.isSafeInteger(offset);
  if (isSafe === false) {
    return 0;
  }
  if (offset < 0) {
    return 0;
  }
  if (offset > 100000) {
    return 100000;
  }
  return offset;
}
