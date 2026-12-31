# 04 · API

## 1. HTTP (referencia, `toip/http_api.py`)
Cuerpos y respuestas en JSON UTF-8. Los códigos: 201 creado, 200 correcto, 400 solicitud mal formada, 404 no encontrado, 422 regla de protocolo incumplida.

| Método y ruta | Cuerpo | Respuesta |
| --- | --- | --- |
| GET /v1/health | — | `{status, entries}` |
| POST /v1/issuers | `{issuer_id, public_key}` (clave Ed25519 cruda en base64) | `{key_id}` |
| POST /v1/records | `{record, content_b64?}` | recibo `{seq, index, record_hash, entry_hash}` |
| GET /v1/records/{id} | — | `{record, record_hash, seq, has_content}` |
| GET /v1/records/{id}/proof | — | prueba de inclusión de Merkle |
| GET /v1/lineage/{id} | — | linaje y estado |
| POST /v1/verify | `{content_b64 \| content, claimed_classification?}` | estado de verificación |
| GET /v1/log/checkpoint[?anchor=1] | — | punto de control firmado |
| GET /v1/log/integrity | — | `{ok, entries, problems}` |

Errores típicos 422: emisor no registrado, firma inválida, antecedente inexistente, hash de antecedente distinto, contenido que no coincide, `record_id` duplicado, derivado anterior a su antecedente, authority indebida.

**Seguridad.** La API de referencia no tiene autenticación. Registrar emisores y operar el log exige controles de acceso antes de exponerla.

## 2. Biblioteca Python
```python
from toip.core import Signer
from toip.service import TOIPService

svc = TOIPService()
tamv = Signer("TAMV Online Network")              # clave Ed25519
svc.register_issuer(tamv.issuer_id, tamv.public_b64)

a = tamv.primary(b"texto original");               svc.submit(a, b"texto original")
b = tamv.derived(b"resumen", [a], "SUMMARY");      svc.submit(b, b"resumen")

svc.verify_content(b"resumen", claimed_classification="PRIMARY")
# -> {"status": "AUTHORITY_CLAIM_REJECTED", ...}
svc.lineage(b["payload"]["record_id"])
svc.proof(b["payload"]["record_id"])
svc.checkpoint(anchor=True)
svc.integrity()
```

## 3. Ejecución
```
pip install cryptography pytest
python scripts/demo.py
python -m pytest -q
python - <<'PY'
from toip.service import TOIPService
from toip.http_api import serve
serve(TOIPService(), port=8080).serve_forever()
PY
```
Para persistencia, `Store("toip.db")` y pasarlo a `TOIPService(store=...)`.

## 4. Adaptador FastAPI opcional
`toip/fastapi_app.py` expone las mismas rutas. No se ejecutó en el entorno de desarrollo; las pruebas de referencia usan la API estándar.
