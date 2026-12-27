// Dispara el relay de outbox federativo en el despliegue web.
// Requiere TAMV_RELAY_URL (HTTPS) y CRON_SECRET; falla cerrado sin ambos.
const url = process.env.TAMV_RELAY_URL?.trim();
const secret = process.env.CRON_SECRET?.trim();

if (!url || !secret || secret.length < 32 || !url.startsWith("https://")) {
  console.error(JSON.stringify({ ok: false, code: "RELAY_NOT_CONFIGURED" }));
  process.exit(1);
}

try {
  const response = await fetch(url, {
    method: "GET",
    headers: { authorization: `Bearer ${secret}` },
    redirect: "error",
  });
  const body = await response.text();
  console.log(JSON.stringify({ ok: response.ok, status: response.status, body: body.slice(0, 500) }));
  process.exit(response.ok ? 0 : 1);
} catch {
  console.error(JSON.stringify({ ok: false, code: "RELAY_UNREACHABLE" }));
  process.exit(1);
}
