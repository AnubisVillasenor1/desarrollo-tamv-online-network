# Runbook — operación local del puente PQC

## 0. Frontera de seguridad

Este servicio es laboratorio. No se debe exponer a Internet ni usar datos reales, llaves privadas reales, credenciales, tesorería, sesiones de Isabella, tráfico federativo o información sensible. La API está deshabilitada por defecto.

## 1. Preparar entorno

~~~bash
cd security/pqc-bridge
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python src/preflight.py --mode lab --json
python -m pytest tests -q
~~~

El preflight debe reconocer OpenSSL 3.5 o superior y ML-KEM-768/ML-DSA-65. Si no, no fuerces algoritmos ni elimines el preflight: usa el runner Debian trixie definido por CI o detén el gate.

## 2. Ejecutar el API

Genera un token local de prueba fuera del repositorio. No lo guardes en una imagen ni en el historial del shell si ese historial se comparte.

~~~bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
~~~

Copia .env.example a un archivo local ignorado por Git; configura TAMV_PQC_API_ENABLED=true solo en el laboratorio y coloca la misma clave en TAMV_PQC_API_TOKEN. La lista config/repositories.json inicia vacía. Añade un alias solo después de revisar la licencia, URL oficial y commit SHA completo.

~~~bash
uvicorn api:app --app-dir src --host 127.0.0.1 --port 8765
~~~

Comprueba GET /healthz, GET /readyz y luego GET /v1/status con un encabezado bearer. La API no habilita criptografía productiva. Una readiness positiva no certifica los contenedores, el firewall ni las dependencias externas.

## 3. Ingesta

Solo POST /v1/ingest con repo_id del allowlist. No se pasa URL libre. El servicio verifica el commit exacto, rechaza el nombre de destino existente y genera manifiesto y cuarentena. Guarda el SHA del manifiesto fuera de la consola y revisa cada finding antes de indexar datos. La bóveda queda de solo lectura; no cambies permisos para resolver errores sin entenderlos.

## 4. Propuestas de Isabella

POST /v1/proposals/scan recibe únicamente Markdown/JSON con límites de tamaño y lista de dominios configurada en el servidor. Las URLs no autorizadas producen REVIEW_REQUIRED; secretos, código remoto sospechoso o inyección reconocida bloquean el archivo. Un STATIC_CHECKS_PASSED no es un permiso para mergear.

No se firman, publican ni aplican propuestas por esta API. Requieren review independiente, pruebas, aprobación CROWN externa y los procesos GitHub/CI normales.

## 5. Inspección anti-replay

El prototipo admite SQLiteReplayStore mediante open_env(..., replay_store=store). Es local a un host; perder/restaurar una copia antigua de la base puede reducir el high-water mark. Para federación real se necesita almacenamiento transaccional con HA, aislamiento por tenant/origen/destino, protección contra rollback y pruebas de recuperación.

## 6. Parada y respuesta a incidentes

1. Deshabilita TAMV_PQC_API_ENABLED.
2. Revoca/rota el bearer token y conserva el log de eventos sin exportar prompts ni secretos.
3. No borres manifiestos ni la bóveda antes de preservar la evidencia que necesite revisión.
4. No sigas usando una clave o base que pueda haber sido copiada/revertida.
5. Marca el incidente como laboratorio y eleva a revisión humana. No intentes arreglarlo con operaciones sobre producción.
