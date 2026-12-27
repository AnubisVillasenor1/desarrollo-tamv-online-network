<div align="center">

<img src="./public/tamv-official.jpg" alt="Logotipo de TAMV Online Network" width="220" />

# TAMV ONLINE NETWORK

**Tecnología Avanzada Mexicana Versátil · Infraestructura digital, ciencia abierta y gobernanza verificable**

*Isabella AI · CROWN · Hyper Core Turbo · BookPI · MSR · Arquitectura federada F1–F7*

</div>

## Estado del proyecto

Este repositorio contiene la aplicación web, runtimes, APIs, persistencia, scripts de operación, contratos y pruebas de TAMV Online Network. **La presencia de código no equivale a una capacidad desplegada, verificada externamente o lista para producción.** Los estados deben distinguirse explícitamente:

- **SPECIFIED:** existe una especificación.
- **IMPLEMENTED:** el código correspondiente existe.
- **TESTED:** una prueba se ejecutó en un SHA y entorno identificados.
- **DEPLOYED:** existe una implementación en un entorno identificado.
- **VERIFIED:** hay evidencia reproducible de que el comportamiento esperado se cumple en ese entorno.

No se publica un porcentaje global de avance si no puede derivarse de una rúbrica reproducible y de evidencias del SHA actual.

## Qué contiene

| Área | Código y documentación principal | Límite que debe conservarse |
|---|---|---|
| Aplicación web | **app/**, **components/**, **public/** | Build correcto no demuestra por sí solo el comportamiento del sistema desplegado. |
| APIs | **app/api/**, **docs/api/**, **public/openapi.yaml** | Las rutas dependen de configuración, autenticación, almacenamiento y límites del entorno. |
| Isabella AI | **lib/isabella/**, **services/isabella/** | Orquestación y adaptadores no prueban que exista un modelo propio entrenado o inferencia disponible en cada despliegue. |
| Cognición y gobernanza | **lib/governance/**, **lib/hypercore/**, **services/isabella/src/crown/** | CROWN debe autorizar; la salida de un modelo no constituye autorización. |
| Evidencia BookPI / MSR | **lib/isabella/cognitive/**, **lib/msr/**, **migrations/** | Un hash detecta cambios bajo sus supuestos; no demuestra la verdad del evento ni reemplaza una firma o anclaje independiente. |
| Persistencia | **lib/db/**, **migrations/**, **scripts/db-*** | Una migración solo se considera aplicada cuando la base objetivo devuelve evidencia. |
| Federaciones F1–F7 | **services/federation-node/**, **docs/architecture/** | Un perfil o manifiesto de federación no prueba que todos los nodos estén conectados y operativos. |
| Seguridad y operación | **security/**, **scripts/**, **.github/workflows/**, **.depot/workflows/** | La verificación debe realizarse en el SHA y entorno candidatos a release. |
| Puente PQC | **security/pqc-bridge/** | **Laboratorio de investigación. No es un backend criptográfico productivo ni está conectado al tráfico de producción.** |

## Inicio rápido

### Requisitos

- Node.js **24.x**.
- pnpm **12.16.1**.
- Python 3.12 o superior para herramientas del puente PQC.
- PostgreSQL solo para los módulos que realmente lo necesitan.
- Docker Compose opcional para ejecutar el conjunto de pruebas aislado del puente.

### Aplicación web

~~~bash
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm env:check
pnpm typecheck
pnpm test
pnpm dev
~~~

Configura los valores reales en un gestor de secretos. No copies los placeholders de **.env.example** a producción. Para construir el proyecto:

~~~bash
pnpm build
~~~

No se debe informar de un build exitoso hasta ejecutar el comando y conservar el resultado.

### Base de datos

~~~bash
pnpm db:migrate          # plan / dry-run
pnpm db:bootstrap        # inicialización de base vacía cuando proceda
pnpm db:migrate:apply    # aplica cambios solo con digest y objetivo revisados
pnpm db:preflight
~~~

Antes de modificar una base compartida, exige respaldo restaurable, plan revisado y validación posterior. No se editan migraciones históricas inmutables ni se fabrican no-ops para cubrir huecos históricos.

## Puente poscuántico (PQC Bridge)

El módulo **security/pqc-bridge/** consolida las referencias de **tamv_pqc_bridge_bundle.zip** y la propuesta operativa, con separación entre ingesta de fuentes, revisión de propuestas, APIs auxiliares y el sobre criptográfico experimental.

### Componentes

- **Ingesta de investigación:** acepta repositorios GitHub/GitLab mediante HTTPS, SHA completo de commit fijado, sin submódulos ni hooks; impone límites, rechaza symlinks, escanea secretos/instrucciones potencialmente maliciosas, pone el contenido problemático en cuarentena, crea una bóveda de solo lectura y genera manifiesto SHA-256.
- **API local:** GET **/healthz**, GET **/readyz**, GET **/v1/status**, POST **/v1/ingest** y POST **/v1/proposals/scan**. La API tiene autenticación bearer para rutas protegidas y se encuentra deshabilitada por defecto. La ingesta requiere un alias con URL y commit revisados en **security/pqc-bridge/config/repositories.json**; no acepta una URL arbitraria enviada por el cliente.
- **Detector de propuestas:** inspección estática de Markdown/JSON, reglas heurísticas, detección de secretos, análisis de URLs, límites y hashes. No ejecuta, firma, aprueba ni publica el contenido.
- **Anti-replay local:** **SQLiteReplayStore** guarda un high-water mark atómico y persistente en un solo host. No es un registro distribuido entre federaciones.
- **Sobre experimental:** X25519 + ML-KEM-768, HKDF-SHA384 con contexto, AES-256-GCM y firmas duales Ed25519 + ML-DSA-65 a través de la CLI de OpenSSL. La referencia usa claves efímeras y archivos temporales: solo se admite en laboratorio/pruebas.
- **Inventario criptográfico:** escanea candidatos de uso de RSA, ECDSA, X25519, Ed25519, SHA-1, ML-KEM, ML-DSA, SLH-DSA y firmas hash con estado. Es un inventario heurístico, no prueba cobertura completa.

### Ejecutar las pruebas del puente

~~~bash
cd security/pqc-bridge
python -m venv .venv
# Linux/macOS
. .venv/bin/activate
# Windows PowerShell: .venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python src/preflight.py --mode lab --json
python -m pytest tests -q
~~~

El preflight de laboratorio comprueba OpenSSL 3.5+ y ML-KEM-768/ML-DSA-65, además de las dependencias Python. Para demostrar que producción permanece bloqueada:

~~~bash
python src/preflight.py --mode production --json
~~~

Ese comando debe terminar con código distinto de cero y una decisión **DENY**. No es un fallo que deba ocultarse: verifica que no se anuncie un backend productivo inexistente.

### API local

Desde la raíz del repositorio, copia la plantilla a un archivo local ignorado y edita el token y las rutas. El lanzador lee únicamente asignaciones KEY=VALUE; no ejecuta shell ni expande comandos:

~~~bash
cp security/pqc-bridge/.env.example security/pqc-bridge/.env
chmod 600 security/pqc-bridge/.env
# Editar .env: generar un token real y mantener TAMV_PQC_API_ENABLED=false hasta probarlo.
pnpm pqc:bridge:api
~~~

**TAMV_PQC_API_ENABLED=false** es el valor seguro inicial. Para probar llamadas protegidas, habilita expresamente el modo de investigación, configura un token aleatorio de 32 caracteres o más y usa únicamente fuentes públicas autorizadas con un SHA revisado. No configures datos sensibles ni claves de producción en este servicio.

Con Docker:

~~~bash
docker compose -f security/pqc-bridge/docker-compose.yml --profile test run --build --rm pqc-bridge-tests
~~~

El perfil **test** usa **network_mode: none**, filesystem de solo lectura, usuario sin privilegios, sin capabilities y límites de recursos. El perfil **api** debe ejecutarse únicamente en una máquina de laboratorio o red interna controlada. La ingesta requiere conectividad saliente a los hosts Git permitidos; eso debe reforzarse con firewall/proxy de salida, porque Docker Compose no implementa por sí solo una lista de dominios egress.

### Integración de estado desde TAMV

El endpoint GET **/api/v1/security/pqc/status** es una sonda de solo lectura del puente configurado. No envía prompts, no cifra/descifra payloads y no publica propuestas. En producción exige HTTPS y host explícitamente permitido mediante **TAMV_PQC_BRIDGE_ALLOWED_HOSTS**. No devuelve tokens, URLs internas ni cuerpos sin validar.

Variables:
- **TAMV_PQC_BRIDGE_URL**
- **TAMV_PQC_BRIDGE_API_TOKEN**
- **TAMV_PQC_BRIDGE_ALLOWED_HOSTS**

El endpoint siempre informa **productionReady: false** y **productionOperationsEnabled: false** hasta que existan y se verifiquen los controles faltantes.

### Lo que todavía bloquea producción criptográfica

1. Backend criptográfico revisado que no escriba llaves privadas en el filesystem temporal.
2. Custodia de claves con HSM/KMS/servicio gestionado, autenticación de identidades federativas, rotación y revocación.
3. Replay store transaccional distribuido o por federación, con pruebas de concurrencia y recuperación.
4. Serialización canónica interoperable auditada y vectores de prueba cruzados entre implementaciones.
5. Pruebas ACVP aplicables, fuzzing, pruebas negativas extendidas, medición en edge/Island Mode y revisión criptográfica independiente.
6. Configuración TLS/PQC comprobada en los endpoints que efectivamente se migran.
7. Integración real, autorizada y evaluada por separado con F1–F7, CROWN y BookPI.

La existencia del sobre de referencia, un resultado de preflight o una firma válida en una prueba no satisface esos gates. No debe proteger datos sensibles, credenciales, tesorería ni tráfico de producción.

## Seguridad, gobernanza y evidencia

- Denegación por defecto para acciones que requieran autoridad no demostrada.
- Mantener identidad, autorización, ejecución, evidencia, aprendizaje y producción como estados separados.
- Tratar páginas, repositorios, corpus, documentos y salidas de modelos como contenido no confiable.
- No almacenar secretos en logs, manifiestos ni reportes; usar códigos de hallazgo y hashes cuando sean suficientes.
- No ejecutar el código de una fuente ingerida para “validar si parece segura”.
- Las alertas heurísticas pueden tener falsos positivos y falsos negativos. Una inspección limpia no equivale a certificación.
- La aprobación humana de propuestas criptográficas debe ser independiente del agente que las generó; Isabella no recibe credenciales de escritura en repositorios de producción.

## Comandos de calidad

~~~bash
pnpm typecheck
pnpm test
pnpm env:check
pnpm audit:gaps
pnpm release:gates
pnpm readiness:scorecard:check
pnpm pqc:bridge:test
pnpm pqc:bridge:preflight
pnpm pqc:bridge:inventory
~~~

Los scripts de reporte y auditoría pueden generar salidas derivadas. No las presentes como evidencia de producción sin revisar el SHA, la fecha, el entorno y las salidas exactas.

## Documentación de referencia

- Índice técnico: **docs/README.md**.
- Arquitectura: **docs/architecture/**.
- APIs: **docs/api/** y **public/openapi.yaml**.
- Base de datos: **docs/database/migrations.md**.
- Seguridad: **SECURITY.md**, **docs/security/**.
- Runbooks: **docs/operations/**, **docs/runbooks/**.
- Puente PQC: **security/pqc-bridge/README.md**.

## Licencias y contribución

Consulta **CONTRIBUTING.md**, **CODE_OF_CONDUCT.md**, **SECURITY.md**, **LICENSES.md**, **LICENSE** y **LICENSE-DOCS**. La reutilización de repositorios externos, datasets, modelos, vectores criptográficos o artefactos de investigación debe evaluarse por licencia y procedencia individual; la presencia pública no concede automáticamente permiso de redistribución.

---

**Invariante de entrega:** SPECIFIED ≠ IMPLEMENTED ≠ TESTED ≠ DEPLOYED ≠ VERIFIED. Este README describe la estructura y los límites conocidos del código; no certifica el deployment de TAMV ni la operación de los servicios externos.
