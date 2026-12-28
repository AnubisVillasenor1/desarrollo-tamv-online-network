# TAMV OBS CORE v2.0

Merged observability reference implementation: LGTM + OpenTelemetry Collector, native TypeScript and Python event SDKs, canonical SHA-256/Ed25519 BookPI-compatible evidence, proposed SLOs and alerting rules.

## Corrected architecture
- Loki uses **native OTLP HTTP** via `otlphttp/loki`, not the removed legacy Loki exporter.
- Prometheus scrapes collector exporter on port 8889 internally.
- No hardcoded admin password or publicly bound admin UIs.
- No SMTP credentials in config. Alertmanager uses a local receiver until a secure notification channel is configured.
- Metrics names in SLOs and alerts are **contracts**; they require instrumentation to produce real data.
- `governance.decision` defaults to `NOT_EVALUATED`. Telemetry does not grant CROWN authorization.
- BookPI hash/signature provides integrity checks, not a durable immutable ledger or trusted timestamp authority.
- Monetization 75/25 is deliberately NOT asserted as enforced economic policy.

## Start (local development, Docker required)
```
export TAMV_GRAFANA_PASSWORD="$(python -c 'import secrets;print(secrets.token_urlsafe(32))')"
docker compose config
docker compose up -d
```

Local endpoints: Grafana http://127.0.0.1:3000, Prometheus :9090, Alertmanager :9093, OTLP HTTP :4318, gRPC :4317. Internal Loki and Tempo are not published.

## Validate
```
python -m unittest discover -s tests -v
```
Dependencies for tests: PyYAML, jsonschema, cryptography. SDK Python itself uses standard library except for optional signing keys supplied by an Ed25519 provider.

## Example Python
```
from sdk.python.tamv_obs import unsigned_event, seal, ship
record=seal(unsigned_event(federation='F3',service='isabella',latency_ms=15,status_code=200))
assert ship(record)
```

## Safety and limits
- This package was generated from the supplied snippets, not from an inspected TAMV GitHub checkout.
- Docker, images, Prometheus promtool, Collector binary, Grafana and real OTLP ingestion were unavailable in the execution environment. **No live stack validation**.
- Container image versions are pinned to tags, not immutable digests; production requires approved digest pins, upgrade testing, resource limits, storage permissions and TLS/authentication on ingestion.
- OTLP endpoints are local-only, but any local process can send telemetry; enforce service authentication via trusted proxy before shared deployment.
- Do not send prompts, credentials, personal identifiers, financial details or raw exception messages.
- The SDK is a prototype; cross-language canonicalization is compatible for the included JSON subset, not a full RFC 8785 implementation.
- FastAPI middleware and complete dashboard panels are integration tasks, not implemented in this package.
- Alerts only fire when corresponding metrics are emitted and scraped. SMTP email to tamvonlinenetwork@outlook.es is not configured or sent.

## Sources
https://grafana.com/docs/loki/latest/send-data/otel/
https://opentelemetry.io/docs/collector/configuration/
https://prometheus.io/docs/alerting/latest/configuration/
