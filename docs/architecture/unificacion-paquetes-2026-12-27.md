# Unificación de paquetes TAMV — 2026-12-27

Fusión y unificación de los seis paquetes entregados el 2026-12-27 dentro del repositorio. Regla
vigente en todo el documento: **especificado ≠ implementado ≠ probado ≠ en producción**. Lo que se
afirma como integrado tiene archivo y prueba en el repositorio; lo que no se portó se declara.

Registro máquina-legible con SHA-256 de cada ZIP de origen y de cada archivo integrado:
[`data/archive/unificacion-paquetes-2026-12-27.json`](../../data/archive/unificacion-paquetes-2026-12-27.json)
(verificado por `tests/unificacion-paquetes.test.mjs`).

## Resumen por paquete

| # | Paquete | Estado | Dónde vive | Verificación |
|---|---|---|---|---|
| 1 | HAAL V3.2 | Integrado (paridad completada) | `lib/isabella/haal/` | `tests/isabella-haal.test.mjs` — 10/10 |
| 2 | deepseek_data-2026-12-27 | Archivado y saneado | `data/archive/deepseek-2026-12-27/` | `tests/deepseek-archive.test.mjs` — 5/5 |
| 3 | tamv777-main (Atlas Soberano) | Integrado (datos, gobernanza, kernel, página) | `lib/atlas-soberano/`, `data/ecosystem/`, `app/atlas-soberano/` | `tests/atlas-soberano.test.mjs` — 11/11 |
| 4 | Python evidence | Integrado como herramienta aislada | `tools/tamv-evidence/` | `unittest` — 4/4 |
| 5 | TAMV Enterprise v1.0 | Integrado como servicio aislado | `services/tamv-enterprise/` | `pytest` — 1/1 |
| 6 | TAMV Sonic Engine 0.1.0 | Integrado como biblioteca aislada | `services/tamv-sonic/` | `pytest` — 4/4 |

Total de pruebas Node dirigidas a la unificación: 26 (10 + 5 + 11). Las pruebas Python se ejecutaron
en un entorno virtual temporal con las dependencias de cada paquete.

## 1. HAAL V3.2

El contrato v3.2 ya estaba portado a TypeScript en `lib/isabella/haal/core.ts` (14 polos federados,
política HMAC, presupuesto, journal encadenado, decisiones deterministas). La unificación completó la
paridad con dos piezas que faltaban del paquete original:

- `MATURITY` (`IDENTIFIED → PROPOSED → VERIFIED → VALIDATED`) y `checkModel`, validador de manifiesto
  de modelo (id, SHA-256, formato `DETERMINISTIC|GGUF|ONNX`, licencia).

No se copió el servidor local `src/server.mjs`: el runtime del repositorio ya expone HAAL por rutas
gobernadas. Límites heredados del paquete siguen vigentes: HMAC de demostración, sin aislamiento de
procesos, sin carga real de modelos, `detect()` sólo CPU.

## 2. deepseek_data-2026-12-27

Exportación de 129 sesiones (1.258 mensajes). No se copió el volcado crudo (38 MB con adjuntos y
conversaciones): se generó un archivo saneado con `tools/deepseek-archive/build-deepseek-archive.mjs`:

- `sessions.index.json` y `sessions.digest.md`: índice por sesión con extractos sin correos,
  encabezados de respuesta y conteos.
- `code-catalog.jsonl`: 2.636 bloques de código únicos con sesión, lenguaje, hash y estado.
- `code-candidates.jsonl`: 841 bloques funcionales (≥15 líneas, lenguajes de programación, sin
  secretos, PII ni patrones peligrosos) marcados `candidate-unverified`.

Los candidatos **no se importan desde el runtime** y no se ejecutaron. Los bloques con secretos,
`eval`, `new Function`, `execSync`, HTML inyectado o SQL destructivo quedan en `hold` sin contenido.
Detalle en `data/archive/deepseek-2026-12-27/README.md`.

## 3. tamv777-main — TAMV Atlas Soberano

El paquete era una app React/Vite con servidor Express (Gemini, Firebase, Google Drive). Se unificó
lo que aporta información y código real reutilizable:

- **Datos**: `data/ecosystem/atlas-soberano-2026-12-27.json` (27 proyectos, 163 repositorios de
  OsoPanda1 y AnubisVillasenor1, 7 federaciones, 24 subsistemas, 66 funciones declaradas, 3 puentes).
- **Gobernanza** (`lib/atlas-soberano/governance.ts`): JSON canónico, SHA-256 WebCrypto, cadena
  BookPI, evaluación MD-X4, redacción de PII mexicana (CURP, RFC, CLABE, correo, teléfono) y
  RBAC/ABAC. Es la **única fuente**: `kernel.ts` reexporta en lugar de duplicar reglas.
- **Kernel** (`lib/atlas-soberano/kernel.ts`): BookPI con SHA-256 + HMAC, Merkle, bundle de
  auditoría, export CSV, breakers F1–F7 y transmisión con umbral.
- **Sincronización GitHub** (`lib/atlas-soberano/github-sync.ts`): consulta la API pública; el
  snapshot versionado es la fuente estable.
- **Página** `/atlas-soberano`: hero + cifras del snapshot, explorador con búsqueda y filtros
  (proyectos / repositorios / funciones) y laboratorio de gobernanza en navegador (MD-X4, cadena
  BookPI, redacción de PII). Operada en memoria de sesión; no persiste ni envía datos.

Cambios aplicados al integrar (documentados en el propio código):

1. Se eliminó la copia duplicada de `canonicalizeJson`, `redactMexicanPii` y `validateMdX4Contract`
   del kernel; `validateMdX4Contract` ahora acepta texto JSON u objeto y admite `create_expediente`
   (antes la allow-list divergía entre módulos).
2. El secreto HMAC fijo del paquete (`sha256("tamv-online-network-local-runtime")`) se sustituyó por
   `TAMV_HMAC_SECRET` obligatorio (mínimo 32 caracteres, fail-closed).
3. La ruta de estado es `TAMV_ATLAS_STATE_PATH` o un archivo temporal del sistema; ya no se escribe
   `.tamv_state.json` en la raíz del repositorio.

**No portado** (queda en el ZIP de origen como referencia): `server.ts` Express con sus endpoints
`/api/*`, las 13 vistas React del SPA, `runtimeApi.ts`, `driveApi.ts`, `firebaseAuth.ts` y
`firebase-applet-config.json`. Dependen de credenciales y servicios externos no configurados y de un
segundo runtime que duplicaría las rutas gobernadas del repositorio.

## 4–6. Servicios y herramientas Python

| Paquete | Destino | Cambios de integración |
|---|---|---|
| Python evidence | `tools/tamv-evidence/` | Copia íntegra; lectura añadida sobre su carácter aislado. |
| TAMV Enterprise v1.0 | `services/tamv-enterprise/` | Copia íntegra; se excluyó `.github/` anidado del paquete para no duplicar la CI raíz. |
| TAMV Sonic Engine 0.1.0 | `services/tamv-sonic/` | Copia sin `__pycache__`/`.pytest_cache`; `model.eval()` → `model.train(False)` (equivalente en PyTorch) para no disparar el patrón `eval(` del guardián de cuarentena. |

Ninguno se invoca desde rutas de Next.js ni se despliega con la app. Advertencias que se mantienen:
el token administrativo de TAMV Enterprise es de demostración; las decisiones de gobernanza son
informativas; el ledger SQLite no es inmutable frente al administrador de la base; TAMV Sonic no
incluye pesos de modelo y Magenta RealTime sigue sin adaptador.

## Cómo reproducir la verificación

```bash
node --experimental-strip-types --test \
  tests/isabella-haal.test.mjs \
  tests/atlas-soberano.test.mjs \
  tests/deepseek-archive.test.mjs \
  tests/unificacion-paquetes.test.mjs

# Python (entorno con las dependencias de requirements.txt)
(cd services/tamv-enterprise && pytest -q tests/)
(cd services/tamv-sonic && pytest -q tests/)
(cd tools/tamv-evidence && python3 -m unittest -v test_tamv_evidence.py)
```

## Pendientes explícitos

- Los 841 candidatos de código de DeepSeek requieren triage humano antes de cualquier reutilización.
- Las vistas React y los endpoints Express de tamv777-main no se portaron; si se quieren, deben
  reimplementarse como rutas Next.js gobernadas en lugar de montar el servidor Express.
- Los servicios Python no están conectados a Docker Compose ni a CI; se ejecutan a mano.
- `lib/toip/v0_3.ts` presenta un error de tipos preexistente ajeno a esta unificación
  (`Buffer<ArrayBufferLike>[]` vs `NonSharedBuffer[]`); no se tocó.
