# Cableados y completitud — 24 dic 2026 (METAVERSO TAMV)

Base `b092a09`. Código real con tests; fusionado no es desplegado.
7 federaciones, UTAMV academia/red de ciencia abierta sin RVOE,
CROWN V=VALIDITY no aprobado. README intacto.

## Funcional local verificado por tests

- Social Relay dispatch Facebook (`lib/social-relay-dispatch.ts`,
  acción `dispatch` en `PATCH /api/social-relay/publications/[id]`):
  publica vía Graph API solo con credenciales documentadas; estado
  `published` únicamente con `id` de plataforma. Sin credenciales:
  409 `BLOCKED_MISSING_CREDENTIALS` con variables exactas. Otras redes:
  409 `BLOCKED_NO_CREDENTIALS_FOR_NETWORK`.
- Atlas Cognitivo hipergrafo (`lib/atlas/hypergraph.ts`,
  `GET /api/public/atlas-cognitivo`): validación, recorrido, supuestos
  y límites de evidencia por hiperarista; 503 si no valida.
- Nexus declarados (`lib/community/nexus-workspaces.ts`): borradores
  locales con huella SHA-256 y pendiente honesto; Cosmic Core cadena
  de versiones verificable. No es presencia, reserva ni pago.
- Motor de evolución (`lib/evolution-engine/absorb-gate.ts` cableado en
  el ciclo): absorción solo a revisión humana, `autoOpenPr:false`;
  estado F1–F7 sin heartbeats inventados.
- DOI/anclaje (`lib/research/doi-anchor.ts`): paquete de metadatos
  listo para depositar, identificador local `tamv:pending-doi:` que no
  es DOI; raíz Merkle y pruebas verificables offline.
- Sobre híbrido (`lib/crypto/pqc-hybrid.ts`): X25519+AES-256-GCM real;
  ML-KEM/ML-DSA gated si el runtime no los expone; exigir PQC falla
  cerrado (`PQC_REQUIRED_BUT_GATED`), nunca degrada en silencio.
- Push (`lib/push/vapid-gate.ts`, `GET /api/push/status`): validación
  real VAPID/suscripción/payload, estado fail-closed.

## Gated — bloqueo exacto (solo Edwin / coordinación)

- Facebook: `TAMV_SOCIAL_FACEBOOK_PAGE_ID` +
  `TAMV_SOCIAL_FACEBOOK_PAGE_ACCESS_TOKEN` en el entorno de despliegue
  (nunca en repo/chat) y permiso de publicación de la Página.
- Push: generar par VAPID y configurar `TAMV_VAPID_PUBLIC_KEY`,
  `TAMV_VAPID_PRIVATE_KEY`, `TAMV_VAPID_SUBJECT`; documentarlas en
  `.env.example` (archivo del lote paralelo, no tocado aquí) y tabla
  de suscripciones en migración posterior.
- DOI real: registro Crossref/DataCite y credenciales.
- Anclaje externo: proveedor TSA/anclaje y credenciales.
- PQC: runtime/librería ML-KEM/ML-DSA aprobada.
- Resto de redes Social Relay, LLM propio, federación distribuida:
  credenciales/infraestructura propias; sin fingir.
