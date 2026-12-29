# TAMV Native Sovereign Transfer

Sistema nativo de transferencia de agentes, independiente de Hermes/Nous Portal. Solo requiere almacenamiento local y opcionalmente nube S3 compatible para blobs cifrados. Usa AES-256-GCM, backups previos, validacion de nombres, prevencion de path traversal, exclusiones de secretos, transferencias atomicas y undo.

## Instalar y probar

```bash
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
python -m unittest discover -s tests -v
export TAMV_TRANSFER_KEY_B64="$(openssl rand -base64 32)"
python -m tamv_transfer.cli --root ./tamv-home list
python -m tamv_transfer.cli --root ./tamv-home transfer --source ./local-agents --only alpha=alpha-cloud
python -m tamv_transfer.cli --root ./tamv-home transfer --source ./local-agents --replace --yes
python -m tamv_transfer.cli --root ./tamv-home undo --transfer UUID
```

Mantener la clave de transferencia en gestor de secretos, no regenerarla entre ejecuciones. No publicar los backups sin cifrar ni las claves.

## Estructura

`tamv-home/agents/<name>` contiene perfiles. `tamv-home/backups/<uuid>.json` contiene paquetes cifrados. `tamv-home/metadata/<uuid>.json` registra acciones para undo.

## Limitaciones operativas

- La nube S3 es opcional y se utiliza SOLO para guardar objetos cifrados. El cliente requiere boto3 si se usa.
- No se incluyen credenciales ni configuraciones sensibles en los archivos transferidos.
- No se transfieren procesos en ejecucion, sesiones ni conexiones; solo archivos de agentes.
- `replace` reemplaza todos los agentes del destino, con backup previo y undo.
- Atomicidad de renombre funciona sobre el mismo filesystem. No hay coordinacion multi-proceso: ejecutar un solo escritor o implementar bloqueo interproceso.
- No hay sincronizacion automatica bidireccional, cron, retencion ni verificacion de backup remoto. El upload/download se invoca explicitamente.
- No se ha integrado directamente con repositorio TAMV ni se han realizado pruebas de un proveedor S3 real.
- No incluye aun los modulos REST/WebSocket/identidad de entregas anteriores; este paquete se concentra en reemplazar de forma nativa el transfer y transfer_profiles de Hermes.
