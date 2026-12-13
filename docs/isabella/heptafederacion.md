# Isabella y la arquitectura heptafederada

**Estado:** diseño de referencia con una parte implementada. Fuente: dos propuestas aportadas el 2026-12-10 (veinte elementos técnico-operativos y «HFAOS v1»). Lo que aquí figura como objetivo **no existe todavía**; el estado de cada capacidad está en `data/isabella/capabilities.json`.

## Principio

La gobernanza es el centro y la inteligencia artificial es un servicio: ninguna operación con efectos se decide sólo porque un modelo la proponga.

## Siete federaciones

| Federación | Responsabilidad | En este repositorio |
| --- | --- | --- |
| F1 Cognitiva | comprender, planificar, razonar | enrutado LUMEN, ORION, SOPHIA, ARGUS |
| F2 Memoria | contexto, evidencia, historia | MNEMOS, memoria operativa, corpus |
| F3 Gobernanza | políticas, constitución, auditoría, riesgo | LUMEN, compuerta de política firmada, Razón de Estado Digital |
| F4 Seguridad | identidad, cifrado, defensa | sesiones, TAMV Pass, límites de tasa, detección de secretos |
| F5 Operaciones | ejecución, salud, continuidad | sondas de salud, métricas web |
| F6 Infraestructura | cómputo, red, almacenamiento | un despliegue web con PostgreSQL |
| F7 Evolución | evaluar y mejorar | pruebas, motor de evolución, Nanolize |

Estas siete son la lectura funcional de la propuesta para Isabella. No sustituyen el mapa canónico de federaciones del ecosistema descrito en `docs/architecture/federation-reconciliation.md`.

Relaciones previstas: F1-F2, F1-F3, F1-F4, F2-F3, F3-F4, F3-F5, F5-F6 y F6-F7.

## Doble recorrido

- **Cognitivo:** entrada, normalización, comprensión, planificación, razonamiento, decisión, salida.
- **Operativo:** decisión, validación, políticas, seguridad, orquestación, ejecución, auditoría.

## Razón de Estado Digital (implementada)

`POST /api/v1/isabella/federation/assess` recorre validación, cálculo de impacto y riesgo, seguridad, política y orquestación, y encadena cada etapa con SHA-256.

- Riesgo = impacto (1 a 5) × probabilidad (0 a 1). Prioridad = beneficio − costo − riesgo.
- El nivel de riesgo declarado nunca rebaja el calculado.
- Una operación que parece contener una credencial se bloquea.
- La etapa de ejecución siempre responde `no_ejecutada`.

`GET /api/v1/isabella/federation/map` devuelve las veinte capacidades agrupadas por federación. Ambas rutas usan la misma autenticación que el resto de ISA-API.

## Objetivo no implementado

Triple capa criptográfica (AES-256-GCM, TLS 1.3 con mTLS y poscuántica híbrida), clústeres Kubernetes por federación, malla de servicios, bus de eventos Kafka, bases vectorial y de grafos, replicación entre regiones y telemetría distribuida. Ninguno debe describirse como operativo.

## Principio de supervivencia

No depender de un solo modelo, nube, proveedor, región o base de datos; que todo sea replicable, portable, auditable, cifrable y sustituible. Hoy se cumple para el modelo (Isabella funciona sin proveedor) y no para el alojamiento ni la base de datos.
