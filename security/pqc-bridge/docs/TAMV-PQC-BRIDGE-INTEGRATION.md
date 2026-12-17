# Integración TAMV PQC Bridge

**Estado:** implementación aislada en rama de integración; no fusionada ni desplegada. No es certificación criptográfica.

## Implementado
- Ingesta desde commit completo fijado, allowlist HTTPS, sin hooks/submódulos, sin ejecutar código importado, límites de archivos, rechazo de symlinks, detección heurística de secretos/inyección, bóveda de solo lectura y manifiesto SHA-256.
- Sobre experimental con X25519 + ML-KEM-768, HKDF-SHA384 con transcript, AES-256-GCM, firmas Ed25519 + ML-DSA-65, validación de ruta/versión/esquema y cierre seguro ante firmas inválidas.
- Pruebas de ingesta, manifiesto, round-trip, manipulación, firma dual, replay mediante contador suministrado por el llamador y límites.

## No demostrado / no productivo
No hay integración con F1–F7, TLS, registro de claves, custodia HSM/KMS, replay store distribuido, ACVP, revisión independiente, ni despliegue. OpenSSL CLI usa archivos temporales para claves y secretos. No proteger datos sensibles con este módulo.

## Gates por federación
- F1 Identidad: registro, revocación y rotación de claves.
- F2 Gobernanza: revisión humana y quórum para cambios criptográficos.
- F3 Tesorería: idempotencia y firmas de liquidación; sin autoridad financiera desde este laboratorio.
- F4 Cognición: Isabella solo propone; nunca auto-aplica cambios criptográficos.
- F5 Territorio/IoT: benchmark en hardware real.
- F6 Ciencia/PI: verificación histórica tras rotación y checkpoints duraderos.
- F7 Comercio/Cultura: anti-replay persistente vinculado a orden y liquidación.

## Criterios de promoción
1. Verificar procedencia, licencias, hashes y pinning de imagen/dependencias.
2. Sustituir CLI y archivos temporales por biblioteca revisada y HSM/KMS.
3. Añadir registro de claves confiable y contador anti-replay durable atómico.
4. Adoptar serialización canónica auditada y vectores de interoperabilidad.
5. Fuzzing, pruebas negativas, benchmark edge y revisión independiente.
6. Validar CI sobre SHA exacto y aprobar despliegue por separado.
