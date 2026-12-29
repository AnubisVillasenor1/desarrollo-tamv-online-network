# TAMV OBS CORE Ω 2.0

> Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses.

Stack local reproducible de observabilidad nativa (OpenTelemetry Collector, Loki 3, Tempo, Prometheus, Alertmanager y Grafana) alineado con el principio **Observabilidad ≠ Autorización** (`decision: "NOT_EVALUATED"` por defecto cuando la solicitud no pasó por evaluación explícita CROWN/Gobernanza).

## Arranque local seguro

Define las variables de entorno sin comprometer secretos en el repositorio:

```bash
export GRAFANA_ADMIN_USER=admin
export GRAFANA_ADMIN_PASSWORD="cambia-esta-password-segura"
export TAMV_SMTP_SMARTHOST="smtp.ejemplo.invalid:587"
export TAMV_SMTP_FROM="observabilidad@ejemplo.invalid"
export TAMV_SMTP_USER="usuario"
export TAMV_SMTP_PASSWORD="secreto"
export TAMV_ALERT_EMAIL="tamvonlinenetwork@outlook.es"

docker compose up -d
```

Todos los puertos están enlazados a `127.0.0.1`. Este paquete NO se ejecuta automáticamente dentro del contenedor de AI Studio; el runtime vivo de TAMV OS implementa un motor nativo equivalente en `server/observabilityEngine.ts` persistido en JSON local.
