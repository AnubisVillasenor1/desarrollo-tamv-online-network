# Método de Uso Operativo TAMV (M.U.O.-TAMV)

**Estado:** especificación operativa y compuerta determinista inicial. No implica que BookPI, IKES, TINA, TIME UP, pagos, sincronización offline o despliegues estén integrados automáticamente.

## Invariantes
- Separación: `CAPABILITY ≠ AUTHORITY ≠ EXECUTION ≠ EVIDENCE ≠ LEARNING ≠ PRODUCTION`.
- `ALLOW = IDENTITY × AUTHORITY × POLICY × EVIDENCE × SAFETY`; cualquier factor inválido produce `REJECT` (fail-closed).
- El evaluador no ejecuta herramientas, no publica, no liquida pagos, no congela fondos ni modifica activos económicos.
- `F1–F7`, `L0–L10`, `P0–P10` son valores de enrutamiento; su existencia en código no demuestra que cada módulo federado esté implementado.
- Los hashes exigidos por el evaluador tienen formato SHA-256 hexadecimal de 64 caracteres. La forma del hash no demuestra por sí sola la autenticidad de la fuente.

## Seis fases
1. **Enrutamiento:** federación, nivel, subnivel, modo online/isla e intención explícitos.
2. **Autorización:** identidad, autoridad y alcance, política versionada, evidencia y seguridad/TIME UP. Rechazo ante ausencia.
3. **TINA/IKES:** clasificación y recuperación de memoria verificada; integración real pendiente si no existe adaptador registrado.
4. **Orquestación supervisada:** candidatos especulativos separados del estado productivo; límites y TIME UP.
5. **BookPI y reparto:** registrar evidencia antes de liquidación; el 75/25 debe aplicarse por el sistema transaccional de pagos, no por este evaluador. No bloquear saldos de usuario.
6. **Promoción:** aprendizaje/producción requiere revisión, evidencia y política aprobadas; sincronización desde Modo Isla vuelve a validar.

## Identidad, DOI y licencias
Identificadores de referencia declarados por el proyecto: ORCID `0009-0008-5050-1539`, ISNI `0000000531699229`, Loops/Frontiers `3117809`. Deben tratarse como metadatos de atribución, no como prueba automática de identidad o aprobación. Los DOIs Zenodo/OSF/Figshare se incorporan como referencias verificables cuando se dispone de ellos. La licencia debe resolverse por artefacto y derechos; no asumir que CC BY, Apache, AGPL y licencia privada pueden aplicarse simultáneamente al mismo material sin un esquema explícito de compatibilidad.

## Modo Isla
Permite lectura/creación local autorizada y cola de sincronización. La publicación externa se rechaza en modo isla. Al reconectar: verificar firmas, hashes, reloj/nonce, conflictos, revocaciones y permisos actuales; sincronizar de forma idempotente; escribir el resultado en BookPI. No se afirma que la criptografía post-cuántica esté habilitada solo por documentarla.

## Contrato del evaluador
`evaluateMuoTamv(context)` es una función pura que devuelve `ALLOW` o `REJECT` y motivos. Un `ALLOW` es únicamente autorización preliminar: el ejecutor debe volver a comprobar permisos, estado, evidencia, idempotencia y límites antes de mutar datos. Nunca usar este resultado como sustituto de una transacción de pago, firma, autenticación o revisión humana.

## Criterios mínimos de aceptación
- Entrada incompleta, sin alcance o sin evidencia → `REJECT`.
- Hash mal formado → `REJECT`.
- Publicación desde Modo Isla → `REJECT`.
- Publicación, despliegue y liquidación exigen alcances explícitos.
- Ningún flujo debe congelar fondos por fallo de autorización.
- Pruebas, build, integración y despliegue se reportan por separado.
