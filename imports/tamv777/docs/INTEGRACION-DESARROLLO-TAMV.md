# Integración de `AnubisVillasenor1/desarrollo-tamv-online-network` en TAMV OS

## Alcance

Esta fusión incorpora los artefactos canónicos, contratos, esquemas, evidencias y motores verificables del repositorio [`AnubisVillasenor1/desarrollo-tamv-online-network`](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network) (licencia Apache-2.0) directamente sobre el runtime existente React + Vite + Express, sin duplicar un segundo servidor Next.js ni romper el módulo **Auditoría GitHub** (`ProfileAuditView`).

## Componentes añadidos

- `src/data/desarrolloRepo/*.json`: 11 artefactos JSON validados extraídos directamente del repositorio fuente (`functional-status.json`, `quarantine-policy.json`, `hcu-federation-model.json`, `isabella-capabilities.json`, `community-groups.json`, `community-modules.json`, `control-evidence.json`, `pat-vectors.json`, `production-readiness.json`, `isrk-phase4.json`, `claim-ledger.schema.json`) más el índice `tamv-skills-index.json` con **41 skills `tamv-*`** de `.agents/skills/`.
- `server/desarrolloBridge.ts`: motor Express persistente (`.tamv_desarrollo_state.json`) que interconecta:
  - **Claim Ledger v1** (`tamv.claim-ledger.entry.v1`) con validación de `claimId`, fuentes, contraevidencia e integridad SHA-256.
  - **Verificador Matemático PAT (float64)**: eliminación gaussiana real `(XᵀX + λI)⁻¹ XᵀY`, residual ortogonal de Procrustes y ordenamiento coseno contra `tamv-pat-vectors-1.json`.
  - **Quarantine Policy Gate**: evaluación `fail-closed-review` usando los 10 regex de riesgo, 18 rutas sensibles y listas de autores/bots/agentes.
  - **TAMV MSR 0.3.0**: libro de partida doble en moneda fiat (`MXN`, `USD`, `EUR`), sin criptomonedas, tokens, minería ni gas.
  - **Mapeo Skills → GovernSpec**: vincula las 41 skills `tamv-*` a los 9 contratos (`SK-CONTENT`..`SK-LEARN`) y federaciones `F1–F7`.
- `src/lib/desarrolloApi.ts` y `src/components/DesarrolloHubView.tsx`: interfaz **Hub TAMV** con 6 pestañas interconectadas con **Gobernanza**, **Federación (3D F1–F7)** y **Auditoría GitHub**.
- `server.ts`: rutas `/api/desarrollo/v1/*`, cada mutación emite un recibo real en el libro `BookPI`.

## Límites y honestidad epistémica

- El grafo HCU (21 átomos) es sintético y provisional (`synthetic-provisional`); no representa telemetría real de sensores ni parámetros calibrados.
- Los 7 grupos de trabajo `F1–F7` tienen autoridad `proposal-only` hasta existir acta firmada.
- El libro **MSR 0.3.0** es exclusivamente contabilidad interna fiat piloto; no constituye criptomoneda ni regalía legal sobre código Apache-2.0.
- La integridad SHA-256 del Claim Ledger no sustituye revisión por pares ni certifica verdad o despliegue en producción.
