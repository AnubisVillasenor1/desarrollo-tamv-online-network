# TAMV MSR API proxy

This is a server-side, allowlisted proxy for the MSR 0.2.x pilot node. It does not expose the node URL, chain pin, or proxy credential to browser code.

## Routes

All routes require `Authorization: Bearer <TAMV_MSR_PROXY_TOKEN>`:

- `GET /api/v1/msr/info`
- `GET /api/v1/msr/position/:cellId` (net bookkeeping position per fiat currency of externally settled payments; the node holds no value)
- `GET /api/v1/msr/proof/:entryHash`
- `POST /api/v1/msr/transactions`

The transaction route forwards an already-signed envelope only. The proxy does not create or custody keys, verify signatures itself, or elevate caller authorization. The MSR node remains responsible for validating transaction signatures and policy.

## Required server-side environment

- `TAMV_MSR_NODE_URL`: HTTPS origin of the node; HTTP is accepted only for loopback development.
- `TAMV_MSR_CHAIN`: independently obtained, 64-character lowercase hex genesis-chain pin.
- `TAMV_MSR_PROXY_TOKEN`: unique random bearer token of at least 32 characters; configure it only in the deployment secret manager and in trusted server-side callers.

Do not reuse `TAMV_EVOLUTION_API_TOKEN` or `GENESIS_ADMIN_API_TOKEN`. Never place these values in `NEXT_PUBLIC_*` variables.

## Security behavior

The proxy applies the shared PostgreSQL-backed distributed rate limiter before authentication and upstream calls (60 requests per ingress identity per minute). It denies requests when authentication or configuration is missing, allowlists four route shapes, checks the pinned chain before every operation, rejects redirects, enforces HTTPS, bounds request/response bodies and timeouts, validates response schemas, disables caching, and suppresses upstream error bodies. The shared limiter fails closed (503) if its salt is invalid or its counter store is unavailable and returns 429 when the limit is exceeded. Production activation requires the documented `TAMV_RATE_LIMIT_SALT` and the rate-limit migration to be applied and verified before deployment; configure additional edge/platform limits as defense in depth.

## Pilot limitations

This is an integration adapter, not proof of a decentralized blockchain. The supplied Python node is single-node and does not implement BFT consensus, independent validator replication, external anchoring, private Tamvcrumbs, the EOCT risk engine, or key recovery. Production activation requires a staging deployment, independently verified chain pin, secret-manager configuration, CI, live authenticated smoke tests, backup/restore rehearsal, and security review.
