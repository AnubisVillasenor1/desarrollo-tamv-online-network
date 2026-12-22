# Revisión de seguridad y hardening (2026-12-21)

**Estado:** hardening aplicado en repo (código + pruebas).  
**Límite:** `SPECIFIED ≠ IMPLEMENTED ≠ TESTED ≠ PRODUCTION`. Esto no equivale a pentest, auditoría externa, ni garantía de seguridad completa.

## Alcance revisado (código propio, no vendoreado)

- `services/isabella/` (vendoreado, drift-gated): **no modificado**. Alertas existentes (CodeQL/rsa) se gestionan upstream/dependabot.
- Se revisaron: headers HTTP, validación de cuerpo/origen (`lib/http.ts`), rate-limit, comparaciones de secretos, webhooks/cron auth, firmas HMAC/Ed25519 existentes, rutas de evidencia/gobernanza.

## Capas de protección añadidas (implementadas)

### Capa 1 — Integridad (SHA-256)
- `lib/security/integrity-envelope.ts`: digest SHA-256 sobre payload canónico (`sha256Hex`).
- `lib/evidence/graph.ts`: cada nodo BookPI incluye hash SHA-256 encadenado (`prevHash` + `hash`); verificación de cadena detecta alteración.

### Capa 2 — Autenticidad/no repudio (Ed25519)
- `lib/security/integrity-envelope.ts`: firma Ed25519 opcional sobre el digest SHA-256 (formato `sha256+ed25519:v1`).
- `lib/security/integrity-env.ts`: lectura server-side de llaves (opcional; sin llave = modo digest-only, fail-safe).
- `lib/evidence/graph.ts`: `sealNode()` / `append()` sella registros con Ed25519 cuando `TAMV_INTEGRITY_SIGNING_PRIVATE_KEY_PEM` está configurado.

### Capa 3 — Confidencialidad para payloads sensibles (AES-256-GCM + HKDF-SHA256)
- `lib/security/sealed-payload.ts`: sobre híbrido `aes-256-gcm+sha256+ed25519:v1`.
  - AES-256-GCM cifra payload canónico (confidencialidad).
  - Clave AES derivada con HKDF-SHA256 desde secreto de entorno (min 32 chars).
  - AAD fija contexto (`tamv-sealed-payload:v1`) para ligar propósito.
  - SHA-256 verifica integridad del plaintext tras descifrado.
  - Ed25519 opcional firma el digest (autenticidad).
- No se usa para contraseñas de usuario (Better Auth maneja auth). Es un bloque para evidencia/payloads sensibles en reposo o intercambio interno.

## Hardening de cabeceras (next.config.mjs)

Añadido/reforzado:
- `poweredByHeader: false` (reduce fingerprinting).
- `X-Download-Options: noopen`.
- `Strict-Transport-Security: max-age=63072000; includeSubDomains` (antes sin includeSubDomains).
- `Cross-Origin-Opener-Policy: same-origin-allow-popups` (compatibilidad OAuth).
- `Cross-Origin-Resource-Policy: same-site`.
- Se mantienen: CSP report-only, X-Frame-Options SAMEORIGIN, nosniff, Referrer-Policy, Permissions-Policy, X-DNS-Prefetch-Control off, Origin-Agent-Cluster.

## Controles ya presentes (confirmados en revisión)

- Comparaciones de secretos en tiempo constante (`timingSafeEqual`) en webhooks/cron/ML/internal (ej. `lib/evolution-engine/auth.ts`, billing/github webhook, hypercore, citemesh internal).
- Validación de cuerpos JSON/tamaño/UTF-8 y same-origin (`lib/http.ts`).
- Rate-limit aplicado en 193/202 rutas (9 exclusiones justificadas).
- SQL parametrizado vía `pg`/`pgQuery` (sin concatenación observada en rutas propias revisadas).
- No se halló `eval`/`new Function`/`dangerouslySetInnerHTML` en código propio de app/lib/components (solo usos en tooling/scripts o checks).
- Dependencias: alerta Dependabot `rsa` (Rust) en `services/isabella/ige-omega/Cargo.lock` (vendoreado, no parcheado aquí; ver decisión de drift gate).

## Pruebas ejecutadas

- `tests/integrity-envelope.test.mjs` PASS (SHA-256 + Ed25519, tamper/wrong-key).
- `tests/sealed-payload.test.mjs` PASS (AES-256-GCM + SHA-256 + Ed25519, wrong secret/tamper/wrong key/weak secret).
- `tests/evidence-graph.test.mjs` PASS (cadena hash, tamper, store JSONL, sellado híbrido).
- `npx tsc --noEmit` PASS.
- `node scripts/check-env-example.mjs --strict` PASS.

## Zonas de riesgo pendientes (no resueltas aquí)

- `services/isabella/` vendoreado: CodeQL alerts y CVE-2023-49092 (`rsa` < 0.10.0) requieren acción upstream/sync.
- CSP en modo report-only (pasar a enforce requiere prueba de compatibilidad).
- No hay pentest/WAF/secret scanning runtime/rotación automática de llaves.
- Migraciones DB reales no aplicadas/verificadas en DB objetivo (gate operacional).
- Falta evidencia E2E/staging/prod para flujos críticos.
- Claves Ed25519/AES deben generarse y gestionarse en gestor de secretos (no en repo/env local compartido).
