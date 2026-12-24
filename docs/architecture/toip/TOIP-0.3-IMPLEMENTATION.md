# TOIP 0.3 — implementación y límites verificables

**Estado:** implementado en rama de trabajo; pendiente de CI y revisión antes de producción. Licencia específica: [TOIP-PROPRIETARY.txt](../../../LICENSES/TOIP-PROPRIETARY.txt).

## Cierre técnico

La matriz operativa de compuertas, criterios de aceptación y evidencia requerida está en [TOIP-0.3-CLOSURE-GATES.md](./TOIP-0.3-CLOSURE-GATES.md). La implementación sigue en borrador hasta que las pruebas, typecheck, build y pruebas de persistencia contra una base de datos desechable concluyan con resultados verificables.

## Capacidades incorporadas

`lib/toip/v0_3.ts` ofrece registros canónicos versionados, hash SHA-256 del contenido y payload, firma Ed25519, huella de clave pública, relaciones con padres y digest, federaciones F1–F7, runtime lógico, política y madurez declarada, evaluación semántica separada, verificación de genealogía, raíz Merkle determinista, proyección BookPI y puente que verifica la firma/contenido antes de registrar en el adaptador BookPI. También incluye `POST /api/v1/toip/verify`, un verificador criptográfico sin persistencia.

## Límites de confianza

- Firma válida: la clave privada correspondiente firmó el digest; no demuestra identidad real, autoridad ni veracidad.
- Huella de clave: identifica una clave, no certifica a una persona. La vinculación de claves requiere F1/PKI confiable.
- Hash: demuestra integridad de bytes, no fidelidad semántica.
- Genealogía: exige disponer de los padres y que sus digests coincidan.
- Merkle: la raíz no es timestamp confiable ni anclaje MSR hasta conectar un servicio real.
- BookPI: la proyección crea un input compatible, no persiste automáticamente.
- TOIP no autoriza operaciones. F1 conserva autoridad; HyperCore planifica; HAAL media la ejecución de recursos.
- `maturity` es una declaración del emisor, no una certificación automática del estado real.

## Mapa federativo previsto

F1 identidad y política; F2 cognición y contradicciones; F3 percepción multimodal; F4 creación y transformaciones; F5 información territorial; F6 evidencia económica; F7 catálogo y genealogía. Todas pueden consumir el contrato; F7 no es autoridad universal.

## Pendiente de implementación o validación

No se declara integrado el anclaje MSR, identidad institucional, revocación/rotación de claves, almacenamiento TOIP dedicado, sincronización federada, evaluación semántica automatizada, pruebas de inclusión Merkle ni despliegue productivo. Ejecutar `pnpm test` y `pnpm typecheck`; registrar resultados reales antes de elevar madurez.
