# Superficie de API, contratos y interoperabilidad

## 1. Endpoints recogidos en documentación pública

Fuente técnica: [Módulos técnicos, capítulo 04](https://desarrollo-tamv-online-network.vercel.app/enciclopedia/04-modulos-tecnicos). **Documentado no significa disponible en cada despliegue.**

| Método y ruta | Comportamiento descrito | Restricción explícita |
|---|---|---|
| GET `/api/v1/ecosystem` | Catálogo de ocho sistemas | Sin liveness remoto |
| GET `/api/v1/ecosystem/metadata` | Metadatos públicos GitHub | No integra runtime |
| POST `/api/v1/research/federated` | Bridge a búsqueda institucional | 503 sin `TAMV_INSTITUTIONAL_RESEARCH_SEARCH_URL` |
| POST `/api/v1/provenance/validate` | Verifica sobre de procedencia | 64 KiB, integridad no veracidad |
| POST `/api/v1/evidence/receipts/verify` | Recibo CEV | No acredita autoría ni registro temporal |
| POST `/api/v2/msr/receipts/issue` | Emisión autenticada MSR | Tenant por defecto, revisión manual |
| GET `/api/v2/msr/receipts/:id` | Lectura del propietario | Sin multitenancy acreditado |
| POST `/api/v2/msr/receipts/verify` | Validación sin estado MSR | Requiere material de confianza aportado |
| POST/GET `/api/v2/msr/checkpoints` | Preparación/listado Merkle | PREPARED local no anclado |
| GET `/api/v2/msr/checkpoints/:id/proof` | Prueba inclusión local | Root sin testigo independiente |
| POST `/api/v1/isabella/ml/train` | Entrenamiento tabular controlado | Consentimiento/aislamiento bajo revisión |
| POST `/api/v1/isabella/ml/models/:id/approve` | Aprobación de modelo | No es firma o veredicto CROWN |
| POST `/api/v1/isabella/ml/predict` | Inferencia tabular | No es LLM conversacional |

## 2. Comprobación HTTP responsable

Usar sólo endpoints **públicos GET**, sin tráfico volumétrico y sin credenciales en terminal compartida. Ejemplo PowerShell:

```powershell
$base = 'https://desarrollo-tamv-online-network.vercel.app'
Invoke-WebRequest -Uri "$base/api/v1/ecosystem" -Method Get -TimeoutSec 15
Invoke-WebRequest -Uri "$base/openapi.yaml" -Method Get -TimeoutSec 15
```

Para POST, autorización, migración, pagos u operaciones sensibles, usar fixture local/preview expresamente habilitado. Conservar fecha, status, trace, commit, entorno y respuesta redactada.

## 3. Especificación de solicitud PROPUESTA

No se debe imponer como si ya existiera. Se propone para nuevas operaciones privilegiadas:

```json
{
  "contractVersion": "tamv/1",
  "requestId": "c3d9e42d-0137-4098-b5b6-8c720a9121d2",
  "operation": "knowledge.query",
  "resource": "urn:tamv:knowledge:public",
  "deadlineMs": 1500,
  "payload": {"query": "Mineral del Monte"}
}
```

La identidad y los permisos deben derivar de una sesión/token validado **por el servidor**, no de campos del cliente. `deadlineMs` es un presupuesto solicitado, no garantía de cumplimiento.

## 4. Contrato de error PROPUESTO

```json
{
  "type": "https://tamv.example/errors/authz-denied",
  "title": "Acceso denegado",
  "status": 403,
  "detail": "La política no permite esta operación.",
  "instance": "/operations/request-id",
  "requestId": "request-id",
  "retryable": false
}
```

`tamv.example` es un dominio ilustrativo, **no un endpoint publicado**. Adoptar semántica y content-type conforme a RFC 9457 al implementar, mapear 400/401/403/404/409/422/429/503, nunca revelar secretos.

## 5. Reglas de evolución

Contratos OpenAPI 3.1 versionados, validación Zod donde corresponda, idempotencia en mutaciones, TTL de deduplicación especificado, `Retry-After` en límites de tasa, compatibilidad de productores y consumidores, compatibilidad de errores y deprecation explícita. Rechazo por defecto para tokens inválidos. Limitación de URL y redirecciones en bridges. La documentación del portal enlaza [OpenAPI](https://desarrollo-tamv-online-network.vercel.app/openapi.yaml).
