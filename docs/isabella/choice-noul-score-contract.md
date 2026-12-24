# Contrato Choice / Noul / Score (TAMV Isabella Cognitive)

Estado: **ESPECIFICADO + IMPLEMENTADO (núcleo determinista)**. No implica inferencia de modelo en producción ni autorización automática.

Implementación: `lib/isabella/cognitive/contracts.ts`, `lib/isabella/cognitive/decision-engine.ts`.
Pruebas: `tests/isabella-cognitive-engine.test.mjs`, `tests/isabella-cognitive-hardening.test.mjs`.

## Principios (fail-closed)
- Una predicción del modelo **no** es autorización para ejecutar una acción.
- Las probabilidades declaradas por modelo son **declaradas**, no calibradas, salvo calibración explícita medida (pendiente de evidencia).
- Ausencia de evidencia ≠ probabilidad cero.
- Sin entrada válida completa no hay decisión “inventada”.

## Choice
Selección discreta entre opciones mutuamente excluyentes.

Entrada:
- `options: string[]` (2..32, únicas y no vacías)
- `probabilities: number[]` — una por opción, finitas en `[0,1]`, suma 1 (±0.001). Obligatorio salvo inferencia de proveedor
- `evidenceIds?: string[]`
- `evidenceAbsent?: boolean`

Salida:
- `selected`, `selectedIndex`
- `probabilities` normalizadas (suman 1)
- `confidence = max(probabilidades normalizadas)` (confianza declarada/normalizada, NO calibrada)
- `evidenceAbsent`

Errores (fail-closed): `CHOICE_PROBABILITIES_REQUIRED`, `CHOICE_PROBABILITIES_LENGTH_MISMATCH`, `CHOICE_PROBABILITIES_INVALID`, `CHOICE_TIE`.

## Noul
Afirmación/hipótesis con soporte probabilístico y estado epistémico explícito.

Entrada:
- `hypothesis: string`
- `supportProbability: number|null|undefined` — probabilidad de soporte en `[0,1]`; `null/undefined` = evidencia ausente
- `evidenceIds?: string[]`
- `evidenceAbsent?: boolean`

Salida:
- `status`: `supported | unsupported | unknown`
- `supportProbability`: número o `null`
- `evidenceAbsent`

Reglas:
- Sin probabilidad / ausencia de evidencia => `unknown` (no se convierte a 0).
- Con evidencia y probabilidad 0 => `unsupported` (cero real, no ausencia).
- Con evidencia y probabilidad >= 0.5 => `supported`; < 0.5 => `unsupported`.

## Score
Puntuación determinista sobre una rúbrica/escala etiquetada.

Entrada:
- `labels: string[]` (2..32, únicas)
- `probabilities: number[]` — **exactamente N** (una por label), finitas en `[0,1]`, suma 1 (±0.001). Obligatorio salvo inferencia
- `rubric?: string`

Salida:
- `probabilities` normalizadas
- `topLabel`, `topIndex`
- `expectedScore` en `[0,1]` (índice ponderado determinista normalizado)

Errores (fail-closed): `SCORE_PROBABILITIES_LENGTH_MISMATCH`, `SCORE_PROBABILITIES_INVALID`.

## Imagen (soporte del contrato cognitivo)
- Validación real por bytes/firma/MIME/tamaño/SHA-256 (`image-validator.ts`).
- No se infiere contenido visual sin runtime multimodal real; el núcleo solo valida integridad/forma.

## Límites
- No calibración estadística demostrada.
- No runtime multimodal conectado por defecto.
- Los `evidenceIds` no se validan contra un registro de evidencias; no prueban procedencia.

## Inferencia local de texto
`llama-provider.ts` permite conectar un modelo GGUF desde el script local `pnpm isabella:decide`. La API web no lo conecta. `record.sources` diferencia probabilidades del solicitante y del modelo; las del modelo no son evidencia ni autorización.

`decisionHash` usa JSON canónico y se verifica con `verifyDecisionRecord`; el hash no es una firma digital.
- No autorización automática; TINA/política humana gobiernan acciones.
