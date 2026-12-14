# Isabella SVP gate y auditoría estática AST

**Estado:** implementado en código y cubierto por pruebas locales (2026-12-14).
**Alcance:** compuerta pre-emisión determinista (`ISABELLA-SVP-v2`) y validador
`tamv-static-audit` sobre el AST de TypeScript.

## Qué resuelve

La compuerta evalúa un *scratchpad* antes de cualquier emisión y devuelve
`RELEASED` o `BLOCKED_TIME_UP`. La ecuación constitucional es:

```
ALLOW = IDENTITY × AUTHORITY × POLICY × EVIDENCE × SAFETY
```

Cada factor es binario (`0` o `1`). Basta un `0` para bloquear. El bloqueo
produce un registro local `TIME_UP_FAIL_CLOSED`; no envía correo, no persiste,
no ejecuta la salida propuesta y no autoriza retener bienes económicos.

| Factor | Vale `1` sólo si |
|---|---|
| `IDENTITY` | El llamador declara identidad verificada en el contexto de la compuerta. |
| `AUTHORITY` | El llamador declara autoridad verificada en el contexto de la compuerta. |
| `POLICY` | `economicAssetTouch === false` (inmunidad económica). |
| `EVIDENCE` | Cada paso con `requiresEvidence` trae `evidenceHash` SHA-256 y cada `candidateCode` pasa `tamv-static-audit`. |
| `SAFETY` | El plan tiene al menos un paso, no hay violaciones de esquema y `proposedOutput` no está vacío. |

La compuerta **no verifica** identidad ni autoridad por sí misma: recibe esos
dos bits como contexto. Un servicio que los afirme sin autenticación real está
fuera del contrato y no debe usarse como autorización productiva.

## Auditoría estática (`lib/isabella/static-audit.ts`)

Reglas, todas con severidad `CRITICAL_FAIL`:

| Regla | Detecta |
|---|---|
| `NO_UNSAFE_DYNAMIC_EXEC` | `eval()`, `Function()`, `new Function()`, `globalThis.eval()` y temporizadores con código en cadena. |
| `NO_FAKE_AUDIO_SIM` | `Math.random()` dentro de un contexto de audio/DSP (FFT, spectrum, waveform, analyser). |
| `NO_ECONOMIC_LOCK` | Identificadores que congelan, bloquean o retienen bienes: `freezeUserAssets`, `blockEconomic`, `lockWallet`, `retainCreatorFunds`, `puntos_900`, `puntos_2000`. |

El reporte incluye `sourceHash` SHA-256, archivo, línea y columna (1-based),
fragmento acotado a 120 caracteres y la regla incumplida. El código inspeccionado
se analiza sintácticamente: **nunca se importa, evalúa ni escribe**.

Un veredicto `PASS` significa únicamente que estas reglas no coincidieron. No es
una certificación de seguridad, no sustituye revisión humana y no prueba
comportamiento en tiempo de ejecución.

## Superficies reales

| Superficie | Entrada | Límite |
|---|---|---|
| `POST /api/isabella/svp/audit` | `{ code: string, fileName?: string }` | Mismo origen, 20 req/min por IP, cuerpo ≤ 70 000 B y `code` ≤ 65 536 caracteres. Devuelve reporte; no ejecuta ni persiste. |
| `pnpm isabella:static-audit <ruta…>` | Archivos o carpetas `.ts/.tsx/.js/.jsx/.mjs/.cjs` | Omite `node_modules`, `.next`, `dist`, `coverage`. `--json` para integración; salida 1 si hay `REJECT`. |
| `auditCodeWithAST(code, fileName?)` | API de biblioteca | Sin red, sin disco, determinista. |
| `evaluateScratchpad(scratchpad, context)` | API de biblioteca | Sin red, sin persistencia; `candidateCode` se audita antes de liberar. |

## Verificación local

```bash
node --experimental-strip-types --test tests/isabella-svp-gate.test.mjs
node --experimental-strip-types --test tests/isabella-static-audit.test.mjs
pnpm isabella:static-audit lib
pnpm typecheck
```

Las pruebas cubren: liberación sólo con los cinco factores en `1`, bloqueo por
identidad/authority ausentes, inmunidad económica, evidencia SHA-256, plan vacío,
salida vacía, hash de traza determinista, rechazo de código con `eval`, `Function`
o audio simulado, y la garantía de que auditar no ejecuta el código.

## Fuera de alcance (declarado, no implementado)

- Firmas poscuánticas, anclaje en cadena, IPFS o publicación externa.
- Ejecución de la salida propuesta o de herramientas deterministas.
- Verificación real de identidad/autoridad, cuentas o sesiones.
- Notificación externa del evento `TIME_UP` (el registro es local).
- Certificación de seguridad o auditoría independiente.

Estas ausencias son deliberadas: el módulo es una compuerta de revisión, no un
ejecutor.
