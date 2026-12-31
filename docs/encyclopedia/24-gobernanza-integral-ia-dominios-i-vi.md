# 24. Gobernanza integral de IA (KORIMA Dominios I y VI)

## Estado

- **Clasificación:** especificación de gobernanza + mapeo de controles
- **Evidencia:** documento interno analizado (`Gobernanza_integral_de_IA_para_TAMV.docx`) + controles existentes en repo
- **Verificación operativa:** parcial local (código/pruebas de contrato); despliegue UNVERIFIED

## Propósito

Endurecer la gobernanza TAMV separando **capacidad, autoridad, ejecución y evidencia**. Un agente puede proponer; solo un servicio de gobernanza server-side puede autorizar; solo un ejecutor mediado puede producir efectos; todo resultado queda con estado de evidencia.

## Principios (candados)

1. **Sin punto único de autoridad paralelo.** HyperCore/CROWN decide; Isabella coordina; HAAL ejecuta; TOIP/evidencia registra integridad/procedencia.
2. **Intención ≠ aprobación ≠ ejecución.** `humanApproved`/claims del cliente no son autoritativos.
3. **Fail-closed** en efectos de alto impacto o estado desconocido (política/identidad/revocación/verificador no disponibles).
4. **Permiso mínimo, de un solo uso y con vigencia.** Comparar digest de acción aprobada vs. acción ejecutada.
5. **Evidencia honesta.** Estados: `declared`, `specified`, `implemented`, `tested`, `deployed`, `independently_verified`.
6. **No duplicar motores.** Consentimiento/derechos/licencia/procedencia/calidad/release aportan evidencia; no autorizan por separado.

## Mapeo a controles TAMV existentes (observado)

| Control objetivo | Artefacto TAMV | Estado |
|---|---|---|
| CROWN 6 factores / veredicto fail-closed | `lib/governance/crown.ts` | implementado |
| Policy gate Isabella | `lib/governance/isabella-policy-gate.ts`, `lib/governance/isabella-gate.ts` | implementado |
| Ejecución mediada / gateway | `lib/governance/execution-gateway.ts` | implementado |
| Registro/operación y lectura | `lib/governance/operation-read.ts`, `lib/governance/operations-gates.ts` | implementado |
| Consentimiento simulado | `lib/governance/consent-simulator.ts` | implementado (simulador) |
| Cuarentena/cambios | `lib/security/change-quarantine.ts` | implementado |
| Integridad/sobres sellados | `lib/security/integrity-*`, `lib/security/sealed-payload.ts` | implementado |
| Contrato canónico de acción/decisión/permiso | `lib/governance/action-contract.ts` | implementado local (nuevo) |
| Gates de ciclo de vida IA | `data/governance/ai-lifecycle-gates.json` | declarado/estructurado |
| TOIP/procedencia | diseño/refs previas; no equivalente a certificación externa | parcial/referencia |

## KORIMA Dominio I — El Alma (Ética/Fundación)

- Fuente de referencia: `docs/reference/utamv-institutional/legal/codigo-etica.md`, `docs/reference/utamv-institutional/framework/etica-y-soberania-tecnologica.md`, `docs/reference/utamv-institutional/framework/manifiesto-utamv.md`.
- Regla TAMV: principios éticos solo se consideran “activos” cuando se traducen a control (política, validación, test, gate, evidencia).
- Prohibido: usar narrativa ética como sustituto de autorización técnica.

## KORIMA Dominio VI — La Ley y la Resiliencia (GRC/SRE)

- Controles mínimos por efecto de alto impacto (pago, permisos, publicación, borrado, comunicación externa, cambio de modelo/política):
  - identidad verificada
  - política conocida/versionada
  - revocación verificada
  - aprobación humana verificada cuando aplique
  - permiso efímero ligado a digest
  - reconciliación ante timeout (`effect_unknown` antes de reintento)
- Evidencia requerida antes de “desplegado”: SHA, comando, resultado, entorno, rollback.

## Riesgos críticos (a cerrar)

- Rutas de efecto no mediadas (bypass fuera de gateway).
- Reintentos ciegos tras timeout con efecto desconocido.
- Aprobaciones no ligadas al digest exacto de la acción.
- Claims de certificación/compliance sin auditoría independiente.
- Deriva entre docs y controles reales.

## Próxima implementación (segura)

1. Conectar `action-contract.ts` a rutas de efectos sensibles (billing/publicación/admin) como guard previo.
2. Agregar recibos de decisión/ejecución con estados `intent_recorded -> decision_made -> effect_confirmed/effect_unknown`.
3. Tests de bypass: hook falló, hook no invocado, host dejó pasar, política no disponible.
4. Capítulos KORIMA siguientes solo con evidencia: Dominio III (seguridad/arquitectura) y Dominio V (economía) después de controles.