/**
 * Quita las barras finales de una URL sin expresión regular: el retroceso de `/\/+$/`
 * sobre cadenas con muchas barras es cuadrático.
 */
export function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 0x2f) end -= 1;
  return value.slice(0, end);
}
