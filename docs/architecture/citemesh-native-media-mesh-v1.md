# CITEMESH Native Media Mesh v1

## Scope

CITEMESH is the native WebRTC media-room and SFU control-plane implementation in TAMV. This document describes the current repository implementation and its operational boundaries; it is not evidence that regional SFU infrastructure is deployed or healthy.

## Implemented code surfaces

- `services/isabella/src/fabric/citemesh-media-mesh`: deterministic SFU region ranking, heartbeat/probe freshness checks, load and packet-loss penalties, adaptive video-layer policy, and RTCStatsReport summarization.
- `migrations/0048_citemesh_native_media_mesh.sql`: room/member persistence, SFU node inventory and heartbeat nonce storage. The migration runner strips transaction-control wrappers and applies each migration atomically.
- Next.js Route Handlers under `app/api/v1/citemesh/`: room, monitoring, and internal maintenance endpoints. Every route must retain explicit authentication, authorization, rate-limit and data-classification controls appropriate to its method.
- `.env.example`: server-side control-plane and join-token secrets plus regional SFU origin configuration.

## Security invariants

1. SFU public endpoints must use HTTPS/WSS. Do not enable insecure HTTP outside isolated tests.
2. Join-token and control-plane secrets are server-side only and must never use a `NEXT_PUBLIC_` prefix.
3. Node heartbeats must be authenticated and replay-resistant; nonce storage and freshness checks are part of the control-plane trust boundary.
4. Region selection is advisory routing logic, not authorization. Room membership and visibility must be enforced server-side on every operation.
5. Metrics are untrusted inputs. Reject impossible values and stale heartbeats; do not treat a configured node as healthy without fresh observations.
6. Media availability is not guaranteed by a passing unit test. Deployment verification must separately prove SFU reachability, TLS, heartbeat freshness, room lifecycle, participant authorization and failure recovery.

## Verification

The repository contains unit tests for SFU selection, stale/unhealthy nodes, adaptive quality under congestion, upgrade hysteresis and RTCStatsReport-derived metrics. Run the repository's test, typecheck, migration preflight and route inventory commands against the exact candidate SHA before release.

## Current limitations

- The code and schema do not by themselves provision a regional SFU, configure TURN, or prove end-to-end media connectivity.
- Route inventory and API documentation must stay synchronized as new handlers are added.
- Production readiness requires live checks and a rollback-tested deployment; this document does not certify production status.
