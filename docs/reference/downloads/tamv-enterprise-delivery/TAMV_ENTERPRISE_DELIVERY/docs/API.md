# API v1
OpenAPI machine-readable: `contracts/openapi.json` y endpoint `/openapi.json`.

| Método | Ruta | Propósito |
|---|---|---|
| GET | /health | Estado |
| GET | /v1/mdx4/routes | Catálogo de dominios |
| POST | /v1/governance/evaluate | Evaluación de políticas (demo) |
| GET | /v1/governance/policies | Listado de políticas |
| POST | /v1/consents | Registro de consentimiento |
| GET | /v1/consents/{subject} | Consulta de consentimiento |
| POST | /v1/rdm/records | Crear expediente |
| GET | /v1/rdm/records | Listar expedientes |
| GET | /v1/rdm/records/{record_id} | Obtener expediente |
| GET | /v1/isabella/skills | Skills disponibles |
| POST | /v1/isabella/execute | Ejecutar skill |
| GET | /v1/tools | Tools disponibles |
| POST | /v1/tools/execute | Ejecutar tool |
| GET | /v1/bookpi/entries | Consultar cadena |
| GET | /v1/bookpi/verify | Verificar integridad local |
| GET | /v1/latido/metrics | Contadores |

## Autenticación
Todas las rutas excepto `/health`, `/docs` y `/openapi.json` exigen `Authorization: Bearer <TAMV_ADMIN_TOKEN>`.
Esto NO constituye un esquema seguro de identidad multiusuario.

## Ejemplo
```bash
curl -X POST http://127.0.0.1:8000/v1/isabella/execute \
  -H "Authorization: Bearer $TAMV_ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"subject":"local","skill":"keywords","text":"TAMV soberania digital soberania"}'
```

## Errores
401 token inválido; 404 recurso o herramienta inexistente; 422 validación; 503 token sin configurar.
