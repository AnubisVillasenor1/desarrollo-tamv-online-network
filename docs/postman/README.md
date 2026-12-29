# Verificación funcional con Postman

Colección mínima para comprobar de extremo a extremo las rutas públicas e internas
básicas de TAMV en local o staging: `tamv-functional.postman_collection.json`.

## Importar en Postman

1. En Postman: **Import → File** y selecciona `docs/postman/tamv-functional.postman_collection.json`.
2. En las variables de la colección define `baseUrl`:
   - Local: `http://localhost:3000`
   - Staging: el origen exacto del entorno (esquema + host + puerto, sin ruta).
3. Si vas a probar la capa interna (`Isabella - Wiring (v1)`), copia el valor de
   `TAMV_INTERNAL_API_TOKEN` del servidor en la variable `isabellaInternalToken`.
   No guardes ese valor en el repositorio.

## Ejecutar desde la terminal

```bash
# contra el servidor local (pnpm dev en el puerto 3000)
pnpm functional:postman --base-url http://localhost:3000

# contra staging, guardando evidencia JSON
POSTMAN_BASE_URL=https://staging.example.com pnpm functional:postman --json --out postman-run.json
```

El runner (`scripts/postman-functional.mjs`) ejecuta las peticiones en el orden de la
colección: Health → Observability → Isabella status → Wiring → Orchestrate → Ask →
Public Ask → TOIP verify. No imprime encabezados ni secretos.

## Orden y respuestas esperadas

| Petición | Esperado | Notas |
|---|---|---|
| Health - Liveness | `200` | `status: ok` |
| Health - Ready | `200` / `503` | `503 not_ready` es normal en local sin `DATABASE_URL` |
| Observability - Status | `200` | contrato TAMV OBS CORE |
| Isabella - Status | `200` | readiness local + wiring |
| Isabella - Wiring (v1) | `200` / `503` / `401` | capa interna; `503 ISABELLA_API_NOT_CONFIGURED` sin token en el servidor (fail-closed) |
| Isabella - Orchestrate | `200` | esquema estricto: solo `message`, `purpose`, `recordMission` |
| Isabella - Ask | `200` | respuesta extractiva del corpus local |
| Public - Ask | `200` | usa `language` (no `lang`); requiere Vercel AI Gateway con crédito |
| TOIP - Verify | `4xx` | sonda de contrato: el payload demo no incluye `record` firmado ni `content`, se espera `400 record_and_content_required` |

Las peticiones POST protegidas por same-origin envían `Origin: {{baseUrl}}`. Sin esa
cabecera (por ejemplo con `curl` o un cliente HTTP que no la añade) el servidor responde
`403 ORIGIN_NOT_ALLOWED` / `ORIGIN_NOT_AUTHORIZED`, que es el comportamiento correcto.
