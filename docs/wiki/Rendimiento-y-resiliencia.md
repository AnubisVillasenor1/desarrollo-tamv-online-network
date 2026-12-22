# Reducción de fricción, latencia y saturación

## 1. Objetivo falsable

No «multiplicar la velocidad» sin línea base. Optimizar **latencia p95**, tasa de error, CPU por operación, throughput sostenible y operaciones humanas por integración sin reducir cobertura de autorización. Medir el costo de coordinación y el número de instalaciones/credenciales necesarias para desarrollo.

## 2. Orden de intervención propuesto

1. Perfilado de trazas reales por endpoint y consulta DB; correlación `traceId`.
2. Evitar `N+1` y consultas repetidas; índices sólo con `EXPLAIN ANALYZE` del ambiente de prueba.
3. Caché pública versionada en consultas inmutables; para sensibles, partición estricta y autorización revalidada.
4. Timeouts globales y por dependencia; cancelación propagada a `fetch`/DB donde se admita.
5. Pools acotados, rate limiting por actor/tenant, fair scheduling y backpressure.
6. Colas duraderas para trabajos extensos; nunca bloquear respuesta HTTP por procesos exportables.
7. Circuit breakers para dependencias remotas; respuestas de degradación honestas (503, no salida inventada).
8. Compresión, consultas paginadas y lazy-load en UI; presupuestos JS/imagen y accesibilidad.
9. Outbox durable e idempotencia del consumidor antes de adjudicar «event-driven» confiable.
10. Regression suite de rendimiento por commit, con carga representativa y entorno constante.

## 3. Presupuesto de ejemplo, NO resultado real

Los niveles se establecerán **tras baseline**. Definir `p95_target_ms`, `error_budget`, `max_concurrency`, `queue_depth`, `max_request_bytes`, `max_retries`, `retry_jitter` y `cache_policy` por operación, no un único número global arbitrario.

## 4. Fórmulas y límites

`throughput sostenido = operaciones correctas / segundo` bajo carga estable. `speedup = latencia_baseline / latencia_nueva` con mismas condiciones. Acompañar por error rate y recursos; no interpretar dos mediciones como prueba estadística de mejora. Publicar hardware, versiones, dataset, número de réplicas, concurrencia, warm-up, p50/p95/p99 e intervalos de confianza cuando corresponda.

## 5. Política de fallos

- Timeouts con presupuesto descendente desde el gateway.
- Retry sólo en operaciones seguras/idempotentes y errores transitorios.
- Jitter, límite de intentos y DLQ con revisión.
- Protección contra tormentas de reintentos.
- Degradación semántica: si falló un feed, devolver «feed no disponible», nunca simularlo.
- Estado preventivo: liveness, readiness y dependencias separadas.

## 6. Definición de aceleración válida

Una mejora se acepta si alcanza el SLO aprobado, no empeora las tasas de error y mantiene correctas las pruebas negativas de privacidad y autorización. Conservar benchmark y artefacto SHA, no porcentajes ornamentales.
