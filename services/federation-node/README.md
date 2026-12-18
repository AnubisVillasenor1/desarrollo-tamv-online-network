# Agente nativo de nodos TAMV

Agente outbound para el perfil operativo `tamv-hepta-operational-v2`. Cada proceso pertenece a una sola federación y obtiene trabajos exclusivamente de esa cola. No abre puertos entrantes, no ejecuta shell ni código arbitrario y autentica cada petición HTTP mediante Ed25519, timestamp y nonce anti-replay.

## Capacidades incluidas

- `runtime.health`: diagnóstico del proceso, plataforma, memoria y versión.
- `federation.echo`: prueba verificable de ida y vuelta del plano de control.
- `knowledge.lookup`: puente a un ejecutor HTTPS fijo, habilitado solo cuando se configuran URL y token.
- `isabella.inference`: puente a un endpoint privado de Isabella configurado en el propio nodo, nunca desde el payload del trabajo.

La disponibilidad de `knowledge.lookup` depende de su URL HTTPS fija y token. La inferencia F5 usa exclusivamente `https://ai-gateway.vercel.sh/v1/chat/completions`: el agente requiere modelo `provider/model` y API key de Vercel AI Gateway, y no declara esa capacidad cuando falta cualquiera de los dos.

## Aprovisionamiento de identidad

Desde la raíz del repositorio:

```bash
node services/federation-node/scripts/generate-identity.mjs tamv-f5-isabella-01 ./secrets/federation-nodes
```

El script genera una clave Ed25519 privada PKCS#8 con permisos `0600` y muestra únicamente la clave pública base64url. Nunca copies la clave privada a Git, al frontend, a Vercel Environment Variables expuestas al cliente ni a un payload MCP.

Registra la clave pública en `POST /api/v1/federation/nodes` usando una sesión `admin`:

```json
{
  "nodeId": "tamv-f5-isabella-01",
  "federationCode": "F5",
  "publicKey": "CLAVE_PUBLICA_BASE64URL",
  "allowedTasks": ["runtime.health", "federation.echo", "isabella.inference"]
}
```

El endpoint devuelve el thumbprint SHA-256 y las tareas permitidas. La lista `allowedTasks` es autoridad del administrador: el heartbeat sólo puede anunciar un subconjunto de esas tareas y la API rechaza cualquier intento de elevar capacidades. Conserva el thumbprint y la lista en el inventario de custodia de claves.

## Variables del agente

| Variable | Uso |
|---|---|
| `TAMV_CONTROL_PLANE_URL` | Origen HTTPS del proyecto TAMV que sirve `/api/v1/federation/*`. |
| `TAMV_NODE_ID` | Identificador registrado del nodo. |
| `TAMV_FEDERATION_CODE` | Un único código F1–F7 por proceso. |
| `TAMV_NODE_PRIVATE_KEY_FILE` | Ruta local al PEM privado Ed25519. |
| `TAMV_FEDERATION_POLL_INTERVAL_MS` | Intervalo de consulta, entre 1 y 30 segundos. |
| `TAMV_FEDERATION_EXECUTOR_TIMEOUT_MS` | Timeout de ejecutores externos, entre 5 y 60 segundos (por debajo del lease de 90 segundos). |
| `TAMV_ISABELLA_EXECUTOR_MODEL` | ID exacto `provider/model` de Vercel AI Gateway; habilita `isabella.inference`. |
| `TAMV_ISABELLA_EXECUTOR_TOKEN` | API key server-only de Vercel AI Gateway. |
| `TAMV_KNOWLEDGE_EXECUTOR_URL` | Endpoint HTTPS fijo del servicio de conocimiento; habilita `knowledge.lookup`. |
| `TAMV_KNOWLEDGE_EXECUTOR_TOKEN` | Token server-only para el servicio de conocimiento. |

En producción el agente rechaza HTTP remoto, redirecciones y destinos distintos al origen del control plane. El puente de conocimiento acepta un endpoint HTTPS fijo configurado por operador; el executor de Isabella tiene URL fija de AI Gateway. Los timeouts de tareas se limitan a 60 segundos para quedar por debajo del lease de 90 segundos.

## Ejecución local

```bash
TAMV_CONTROL_PLANE_URL=https://tu-dominio-verificado.example \
TAMV_NODE_ID=tamv-f5-isabella-01 \
TAMV_FEDERATION_CODE=F5 \
TAMV_NODE_PRIVATE_KEY_FILE=./secrets/federation-nodes/tamv-f5-isabella-01.ed25519.pem \
node services/federation-node/src/agent.mjs
```

El agente envía heartbeat, reclama una tarea con lease, la ejecuta con un handler permitido y firma el resultado. La entrega es al menos una vez: un fallo o lease vencido puede provocar reentrega. Los handlers deben ser idempotentes.

## Límites de confianza

El agente no demuestra attestation de hardware, residencia de datos ni aislamiento de kernel. Las capacidades de CPU/memoria son telemetría declarada por el proceso. La autenticación prueba posesión de una clave registrada, no la identidad física del host. Para nodos de mayor riesgo, integra SPIRE/SPIFFE, mTLS y políticas de red del runtime de contenedores.
