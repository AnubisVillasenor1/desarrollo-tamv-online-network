# TOIP 0.3 — implementación y límites verificables

**Estado:** implementado en rama de trabajo; pendiente de CI y revisión antes de producción. Licencia específica: [TOIP-PROPRIETARY.txt](../../../LICENSES/TOIP-PROPRIETARY.txt).

## Cierre técnico

La matriz operativa de compuertas, criterios de aceptación y evidencia requerida está en [TOIP-0.3-CLOSURE-GATES.md](./TOIP-0.3-CLOSURE-GATES.md). La implementación sigue en borrador hasta que las pruebas, typecheck, build y pruebas de persistencia contra una base de datos desechable concluyan con resultados verificables.

## Ciclo de vida de claves — implementación parcial

Se añadió `migrations/0066_toip_issuer_key_lifecycle.sql` y `lib/toip/postgres-issuer-key-registry.ts` para almacenar claves de emisor en PostgreSQL, limitar a una clave activa por emisor y registrar alta, rotación, revocación y sustitución. El método `verifyRecord` exige que el registro criptográfico también exista en el historial confiable del emisor y que su fecha de creación caiga dentro de la ventana de validez registrada. La API del registro exige un verificador `VerifyF1Authorization` inyectado y falla cerrada si la autorización no se valida o el verificador falla. Las pruebas unitarias cubren esos rechazos previos a persistencia.

**No equivale a integración F1 completa.** El repositorio no debe conectar un callback permisivo ni aceptar una afirmación autodeclarada. Antes de activar este registro hay que cablear el verificador autoritativo F1 real, aplicar la migración en una DB de pruebas y validar concurrencia, recuperación, rotación, revocación y validez histórica. No existe endpoint público para mutar claves en esta fase.

## Evaluación semántica firmada — implementación parcial

Se añadió `lib/toip/semantic-assessment.ts` con una declaración de evaluación separada y firmada por Ed25519, vinculada al digest del registro TOIP, al digest de un registro fuente firmado y a los digests del contenido fuente y evaluado; además exige que el sujeto declare el registro fuente como padre `derived_from`. La verificación exige que el sujeto TOIP sea criptográficamente válido, que la firma de la evaluación valide y que la clave/identidad declarada del evaluador no coincida con la del emisor. El estado `preserved` exige igualdad exacta de digests y se requieren referencias de evidencia.

Esto prueba separación criptográfica de claves y vinculación de contenido, **no independencia institucional ni identidad confiable del evaluador**. La identidad del evaluador necesita validación F1/PKI y la evidencia referenciada debe poder resolverse y revisarse de forma independiente.

## Capacidades incorporadas

`lib/toip/v0_3.ts` ofrece registros canónicos versionados, hash SHA-256 del contenido y payload, firma Ed25519, huella de clave pública, relaciones con padres y digest, federaciones F1–F7, runtime lógico, política y madurez declarada, evaluación semántica separada, verificación de genealogía, raíz Merkle determinista, proyección BookPI y puente que verifica la firma/contenido antes de registrar en el adaptador BookPI. También incluye `POST /api/v1/toip/v0_3/verify`, un verificador criptográfico sin persistencia.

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

No se declara integrado el anclaje MSR ni la autoridad F1 real. Existe un formato de evaluación semántica independiente firmado, pero su independencia institucional, identidad del evaluador y evidencia externa aún no están acreditadas. El registro de ciclo de vida de claves está implementado como módulo fail-closed y esquema, pero su conexión al verificador F1 y su validación contra PostgreSQL siguen pendientes. Tampoco se declaran almacenamiento TOIP dedicado, sincronización federada, pruebas de inclusión Merkle ni despliegue productivo. Ejecutar `pnpm test` y `pnpm typecheck`; registrar resultados reales antes de elevar madurez.
