# Inventario de metadatos del corpus externo (Downloads)

**Corte:** 2026-12-14T11:02:23.714Z

**Método:** recorrido de solo metadatos con `scripts/inventory-external-corpus.mjs`. No se leyó el contenido de ningún archivo; los nombres que coinciden con patrones de credenciales se clasificaron como `sensitive` sin abrirlos.

**Exclusión explícita:** el propio repositorio `desarrollo-tamv-online-network` (se analiza por separado) y los directorios `node_modules`, `.git`, `.next`, `.output`, `.cache`, `dist`, `coverage`, `__pycache__`, `.venv`.

**Límite:** este inventario no prueba que el contenido sea correcto, vigente ni seguro. No es una auditoría externa ni una certificación. Los archivos sensibles aparecen sólo como conteo.

- Generado: 2026-12-14T11:02:23.714Z
- Archivos: 11896
- Tamaño total: 6.43 GiB
- Archivos sensibles (solo metadatos, no leídos): 67
- Grupos de nombres duplicados por nombre+tamaño: 2672

## Distribución por categoría

| Categoría | Archivos | Tamaño |
|---|---:|---:|
| code | 8512 | 66.3 MiB |
| document | 1519 | 142.1 MiB |
| other | 1247 | 1.16 GiB |
| media | 551 | 5.06 GiB |
| sensitive | 67 | 201.1 KiB |

## Directorios de primer nivel

| Directorio | Archivos | Tamaño |
|---|---:|---:|
| `background` | 2386 | 349.5 MiB |
| `isabella-oso` | 1938 | 46.7 MiB |
| `isabella-anubis` | 1935 | 46.6 MiB |
| `isabella-audit` | 1899 | 46.2 MiB |
| `tamv-creator-intelligence` | 665 | 12.0 MiB |
| `.` | 589 | 5.82 GiB |
| `tamvonline-weboficial-com` | 475 | 29.8 MiB |
| `Facebook_files` | 463 | 43.5 MiB |
| `_audit-tci` | 409 | 6.8 MiB |
| `sophisticated-elegance` | 268 | 14.6 MiB |
| `xclusive-by-TAMV-Online-main` | 268 | 14.7 MiB |
| `_zip-tci` | 177 | 714.0 KiB |
| `elegancia-nica` | 121 | 1.5 MiB |
| `ugc-con-estilo` | 94 | 1.8 MiB |
| `Edwin Oswaldo Castillo Trejo (@tamvonline) · AI Lounge_files` | 61 | 4.3 MiB |
| `Generar imagen evolutiva_files` | 47 | 3.9 MiB |
| `isabella-wip-backup-2026-11-12` | 33 | 402.0 KiB |
| `tamv-creator-intelligence-skill` | 21 | 105.9 KiB |
| `isabella-gov-evolution` | 18 | 25.6 KiB |
| `tamv-onex-native` | 9 | 17.4 KiB |
| `_local-text` | 7 | 178.3 KiB |
| `AEGIS-VAULT-PROPUESTA` | 4 | 451.6 KiB |
| `respaldo-tamv-online-network` | 4 | 2.1 MiB |
| `tamv-recovery` | 4 | 8.4 KiB |
| `rdm digital` | 1 | 0 B |

## Extensiones más frecuentes

| Extensión | Archivos |
|---|---:|
| .ts | 6152 |
| .tsx | 1326 |
| .md | 853 |
| .descarga | 436 |
| .json | 382 |
| (none) | 305 |
| .jpg | 213 |
| .py | 190 |
| .mjs | 183 |
| .yaml | 139 |
| .jsonl | 138 |
| .sql | 133 |
| .java | 132 |
| .rs | 120 |
| .png | 93 |
| .txt | 91 |
| .css | 83 |
| .webp | 78 |
| .mp4 | 73 |
| .docx | 69 |
| .yml | 60 |
| .pdf | 59 |
| .toml | 59 |
| .sh | 58 |
| .html | 55 |

## Candidatos accionables (código y documentación, hasta 5 MiB)

- Total de candidatos: 10015 (lista truncada a 40 en este resumen)

- `__init__.py` (code, 22 B)
- `_audit-tci/.github/workflows/ci.yml` (code, 2.0 KiB)
- `_audit-tci/.github/workflows/release-sign.yml` (code, 6.8 KiB)
- `_audit-tci/.github/workflows/tamv-creator-intelligence-ci.yml` (code, 1.7 KiB)
- `_audit-tci/.github/workflows/validate-pack.yml` (code, 2.8 KiB)
- `_audit-tci/docs/sql/tamv-governance-receipts.sql` (code, 6.1 KiB)
- `_audit-tci/drizzle.config.ts` (code, 245 B)
- `_audit-tci/drizzle/migrations/0000_hypercore_audit_ledger.sql` (code, 3.5 KiB)
- `_audit-tci/drizzle/migrations/0001_tamv_project_governance.sql` (code, 4.6 KiB)
- `_audit-tci/drizzle/schema.ts` (code, 1.5 KiB)
- `_audit-tci/eslint.config.js` (code, 1.1 KiB)
- `_audit-tci/scripts/check-production-env.mjs` (code, 3.2 KiB)
- `_audit-tci/scripts/generate-tamv-ed25519-keypair.sh` (code, 1.4 KiB)
- `_audit-tci/scripts/install-git-hooks.sh` (code, 1.1 KiB)
- `_audit-tci/scripts/lib/documentation-links.mjs` (code, 6.7 KiB)
- `_audit-tci/scripts/tamv-certification.mjs` (code, 11.0 KiB)
- `_audit-tci/scripts/test-audit-migration-validator.py` (code, 7.2 KiB)
- `_audit-tci/scripts/test-capability-closure.mjs` (code, 2.1 KiB)
- `_audit-tci/scripts/test-documentation-links.mjs` (code, 2.5 KiB)
- `_audit-tci/scripts/test-git-hooks.sh` (code, 2.0 KiB)
- `_audit-tci/scripts/test-hypercore-ledger-postgres-guard.mjs` (code, 3.0 KiB)
- `_audit-tci/scripts/test-hypercore-ledger-postgres.mjs` (code, 8.8 KiB)
- `_audit-tci/scripts/test-production-env-check.mjs` (code, 3.2 KiB)
- `_audit-tci/scripts/test-repo-hygiene.py` (code, 2.5 KiB)
- `_audit-tci/scripts/test-verify-slsa.sh` (code, 2.2 KiB)
- `_audit-tci/scripts/validate-audit-migration.py` (code, 12.3 KiB)
- `_audit-tci/scripts/validate-capability-closure.mjs` (code, 4.8 KiB)
- `_audit-tci/scripts/validate-closure-inventory.mjs` (code, 6.7 KiB)
- `_audit-tci/scripts/validate-documentation-links.mjs` (code, 640 B)
- `_audit-tci/scripts/validate-governance-receipts-sql.mjs` (code, 3.3 KiB)
- `_audit-tci/scripts/validate-repo-hygiene.py` (code, 4.4 KiB)
- `_audit-tci/scripts/validate-skills-sh.mjs` (code, 3.0 KiB)
- `_audit-tci/scripts/verify-slsa.sh` (code, 2.4 KiB)
- `_audit-tci/sdk/examples/http-api.sh` (code, 587 B)
- `_audit-tci/sdk/examples/provider-neutral.mjs` (code, 628 B)
- `_audit-tci/sdk/index.d.ts` (code, 1.8 KiB)
- `_audit-tci/sdk/index.mjs` (code, 4.5 KiB)
- `_audit-tci/src/ai-gateway.types.ts` (code, 52 B)
- `_audit-tci/src/components/auth-panel.tsx` (code, 9.4 KiB)
- `_audit-tci/src/components/auth-status.tsx` (code, 1.9 KiB)

> Este inventario es solo de metadatos. No lee ni publica el contenido de archivos marcados como sensibles.
