# Isabella — MLOps nativo soberano y gobernado

**Estado del incremento:** implementación añadida a la rama del PR. No se afirma que la migración esté aplicada, que los secretos existan, que los siete nodos estén activos ni que haya despliegue productivo.

## Componentes

- migrations/0055_isabella_mlops_governance.sql: registro versionado, AIBOM JSON-LD Ed25519, eventos de drift, cola durable con SKIP LOCKED/leases/tokens de fencing y recibos append-only.
- migrations/0056_isabella_ml_native_artifact_link.sql: relación explícita entre UUID del registro gobernado y `model_id` del artefacto nativo; registros legacy sin vínculo quedan bloqueados para promoción e inferencia.
- lib/db/schema/isabella-ml.ts: tipado Drizzle del modelo, manifiesto, drift, trabajos y recibos.
- lib/isabella/mlops-crypto.ts: JSON canónico, SHA-256, verificación Ed25519, quorum F1-F7 y firmas de recibos.
- lib/isabella/mlops-metrics.ts: KS con p-valor asintótico, PSI y distancia MMD RBF por característica.
- POST /api/v1/isabella/ml/registry: registra sólo un artefacto nativo previamente aprobado y conserva el nuevo registro en DRAFT e inactivo. `modelId` (UUID gobernado) y `nativeModelId` (ID del artefacto entrenado) son identidades distintas vinculadas por `native_model_id`.
- POST /api/v1/isabella/ml/models/:id/promote: transiciones controladas; CANARY, PRODUCTION y rollback exigen siete firmas F1-F7 frescas. PRODUCTION requiere hash coincidente con el artefacto nativo aprobado.
- POST /api/v1/isabella/ml/drift: persiste métricas y pone el artefacto en cuarentena si PSI o KS detectan drift.
- POST /api/v1/isabella/ml/jobs: enqueue/claim/complete/fail con leases, fencing tokens, reintentos, resultados con digest y dead-letter. Enqueue usa `ISABELLA_ML_TRAIN_TOKEN`; claim/complete/fail usan `ISABELLA_ML_WORKER_TOKEN`.
- POST /api/v1/isabella/ml/evaluate: evalúa un modelo nativo aprobado con etiquetas explícitas y persiste recibo criptográfico.
- `scripts/isabella-ml-worker.mjs`: worker ejecutable para TRAIN/RETRAINING, EVALUATION, DRIFT_CHECK e INFERENCE.
- `scripts/isabella-aibom.mjs`: genera un manifiesto JSON-LD con firma Ed25519 para un artefacto nativo aprobado; por defecto imprime el payload y `--submit` lo registra sin activar el modelo.
- `scripts/isabella-hepta-vote.mjs`: cada nodo F1–F7 genera localmente su firma de voto ligada al modelo, hash, manifiesto y transición; la clave privada nunca se centraliza.
- `lib/isabella/mlops-policy.ts`: aplica la ecuación ALLOW multiplicativa y consulta en PostgreSQL el heartbeat de F1–F7 y la última evaluación de drift antes de promoción a producción e inferencia.
- `scripts/isabella-ml-static-audit.mjs`: audita con reglas AST los archivos del runtime MLOps y genera una huella SHA-256 del conjunto auditado; `pnpm build` vuelve a ejecutar esta comprobación.
- POST /api/v1/isabella/ml/predict: requiere modelo PRODUCTION activo, AIBOM verificado, hash de artefacto coincidente y escritura del recibo antes de devolver el resultado.
- lib/isabella/aibom-generator.ts: `AIBOMGenerator` construye el manifiesto JSON-LD SPDX 3.0, firma el payload canónico con Ed25519 y expone `verifyAIBOM`; es la versión de librería del generador que usa el registro.
- lib/isabella/policy-evaluator.ts: `PolicyEvaluator` evalúa la ecuación ALLOW multiplicativa con umbral de heartbeat ≤ 120 s y PSI ≤ 0.25; es pura y no lee base ni reloj.
- lib/isabella/drift-detector.ts: `DriftDetector` calcula PSI, KS con p-valor asintótico y analiza drift por característica con umbral configurable.
- lib/isabella/svp-execution-gate.ts: `SVPGate.validateExecution` verifica air-gap, límite de memoria y auditoría AST estática antes de permitir el payload.
- lib/isabella/watermark.ts: ILWP (Isabella Latent Watermark Protocol) con esteganografía de ancho cero (U+200B/U+200C/U+200D), recibo SHA-256/Ed25519 y veredictos `AUTHENTIC`, `TAMPERED`, `NOT_GENERATED_BY_ISABELLA`, `SIGNATURE_INVALID`, `WATERMARK_MALFORMED`.
- lib/isabella/heartbeat-integration.ts: `HeartbeatIntegration` mantiene el circuit breaker de latidos por nodo con umbral de 120 s; un registro vacío no es operativo.
- lib/isabella/mlops-worker.ts: `MLOpsWorker` expone claim/complete/fail sobre la cola durable con el mismo SQL `FOR UPDATE SKIP LOCKED`, fencing token y recibo encadenado.
- POST /api/v2/msr/isabella: inferencia gobernada v2 MSR. Exige token de inferencia, firma Ed25519 del actor sobre el payload canónico, compuerta SVP, modelo PRODUCTION activo con AIBOM verificado, hash coincidente, heartbeat y drift en base, y escribe recibo antes de responder. Si la política deniega responde 403 `FAIL_CLOSED_REJECTED` con fallback extractivo local.
- POST /api/v2/msr/verify-document: verificación pública con rate limit de documentos marcados con ILWP; responde el veredicto y el digest calculado. Sin clave pública de confianza responde 503.
- scripts/isabella-watermark.mjs: CLI `pnpm isabella:watermark` para embeber (`embed`) o verificar (`verify`) documentos con ILWP.

## Secretos de runtime (sólo servidor)

- ISABELLA_ML_TRAIN_TOKEN, ISABELLA_ML_REVIEW_TOKEN, ISABELLA_ML_INFERENCE_TOKEN, ISABELLA_ML_WORKER_TOKEN: credenciales independientes de al menos 32 caracteres.
- ISABELLA_ML_API_BASE_URL: origen HTTPS de la API para el worker; HTTP sólo en loopback fuera de producción.
- ISABELLA_ML_WORKER_ID (opcional) e ISABELLA_ML_WORKER_POLL_MS (250–60000 ms).
- ISABELLA_ML_REVIEWER_ID: identidad del revisor fijada en el servidor, no desde el cliente.
- ISABELLA_ML_AIBOM_SIGNER_PUBLIC_KEY_HEX: clave pública Ed25519 raw de 32 bytes (64 caracteres hex) para el firmante AIBOM autorizado.
- ISABELLA_ML_AIBOM_SIGNING_PRIVATE_KEY_PEM: clave privada Ed25519 PKCS#8 para generar AIBOM; debe corresponder a la clave pública autorizada y permanecer sólo en el entorno del operador.
- ISABELLA_ML_STATIC_AUDIT_VERIFIED=true e ISABELLA_ML_STATIC_AUDIT_SHA256=<huella exacta emitida por `pnpm isabella:ml:static-audit` para el mismo código desplegado>. Sin ambos valores coincidentes, la política bloquea inferencia y promoción a producción.
- ISABELLA_ML_SIGNING_PRIVATE_KEY_PEM: clave privada Ed25519 PKCS#8 del firmante de recibos. Guardarla en un gestor de secretos; no en el repositorio.
- ISABELLA_ML_SIGNER_NODE: etiqueta de nodo para los recibos, por ejemplo F5_ISABELLA.
- En cada nodo federado: `ISABELLA_HEPTA_FEDERATION_CODE`, `ISABELLA_HEPTA_NODE_ID` e `ISABELLA_HEPTA_NODE_PRIVATE_KEY_PEM`, con clave privada local que corresponda al registro activo de `tamv_federation_nodes`.
- ISABELLA_ML_ACTOR_PUBLIC_KEY_HEX: clave pública Ed25519 raw (64 hex) del actor autorizado para `POST /api/v2/msr/isabella`. Sin ella la ruta responde 503.
- ISABELLA_WATERMARK_PUBLIC_KEY_HEX e ISABELLA_WATERMARK_SIGNING_PRIVATE_KEY_PEM: clave pública de verificación y clave privada PKCS#8 del operador para ILWP. La clave privada solo vive en el entorno del operador.

Las claves públicas F1-F7 se consultan desde el registro de nodos activos. Cada nodo genera su voto con `pnpm isabella:ml:vote -- --model-id <uuid> --weights-sha256 <sha256> --manifest-id <uuid> --target-status PRODUCTION`. Se rechaza un voto ausente, duplicado, con firma inválida, más antiguo de cinco minutos, futuro más de treinta segundos o vinculado a otro modelo/hash/manifiesto/transición.

## Operación

1. Ejecutar pnpm db:migrate para obtener un plan y digest nuevos.
2. Revisar el destino y aplicar sólo mediante el flujo de migración aprobado del repositorio; la app web no ejecuta DDL.
3. Configurar los secretos en staging; generar un AIBOM firmado con `pnpm isabella:ml:aibom -- --native-model-id <id-nativo> --registry-model-id <uuid> --model-name <nombre> --version <versión>` y añadir `--submit` sólo cuando se quiera registrar el candidato en DRAFT.
4. Transitar DRAFT → STAGING → CANARY → PRODUCTION por la ruta gobernada, con pruebas reales de los nodos.
5. Ejecutar `pnpm isabella:ml:worker` en un proceso persistente separado de las funciones web, con los cuatro tokens y la URL configurados.
6. Configurar la atestación de auditoría estática para el mismo commit; después, probar cuarentena por drift, integridad de recibos y rollback antes de usar el runtime productivo.

## Límites y rigor de evidencia

La migración no activa modelos ni crea consentimientos, firmas o nodos. El registro no descarga artefactos desde URLs arbitrarias; usa un URI interno, compara el hash con el artefacto persistido y conserva el vínculo entre UUID gobernado e ID nativo. Los resultados KS usan una aproximación asintótica; PSI y MMD son señales por característica, no una certificación de calidad. El ledger de recibos es append-only por triggers SQL y encadena hashes; la resistencia frente a un administrador de base de datos requiere checkpoints independientes. Código presente no implica prueba superada, secretos configurados, migración aplicada ni producción.
