# Librería Maestra TAMV — runtime determinista y contratos reconciliados (v1)

**Estado:** `implemented / tested` en local (`tests/libreria-*.test.mjs`, `npm run libreria:check`). **No desplegado, sin verificación operativa, sin certificación legal ni auditoría externa** (`operationalVerification: "UNVERIFIED"`, `legalCompliance: "UNVERIFIED"`).

Este documento describe los módulos de `lib/libreria/` derivados del análisis de la Librería Maestra (`01`–`06`, en particular `03_05`, `03_06`, `04_02`, `04_04`, `05_01` y `05_03`). Los documentos originales no se copiaron al repositorio; no se incorporaron identificadores personales, correos, ORCID, ISNI ni enlaces firmados de terceros.

## 1. Módulos implementados

| Módulo | Qué hace realmente | Límites explícitos |
|---|---|---|
| `crypto.ts` | Ed25519 (`signCanonicalPayload`/`verifyCanonicalSignature`), HMAC-SHA256, comparación en tiempo constante, AES-256-GCM con AAD, seudónimos HMAC deterministas. | No genera ni custodia claves; la clave y el IV los aporta el llamador. No accede a red. |
| `tamvcrums-ecg.ts` | Clasificador ECG determinista con reglas publicadas y exclusión de automatización; consentimiento acumulativo de 4 capas; almacén en memoria con seudonimización, panel personal, exportación, borrado y agregados anónimos; firmas HMAC. | No es diagnóstico clínico, no usa sensores biométricos ni reloj, no certifica GDPR/AI Act/LFPDPPP. La persistencia durable queda fuera; retención en memoria. |
| `rhnd.ts` | Sistema difuso explícito de 5 capas (fuzzificación, reglas con T-normas `min`/`product`/`lukasiewicz`, normalización, consecuente, defuzzificación por centroide) y gobernador de parámetros de decodificación. | No es red neuronal entrenada ni caja negra; sin pesos entrenados. Sólo acota temperatura/top_p/presencia; no ejecuta un LLM. |
| `eoct-runtime.ts` | Topología pentanodal, TINA fail-closed, IKES contra fuentes `OBSERVED`/`DECLARED`, compuertas EOCT L0–L3, `DecisionRecord`, `AuditBundle` firmado por CROWN/SOPHIA/ARGUS, máquina TIME UP y desbloqueo firmado por llave raíz. | No ejecuta LLM, no simula consenso de red ni auditoría externa. El despacho TIME UP es local (`NOT_SENT_LOCALLY`); no envía correo. |
| `skills-pack.ts` | Catálogo validado de 41 habilidades en 4 módulos (11/10/10/10), contrato de entradas/evidencia y artefacto final con leyenda obligatoria al pie. | No ejecuta modelos generativos, DAW, render ni campañas. No acredita calidad del resultado. |
| `visual-catalog.ts` | Inventario documental de 24 activos en 3 bloques de 8 y reconciliación con `lib/visuals/catalog.ts`. | Los 24 activos quedan `documented_not_rendered`; no se renderizan, crean ni fusionan con el catálogo existente. |
| `utamv-contract.ts` | Resume el catálogo UTAMV existente y valida planes declarativos 4L/SDMD; firma y verifica revisión humana de mentor con Ed25519. | No inscribe, cobra, emite títulos/créditos/cédulas ni afirma RVOE. No almacena datos personales. |
| `play-and-go.ts` | Valida el perfil DSP local (`AnalyserNode`, `fftSize=2048`, `smoothingTimeConstant=0.85`, cadena Tone.js) y delega el reparto 75/25 en la economía existente. | No ejecuta Web Audio/Tone.js ni procesa pagos; no garantiza ingresos ni liquida dinero real. |
| `xclusive-contract.ts` | Valida la identidad visual y la leyenda exacta `El paraiso prohibido.`; crea y firma recibos ARCO seudónimos; cifra registros con AES-256-GCM. | No renderiza, no opera un panel ARCO, no lee ni borra datos reales, no verifica identidad ni asesora legalmente. |
| `open-science.ts` | Valida metadatos FAIR/POSI/PID/llicencia/revisión y reconcilia afirmaciones con la regla `strictly-wins`. | No consulta Zenodo, ORCID, OSF, Figshare ni índices; no resuelve PIDs, no emite identificadores ni certifica indexaciones o veracidad. |

## 2. Reconciliación con piezas existentes

- **Catálogo visual:** `visual-catalog.ts` importa `videos`, `plates`, `graphs` y `mindMaps` de `lib/visuals/catalog.ts` (8/20/12/8, 48 entradas) para contrastar, sin copiarlos ni sustituirlos. El catálogo documental de 24 activos es independiente (`overlapCount = 0`) y no afirma que esos activos estén renderizados.
- **UTAMV:** `utamv-contract.ts` importa `UTAMV_COURSES`, `UTAMV_PROGRAM_STATS` y `UTAMV_CATALOG_STATUS` de `lib/utamv/catalog.ts` (7 cursos, 680 h, 5 niveles). No crea un segundo catálogo ni reinterpreta sus cifras; los planes declarativos exigen los módulos del curso y artefactos con digest.
- **Economía 75/25:** `play-and-go.ts` no reimplementa el reparto. Verifica la póliza `marketplace_listing` de `lib/licensing/monetization.ts` (7 500/2 500 bps) y delega en `settleSale`. `tests/libreria-reconciliation.test.mjs` comprueba que los importes coinciden con la economía existente, incluidos comisiones y devoluciones.
- **Estándares abiertos:** `open-science.ts` importa `PID_SCHEMES` y el catálogo de licencias de `lib/standard/taxonomy.ts`; no duplica el evaluador del Estándar TAMV ni emite juicios de cumplimiento.
- **Criptografía y canon:** los módulos reutilizan `lib/governance/canonical-json.ts` para serialización y digests; no introducen un formato canónico paralelo.

## 3. Correcciones y decisiones relevantes

- **RHND:** la inferencia ahora fuzzifica sólo las variables usadas como antecedentes; antes exigía valores nítidos también para variables de consecuente y fallaba con controles estándar. Además, las funciones de pertenencia con hombro cerrado (`[0,0,0.25,0.4]`, `[0.8,0.95,1,1]`) valen 1 en el extremo del dominio, no 0.
- **TINA:** una entrada ambigua sin banderas ni palabras clave se clasifica `TYPE_1_CRITICAL` (`ambiguous_default_critical`), fail-closed.
- **TIME UP:** el snapshot se cifra con AES-256-GCM y AAD `TAMV-TIME-UP-DISPATCH-V1`; el estado local sólo registra `NOT_SENT_LOCALLY` y `requiresExternalAgent: true`. El desbloqueo exige firma Ed25519 de la llave raíz cuyo fingerprint coincide con el snapshot.
- **Consentimiento TAMVCRUMS:** la jerarquía es acumulativa; si falta una capa inferior, las superiores quedan en `false` aunque el booleano aislado sea `true`.
- **Contradicciones abiertas:** se mantienen las documentadas en `docs/architecture/latamv-constitucion-libreria-maestra-v1.md` (factores CROWN, variantes de reparto y pipeline L01–L14). Este cambio no altera `evaluateCrown`, `latamv-v2.ts`, `lib/hcu/pipeline-spec.ts`, `lib/visuals/catalog.ts`, `lib/utamv/catalog.ts` ni la economía existente.

## 4. Pruebas y gate local

```bash
node --experimental-strip-types --test tests/libreria-crypto.test.mjs \
  tests/libreria-tamvcrums-ecg.test.mjs tests/libreria-rhnd.test.mjs \
  tests/libreria-eoct-runtime.test.mjs tests/libreria-skills-pack.test.mjs \
  tests/libreria-reconciliation.test.mjs tests/libreria-open-science.test.mjs
npm run libreria:test
npm run libreria:check
npm run typecheck
```

`tests/libreria-*.test.mjs` cubre vectores felices, entradas inválidas, fallo cerrado, integridad de digests/firmas, consentimiento, TIME UP, redacción de PII, reconciliación de catálogos y economía, y artefactos.

`scripts/libreria-check.mjs` (`npm run libreria:check`) es un gate offline que comprueba:

- inventario exacto de 10 módulos en `lib/libreria/`;
- ausencia de `fetch`, HTTP/red, reloj, aleatoriedad, `process.env`, `eval` o `new Function`;
- `operationalVerification`/`legalCompliance` en `UNVERIFIED` y ausencia de correos no autorizados u ORCID embebidos;
- catálogo de 41 habilidades y leyenda obligatoria;
- reconciliación visual, UTAMV, DSP/reparto 75/25, Xclusive, ciencia abierta, RHND, TAMVCRUMS y TINA.

Resultado local de este cambio: **implementado y probado en local** (`tests/libreria-*.test.mjs` y `libreria:check` en verde; ver evidencia de cierre). El typecheck, la suite completa y los gates de repositorio se reportan en el cierre de la tarea.

## 5. Límites no cubiertos y estado desconocido

- **Sin verificación en red real:** los proveedores académicos y DeepSeek se prueban con transporte inyectado; credenciales/OAuth reales, cuotas y respuestas de servicios externos permanecen `UNVERIFIED`.
- **Sin PostgreSQL/migraciones:** no se validan migraciones ni base de datos sin `DATABASE_URL`/`TEST_DATABASE_URL`.
- **Sin cumplimiento legal ni certificación:** los contratos ARCO, consentimiento, licencias y evidencia abierta son modelos deterministas de ingeniería, no dictámenes jurídicos ni certificaciones.
- **Sin operación clínica:** el ECG emocional es un clasificador de ingeniería con umbrales hipotéticos, no una herramienta clínica.
- **Sin despliegue ni auditoría independiente:** `services/isabella/` no se modificó; la deriva vendoreada se valida con `node scripts/check-isabella-drift.mjs`.
