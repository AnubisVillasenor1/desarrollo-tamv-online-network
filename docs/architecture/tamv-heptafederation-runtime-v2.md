# Runtime operativo TAMV heptafederado v2

**Perfil:** tamv-hepta-operational-v2 · **Versión:** 2.0.0  
**Estado del código:** implementación en rama de integración; requiere CI, migración PostgreSQL y registro de claves antes del primer arranque productivo.

## 1. Mapa federativo

Este runtime implementa el mapa operativo definido para TAMV:

| Federación | Dominio | Responsabilidad |
|---|---|---|
| F1 | Identidad y Soberanía | Identidad digital, credenciales, firmas y control de usuarios/agentes. |
| F2 | Gobernanza y Políticas | RBAC/ABAC, políticas constitucionales, coordinación, contratos y autorización. |
| F3 | Cómputo e Infraestructura | Nodos, ejecución distribuida, contenedores, aceleradores y cuotas. |
| F4 | Conocimiento y Memoria | Fuentes, corpus, ontología, recuperación, linaje y BookPI. |
| F5 | Sistemas Cognitivos | Isabella AI, inferencia, planificación y evaluación de agentes. |
| F6 | Red y Economía | Mensajería, transporte, medición económica y liquidación. |
| F7 | Aplicaciones e Interacción | Interfaces, paneles, CLI, voz e integración territorial. |

El mapa previo documentado en docs/architecture/federation-reconciliation.md permanece intacto. La versión v2 es un perfil explícito separado; no renumera ni transforma registros históricos.

## 2. Qué está implementado en esta rama

- Migración 0047_tamv_heptafederation_runtime.sql: perfil, siete dominios, nodos, nonces, cola, leases, eventos y cabezas de evidencia por federación.
- Identidad de nodo Ed25519: generación privada local, clave pública registrada, firma de petición ligada a método, ruta, timestamp, nonce, id de nodo y digest del cuerpo.
- Anti-replay persistente: nonce único en PostgreSQL y ventana temporal de dos minutos.
- Enrutamiento: cada nodo reclama sólo trabajos de su federación y tipos de tarea que declara soportar dentro de la lista de capacidades asignada por un administrador y almacenada en PostgreSQL; los heartbeats no pueden elevar privilegios.
- Cola: FOR UPDATE SKIP LOCKED, lease de 90 segundos, reintentos exponenciales y dead-letter.
- Evidencia: eventos por federación encadenados por SHA-256 y protegidos contra UPDATE, DELETE y TRUNCATE.
- Superficie HTTP: alta/revocación de nodos, heartbeat firmado, encolado de trabajos, claim, completion, consulta de estado y consulta de resultado con control de propietario.
- Agente: proceso Node.js outbound, sin puerto entrante, sin shell y con handlers limitados.
- F5: ejecución de inferencia por Vercel AI Gateway, con modelo y API key configurados en el nodo; el payload no selecciona endpoints de red.
- Chat federado de Isabella: sesión Better Auth, consentimiento M.U.O., compuerta de gobernanza y encolado en F5 antes de ejecutar el modelo.
- Overlay Docker Compose opcional: siete instancias lógicas, cada una con identidad y clave propia, que pueden compartir un solo host físico.

## 3. Topología y límites de confianza

    TAMV / Next.js control plane
       Better Auth + M.U.O.
                |
          PostgreSQL 0047
      +---------+---------+
      |         |         |
    F1 jobs   F5 jobs   F7 jobs
      |         |         |
    Node F1   Node F5   Node F7
      |         |         |
      +--- HTTPS saliente + Ed25519 + nonce/lease ---+
                          |
              Vercel AI Gateway Chat API
                          |
                   proveedor/modelo

Cada agente abre conexiones salientes hacia TAMV. No necesita IP pública ni puertos entrantes. Una máquina física puede alojar varios agentes, pero cada proceso recibe una federación, una identidad criptográfica y un conjunto limitado de tareas.

No se comparte una cookie, sesión Better Auth, token administrativo ni clave privada entre nodos. La clave privada nunca sale del host del nodo. El control plane sólo conserva la clave pública.

## 4. Endpoints del plano federado

| Método | Ruta | Permiso |
|---|---|---|
| GET | /api/v1/federation/status | Sesión autenticada. |
| GET | /api/v1/federation/nodes | Rol admin. |
| POST | /api/v1/federation/nodes | Rol admin; registra clave pública. |
| DELETE | /api/v1/federation/nodes/:nodeId | Rol admin; revoca clave y libera leases del nodo. |
| POST | /api/v1/federation/nodes/heartbeat | Firma Ed25519 válida de un nodo activo. |
| POST | /api/v1/federation/jobs | Rol admin; tareas no cognitivas de administración. |
| POST | /api/v1/federation/jobs/claim | Firma Ed25519 válida; sólo trabajos de su federación y capacidades declaradas. |
| POST | /api/v1/federation/jobs/:jobId/complete | Firma Ed25519 válida y lease vigente del mismo nodo. |
| GET | /api/v1/federation/jobs/:jobId | Dueño del trabajo o admin; no expone el payload original. |
| POST | /api/v1/federation/isabella/chat | Usuario autenticado, consentimiento vigente y M.U.O. ALLOW; encola en F5. |

Todas las respuestas operativas usan Cache-Control: no-store. Las rutas de nodo no aceptan una identidad declarada dentro del JSON; derivan el nodo desde las cabeceras firmadas y el registro de claves.

### Firma de petición

El nodo firma el siguiente sobre, en UTF-8 y separado por saltos de línea:

    TAMV:FEDERATION-NODE:REQUEST:V1
    METHOD
    PATH
    TIMESTAMP_MS
    NONCE
    NODE_ID
    SHA256(RAW_HTTP_BODY)

La firma Ed25519 viaja en x-tamv-signature (base64url). Se rechaza una firma inválida, cuerpo alterado, ruta distinta, timestamp fuera de ventana, nodo revocado o nonce repetido.

## 5. Alta de los siete nodos

Primero se despliega el control plane y se aplica la migración 0047. Después se generan siete claves privadas en el host o almacén seguro que ejecutará los agentes:

    node services/federation-node/scripts/generate-identity.mjs tamv-f1-node-01 ./secrets/federation-nodes
    node services/federation-node/scripts/generate-identity.mjs tamv-f2-node-01 ./secrets/federation-nodes
    node services/federation-node/scripts/generate-identity.mjs tamv-f3-node-01 ./secrets/federation-nodes
    node services/federation-node/scripts/generate-identity.mjs tamv-f4-node-01 ./secrets/federation-nodes
    node services/federation-node/scripts/generate-identity.mjs tamv-f5-isabella-01 ./secrets/federation-nodes
    node services/federation-node/scripts/generate-identity.mjs tamv-f6-node-01 ./secrets/federation-nodes
    node services/federation-node/scripts/generate-identity.mjs tamv-f7-node-01 ./secrets/federation-nodes

El comando muestra la clave pública publicKey base64url y su huella. Envía cada clave pública una sola vez a POST /api/v1/federation/nodes, utilizando una sesión administrativa. El administrador asigna allowedTasks; cada worker sólo puede anunciar y reclamar tareas contenidas en esa lista persistida. Por defecto, un nodo recibe únicamente runtime.health y federation.echo.

    {
      "nodeId": "tamv-f5-isabella-01",
      "federationCode": "F5",
      "publicKey": "BASE64URL_PUBLIC_KEY",
      "allowedTasks": ["runtime.health", "federation.echo", "isabella.inference"],
      "allowedTasks": ["runtime.health", "federation.echo", "isabella.inference"]
    }

Repite para F1, F2, F3, F4, F6 y F7. Nunca envíes el archivo PEM privado a GitHub, Vercel, el navegador ni a una conversación. El endpoint no acepta claves privadas.

## 6. Arranque en una máquina compartida

Completa .env con el origen HTTPS de TAMV, nombres de nodos y paths de las claves privadas:

- TAMV_FEDERATION_CONTROL_PLANE_URL
- TAMV_F1_NODE_PRIVATE_KEY_FILE … TAMV_F7_NODE_PRIVATE_KEY_FILE
- TAMV_ISABELLA_EXECUTOR_MODEL
- TAMV_ISABELLA_EXECUTOR_TOKEN

El token de Gateway y las claves se configuran en el host, nunca en .env.example. Para el nodo F5, usa el API key de Vercel AI Gateway y un modelo existente con formato proveedor/modelo.

Después de registrar todas las claves públicas:

    docker compose -f docker-compose.yml -f docker-compose.federation.yml --profile federation config
    docker compose -f docker-compose.yml -f docker-compose.federation.yml --profile federation build
    docker compose -f docker-compose.yml -f docker-compose.federation.yml --profile federation up -d
    docker compose -f docker-compose.yml -f docker-compose.federation.yml --profile federation ps

El overlay limita cada agente: usuario no root, filesystem raíz de sólo lectura, capabilities del contenedor eliminadas, no-new-privileges, memoria/CPU acotadas y montaje read-only de la clave privada. Los nodos no exponen puertos. Las credenciales del ejecutor de conocimiento se inyectan sólo en F4; la clave y el modelo de AI Gateway se inyectan sólo en F5, no en los otros cinco workers.

Para distribuir nodos físicamente, ejecuta el mismo agente en otros hosts con su propia clave y el mismo TAMV_CONTROL_PLANE_URL; no compartas el archivo de identidad de otra federación. El control plane sólo requiere tráfico HTTPS saliente de cada nodo.

## 7. Isabella en F5

El endpoint asíncrono de Isabella es:

    POST /api/v1/federation/isabella/chat
    Content-Type: application/json

    {
      "message": "Analiza la relación entre F1 y F5 en TAMV.",
      "consent_granted": true,
      "purpose": "technical_analysis",
      "context": []
    }

El endpoint:
1. comprueba origen, sesión, rate limit y consentimiento de uso;
2. ejecuta la evaluación M.U.O.-TAMV y registra su evidencia en BookPI;
3. sólo cuando el resultado es ALLOW, encola isabella.inference en F5;
4. devuelve HTTP 202 con jobId y pollUrl.

Consulta la respuesta en GET /api/v1/federation/jobs/:jobId. La consulta sólo devuelve el resultado al propietario o a un administrador. El chat es asíncrono: el cliente debe sondear pollUrl hasta succeeded o dead_letter.

El nodo F5 llama exclusivamente a https://ai-gateway.vercel.sh/v1/chat/completions, con:
- TAMV_ISABELLA_EXECUTOR_TOKEN: API key server-side de AI Gateway.
- TAMV_ISABELLA_EXECUTOR_MODEL: ID explícito provider/model.

El modelo no recibe herramientas ni URLs suministradas por el usuario. Contexto documental y prompt del usuario se presentan como datos no confiables. El agente devuelve contenido, identificador de modelo y uso de tokens. No ejecuta operaciones externas ni altera la política.

## 8. Comprobación operativa

- GET /api/v1/federation/status muestra, por federación, nodos registrados/vivos, tareas en cola, leases, dead-letter y cabeza de evidencia.
- operational=true exige exactamente los siete dominios y al menos un heartbeat vivo en cada uno durante los últimos 90 segundos.
- GET /api/v1/federation/nodes muestra inventario administrativo, estado de clave, heartbeat y capacidades declaradas.
- tests/federation-node-protocol.test.mjs cubre la firma Ed25519, manipulación del cuerpo/ruta y datos de clave inválidos.
- tests/heptafederation-runtime-contract.test.mjs comprueba el roster, persistencia, aislamiento RLS, colas, gate M.U.O., autorización de resultados y overlay de los siete agentes.

## 9. Semántica de entrega y recuperación

La cola es at-least-once, no exactly-once: un nodo puede ejecutar un trabajo y caer antes de confirmar su resultado. Al caducar el lease, otro nodo de la misma federación puede recibirlo otra vez. Por eso cada handler debe ser idempotente. Se conserva el hash del payload y del resultado, el identificador del trabajo, intentos y eventos de transición.

Los errores reintentables aumentan el retraso exponencialmente. Cuando se consume max_attempts, el trabajo pasa a dead_letter; no se oculta ni se elimina. Un administrador puede inspeccionar el código de error y decidir un nuevo trabajo con otra clave de idempotencia.

## 10. Qué garantiza y qué no garantiza esta versión

Esta rama implementa un control plane con nodos distribuidos, autenticación criptográfica por petición, aislamiento lógico de trabajos, cola durable, leases y evidencia por federación.

No debe llamarse aún consenso BFT, red P2P autónoma ni sistema poscuántico. PostgreSQL es el coordinador central de persistencia/cola; no se implementa gossip, elección de líderes entre dominios, quórum de disponibilidad distribuido, SPIFFE/SPIRE, mTLS entre workloads ni attestation de hardware. Ed25519 no es criptografía poscuántica. El aislamiento de procesos del overlay Docker no sustituye NetworkPolicy, seccomp/AppArmor, control de egress a nivel de host o auditoría externa.

Estas capacidades son ampliaciones posteriores con pruebas separadas; no son requisitos para empezar a ejecutar las siete federaciones como dominios digitales y nodos outbound reales.

## 11. Secuencia de liberación

1. Revisión y CI de la PR de esta rama.
2. Aplicar migración 0047 en staging con respaldo y preflight.
3. Desplegar el control plane a Preview y comprobar que las nuevas rutas responden.
4. Cargar TAMV_ISABELLA_EXECUTOR_MODEL y el token de AI Gateway únicamente en el host F5.
5. Generar y registrar las siete claves públicas.
6. Arrancar siete instancias del overlay.
7. Verificar liveNodes >= 1 para F1…F7 en /api/v1/federation/status.
8. Encolar federation.echo en cada dominio; verificar claim, completion, hash y estado succeeded.
9. Ejecutar Isabella F5 con una sesión/consentimiento válido; comprobar el trabajo y su respuesta.
10. Repetir bajo caída del nodo, expiración de lease, revocación de clave y caída temporal de AI Gateway antes de promover a producción.
