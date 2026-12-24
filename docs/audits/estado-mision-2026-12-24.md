# Estado de misión TAMV — 24 dic 2026

Documento de retomada sin contexto. Orden de Edwin Oswaldo Castillo Trejo
(24 dic 2026 11:30 CST): push y commit a `main` de todos los datos y
actualizaciones pendientes.

## Qué entró en este push a main

- Base verde CI (PR #94): corrección BOM UTF-8 en migraciones ejecutadas,
  test MAX_KEYS sin 5.000 scrypt, Quarantine con vía de aprobación del
  propietario verificada fail-closed, workflows fijados por SHA
  (quarantine-guard, undermind-live-sync, undermind-migration-validation),
  migración 0054 reconciliada con excepción documentada, registro de
  fusiones en rojo #79–#82/#88/#89, derivados regenerados.
- Fase 2 Lote 1 (PR #93): API robusta, capabilities, status Isabella
  fail-closed (503 MODEL_NOT_CONFIGURED sin gateway).
- Fase 2 Lote 2 (PR #95): OpenCode gobernado por Isabella y puente Console
  gated (comisión null, canCharge false).
- Fase 2 Lote 3 (PR #96): ruta /co-creacion y marketplace 173 fichas,
  precios solo con fuente, resto «precio por definir por Edwin».
- Cableados (PR #92): Social Relay gated, Atlas Cognitivo hipergrafo,
  Nexus local con SHA-256, evolución a revisión humana, DOI/anclaje Merkle
  offline, PQC híbrido con ML-KEM/ML-DSA gated, push VAPID gated.
- Fusión Nexus de metaversotamv4 en comunidad/foro (PR #89, ya en main):
  /comunidad/nexus y GET /api/v1/community/nexus.

Verificación local previa: pila fase 2 2075 pass/0 fail/3 skipped;
base verde raíz 2046/0/3, Isabella 3024/3024, migraciones 69/69,
ISRK 5/5; ensayo de integración tests dirigidos 36/36, drift sin deriva,
presentación actualizada. La CI remota de este push queda por verificar;
fusionado no equivale a desplegado ni a producción.

## Qué queda gated / pendiente de Edwin

- Entire: `entire enable` ya versionado (revisar push_sessions);
  implementación local de Brain gated esperando confirmación expresa tras
  compuerta de riesgo; `brain connect` exige login de Edwin y autorización
  de sincronizar memorias a Entire.
- Secretos de producción en Vercel: DATABASE_URL, BETTER_AUTH_SECRET,
  BETTER_AUTH_URL, TAMV_RATE_LIMIT_SALT, RESEND_API_KEY y remitente;
  confirmar proyecto/dominio canónico; política de retención/borrado.
- Precios marketplace sin definir, porcentaje de comisión OpenCode,
  proveedor de pago, clave OpenCode Console, credenciales
  Facebook/VAPID/Crossref/TSA; revisión jurídica/fiscal de monetización.
- Despliegue verificado: 0/8 compuertas. Sin producción afirmada.
- PR #91 TOIP draft concurrente, sin tocar.
- CROWN V=VALIDITY no aprobado. Taxonomía: METAVERSO TAMV, 7 federaciones,
  UTAMV academia/red de ciencia abierta sin RVOE.

## Reglas vigentes

Fusión/despliegue solo con CI completamente en verde (este push directo a
main fue orden expresa de Edwin por riesgo de quedarse sin créditos);
código muerto = solo versión antigua infuncional de función que ya
funciona, lo no conectado se conecta; README imagen e iconos intactos.
