# Cierre de deuda técnica funcional — 2026-12-27

Corte local sobre la rama `v0/deuda-tecnica-total-2026-12-27`. Los nueve
elementos que el registro funcional marcaba como parciales o ausentes se
cerraron con código real, pruebas y puertas fail-closed. **Construido según
inventario (61/61) no equivale a desplegado ni a producción verificada.**

| Elemento | Cierre | Evidencia |
|---|---|---|
| Social Relay | Despacho real a Telegram, X, LinkedIn, Reddit y Threads además de Facebook, con APIs oficiales, credenciales por red y bloqueo exacto sin ellas | `lib/social-relay-dispatchers.ts`, `tests/social-relay-dispatchers.test.mjs` |
| Modelo de lenguaje propio | Modelo de caracteres con backoff entrenado sobre el corpus versionado, artefacto reproducible, generación determinista y API | `lib/isabella/lm/char-lm.ts`, `data/isabella/lm/model.json`, `app/api/isabella/local-lm`, `scripts/train-isabella-lm.mjs` |
| Federación distribuida, Kafka y Kubernetes | Malla 7 nodos con quórum 4/7 (preexistente, e2e), bus Kafka por Confluent REST Proxy con DLQ, relay cron y manifiestos Kustomize/Strimzi con seguridad restringida | `lib/federation/kafka-bus.ts`, `app/api/cron/federation-relay`, `deploy/kubernetes/`, `services/federation-node/src/node-server.mjs` |
| Motor de evolución | Absorción real con rama, commit y PR en borrador, compuerta de CI, rollback y puntaje v2; requiere bandera, token de escritura y owner | `lib/evolution-engine/absorb.ts`, `tests/evolution-absorb-rollback.test.mjs` |
| MSR-F votos/certificados, HWM y estado F1–F7 | Runtime PostgreSQL con verificación Ed25519, sellado por quórum, HWM y estado autenticado ya cubiertos por pruebas | `lib/msr/v2/federation-runtime.ts`, `lib/msr/v2/watermark.ts`, `tests/msr-*.test.mjs` |
| Atlas Cognitivo | Simulación determinista 2026–2050 servida por la API junto al hipergrafo validado | `lib/atlas/simulation.ts`, `app/api/public/atlas-cognitivo`, `tests/atlas-cognitivo-simulation.test.mjs` |
| BookPI | Rutas autenticadas `GET/POST /api/v2/bookpi/evidence` sobre el registro append-only; 503 fail-closed sin `DATABASE_URL` o migración 0065 | `app/api/v2/bookpi/evidence/route.ts`, `lib/isabella/cognitive/bookpi-runtime.ts` |

## Límites que siguen siendo externos (no deuda de código)

- Redes sociales: cuentas, tokens y permisos de cada plataforma; Instagram, YouTube,
  TikTok y WhatsApp siguen bloqueados con motivo de producto explícito.
- Kafka: `KAFKA_REST_URL`, credenciales y clúster; sin ellas el relay responde 503.
- Kubernetes: registro de imagen del nodo, secretos de identidad/malla y clúster real.
- BookPI y MSR-F persistido: PostgreSQL con migraciones aplicadas.
- Modelo de lenguaje propio: es un modelo estadístico pequeño del dominio TAMV;
  no es un LLM fundacional ni sustituye al proveedor externo.
- El motor de evolución mantiene `EVOLUTION_WRITE_ENABLED=false` por defecto y
  nunca hace push a `main`; la fusión del PR en borrador sigue siendo humana.
