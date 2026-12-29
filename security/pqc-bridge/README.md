# TAMV PQC Bridge — Laboratorio de investigación gobernado

**Estado: LAB / RESEARCH ONLY.** El código de este paquete no protege tráfico de producción, no certifica seguridad criptográfica y no se conecta automáticamente a las siete federaciones.

## Capacidades disponibles en el código

- Ingesta desde origen allowlisted y commit fijado, sin hooks ni submódulos.
- Cuarentena de hallazgos heurísticos, manifiestos SHA-256 y bóveda de solo lectura.
- API local FastAPI con bearer token, deshabilitada por defecto, allowlist explícita y rutas acotadas.
- Scan estático de propuestas Markdown/JSON; no ejecuta ni publica los archivos.
- Inventario regex de sitios de uso criptográfico clásicos/PQC.
- Preflight de capacidades; la modalidad production siempre devuelve DENY.
- Sobre de referencia X25519 + ML-KEM-768, HKDF-SHA384, AES-256-GCM, Ed25519 + ML-DSA-65 con OpenSSL CLI y claves efímeras.
- Almacén SQLite anti-replay para un solo host; debe pasarse explícitamente a open_env.

## Requisitos y pruebas

- Python 3.12+.
- OpenSSL 3.5+ con ML-KEM-768 y ML-DSA-65.
- Versiones fijadas en requirements.txt.

Desde este directorio:

~~~bash
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python src/preflight.py --mode lab --json
python -m pytest tests -q
~~~

La comprobación production:

~~~bash
python src/preflight.py --mode production --json
~~~

debe devolver una decisión DENY y un código de salida distinto de cero. No se debe intentar que el comando salga exitosamente eliminando los bloqueos.

## Ejecutar API local

Desde la raíz del repositorio, el archivo de entorno debe cargarse explícitamente cuando se ejecuta Uvicorn fuera de Docker:

~~~bash
cp security/pqc-bridge/.env.example security/pqc-bridge/.env
set -a
. security/pqc-bridge/.env
set +a
python -m uvicorn api:app --app-dir security/pqc-bridge/src --host 127.0.0.1 --port 8765
~~~

La API permanece deshabilitada por defecto. Para una sesión de laboratorio aislada, cambia expresamente `TAMV_PQC_API_ENABLED=true` y configura un `TAMV_PQC_API_TOKEN` aleatorio de al menos 32 caracteres. El modo local debe conservar `TAMV_RUNTIME_ENV=development`, `NODE_ENV=development` y `TAMV_PQC_MODE=lab`; staging y producción se rechazan.

Para Docker Compose, carga el mismo archivo en la interpolación de variables:

~~~bash
docker compose --env-file security/pqc-bridge/.env -f security/pqc-bridge/docker-compose.yml --profile api up --build
~~~

Sin esos valores explícitos, Compose usa modo production y la API no permite mutaciones de laboratorio. La lista de repositorios comienza vacía. Consulta `security/pqc-bridge/docs/OPERATIONS-RUNBOOK.md` antes de añadir un origen.

## Seguridad y límites

- El sobre escribe llaves privadas y secretos auxiliares en archivos temporales de laboratorio. No utilizar con datos sensibles.
- canonical_json es determinista para el contrato limitado, no una implementación completa de RFC 8785.
- El replay store SQLite no se replica y no protege frente a rollback de almacenamiento.
- Los escáneres estáticos son heurísticos; ausencia de findings no demuestra seguridad.
- No existe registro de claves federativas autenticado, rotación/revocación, HSM/KMS, cifrado/descifrado productivo vía API, ACVP, revisión independiente ni integración operativa F1–F7.
- El Dockerfile usa una etiqueta de base aún no fijada por digest; la revisión de release debe fijar la imagen y revisar dependencias antes de cualquier promoción.

## Documentación

- Integración: docs/TAMV-PQC-BRIDGE-INTEGRATION.md
- Modelo de amenazas: docs/THREAT-MODEL.md
- Runbook: docs/OPERATIONS-RUNBOOK.md
- Integridad de fuentes subidas: evidence/source-integrity.json
- Perfiles federativos propuestos (no cableados): config/federation-profiles.json


### Persistencia y recuperación

Los manifiestos se crean con escritura atómica y semántica **create-if-absent**: un reporte existente nunca se sobrescribe. Si falla la confirmación del manifiesto después de publicar un vault nuevo, el flujo intenta revertir ese vault y registra el fallo. El escáner rechaza archivos no regulares, límites excedidos y directorios que no puede leer; los errores de recorrido no se omiten silenciosamente. Los contadores de replay deben caber en el rango entero firmado de SQLite.
