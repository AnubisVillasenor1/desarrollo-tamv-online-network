/** Error de protocolo TOIP: la solicitud es válida como JSON pero incumple una regla. */
export class ToipError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ToipError";
  }
}
