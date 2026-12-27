# TAMV PQC Bridge — contrato de integración y estado operacional

**Estado de esta rama:** implementación de laboratorio e integración de estado. No es un servicio criptográfico productivo ni una certificación. Las rutas, scripts y pruebas solo acreditan el comportamiento que efectivamente se ejecute en el SHA candidato.

## Zonas

| Zona | Contenido | Acciones permitidas | Bloqueos |
|---|---|---|---|
| Roja — ingesta | tamv_bridge.py, alias de repositorios y manifiestos | Fetch de un commit completo, escaneo estático, cuarentena, hash y copia de solo lectura | No ejecuta código ingerido; no acepta URL del cliente; no sigue symlinks |
| Ámbar — laboratorio | tamv_pqc_ref.py, SQLiteReplayStore, scanner y API local | Pruebas con datos sintéticos, comparación de referencia, lectura de estado | Claves de prueba en archivos temporales; replay solo en un host; sin custodia de claves |
| Verde — sistemas TAMV | APIs de producción, Isabella, CROWN, BookPI y F1–F7 | Solo consume estado del bridge mediante un endpoint de solo lectura cuando se configura | No ofrece cifrado/descifrado productivo ni autopublica propuestas |

## Rutas de API

La FastAPI vive en security/pqc-bridge/src/api.py. Swagger/OpenAPI interactivo está deshabilitado para reducir superficie.

- GET /healthz: liveness sin datos sensibles.
- GET /readyz: readiness de la API; 503 cuando la API esté apagada o el token no esté configurado.
- GET /v1/status: requiere Authorization: Bearer <TAMV_PQC_API_TOKEN>, devuelve capacidades observadas y bloqueos conocidos.
- POST /v1/ingest: requiere token y TAMV_PQC_API_ENABLED=true; solo toma repo_id y opcionalmente expected_commit, nunca URL o SHA arbitrarios enviados como autoridad por el cliente.
- POST /v1/proposals/scan: requiere token y modo lab/test; inspecciona Markdown/JSON y devuelve códigos de reglas, hashes y estado; no retorna el contenido detectado.
- GET /v1/production-readiness: requiere token y siempre deniega producción, enumerando los bloqueos todavía abiertos.

La API rechaza solicitudes de ingesta/escaneo mutativo cuando NODE_ENV=production, TAMV_RUNTIME_ENV=staging|production, o TAMV_PQC_MODE no es lab/test. La sonda de lectura de TAMV también exige un endpoint HTTPS y una lista exacta de hosts en producción.

## Allowlist de ingesta

config/repositories.json inicia deliberadamente vacío. No se ingiere ningún repositorio hasta que un operador revise el origen y fije un commit inmutable:

~~~json
{
  "schema": "tamv.pqc.repositories.v1",
  "policy": "explicit-pinned-allowlist",
  "repositories": [
    {
      "id": "alias-revisado",
      "url": "https://github.com/ORG/REPO.git",
      "commit": "REEMPLAZAR_POR_SHA_COMPLETO_DE_40_HEX_REVISADO"
    }
  ]
}
~~~

El ejemplo no es directamente ejecutable: se debe sustituir por valores revisados. La API rechaza un commit que no sea SHA completo de 40 hex, una URL que no sea HTTPS de github.com o gitlab.com, credenciales en URL, puertos no estándar, consultas, fragmentos y rutas fuera de owner/repository.

Cada ingesta crea una carpeta exclusiva alias-SHA12 y un manifiesto con el commit real, lista de archivos aceptados, SHA-256 de cada archivo, findings de cuarentena, digest del manifiesto y la marca UNTRUSTED_RESEARCH_INPUT. Una detección heurística es un motivo de revisión, no prueba de que el repositorio sea malicioso o seguro.

## API y configuración local

1. Instalar dependencias fijadas: python -m pip install -r security/pqc-bridge/requirements.txt.
2. Configurar un token aleatorio con al menos 32 caracteres. La API está apagada por defecto.
3. Copiar security/pqc-bridge/.env.example a un archivo local ignorado por Git y completar los valores.
4. Añadir repositorios solo tras revisar la licencia, URL y SHA. El allowlist por defecto está vacío.
5. Ejecutar pnpm pqc:bridge:preflight y pnpm pqc:bridge:test.
6. Ejecutar API solo en localhost/red de laboratorio. El contenedor publica el puerto en 127.0.0.1; cualquier exposición más amplia requiere proxy autenticado, TLS y firewall de salida explícito.

El estado de BookPI no se simula: los logs JSONL y manifests del bridge son evidencia local de operación, no una conexión a un libro de evidencia de producción.

## Sobre experimental TAMV-PQC-v1

El formato de referencia usa:

- X25519 efímero + ML-KEM-768 mediante OpenSSL CLI.
- HKDF-SHA384 con un transcript y los identificadores de origen/destino.
- AES-256-GCM con nonce de 96 bits.
- Firma dual Ed25519 + ML-DSA-65.
- Validación de esquema y límites, binding de ruta y contador anti-replay.
- SQLiteReplayStore con transacción BEGIN IMMEDIATE para el high-water mark de un par origen/destino dentro de un único host.

La serialización canonical_json es determinista para el sobre acotado; no afirma implementar RFC 8785 de forma general. La clave PQC privada y material auxiliar pasan por el filesystem temporal. Por eso _assert_lab_mode() bloquea la ejecución cuando detecta indicadores de staging/producción, incluso si se intenta sobrescribir TAMV_PQC_MODE.

SQLiteReplayStore debe pasarse explícitamente a open_env(..., replay_store=store). Si se usa el parámetro last_counter, la comprobación depende del llamador y no es persistente. No se utiliza como anti-replay federativo de producción.

## Estado de promoción

| Gate | Evidencia exigida | Estado |
|---|---|---|
| P0 Inventario | Reporte pqc_inventory.py, SHA y revisión de hallazgos | Script disponible; salida específica de release pendiente |
| P1 Ingesta | Pruebas para commit pin, allowlist, symlinks, límites y cuarentena | Código y pruebas en CI; resultado del SHA candidato se debe consultar |
| P2 API | Pruebas de bearer, default-deny, allowlist vacía y límites | Código y pruebas en CI; integración de servicio todavía no desplegada |
| P3 Anti-replay local | Pruebas de atomicidad y persistencia de SQLite | Implementación local; no distribuida |
| P4 Crypto backend | OpenSSL 3.5+ y tests negativos del sobre experimental | Referencia de laboratorio; almacenamiento temporal de claves |
| P5 Interoperabilidad | Serialización auditada, vectores cruzados, fuzzing y ACVP aplicable | Pendiente |
| P6 Identidad y claves | PKI/registro confiable, rotación, revocación, custodia y recuperación | Pendiente |
| P7 Federaciones | Integración autorizada con F1–F7, CROWN y BookPI | Perfiles documentados; integración real pendiente |
| P8 Release | Revisión criptográfica independiente, pruebas en edge y verificación por entorno | Pendiente |

Ningún estado de build/preflight sustituye la revisión independiente ni habilita cifrado de información sensible. El puente no debe tener credenciales de escritura de producción y las propuestas de Isabella requieren revisión humana independiente.
