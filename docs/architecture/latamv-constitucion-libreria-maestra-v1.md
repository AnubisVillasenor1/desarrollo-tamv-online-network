# Constitución LATAMV desde la Librería Maestra Isabella AI / TAMV (v1)

**Estado:** `implemented / tested` en local (`tests/latamv-constitution.test.mjs`, 14/14). **Sin despliegue, sin producción, sin verificación operativa y sin certificación legal** (`operationalVerification: "UNVERIFIED"`, `legalCompliance: "UNVERIFIED"`, `grantsAuthority: false`).

Fuente analizada: carpeta de Google Drive «Libreria_Isabella_AI_TAMV_Master» (`01`–`06` y compendio `00`). Se recuperaron y exportaron **22 documentos** de texto para análisis; `05_02_Habilidades_Publicas_TAMV_Creator_Intelligence_PlayAndGo` devolvió HTTP 404 y no se analizó. Los archivos originales no se copiaron al repositorio.

## 1. Mapa de la librería

| Bloque | Documentos | Aporte principal |
|---|---|---|
| `00_COMPENDIO_MAESTRO...` | 1 | Resumen ejecutivo: 5 pilares, 7 federaciones, pentanodo, L01–L14, economía 75/25, 24 activos visuales. |
| `01_Nucleo_Constitucional...` | Catálogo visual + 4 documentos | Código canónico `CANON-EOC-TAMV-GOVERNANCE-2026-V1.0`; CROWN, BookPI, TJG, TPG, LCM; 8 controles universales y 5 Jurisdictional Packs; catálogo de 24 activos visuales. |
| `02_Arquitectura_Heptafederada...` | 5 documentos | Matriz F1–F7, capas L0–L10/P0–P10/D0–D10/E0–E7, MD-X4/MD-X5, GitOps Singularity, enciclopedia. |
| `03_Isabella_AI_Runtime...` | 6 documentos | Pentanodo CROWN/ISA/SOPHIA/ORION/ARGUS, pipeline L01–L14, EOCT, TINA, IKES, TAMVCrums/ECG, LIBKORIMACODEX, RHND. |
| `04_Ciencia_Abierta...` | 3 documentos | Gobernanza federada, evidencia verificable, tesis doctoral, dossier de PID y ruta 2027. |
| `05_Ecosistema_Aplicado...` | 2 documentos | Campus UTAMV, manual operativo Nodo Cero, Play & Go, Xclusive, tamv-pack 41 habilidades. |

### Límites del análisis documental

- No se hizo revisión lingüística línea por línea de los documentos extensos (`03_03` ~212 kB, `03_04` ~393 kB); se extrajeron requisitos normativos verificables y contradicciones visibles.
- Varias afirmaciones de los documentos (certificaciones externas, invitaciones editoriales, DOI, indexaciones, métricas y hoja de ruta 2027) son **declaraciones documentales no verificadas** desde este repositorio.
- El documento `05_01` contiene HTML exportado de una aplicación y enlaces con parámetros firmados de terceros; no se incorporó nada de esos enlaces al código.

### Contradicciones que permanecen abiertas

| Tema | Variantes en la librería | Decisión en este cambio |
|---|---|---|
| CROWN | 5 factores (`IDENTITY×AUTHORITY×POLICY×EVIDENCE×SAFETY`) en `01_01`/`01_02`/`01_04`; el repo usa 6 factores (`+VALIDITY`) en `lib/governance/crown.ts`; `03_01` añade una ecuación de **legitimidad de 8 factores**. | No se modifica `evaluateCrown` ni se declara equivalencia. Se implementa la legitimidad de 8 factores como capa constitucional separada. |
| TAMVCrums | `03_05`: migas de huella y ECG emocional orientados al bienestar; `01_03`: rastro conductual cifrado antifraude; `03_06`: jerarquía de consentimiento de 4 capas. | **No implementado**; definición marcada como abierta. |
| Reparto económico | `00`, `05_03` y `04_02`: 75/25; `02_01`/`03_02`: 75/20/5. | Se conserva el 75/25 del modelo de monetización existente; no se altera ni se presenta como liquidación operativa. |
| Pipeline L01–L14 | `03_06` describe bordes cognitivos; `lib/hcu/pipeline-spec.ts` ya congela una propuesta canónica distinta. | No se duplica ni se sobrescribe; sigue siendo la especificación vigente del repo. |
| UML / TINA / EOCT / RHND | Definiciones múltiples y material aspiracional. | Solo se implementan los contratos deterministas cerrados de este documento. |

## 2. Implementación

| Pieza | Ruta | Función real |
|---|---|---|
| Núcleo LATAMV | `lib/governance/latamv-constitution.ts` | Legitimidad de 8 factores, 8 controles universales + 5 packs, TJG de PII por patrones, TPG SHA3-512 y encabezado LCM. |
| Pruebas | `tests/latamv-constitution.test.mjs` | 14 pruebas: vectores felices, cada factor ausente, evidencia vacía, propiedades heredadas, ventana cerrada, packs, artefactos, PII sin eco, tipos no JSON, TPG fijo y LCM. |

### 2.1 Legitimidad de 8 factores

`evaluateLatamvLegitimacy` implementa:

```
Legitimacy = Identity × Authority × Policy × Evidence × Execution × Traceability × Governance × Human Oversight
```

- Cada factor exige `present === true` propio y `evidenceRef` no vacío (≤512 caracteres); un booleano sin referencia o una propiedad heredada no cuenta.
- Cualquier factor ausente devuelve `verdict: "DENY"`, `legitimacy: 0` y el factor en `missingFactors`.
- La ventana `evaluatedAt`/`expiresAt` se valida con reloj inyectado; si está cerrada, también deniega.
- El veredicto es determinista e incluye `verdictDigest` (`sha256:…`) sobre el cuerpo canónico.
- `limits` declara `grantsAuthority: false` y `operationalVerification: "UNVERIFIED"`.

### 2.2 Ocho controles universales y cinco Jurisdictional Packs

`evaluateLatamvPack` exige evidencia aprobada de `C1`–`C8` y los artefactos declarados por cada pack (`EU`, `US`, `CN`, `LATAM`, `SV`). Ausencia, `passed !== true`, `evidenceRef` vacío o artefacto faltante producen `DENY`.

El resultado declara explícitamente `certifiesCompliance: false` y `requiresIndependentAudit: true`: la evaluación **no certifica cumplimiento legal** ni sustituye auditoría independiente. Las bases normativas por pack están en `LATAMV_JURISDICTIONAL_PACKS`.

### 2.3 TJG — higiene determinista de PII

`sanitizeTjgPayload` recorre documentos JSON con límites de profundidad, nodos, claves y cadenas; reemplaza patrones de email, CURP, tarjeta y teléfono con tokens (`email_1`, `curp_1`, …) y devuelve solo tokens y conteos, nunca los valores originales.

- Falla cerrado sin eco ante claves con PII, claves peligrosas (`__proto__`, `prototype`, `constructor`), tipos no JSON, accesores no soportados y límites excedidos.
- **Límite:** es redacción por patrones, no un parser AST completo ni detección de PII no estructurada (nombres, direcciones); `fullAstRedaction: false`.
- No constituye asesoría ni cumplimiento legal (`legalCompliance: "UNVERIFIED"`).

### 2.4 TPG — genoma de procedencia

`createLatamvTpg` calcula `SHA3-512` sobre JSON canónico con separación de dominio `TAMV-TPG-V1` y los campos `intent`, `context`, `model_id`, `author_did`, `timestamp`. Exige `author_did` con formato `did:tamv:*`, timestamp ISO válido y contexto JSON canónico acotado.

### 2.5 LCM — modulación cognitiva

`formatLatamvLcmHeader` valida `logic`, `empathy` y `resonance` como números finitos en `[0,1]` y emite el encabezado canónico `[TAMV LCM L=0.85 E=0.60 R=0.95]` (redondeo a dos decimales).

## 3. Piezas existentes que no se duplicaron

- CROWN de 6 factores: `lib/governance/crown.ts`.
- Evaluador LATAMV v2 de reglas por jurisdicción: `lib/governance/latamv-v2.ts`.
- Pipeline L01–L14 y máquina de estados: `lib/hcu/pipeline-spec.ts`.
- BookPI/MSR, monetización 75/25, federación y deriva de Isabella: módulos ya existentes y cubiertos por sus pruebas.

## 4. Fuera de alcance en este cambio

TAMVCrums/ECG Emocional, RHND neuro-difuso, EOCT/TINA/IKES como motores completos, catálogo visual de 24 activos, radio TAMV 92.5, UTAMV, Play & Go, Xclusive, tamv-pack, UN 2027, indexaciones ORCID/DOI y cualquier despliegue o integración externa quedaron **especificados o declarados, no implementados** en aquel cambio constitucional.

Posteriormente se añadieron contratos deterministas y reconciliados para TAMVCrums/ECG, RHND, EOCT/TINA/IKES, `tamv-pack`, catálogo visual documental, UTAMV, Play & Go, Xclusive y ciencia abierta en `lib/libreria/`, con pruebas y gate local. Se documentan —incluidos sus límites `UNVERIFIED` y la reconciliación con los catálogos y la economía existentes— en [`libreria-maestra-tamv-runtime-v1.md`](./libreria-maestra-tamv-runtime-v1.md). No se modificaron `evaluateCrown`, `latamv-v2.ts`, el pipeline L01–L14 ni los catálogos existentes; siguen sin desplegarse integraciones externas ni certificarse cumplimiento legal.

## 5. Verificación local

```bash
node --experimental-strip-types --test tests/latamv-constitution.test.mjs
npm run typecheck
```

Resultado de este cambio: 14/14 pruebas del módulo en verde y typecheck sin errores. El estado de la suite completa y de la evidencia del repositorio se reporta en el cierre de la tarea.
