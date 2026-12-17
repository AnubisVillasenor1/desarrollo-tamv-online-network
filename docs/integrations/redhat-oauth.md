# Red Hat OAuth integration for TAMV

**Status: OAuth client adapter implemented; live provider connection not yet verified.**

## What was added

- `lib/integrations/redhat/client.mjs`: HTTPS-only configuration parser, OAuth 2.0 client-credentials token request, short-lived in-process token cache, API requests constrained to the configured API base path, no-store fetches, bounded timeouts, and fail-closed validation.
- `scripts/redhat-preflight.mjs`: configuration-only preflight by default; optional network token test with `--network`. Output excludes the client secret and token.
- `tests/redhat-oauth-client.test.mjs`: tests for required configuration, HTTPS enforcement, client-credentials request, cache behavior, provider failures, path confinement and bearer token attachment.
- Package commands: `pnpm redhat:preflight`, `pnpm redhat:preflight:network`, `pnpm redhat:test`.

## Required configuration

```dotenv
REDHAT_CLIENT_ID=
REDHAT_CLIENT_SECRET=
REDHAT_TOKEN_URL=
REDHAT_API_BASE_URL=
REDHAT_SCOPE=
```

Store real values only in the target runtime's encrypted secret manager. Never commit them, expose them through `NEXT_PUBLIC_*`, log them, or paste them into issue/PR text.

**Client ID and secret are not enough to determine which Red Hat service is intended.** The integration owner must identify the exact product/API, the OAuth issuer/token endpoint, audience/scope, API base URL, and permitted operations. Do not guess a token URL or point this generic adapter at an unrelated API. Red Hat products can use different authentication and API contracts; adapt the client to the selected service before implementing product-specific features.

## Verification

Configuration-only check (does not make a network request):

```bash
pnpm redhat:preflight
```

After setting the actual endpoint and credentials in a trusted runtime, request a token:

```bash
pnpm redhat:preflight:network
```

The network check verifies token acquisition only. It does **not** prove authorization to an API resource, account entitlements, a successful OpenShift AI inference, model training, or a TAMV deployment. Before calling a resource, implement a product-specific least-privilege operation and test it against a non-production resource.

## Integration safety

- The adapter uses the OAuth client-credentials grant and Basic client authentication. Confirm that the selected Red Hat issuer supports this grant and authentication method.
- Token caching is per Node.js process, not distributed. It is not a durable session store.
- All configured endpoints must use HTTPS and contain no embedded credentials, query strings or fragments.
- API paths must be relative to the configured API base; the helper rejects traversal and off-base requests.
- Do not pass user-supplied URLs into this client. Product-specific routes must authorize the TAMV caller before making external calls and must never proxy arbitrary URLs.
- Use separate credentials and scopes for development, staging and production. Rotate credentials if they have ever been pasted into source control or logs.

## Not yet claimed

No live token was requested in this environment because the deployment's secret values and the intended Red Hat product/API are not readable through the GitHub repository connector. The code is ready for a controlled preflight once the runtime variables are configured, but the external integration remains unverified.
