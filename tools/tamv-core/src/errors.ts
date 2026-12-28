/** Todo fallo del núcleo es explícito y tiene código: nunca se sustituye un dato ausente. */
export class TamvError extends Error {
  constructor(readonly code: string, message: string) {
    super(`${code}: ${message}`);
    this.name = "TamvError";
  }
}
