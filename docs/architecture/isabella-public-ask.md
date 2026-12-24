# Consulta pública multilingüe de Isabella (`POST /api/public/ask`)

Estado de esta nota: contrato y límites de la fusión mínima de la consulta pública
multilingüe (12 idiomas) sobre la infraestructura existente de Isabella/TAMV.

- **Implementado en el repositorio:** validación determinista, endpoint, campo de
  idioma en el gateway gobernado y componente mínimo en `/isabella`.
- **Probado localmente:** pruebas unitarias y de contrato con `generate` inyectado
  y solicitudes sintéticas; no se invocó un proveedor externo real.
- **No verificado (`UNVERIFIED`):** despliegue, disponibilidad pública, rate limit
  contra PostgreSQL real (requiere `DATABASE_URL`/`TEST_DATABASE_URL`), calidad
  lingüística efectiva de cada proveedor y cumplimiento legal o certificación.

## Qué se portó

1. `lib/isabella/languages.ts`: allowlist exacta de 12 idiomas
   (`es, en, pt, fr, de, it, zh-CN, ja, ko, hi, ar, ru`) y etiquetas nativas.
2. `lib/isabella/public-ask.ts`: límites (pregunta 1–600 caracteres tras recortar,
   cuerpo 8 192 bytes UTF-8, idioma por defecto `es`), política compartida de
   rate limit (`scope: "public-ask"`, 10 solicitudes por 60 s) y validador del
   payload. Propiedades adicionales no se interpretan.
3. `lib/isabella/model/{types,gateway}.ts`: campo opcional `responseLanguage`
   validado contra la allowlist y transmitido al gateway como
   `response_language`; el system prompt exige responder en ese idioma y se
   versiona como `isabella-foundation-model-v3`. La auditoría sólo incluye
   `response_language` cuando se solicitó. Sin el campo, el comportamiento y el
   prompt en español permanecen iguales.
4. `app/api/public/ask/route.ts`: orden de puertas
   - `isSameOriginRequest(request)` (403 si falla);
   - `enforcePublicRateLimit(request, PUBLIC_ASK_RATE_LIMIT)` compartido y
     fail-closed (429/503); se ejecuta antes de leer el cuerpo;
   - `readJsonBody(request, 8_192)` con mapeo de `RequestBodyError` a
     415/413/400;
   - `validatePublicAskPayload` (400/413);
   - `loadModelConfig(process.env)` (503 si la configuración no es válida);
   - `chatWithModel` con `dataClasses: ["public"]`, sin consentimiento ni
     aprobación humana, `riskLevel: "medium"`, `purpose: "public_ask"` e
     `responseLanguage` del payload.
   - Respuesta `text/plain; charset=utf-8` con `Cache-Control: no-store,
     no-transform` y `X-Content-Type-Options: nosniff`; errores acotados sin
     detalles del proveedor.
5. `components/isabella/isabella-public-ask.tsx`: formulario mínimo de un turno
   integrado en `/isabella`, con selector de los 12 idiomas, aviso de
   procesamiento externo (Vercel AI Gateway), advertencia de no enviar secretos
   ni datos personales sensibles, `scanForSecrets` en cliente y lectura de texto
   plano. No guarda historial ni usa almacenamiento local.

## Qué se descartó del clon

- Rate limit Upstash y despliegue TanStack Start/Vite: TAMV reutiliza su
  limitador compartido con PostgreSQL.
- Supabase, Lovable, OpenAI directo (`OPENAI_API_KEY`) y variables
  `ISABELLA_PUBLIC_MODEL`/`LOVABLE_API_KEY`: el endpoint usa la configuración
  existente `TAMV_ISABELLA_MODEL` de Vercel AI Gateway.
- Landing duplicada, `content/isabella.md`, widget de Google Translate e
  historial conversacional.
- Streaming SSE del original: el gateway gobernado de TAMV es no-streaming; la
  respuesta llega como texto único y el cliente la lee con `response.text()`.

## Límites y notas de seguridad

- El endpoint no requiere sesión, pero sí mismo origen y el limitador
  compartido. Si el almacén del limitador no está disponible, falla cerrado
  (503) antes de llegar al proveedor.
- El proveedor recibe la pregunta (redactada por las salvaguardas existentes del
  gateway) y la instrucción de idioma. La respuesta se sanea en el gateway antes
  de devolverse.
- El idioma es una instrucción obligatoria hacia el modelo, no una garantía
  verificada de salida; no se ejecutó una evaluación multilingüe con proveedor
  real en esta fase.
- `scanForSecrets` en el navegador es una ayuda de UX y puede omitirse por un
  cliente directo; el gateway mantiene sus propios bloqueos de secretos.
- No se afirma certificación, producción, SSAC ni cumplimiento legal. Los
  contratos deterministas de la Librería Maestra y el catálogo visual documental
  quedan separados de esta consulta pública.

## Pruebas relacionadas

- `tests/isabella-public-ask.test.mjs`: validación de 12 idiomas, límites,
  `readJsonBody` (8 KiB UTF-8, content-type, JSON, bytes inválidos), idioma
  obligatorio y auditoría, contrato de la ruta, respuestas de error sin invocar
  al modelo y contrato mínimo de la UI.
- `tests/public-rate-limit-routes.test.mjs`: incluye la política 10/min de
  `public-ask` junto al resto de rutas públicas.
- `tests/isabella-model.test.mjs` y `tests/isabella-deepseek.test.mjs`:
  comportamiento previo del gateway y DeepSeek; siguen pasando sin cambios.
