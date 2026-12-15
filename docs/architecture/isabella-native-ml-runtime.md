# Isabella Native ML Runtime — TAMV

**Estado:** primera implementación ejecutable del núcleo supervisado; no equivale a una plataforma ML completa ni a producción habilitada.

## Implementado en código

- Clasificación binaria mediante regresión logística con normalización, gradiente descendente y regularización L2.
- Validación de datos: límites de filas y características, esquema estable, valores finitos, etiquetas binarias y partición de validación reproducible.
- Métricas de holdout: accuracy, precision, recall, F1 y log loss.
- Huella SHA-256 del dataset y del artefacto del modelo.
- Estado inicial PENDING_REVIEW; la inferencia de servicio rechaza modelos no aprobados.
- Aprobación o rechazo explícito con identificador del revisor, justificación y hash de la decisión.
- Detección básica de drift por desplazamiento de medias estandarizado.
- Gate de entrenamiento que exige autorización explícita y verifica un registro de consentimiento activo en PostgreSQL, vinculado a territorio, dataset, propósito y hash SHA-256 del contenido exacto.

## Contrato de seguridad y límites

1. No se entrena con conversaciones de usuarios automáticamente.
2. No se infiere consentimiento a partir de uso, sesión o términos generales. El token de servicio autoriza al llamador, pero no demuestra consentimiento. Antes de entrenar, la ruta exige una fila activa en `public.isabella_ml_training_consents` que coincida con `consentRef`, `territoryId`, `datasetId`, `purpose=model_training` y el SHA-256 canónico del dataset enviado. Las concesiones deben provisionarse por un proceso administrativo de confianza con evidencia externa y `verified_by`; no existe un endpoint público para crearlas.
3. La aprobación implementada es una atestación de revisión de aplicación, no una firma criptográfica ni un sustituto de CROWN.
4. El registro PostgreSQL se incorpora mediante la migración 0014; debe aplicarse antes de usar las rutas. No hay todavía política RLS ni aislamiento de tenant en las consultas de administración, por lo que las rutas están diseñadas para uso interno con secretos dedicados y no deben abrirse a usuarios finales.
5. Las rutas internas son POST /api/v1/isabella/ml/train, POST /api/v1/isabella/ml/models/:id/approve y POST /api/v1/isabella/ml/predict. Exigen tokens Bearer separados para entrenamiento, revisión e inferencia, cada uno con al menos 32 caracteres. Si faltan, responden 503. Las tres rutas pasan por el limitador compartido respaldado por PostgreSQL: entrenamiento 6/minuto, revisión 12/minuto e inferencia 60/minuto por identidad de solicitud; en producción, los errores de configuración o almacenamiento del limitador fallan cerrados. La ruta de entrenamiento rechaza con `TRAINING_CONSENT_NOT_VERIFIED` cualquier referencia que no coincida con una concesión activa, vigente y ligada al hash exacto del dataset. La migración 0031 crea el registro de autoridad; todavía debe aplicarse y su proceso de alta de concesiones debe estar sujeto a control de acceso, revisión y auditoría antes de habilitar entrenamiento real.
6. La función de drift es un detector estadístico elemental, no una evaluación de sesgo, seguridad, causalidad ni cumplimiento.
7. El modelo no genera texto. Isabella sigue usando el proveedor generativo configurado en lib/isabella-agent.ts; este motor no reemplaza el LLM ni implica que el chat esté entrenado con datos TAMV.

## Uso interno

Importar trainBinaryClassifier, approveNativeMLModel y predictBinaryClassifier desde lib/isabella/native-ml.ts.

1. Preparar un dataset autorizado con territorio, identificador, referencia de consentimiento, nombres de características, matriz numérica y etiquetas binarias.
2. Ejecutar trainBinaryClassifier. La función produce un candidato y métricas de validación; nunca marca el modelo como desplegable.
3. Revisar procedencia, métrica, riesgos y adecuación al uso previsto.
4. Aprobar explícitamente con approveNativeMLModel y una identidad de revisor más una justificación sustantiva.
5. Ejecutar predictBinaryClassifier únicamente con el artefacto aprobado.

## Gates antes de producción

- [x] Añadir registro de modelos PostgreSQL y migración 0014; falta completar aislamiento por tenant y controles de base de datos.
- [ ] Pasar el entrenamiento por evaluación CROWN autenticada; no confiar en un booleano de autorización suministrado por un cliente HTTP.
- [ ] Aplicar la migración 0031 mediante el procedimiento de migración con digest, y verificar en staging concesiones activas, vencidas, revocadas y con hash/territorio/dataset no coincidente.
- [ ] Persistir eventos de entrenamiento, hashes, métricas, aprobaciones y revocaciones en BookPI o equivalente auditado; PostgreSQL guarda ahora artefactos y revisión, pero no demuestra integración BookPI.
- [ ] Añadir verificación independiente de firma y distribución de claves públicas.
- [ ] Añadir benchmarks reproducibles, prevención de fuga de datos, calibración, tratamiento del desbalance de clases y pruebas adversariales.
- [ ] Incorporar evaluación de equidad cuando sea legal y pertinente.
- [ ] Implementar regresión, clasificación multiclase, anomalías y series temporales con contratos y métricas propios.
- [ ] Implementar un protocolo federado real con actualizaciones firmadas, agregación segura, defensas contra poisoning y opt-in explícito; el entrenamiento local no se denomina federado.
- [ ] Ejecutar suite completa, typecheck, build, revisión de seguridad y staging en el mismo commit.
- [ ] Integrar el router de modelos de Isabella solo después de verificar migración, aislamiento por tenant, credenciales, consentimiento verificable, health/readiness y pruebas de integración.

## Política de evidencia

Un archivo fuente o una prueba unitaria aprobada demuestra solo el comportamiento cubierto por esa prueba. No demuestra que haya un modelo entrenado con datos de producción, que exista una API accesible, que se haya aplicado una migración, que un proveedor esté configurado o que el despliegue esté activo.

## Transición incremental a modelos propios

La transición comienza con componentes pequeños, inspeccionables y reproducibles; no con la afirmación de que TAMV ya entrenó un modelo fundacional. Isabella incorpora ahora un vectorizador nativo TF-IDF de unigramas con normalización Unicode, límite de 64 características, ajuste exclusivo sobre el conjunto de entrenamiento, artefacto versionado con huella SHA-256 y transformación determinista a vectores L2. Su salida es compatible con `trainBinaryClassifier`; los artefactos entrenados siguen sujetos a consentimiento verificado, evaluación holdout y revisión humana independiente.

Secuencia de madurez:

1. **Corpus auditable:** ampliar fuentes versionadas, mantener hash por fuente/sección, etiquetas de estado canónico y no canónico, deduplicación por ruta y cobertura con `pnpm isabella:corpus:check`. Más bytes no equivalen a mayor verdad; cada resultado conserva procedencia y limitaciones.
2. **Modelos pequeños por tarea:** usar vectorización nativa + regresión logística para clasificación acotada con dataset explícitamente autorizado; separar entrenamiento, validación y prueba, registrar métricas, tasa base y errores por clase.
3. **Evaluación independiente:** añadir datasets versionados sin fuga de particiones, pruebas de sesgo y robustez, calibración y criterios de aceptación específicos al impacto. No desplegar por superar una única métrica agregada.
4. **Registro y control:** asegurar aislamiento por tenant, autoridad de consentimiento y revisión criptográficamente verificable antes de habilitar entrenamiento/inferencia por API. La ausencia de configuración mantiene el sistema cerrado.
5. **Decisión de modelo fundacional:** comparar datos/licencias, cómputo, privacidad, calidad multilingüe, costo de inferencia y capacidad operativa antes de decidir preentrenamiento o fine-tuning. Hasta entonces, la generación continúa usando el proveedor configurado; el ML nativo no se anuncia como reemplazo conversacional.

La implementación actual de vectorización demuestra una librería de representación de texto local. No demuestra corpus triplicado, modelo productivo, entrenamiento con datos de usuarios ni independencia del proveedor generativo.
