# Configure Figshare in Vercel

1. Open the Vercel project that actually deploys the TAMV application using the research integration.
2. In **Settings → Environment Variables**, add `FIGSHARE_API_TOKEN` as **Sensitive/Encrypted**.
3. Add it only to the environments where private Figshare access is needed; use separate tokens where practical.
4. Optionally set `FIGSHARE_API_BASE_URL=https://api.figshare.com/v2`. Use only a documented Figshare HTTPS endpoint.
5. Save the variables and redeploy so the running deployment receives them.
6. Sign in to TAMV with an administrator account and call `GET /api/integrations/figshare/status`.
7. If `configured: true`, test `GET /api/integrations/figshare/articles?page=1&pageSize=5`. This verifies account API authorization more strongly than checking a variable's presence.
8. Create a test draft only when explicitly intended. Do not publish or upload files as a connectivity test.

Never paste the token into source code, browser bundles, logs, chat, or screenshots. If exposed, revoke it in Figshare and rotate the Vercel variable. The code branch does not itself create or validate the Vercel secret.
