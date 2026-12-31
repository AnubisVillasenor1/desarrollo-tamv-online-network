# 21. Federación, fuentes externas y contratos importados

## Estado

- **Clasificación:** documentación técnica / registro de integración
- **Evidencia:** observada en archivos importados al repositorio (2026-12-30)
- **Verificación operativa:** UNVERIFIED (sin despliegue/ejecución productiva confirmada)

## Propósito

Registrar la fusión controlada de material útil desde repositorios externos de referencia para expandir la enciclopedia TAMV, validar contratos API y agregar utilidades nativas de federación, sin copiar secretos, PII ni binarios no auditados.

## Fuentes externas revisadas (observado)

| Repositorio | Contenido observado | Acción TAMV |
|---|---|---|
| `OsoPanda1/DOCUMENTACION-TAMV-DM-X4-e-ISABELLA-AI` | OpenAPI (Isabella AI, TAMV DM-X4), blueprints/registro legal en Markdown, 195 archivos `.docx`, PDFs/ZIPs | Se importaron contratos OpenAPI y se registró referencia. Los `.docx`/PDF/ZIP **no** se copiaron al runtime por ser binarios/no auditados y riesgo de PII. |
| `OsoPanda1/datostamv` | `tamv/node.manifest.json`, `tamv/heartbeat.mjs` | Se adaptó a código nativo TAMV (`data/federation/node.manifest.json`, `scripts/federation/heartbeat.mjs`, `app/api/federation/heartbeat`). |
| `OsoPanda1/documentacion-total-tamv-online` | 229 `.docx`, textos, `StarfieldBackground.tsx`, activos varios | No se importaron binarios/docx. Se registró como fuente externa; cualquier integración futura debe ser por extracción revisada y sin PII. |

## Artefactos nativos integrados

- `data/federation/node.manifest.json` — manifiesto de nodo de federación (protocolo `tamv-federation-v1`), con procedencia.
- `scripts/federation/heartbeat.mjs` — genera/valida evento `NODE_HEARTBEAT` determinista (hash estable) y lo puede anexar a `.tamv/state/events.jsonl`.
- `app/api/federation/heartbeat/route.ts` — endpoint read-only que valida el manifiesto local y reporta contratos presentes. Sin secretos, sin red externa.
- `docs/api-contracts/isabella-ai.openapi.yaml` — contrato de referencia Isabella AI (importado).
- `docs/api-contracts/tamv-dm-x4.openapi.yaml` — contrato de referencia TAMV DM-X4 (importado).

## Validación y límites

- Los contratos OpenAPI importados son **referencia documental**; no implican que los endpoints descritos estén desplegados o implementados en producción.
- El heartbeat de federación es **local/determinista**; no prueba federación real entre nodos desplegados.
- Los documentos `.docx` de los repos externos pueden contener material personal/sensible; por política TAMV no se exponen ni se copian al corpus público sin revisión de PII.
- Cualquier endpoint nuevo debe mantener: fail-closed de auth cuando aplique, rate limit, validación de entrada, sin secretos en cliente, y evidencia observada/probada antes de declararlo listo.

## Uso operativo (local)

```bash
node scripts/federation/heartbeat.mjs
```

Respuesta esperada: JSON con `status:"ok"`, ruta de evento y hash de integridad (depende de estado local).

## Próximos pasos verificables

1. Revisar contratos OpenAPI importados contra rutas reales de `app/api/` y marcar brechas.
2. Extraer sólo contenido técnico no sensible de los `.docx` mediante revisión manual con control de PII.
3. Agregar pruebas de contrato para endpoints críticos (auth, billing, isabella, federation).
4. Confirmar despliegue real antes de marcar federación como operativa.
