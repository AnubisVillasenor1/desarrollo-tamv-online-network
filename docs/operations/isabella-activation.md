# Activar Isabella con modelo real

**Estado del código:** conectado de punta a punta. Sin credenciales, Isabella responde en **modo local**
(`/api/isabella/ask`, extracción del corpus con fuentes citadas) y los caminos con modelo responden
`503 MODEL_NOT_CONFIGURED`; nunca fabrican una respuesta. Lo que falta es solo configuración.

| Camino | Qué necesita | Sin ello |
|---|---|---|
| `/api/isabella/ask`, `/search`, `/status` | nada (corpus local) | — |
| `/api/assistant` (chat del sitio) | `AI_GATEWAY_API_KEY` **o** `VERCEL_OIDC_TOKEN` | 503 `MODEL_NOT_CONFIGURED` |
| `/api/isabella/chat` (consola con sesión) | lo anterior + `TAMV_INTERNAL_API_TOKEN` (≥ 32) + sesión (`BETTER_AUTH_SECRET`, base de datos, correo) + consentimiento de política | 401 / 503 |

## Pasos (en el proyecto de Vercel real; secretos solo en sus variables, nunca en el repo)

1. **En Vercel (recomendado):** activa AI Gateway en el equipo dueño del proyecto. Los despliegues reciben
   `VERCEL_OIDC_TOKEN` automáticamente: no hay clave que guardar (el contrato del repo prohíbe claves de
   Gateway gestionadas por la aplicación en `.env.example`). Fuera de Vercel: crea una clave de AI Gateway
   con **presupuesto mensual y caducidad** y guárdala solo en el almacén de secretos del host como
   `AI_GATEWAY_API_KEY`. Cada mensaje con modelo consume saldo.
2. Genera el token interno: `openssl rand -hex 32` → `TAMV_INTERNAL_API_TOKEN`.
3. Define en Production (y Preview si quieres probar): `TAMV_INTERNAL_API_TOKEN`,
   `BETTER_AUTH_SECRET` (≥ 32), `DATABASE_URL`, `RESEND_API_KEY` + `AUTH_EMAIL_FROM`.
   Opcional: `TAMV_ISABELLA_MODEL` (por defecto `openai/gpt-5.4-mini`).
4. Redespliega y verifica **con los mismos valores**: `vercel env pull .env.local && pnpm isabella:activate:check -- --live`.
   `--live` hace una llamada real y mínima al modelo (≤ 16 tokens) y debe imprimir `LIVE OK`.
5. Humo contra la URL desplegada: `GET /api/isabella/status` → `externalInference: "configured"`;
   inicia sesión y prueba `POST /api/isabella/chat` desde `/isabella/console`.

Si algo falla, el mensaje de error dice qué variable falta. Hasta que `LIVE OK` aparezca, no se debe
afirmar que Isabella usa un modelo.
