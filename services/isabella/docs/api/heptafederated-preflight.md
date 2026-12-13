# Heptafederated preflight API

State: `draft | engine-generated`. This API evaluates the existing deterministic
preflight function and records its decision in BookPI. It does not issue a
capability, authorize an action, or execute one.

## Endpoint

`POST /api/v1/governance/heptafederated/preflight`

The request requires `Authorization: Bearer $GENESIS_ADMIN_API_TOKEN` and is
rate limited. Send JSON with one `operation` and up to seven `assessments`:

```json
{
  "operation": {
    "operationId": "ops-change-2026-001",
    "actorId": "operator-42",
    "action": "update-capability-config",
    "resource": "isabella/capabilities/knowledge",
    "policyAllowed": true,
    "identityVerified": true,
    "zeroTrustVerified": true,
    "impactScore": 0.35,
    "riskScore": 0.2,
    "expectedBenefit": 3,
    "estimatedCost": 1,
    "costLimit": 2
  },
  "assessments": []
}
```

Assessment entries accept only the federation id, health, vote, risk score and
timestamp. Unknown properties, duplicate federation ids and out-of-range values
are rejected. The API does not accept `sourceVerified`, `evidenceRefs` or
caller-supplied explanations. It sets `sourceVerified: false` itself because
no signed-attestation verifier is connected. Therefore caller-supplied votes
cannot produce `ALLOW`; they can only inform a `REVIEW` or `DENY` recommendation.

## CLI

The client reads its bearer token from the environment and payload JSON from a
file or standard input. It never accepts a token argument.

```powershell
$env:ISABELLA_API_BASE_URL = "http://127.0.0.1:3000"
# Set GENESIS_ADMIN_API_TOKEN through the deployment's secret manager.
Get-Content .\preflight-request.json -Raw |
  pnpm --dir services/isabella preflight:heptafederated -
```

Remote targets must use HTTPS. Local HTTP is accepted only for loopback hosts.
The script prints the JSON response and exits nonzero for HTTP or transport
errors. It does not write the payload or token to disk.

## Evidence and limits

Every successfully evaluated request is appended to BookPI before the result
is returned. The event stores a generated event id, timestamp, method id and
decision status; it omits the request body. If the append fails, the endpoint
returns `503 PREFLIGHT_AUDIT_UNAVAILABLE` and does not return the decision.

The current route is an advisory integration. To permit an `ALLOW` result, a
future change must connect a trusted assessment collector and signature
verification, then review that adapter separately. Even then, this endpoint
must remain distinct from the operation's authorization and execution paths.
