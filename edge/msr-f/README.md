# MSR-F v2 · diario del borde (fuente C)

**Estado:** núcleo portable **compilado y probado en host** (2026-12-12) con
Zig 0.14.1 (`zig cc`, Clang) y `-std=c11 -O2 -Wall -Wextra -Werror`; la prueba de
host termina con `journal: todas las pruebas pasaron`. El enlace Zephyr/LittleFS
sigue **sin compilar** (requiere SDK y placa), y no hay pruebas de hardware ni de
corte de energía real. No es producción y no sustituye un WAL del sistema.

## Contenido

| Archivo | Papel |
|---|---|
| `msr_journal.h` | Contrato del diario: códigos de retorno, estructura y regla «reservar antes de firmar». |
| `msr_journal.c` | Núcleo portable: trama fija de 156 bytes, CRC-32/IEEE, cadena SHA-256, marcas de agua y anti-rollback. |
| `test/test_journal.c` | Pruebas de host con almacén en memoria, inyección de fallos y SHA-256 propio. |
| `msr_journal_zephyr.c` | Enlace a Zephyr/LittleFS. **No compilado**: requiere SDK y placa. |

## Invariantes que el código intenta garantizar

- `msr_j_reserve()` devuelve éxito **solo después** de `append` + `sync`; si el
  `sync` falla, el llamador no debe firmar.
- Un `(federación, carril, ranura, época, padre)` no puede apuntar a dos hijos.
- Al reabrir, una cola parcial al final se trunca; una corrupción en medio falla
  de forma cerrada (`MSR_J_E_CORRUPT`), igual que una cadena rota o una secuencia
  no contigua.
- La marca de agua persistida no puede ser superada por una cabeza local más
  corta: `msr_j_check_rollback()` devuelve `MSR_J_E_ROLLBACK` y el nodo entra en N5.
- La trama usa little-endian explícito y CRC-32/IEEE sobre los primeros 152 bytes.

## Compilar y probar en host

Requiere un compilador C11 con `make` (Linux/macOS/WSL) o Zig en Windows:

```bash
make test        # cc -std=c11 -O2 -Wall -Wextra -Werror
make asan        # ASan + UBSan (requiere toolchain con sanitizers)
# Windows sin cl/cc:
#   Zig 0.14.1: zig cc -std=c11 -O2 -Wall -Wextra -Werror \
#     -o build/test_journal.exe msr_journal.c test/test_journal.c
#   build\test_journal.exe
```

La prueba usa `CHECK()` en lugar de `assert()`: `assert` desaparece con `NDEBUG`
y convertiría las pruebas en no-ops silenciosos bajo `-O2`/`-DNDEBUG`. Ese
defecto se corrigió al vendorizar el paquete.

## Límites conocidos

- El SHA-256 del host es una implementación de prueba; en Zephyr se usa
  `psa_hash_compute`.
- La firma del borde no está implementada: el enlace Zephyr solo verifica SHA-256.
  Mbed TLS integrado en Zephyr no implementa Ed25519, así que la biblioteca de
  firma debe elegirse y fijarse por commit.
- La tabla de padres gastados es de tamaño fijo (`msr_j_spent_t *`). Al llenarse,
  `msr_j_reserve()` devuelve `MSR_J_E_FULL` y el nodo no firma; no hay compactación.
- No hay pruebas de partición, reinicio con corte de energía real ni hardware.

## Endurecimiento: diario cerrado tras fallo de escritura

Si `append` o `sync` fallan, el diario queda marcado `failed` y rechaza nuevas reservas (`MSR_J_E_IO`) hasta reabrir con `msr_j_open()`. Sin esto, un registro no confirmado y el siguiente comparten número de secuencia y el arranque posterior lo trata como cadena rota (N5). Un último registro de tamaño completo pero ilegible se descarta como escritura interrumpida (`truncated_bytes` lo informa); el llamador decide si eso es aceptable sin marca de agua de pares.
