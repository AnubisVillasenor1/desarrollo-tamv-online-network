# Isabella ML service — superficie de servicio pendiente de modelo

Estado: `draft` / `awaiting_model`. Esto **no es un modelo entrenado** ni
realiza inferencia: es la superficie HTTP (solo biblioteca estándar de
Python, sin dependencias) donde se servirá un modelo cuando exista un
cargador real y un modelo cargado. Mientras tanto, `/predict` falla cerrado
con HTTP 503 en lugar de simular una predicción.

## Cómo correrlo

Desde `services/isabella/ml-service/` (Python 3.10+):

```bash
python3 -m app.main                 # escucha en 127.0.0.1:8765
HOST=0.0.0.0 PORT=9000 python3 -m app.main
python3 -m app.main --host 127.0.0.1 --port 9000
```

## Endpoints

| Método | Ruta       | Respuesta real hoy |
| ------ | ---------- | ------------------ |
| GET    | `/healthz` | `200 {"status":"ok","model_loaded":false}` |
| GET    | `/status`  | `200` con capacidades declaradas: `inference:false`, `predict:false`, `state:"awaiting_model"` |
| POST   | `/predict` | `503 {"error":"model_not_loaded"}` — fail-closed, sin modelo no hay predicción |

Rutas desconocidas responden `404` JSON; métodos no soportados, `405` JSON.

`ISABELLA_ML_MODEL_PATH` solo se refleja en `/status` como
`model_configured:true/false`. Configurar una ruta **no** habilita
inferencia: aún no existe cargador de modelos, y el servicio lo declara en
vez de fingir que cargó algo.

## Tests

Solo biblioteca estándar (`unittest`), sin dependencias nuevas:

```bash
python3 -m unittest discover -s tests -v
```

## Pendiente (fuera de este alcance)

Cargador de modelo con formato y procedencia declarados, contrato de
entrada/salida de `/predict`, límites de tamaño/tiempo y registro BookPI del
cambio de capacidad antes de declarar cualquier capacidad de inferencia.
