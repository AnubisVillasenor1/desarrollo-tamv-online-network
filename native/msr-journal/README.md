# MSR journal de borde (native)

Diario WAL portable en C11 para validadores de borde MSR-F: la reserva de un
padre con su hijo se hace durable (append + sync) **antes** de firmar o
transmitir. Registro fijo de 156 bytes little-endian, CRC32 y cadena SHA-256,
fork bloqueado, replay idempotente y marca de agua anti-rollback.

## Uso

```sh
make -C native/msr-journal test
make -C native/msr-journal test-sanitize   # ASan + UBSan si están disponibles
```

## Límites honestos

- **Sin MAC ni firma no es tamper-proof.** Quien pueda reescribir el archivo
  completo puede recomputar CRC y cadena, o truncarlo a un prefijo válido.
  La marca de agua solo protege si un par aporta la altura atestiguada.
- Un registro completo corrupto es fallo cerrado (`MSR_J_E_CORRUPT`); solo se
  descarta una cola parcial por escritura interrumpida.
- Tras un fallo de commit el journal queda envenenado
  (`MSR_J_E_POISONED`) hasta reabrir: nunca se anexa tras bytes dudosos.
- Sin concurrencia interna: un solo hilo/proceso por diario, con lock
  exclusivo del llamador. No embeber en Vercel (FS efímero, multi-instancia).
- `zephyr/msr_journal_zephyr.c` es **experimental: no compilado ni probado
  en placa** en esta entrega. Requiere SDK, board, `prj.conf` y `/lfs`
  montado. La firma Ed25519 del borde no está incluida.
- Los adjuntos `msr_journal_V2.h` y `msr_journal_V3.c` eran duplicados
  exactos; aquí hay una sola copia y el formato en disco es v1 (no hay V3).
