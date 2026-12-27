# OpenCode gobernado por Isabella + puente Console TAMV

Fase 2 METAVERSO TAMV · Verificación de fuentes: **2026-12-18** · Estado:
implementado en diff sin commit, **deshabilitado por defecto**, sin cobro,
sin despliegue declarado.

## Fuentes oficiales verificadas (2026-12-18)

| Tema | Fuente oficial | Hecho usado |
|---|---|---|
| Config V2 | https://opencode.ai/docs/config | `opencode.jsonc`, `$schema`, `model` en formato `provider/model`, `default_agent`, `permissions`, `policies`, `agents`, `mcp.servers`, `plugins`, sustitución `{env:NAME}` |
| Permisos V2 | https://opencode.ai/docs/permissions | Reglas ordenadas `{action, resource, effect}`, última coincidencia gana, sin coincidencia = `ask`; base por defecto permisiva (por eso TAMV deniega primero); `external_directory` permitido por defecto si no se restringe |
| Agentes | https://opencode.ai/docs/agents | Agentes primarios/subagentes con modelo y permisos propios |
| MCP / plugins | https://opencode.ai/docs/mcp-servers · https://opencode.ai/docs/build/plugins | MCP local/remoto bajo `mcp.servers`; plugins V2 con API nueva (V1 no corre en V2) |
| Servidor | https://opencode.ai/docs/cli/web | `opencode serve`, Basic auth usuario `opencode`, contraseña `OPENCODE_PASSWORD`, salud `GET /api/info` |
| Migración V1→V2 | https://opencode.ai/docs/migrate-v1 | V2 rompe API de servidor y plugins; `@opencode/client` es el cliente V2 |
| Modelos Console | https://opencode.ai/docs/console/models | Console opcional, pay-as-you-go por 1M tokens, gratuitos de chat exigen OpenCode, privacidad/retención con excepciones |
| API Console | https://opencode.ai/docs/console/api | Clave Bearer (personal o cuenta de servicio), permisos por clave, inferencia en `https://opencode.ai/inference/...` |
| Catálogo vivo | https://opencode.ai/inference/v1/models | Responde **sin clave** el 2026-12-18 con precios/caché/overrides por modelo; es la fuente runtime, no una tabla copiada |

Licencia/versión: el cliente OpenCode es open source MIT (repo
`anomalyco/opencode`); la línea vigente en docs el 2026-12-18 es **V2**.
La versión exacta instalada debe fijarse y verificarse por canal oficial
antes de habilitar el adaptador; este módulo no instala nada y **nunca**
debe usarse `curl … | bash` del texto pegado ni de ninguna fuente.

## Arquitectura

- `opencode.jsonc` (raíz): config V2 gobernada. Deniega todo primero,
  permite lectura/búsqueda, `edit`/`shell` con `ask`, deniega
  `external_directory`, `.env*`, `*.pem/*.key`, `secrets/`, `git push`,
  `sudo`, `rm`, `curl`, `wget`, webfetch/websearch/skills/imágenes.
  `share: disabled`. Sin MCP ni plugins. Agentes `tamv-plan` (default,
  sin edición), `tamv-build`, `tamv-explore`, `tamv-review`, todos con el
  modelo gratuito verificado `opencode/deepseek-v4.1-flash-free`
  (precio 0 y retención cero declarada el 2026-12-18; tiempo limitado).
  La config de proyecto **no es un sandbox**: config global y policies de
  sistema/Console pueden prevalecer; por eso el adaptador impone su
  allowlist (`lib/opencode/governance.ts`) y arbitraje CROWN propios.
- `lib/opencode/catalog.ts`: cliente del endpoint oficial con caché de
  15 min; si la fuente cae sirve la última copia marcada `stale` solo para
  listar (las llamadas con catálogo vencido se rechazan por CROWN/validity)
  o falla cerrado sin caché. Clasificación de privacidad según la página
  oficial fechada; modelo gratuito no clasificado = `unknown`.
- `lib/opencode/governance.ts`: Isabella/CROWN por llamada (reutiliza
  `lib/governance/crown.ts`), evidencia con digest SHA-256 canónico sin
  contenido (sin prompt ni respuesta). **V=VALIDITY sigue sin aprobación
  expresa registrada de Edwin**; se reutiliza el árbitro existente y se
  declara, no se presenta como aprobado.
- `lib/opencode/metering.ts`: coste desde el precio oficial vigente
  (incl. caché y overrides por contexto), reserva atómica y presupuestos
  sobre `ai_usage_events`/`ai_usage_budgets` existentes (usuario =
  actor, workspace = scope `team`, provider `opencode-console`).
  Sin presupuesto BD ni tope env, modelo de pago bloqueado.
- `lib/opencode/clients.ts`: salud del servidor local (loopback/https +
  contraseña obligatoria) y chat Console de pago. Lo gratuito por API
  directa se rechaza porque la doc oficial exige OpenCode para ello.
- `lib/opencode/marketplace.ts`: fichas exportables separadas de la UI
  marketplace; `sellable: false` y precio final `null` mientras el cobro
  esté gated.
- APIs (sesión TAMV + rate limit compartido, errores `{ok:false,error}`):
  `GET /api/v1/opencode/models`, `GET /api/v1/opencode/status`
  (`?probe=server` solo admin), `GET /api/v1/opencode/usage`,
  `POST /api/v1/opencode/chat` (same-origin; datos sensibles solo
  admin/editor con aprobación humana y reconocimiento de retención).

## Privacidad (verificado 2026-12-18)

General Console: alojamiento US/EU y retención cero declarada, con
excepciones. Gratuitos que pueden retener/mejorar con datos: Big Pickle,
Tidepool Alpha Free, Iceman Free, Flint 1.1 Free, Nemotron 3.5
Lightning/Super VL Free (NVIDIA: no enviar datos personales ni
confidenciales). Muse Ember 1.1 Free retiene 30 días; SubQ Savant 1.4
Free retiene para revisión de abuso. DeepSeek V4.1 Flash 1214 Free y
Hy4 flash Free declaran retención cero sin entrenamiento. De pago:
OpenAI/Anthropic/xAI retienen 30 días, Google hasta 55, Mistral según su
política. Regla TAMV más estricta: **datos personales/confidenciales
nunca a modelos gratuitos**, aunque declaren retención cero, porque los
términos gratuitos son de tiempo limitado.

## Puertas de cobro y decisiones pendientes

Cobro al usuario TAMV **bloqueado** hasta que existan todas:

1. Porcentaje de comisión decidido por Edwin
   (`TAMV_OPENCODE_COMMISSION_PERCENT`; vacío = `null`).
2. Proveedor de pago elegido (`TAMV_OPENCODE_PAYMENT_PROVIDER`).
3. Clave Console de servicio en servidor (`OPENCODE_API_KEY`, sin valor
   en el repo; preferible cuenta de servicio con permiso Models only).
4. Revisión jurídica/fiscal de reventa y comisión
   (`TAMV_OPENCODE_LEGAL_REVIEW_STATUS=approved` solo tras revisión real;
   incluye términos Console sobre reventa, impuestos y facturación).
5. Checkout real implementado y probado (fuera de este módulo).

Mientras tanto el puente, si Edwin lo habilita, solo mide coste Console y
comisión teórica (null sin porcentaje); no cobra a nadie.

## Operación

1. Instalar OpenCode V2 por canal oficial verificando versión y firma/
   checksum publicados; fijar la versión en el runbook del nodo.
2. `OPENCODE_PASSWORD` fuerte y `opencode serve` en loopback; registrar
   `TAMV_OPENCODE_SERVER_URL` y habilitar `TAMV_OPENCODE_ENABLED`.
3. Verificar con `GET /api/v1/opencode/status?probe=server` (admin) y que
   el modelo gratuito de `opencode.jsonc` sigue a precio 0 en
   `GET /api/v1/opencode/models`; si desaparece, fail-closed y revisión.
4. Para Console: crear workspace y clave de servicio Models only, fijar
   presupuestos en `ai_usage_budgets` (usuario/team/organización) o topes
   env, y solo entonces `TAMV_OPENCODE_CONSOLE_ENABLED=true`.
5. Anclaje de evidencia en MSR/BookPI: la evidencia por llamada ya lleva
   digest y el ledger de uso es append-only; el anclaje periódico en MSR
   queda como integración posterior declarada, no implementada aquí.
