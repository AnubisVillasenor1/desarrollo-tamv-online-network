# Phase 4 — SSAC 1/14 (plan de laboratorio real, NO completado)

**Estado:** `SIMULACIÓN LÓGICA PASS` / `PRUEBA REAL SSAC NO DEMOSTRADA`

## Evidencia existente (simulación)
- `evidence/isrk/phase4-ssac-simulation-matrix.json` — matriz lógica 14/14 PASS_SIMULATION.
- Limite: misma máquina/proceso lógico, sin aislamiento L3/L4, sin compromiso real controlado, sin partición de red real.

## Requisitos para declarar SSAC 1/14 demostrado (pendiente)
1. 14 runtimes desplegados en dominios de aislamiento reales (L3/L4: host/VM separados, credenciales/almacenamiento/admin separados).
2. Repetir 14 pruebas: en cada una un runtime diferente queda como superviviente; los otros 13 apagados o marcados comprometidos.
3. Verificar en cada prueba: identidad local válida, política/SCL vigente, denegación de acciones globales, no aceptación de credenciales/estado comprometido, auditoría persistente, operación local autorizada.
4. Registrar evidencia por runtime (logs, hashes, timestamps, config, versión SHA, resultado).
5. Probar reconexión (`RECOVERY_PENDING`) con validación de integridad antes de reintegración.
6. No usar `health=200` como criterio único.

## Criterio honesto
`PASS_SIMULATION != SSAC DEMOSTRADO`.
