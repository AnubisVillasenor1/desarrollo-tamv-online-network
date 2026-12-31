TAMV Gateway nativo (TGW v1.0) - runtime Python + frontal HTTP endurecido

Requisitos: Python 3.12+, cryptography (Ed25519/JWT EdDSA) y, para tests, pytest.

Arranque:
  cd src
  python tamv_gateway_server.py --config ../node/config.hardened.example.json
  python tamv_gateway_server.py --config ../node/config.hardened.example.json --lint
  python tamv_gateway_server.py --version

Variables de entorno relevantes (nunca se guardan en config.json):
  TAMV_CONFIG                      ruta por defecto del JSON de configuracion
  TAMV_GATEWAY_PEPPER              pepper de hashing de API keys (si falta se genera efimero)
  TAMV_GATEWAY_METRICS_TOKEN       bearer requerido para GET /metrics (opcional)
  TAMV_GATEWAY_ALLOW_PUBLIC_BIND=1 permite listen.host distinto de loopback (contenedores)
  <PROVEEDOR>_API_KEY              credencial de proveedor referenciada por apiKeyEnv

Endpoints del frontal (127.0.0.1:8787 por defecto):
  GET  /healthz
  GET  /readyz
  GET  /metrics                    (Prometheus; token opcional)
  POST /federations/{ws}/models/openai/v1/chat/completions   (TGW v0.1 y TGW v1.0)
  POST /{ws}/models/openai/v1/chat/completions
  POST /federations/{ws}/tools/call
  POST /{ws}/tools/call

El frontal impone Host/Origin permitidos, Content-Type application/json, Content-Length
obligatorio, maxBodyBytes, concurrencia maxima, cabeceras de seguridad, X-Request-Id
y errores RFC 9457 sin trazas. La capa de gobernanza CROWN/HyperCore/ledger para el
gateway vive en ../../lib/gateway/native-gateway.ts.

Tests:
  cd src && PYTHONPATH=. python -m pytest ../tests -q   (74 tests en sandbox, Python 3.12)
  El paquete incluye pruebas de configuracion/runtime/lint/CLI, frontal endurecido,
  TGW v0.1, TGW v1.0, politicas y vault.

Docker:
  El Dockerfile y docker-compose.yml usan python:3.12-slim + tamv_gateway_server.py.
  No se han probado en este sandbox (sin Docker); antes de publicar, fijar el digest
  de la imagen base y montar ./config.json con listen.host "0.0.0.0", allowedHosts
  acotados y allowPublicBind=true (o TAMV_GATEWAY_ALLOW_PUBLIC_BIND=1) solo dentro
  del contenedor, con el puerto publicado en 127.0.0.1 y un proxy TLS delante.
