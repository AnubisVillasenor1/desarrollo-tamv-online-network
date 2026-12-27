# Guardia de cuarentena de cambios (TAMV)

**Objetivo:** detectar cambios potencialmente dañinos antes de que entren al proyecto y ponerlos en cuarentena/revisión.

## Qué hace
- Evalúa autor/committer (allowlist de perfiles autorizados), rutas sensibles y patrones riesgosos en el diff.
- Veredictos: `allow` (0), `review` (2), `quarantine` (3).
- Fail-closed para autor desconocido o patrón de alto riesgo. Los cambios sensibles requieren una revisión APPROVED de un colaborador distinto del autor, ligada al SHA actual del PR.

## Perfiles autorizados (política actual)
- OsoPanda1 (noreply + email configurado en política)
- AnubisVillasenor1 (noreply)
- Edwin Oswaldo Castillo Trejo (identidad personal declarada; incluida por evidencia histórica)

## Agentes/IA/bots
- `dependabot[bot]` y `vercel[bot]` permitidos como bots conocidos (pero cambios en rutas sensibles igual pasan a review).
- `Claude`, `v0`, `Copilot Autofix`, `TAMV Agent`, `tamvonlinenetwork-7731`: **requieren revisión del dueño** (cuarentena/review según regla).

## Uso
```bash
node scripts/quarantine-check.mjs --range HEAD~1..HEAD
node scripts/quarantine-check.mjs --base origin/main --head HEAD
```

## CI
Workflow: `.github/workflows/quarantine-guard.yml` (pull_request/push a main).

## Límite honesto
Esto **no prueba intención maliciosa** ni sustituye revisión humana. Reduce riesgo: marca autor desconocido, rutas sensibles y patrones peligrosos (secrets, bypass auth/rate-limit, eval/exec, TLS off, SQL destructivo, exfiltración). Puede generar falsos positivos; toda cuarentena requiere revisión del dueño.
