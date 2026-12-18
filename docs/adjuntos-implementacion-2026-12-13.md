# Adjuntos incorporados en código · 2026-12-13

Base: `AnubisVillasenor1/desarrollo-tamv-online-network` `main` `7c0167e`.
Regla strictly-wins: `ALLOW = I∧A∧P∧E∧S∧V`, SHA-256 canónico, evidencia
antes que claim, sin dependencias nuevas.

## Ya existía en el remoto (no duplicado)

- Migraciones `0032_msr_federated_quorum.sql` y `0033_msr_v2_token_oracle.sql`:
  el SQL adjunto `0029_msr_v2_definitivo.sql` ya está incorporado endurecido.
  No se reaplica ni se renumera.
- `data/operations/memory.json` y el diff de memoria operativa de
  `cambios-operaciones.txt` (desde la línea 2889).
- `lib/governance/isabella-policy-gate.ts`, `lib/msr/v2/*`,
  `lib/governance/evolution-api-auth.ts` (la API nueva lo reutiliza con
  `TAMV_INTERNAL_API_TOKEN`).

## Mapa adjunto → código → prueba

| Adjunto | Implementación | Prueba |
| --- | --- | --- |
| `0029_msr_v2_definitivo.sql` | Ya en remoto (0032/0033); registro en `lib/research/source-registry.ts` | `attachments-registry-crown` |
| `msr_journal.h` + `msr_journal_V2.c` | `native/msr-journal/` corregido: envenenado tras fallo, SHA con error, validación lane/federación/alg, NULL seguro | `make -C native/msr-journal test` |
| `msr_journal_V2.h` | Duplicado exacto de `msr_journal.h`; una sola copia | registro |
| `msr_journal_V3.c` | Duplicado exacto de V2; no existe journal V3, formato v1 | registro |
| `msr_journal_zephyr.c` | `native/msr-journal/zephyr/` experimental fail-closed | sin compilar (declarado) |
| `test_journal.c` | `native/msr-journal/tests/test_journal.c` sin asserts con efectos | make test / test-sanitize |
| `cambios-operaciones.txt` | `lib/governance/crown.ts`, `lib/isabella/scratchpad.ts`, `lib/governance/operations-gates.ts`, `scripts/check-static-audit.mjs`, `lib/proofs/formal-gate.ts` | `attachments-*.test.mjs` |
| `pasted-text.txt` | Contenido en `cambios-operaciones.txt`; sin mecanismos extra | registro |
| `ProgramGen_*.pdf` (arXiv:2612.03336) | `lib/environments/programgen.ts` evaluador E=(W,C,V,O) | `attachments-evaluators` |
| `Quantum_attacks_*.pdf` (arXiv:2612.13694) | `lib/architecture/on-spend-risk.ts` calculadora + inventario | `attachments-evaluators` |
| `Supersonic_Fracture_*.pdf` | `lib/proofs/formal-gate.ts` puerta Lean + régimen bilineal | `attachments-evaluators` |
| `Mapa_Transformativo_3D.html/.md` | `lib/hcu/audit.ts` auditoría A1–A7 | `attachments-evaluators` |
| Documento institucional | Registro + página `/investigacion/adjuntos` | registro |
| CV de Edwin | Solo procedencia; `redistribute: false` | guardias de registro |

Superficie: `POST /api/v1/attachments/evaluate` despacha por `kind`
(crown, scratchpad, on-spend, programgen, formal, fracture, laddering,
steep, sentinel, dikw, time-up, spatial, hcu-audit) con auth interna y
límite de 64 KiB; `GET` devuelve el registro de fuentes. Página pública
sobria en `/investigacion/adjuntos`.

## Especificado, no implementado (no afirmar lo contrario)

- Inferencia MapAnything: solo validador de manifiesto espacial.
- Lean 4 ejecutado: solo verificador de recibos del checker.
- Zephyr en placa y firma Ed25519 de borde: experimental, sin compilar.
- PQC ML-KEM/ML-DSA: ruta declarada, no implementada.
- Entrenamiento ProgramGen y sandbox de ejecución: fuera de este árbol.
- El journal sin MAC no es tamper-proof; la auditoría estática es
  heurística regex, no sandbox. Los papers de terceros y el CV no se
  redistribuyen; Buehler queda sin DOI/arXiv porque el adjunto no los imprime.

## Verificación y despliegue

```sh
node --experimental-strip-types --test tests/attachments-*.test.mjs
node scripts/check-static-audit.mjs lib
make -C native/msr-journal test
make -C native/msr-journal test-sanitize
```

Antes de fusionar: aplicar los scripts de `package.json.patch.md`, correr
typecheck/build del repo destino, definir `TAMV_INTERNAL_API_TOKEN`
(≥32 caracteres) en el gestor de secretos y revisar el diff en rama nueva.
Nada de esto está desplegado por el hecho de existir en el árbol staging.
