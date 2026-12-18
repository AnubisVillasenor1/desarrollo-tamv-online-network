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

## Malla federativa nativa F1-F7

Además del plano de control PostgreSQL, el agente puede levantar una malla directa entre los siete nodos mediante `services/federation-node/src/mesh.mjs`.

La malla utiliza:

- identidad Ed25519 por nodo y una clave distinta por federación;
- firma HTTP con método, ruta, timestamp, nonce, nodeId y SHA-256 del cuerpo;
- firma individual de cada evento con separación de dominio;
- cadena de integridad independiente por `originNodeId`, por lo que F1 y F2 pueden publicar simultáneamente sin compartir una única secuencia global;
- ledger JSONL local append-only por nodo;
- anti-replay por nonce y detección de bifurcación por cabeza de cadena;
- quorum operativo configurable, por defecto 4/7;
- red Docker privada `federation-mesh` para los siete workers sobre infraestructura física compartida.

Esto es transporte federado autenticado + entrega por quorum. No se etiqueta como consenso BFT ni como blockchain. La finalidad criptográfica fuerte de operaciones TAMV continúa perteneciendo a MSR-F/BookPI.

### Activación completa de los siete nodos

Con PostgreSQL disponible y una cuenta administrativa:

```bash
pnpm hepta:activate
```

Variables necesarias:

```bash
TAMV_FEDERATION_BOOTSTRAP_USER_ID=<id-del-operador-admin>
DATABASE_URL=<postgresql-url>
```

El bootstrap crea/reutiliza siete identidades Ed25519, verifica que los siete dominios estén activos, registra las claves públicas en `tamv_federation_nodes`, crea las cabezas de evidencia y genera `secrets/federation-nodes/manifest.json`. Nunca imprime la clave privada.

Después:

```bash
docker compose -f docker-compose.yml -f docker-compose.federation.yml --profile federation up -d --build
```

El overlay arranca un proceso por F1-F7, cada uno con su clave privada de solo lectura, volumen de ledger independiente y acceso a la red interna de malla. F5 utiliza el mismo runtime para ejecutar `isabella.inference`; el trabajo solo puede ser creado por la ruta de Isabella protegida por sesión, consentimiento y M.U.O.

Para pruebas locales deterministas:

```bash
pnpm hepta:mesh:test
```

La prueba levanta siete nodos reales del runtime de malla dentro de un único proceso de test, publica eventos desde F1 y F2 en paralelo y comprueba que los siete nodos verifican ambas cadenas de origen y alcanzan quorum 4/7.

### Seguridad de despliegue

`TAMV_MESH_ALLOW_INSECURE_HTTP=true` queda como valor de desarrollo para los contenedores de la red privada. En nodos distribuidos por Internet debe usarse `false` y endpoints HTTPS. Para un despliegue de mayor garantía, el siguiente endurecimiento es SPIFFE/SPIRE + mTLS y políticas de red del orquestador; las firmas Ed25519 de TAMV permanecen como capa de autenticidad del mensaje.
