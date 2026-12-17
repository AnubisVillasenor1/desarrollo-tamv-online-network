# TAMV PQC Bridge — integración de investigación aislada

Incluye un puente de ingesta de fuentes fijadas por commit y una referencia experimental de sobre híbrido X25519 + ML-KEM-768, HKDF-SHA384, AES-256-GCM, Ed25519 + ML-DSA-65.

**Estado: LAB/RESEARCH ONLY. No se conecta al tráfico de producción ni certifica seguridad.** La referencia criptográfica utiliza OpenSSL CLI y material temporal en disco; no implementa registro de claves de confianza ni protección anti-replay durable distribuida. La serialización es determinista para este sobre limitado, pero no es una implementación completa de RFC 8785 JCS.

Requisitos: Python 3.12+, OpenSSL 3.5+ con ML-KEM-768 y ML-DSA-65. Ejecutar: `python -m pytest tests -q`.

El ingestor solo acepta HTTPS de GitHub/GitLab, requiere SHA completo de 40 caracteres, desactiva hooks y submódulos, no ejecuta el contenido importado, rechaza enlaces simbólicos, limita tamaño y número de archivos, pone hallazgos en cuarentena y genera manifiesto SHA-256. Los detectores heurísticos no son una garantía.

Antes de promover: registro de claves autenticado, contadores anti-replay atómicos persistentes, bindings revisados o HSM/KMS, canonicalización auditada, vectores interoperables, fuzzing, benchmark de edge y revisión criptográfica independiente.
