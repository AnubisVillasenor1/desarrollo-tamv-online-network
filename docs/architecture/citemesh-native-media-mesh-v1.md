# CITEMESH Native Media Mesh v1

## Status of this document

| Dimension | Verifiable status |
|---|---|
| Control plane, SFU, client and migration code | `IMPLEMENTED` in this repository tree |
| Unit and contract tests | `TESTED` locally with the commands in [Verification](#verification) on the candidate commit |
| Migration applied to PostgreSQL | `NOT VERIFIED`: no live database was inspected for this change |
| Regional SFU nodes, DNS/TLS, RTC UDP ports and inter-region relays | `NOT VERIFIED`: requires real infrastructure evidence |

## Scope

CITEMESH is the native WebRTC media-room and SFU control-plane implementation in TAMV. This document describes the current repository implementation and its operational boundaries; it is not evidence that regional SFU infrastructure is deployed or healthy.

## Implemented code surfaces

- `services/isabella/src/fabric/citemesh-media-mesh`: deterministic SFU region ranking, heartbeat/probe freshness checks, load and packet-loss penalties, adaptive video-layer policy, and RTCStatsReport summarization.
- `migrations/0048_citemesh_native_media_mesh.sql`: room/member persistence, SFU node inventory, heartbeat nonce storage and quality samples. The migration runner strips transaction-control wrappers and applies each migration atomically.
- Next.js Route Handlers under `app/api/v1/citemesh/`: rooms, join token, telemetry, monitoring, internal heartbeat and internal maintenance endpoints. Every route must retain explicit authentication, authorization, rate-limit and data-classification controls appropriate to its method.
- `lib/citemesh/sfu-origins.ts`: shared origin policy for `CITEMESH_SFU_ORIGINS`; it accepts canonical HTTPS origins only and validates paired WSS endpoints on the same host with the fixed `/ws` path.
- `services/citemesh-sfu/`: regional SFU package (Node 24, `mediasoup 3.34.0`, `mediasoup-client 3.27.1`, `ws 8.23.1`, `esbuild 0.27.2`) with WebSocket signaling, SRTP `PipeTransport` relays, heartbeat client, Prometheus `/metrics` and embedded `/app` client.
- `components/citemesh/` and `app/citemesh/`: authenticated rooms portal, room page and admin monitoring UI.
- `.env.example`, `services/citemesh-sfu/.env.example`, `next.config.mjs` and `docker-compose.citemesh.yml`: server-side secrets, SFU origin allowlist, CSP/Permissions-Policy and hardened SFU container settings.
- `.github/workflows/citemesh-sfu-ci.yml` and `tests/citemesh-native-runtime-contract.test.mjs`: CI and contract checks for the CITEMESH surfaces.

## Security invariants

1. SFU public endpoints must use HTTPS/WSS. Do not enable insecure HTTP outside isolated tests.
2. Join-token and control-plane secrets are server-side only and must never use a `NEXT_PUBLIC_` prefix.
3. Node heartbeats must be authenticated and replay-resistant; nonce storage and freshness checks are part of the control-plane trust boundary. Heartbeats sign a `CITEMESH:INTERNAL:V1` payload with `CITEMESH_CONTROL_PLANE_SECRET` (>=32 characters), enforce a ±60 s timestamp window and store nonces in `public.citemesh_sfu_heartbeat_nonces` (primary key `(node_id, nonce)`, replay rejected with `409 CITEMESH_HEARTBEAT_REPLAYED`).
4. Region selection is advisory routing logic, not authorization. Room membership and visibility must be enforced server-side on every operation.
5. Metrics are untrusted inputs. Reject impossible values and stale heartbeats; do not treat a configured node as healthy without fresh observations.
6. Media availability is not guaranteed by a passing unit test. Deployment verification must separately prove SFU reachability, TLS, heartbeat freshness, room lifecycle, participant authorization and failure recovery.
7. `CITEMESH_SFU_ORIGINS` is a comma-separated list of exact HTTPS origins. `POST /api/v1/citemesh/rooms/[roomId]/join-token` fails closed with `503` when it is missing or invalid and filters advertised nodes with `public_http_url = ANY($1::text[])`; the heartbeat route rejects nodes outside the allowlist and enforces HTTPS/WSS endpoints.
8. `CITEMESH_MESH_SHARED_SECRET` (>=32 characters) is required by `services/citemesh-sfu/src/server.mjs` whenever `CITEMESH_MESH_PEERS_JSON` is non-empty. It authenticates internal mesh requests between regional SFUs; single-region deployments may leave peers as `[]` and the secret empty. The variable is documented in `services/citemesh-sfu/.env.example` and forwarded by `docker-compose.citemesh.yml`.

## Persistence and migration identity

`migrations/0048_citemesh_native_media_mesh.sql` creates `citemesh_rooms`, `citemesh_room_members`, `citemesh_sfu_nodes`, `citemesh_sfu_heartbeat_nonces` and `citemesh_media_quality_samples` inside a single `BEGIN; ... COMMIT;` transaction, with checks, indexes and `REVOKE` statements for `PUBLIC`, `anon`, `authenticated` and `service_role`. It does not define RLS policies; access is expected through the server-side Route Handlers using the configured database role.

Migration sequence `0048` is shared with `0048_notification_preferences_email_outbox.sql`. Per `docs/database/migrations.md`, this legacy collision is registered in `DOCUMENTED_LEGACY_COLLISIONS` (`scripts/db-migration-contract.mjs`) and filenames are not renamed. The CITEMESH file arrived in `main` with duplicated fragments and an unclosed string; it was repaired preserving its name and there is no evidence it was previously applied. Before applying any plan, inspect `public.tamv_schema_migrations`: if an environment recorded `0048_citemesh_native_media_mesh.sql` with a different SHA-256, stop the deployment and reconcile the ledger with an approved backup.

## Configuration summary

`services/citemesh-sfu/src/server.mjs` validates configuration at startup and fails with `CONFIG_*` codes when required values are missing or invalid:

- `CITEMESH_NODE_ID` and `CITEMESH_REGION`;
- `CITEMESH_PUBLIC_HTTP_URL` (HTTPS; HTTP only on loopback) and `CITEMESH_PUBLIC_WS_URL` (`wss://` on the same host with `/ws`, no query or hash; `ws://` only on loopback);
- `CITEMESH_JOIN_TOKEN_SECRET` (>=32 characters);
- in production, HTTPS `CITEMESH_CONTROL_PLANE_URL` and `CITEMESH_CONTROL_PLANE_SECRET` (>=32 characters);
- `CITEMESH_ALLOWED_ORIGINS` (exact origins; mandatory in production);
- `CITEMESH_MESH_PEERS_JSON` (up to 32 peers with `nodeId`, `region`, HTTPS or loopback `baseUrl`, and `meshAddress`) plus `CITEMESH_MESH_SHARED_SECRET` (>=32 characters) when peers are present;
- `CITEMESH_ANNOUNCED_ADDRESS`, `CITEMESH_METRICS_TOKEN` (>=32 characters in production), worker/capacity limits, RTC ports and `CITEMESH_HEARTBEAT_INTERVAL_MS` (5-60 s).

The SFU exposes `/healthz`, `/metrics`, `/app`, the client bundle, WebSocket `/ws`, and signed `/internal/v1/mesh/ping` plus room `pipes`/`producers` mirroring endpoints. Internal mesh requests fail if `CITEMESH_MESH_SHARED_SECRET` is not configured.

## Verification

From the repository root, run against the exact candidate SHA:

```bash
node --experimental-strip-types --test tests/citemesh-native-runtime-contract.test.mjs
node --experimental-strip-types --test tests/db-migration-contract.test.mjs tests/public-api-openapi.test.mjs
node scripts/audit-repository-gaps.mjs --strict
node scripts/check-env-example.mjs --strict
npx tsc --noEmit
```

For the SFU package (without installing monorepo dependencies):

```bash
MEDIASOUP_FORCE_WORKER_PREBUILT_DOWNLOAD=true npm --prefix services/citemesh-sfu install --no-audit --no-fund
npm --prefix services/citemesh-sfu run check
npm --prefix services/citemesh-sfu run build
npm --prefix services/citemesh-sfu test
```

`.github/workflows/citemesh-sfu-ci.yml` runs the CITEMESH contract and migration/OpenAPI tests in one job, and `check`, `build` and `test` for the SFU package in another job on Node 24 in GitHub Actions. The workflow's existence does not prove that remote checks passed for a given commit.

## Current limitations

- The code and schema do not by themselves provision a regional SFU, configure TURN, or prove end-to-end media connectivity. There is no TURN provisioning or live RTP traffic verification in this repository's local tests.
- Route inventory and API documentation must stay synchronized as new handlers are added.
- Production readiness requires live checks and a rollback-tested deployment; this document does not certify production status, post-quantum compliance or taxonomic equivalence.
- Before deploying, confirm `public.tamv_schema_migrations` does not contain a different SHA-256 for `0048_citemesh_native_media_mesh.sql`, apply through the reviewed migration plan after a verified backup, configure `CITEMESH_SFU_ORIGINS` and `CITEMESH_MESH_SHARED_SECRET` for the target topology, verify `/healthz`, `/metrics` and fresh heartbeats, and test real calls within and across regions.
