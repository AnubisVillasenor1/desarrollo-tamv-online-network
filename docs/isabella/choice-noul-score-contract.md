# Contrato Choice / Noul / Score (TAMV Isabella Cognitive)

Estado: **ESPECIFICADO + IMPLEMENTADO (núcleo determinista)**. No implica inferencia de modelo en producción ni autorización automática.

Implementación: `lib/isabella/cognitive/contracts.ts`, `lib/isabella/cognitive/decision-engine.ts`.
Prueba: `tests/isabella-cognitive-engine.test.mjs`.

## Principios (fail-closed)
- Una predicción del modelo **no** es autorización para ejecutar una acción.
- Las probabilidades declaradas por modelo son **declaradas**, no calibradas, salvo calibración explícita medida (pendiente de evidencia).
- Ausencia de evidencia ≠ probabilidad cero.
- Sin entrada válida completa no hay decisión “inventada”.

## Choice
Selección discreta entre opciones mutuamente excluyentes.

Entrada:
- `options: string[]` (2..32, únicas por valor de negocio; la validación estructural exige no vacío)
- `probabilities: number[]` (OBLIGATORIO) — una por opción, mismo largo, cada una finita en `[0,1]`, suma > 0
- `evidenceIds?: string[]`
- `evidenceAbsent?: boolean`

Salida:
- `selected`, `selectedIndex`
- `probabilities` normalizadas (suman 1)
- `confidence = max(probabilidades normalizadas)` (confianza declarada/normalizada, NO calibrada)
- `evidenceAbsent`

Errores (fail-closed): `CHOICE_PROBABILITIES_REQUIRED`, `CHOICE_PROBABILITIES_LENGTH_MISMATCH`, `CHOICE_PROBABILITIES_INVALID`.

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
- `labels: string[]` (1..32)
- `probabilities: number[]` (OBLIGATORIO) — **exactamente N** (una por label), finitas en `[0,1]`, suma > 0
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
- No autorización automática; TINA/política humana gobiernan acciones.
