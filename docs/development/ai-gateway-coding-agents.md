# AI Gateway for TAMV and coding agents

## Application and service runtimes

The website's server-side Isabella agent and `services/isabella` both use the Vercel AI SDK Gateway adapter. They have separate model settings and secrets:

| Runtime | Model variable | Default | Paid override |
| --- | --- | --- | --- |
| Main website (`lib/isabella-agent.ts`) | `TAMV_ISABELLA_MODEL` | `nvidia/nemotron-3.5-lightning-free` | `TAMV_ISABELLA_ALLOW_PAID_MODEL=true` |
| Isabella service | `ISABELLA_GATEWAY_MODEL` | `nvidia/nemotron-3.5-lightning-free` | `ALLOW_PAID_PROVIDER_FALLBACK=true` |

The service admits only the explicitly reviewed free model while paid fallbacks are disabled. `off` disables its AI Gateway route. A different or unknown model is treated as potentially billable and is blocked unless the corresponding paid opt-in is explicitly enabled. The service-wide `ALLOW_PAID_PROVIDER_FALLBACK` can also enable other configured paid providers; do not enable it just to test a model without reviewing all provider configuration.

The `-free` model identifier is a configuration allowlist, not proof of current price, availability, or quota. Check the live catalog and provider terms before use:

```sh
curl -fsSL https://ai-gateway.vercel.sh/v1/models -H "Authorization: Bearer $AI_GATEWAY_API_KEY"
```

For local development, CI, or a non-Vercel server, configure `AI_GATEWAY_API_KEY` in the process environment. On Vercel, use the linked project's OIDC authentication where available and correctly configured. Do not commit keys, print them in logs, expose them with a `NEXT_PUBLIC_` variable, or paste them into source control. A key is not required in the repository merely because the app uses AI Gateway.

Example local-only environment entries:

```dotenv
AI_GATEWAY_API_KEY=
TAMV_ISABELLA_MODEL=nvidia/nemotron-3.5-lightning-free
TAMV_ISABELLA_ALLOW_PAID_MODEL=false
ISABELLA_GATEWAY_MODEL=nvidia/nemotron-3.5-lightning-free
ALLOW_PAID_PROVIDER_FALLBACK=false
```

Leave the key blank in committed templates. Configure the real value in the local secret store or the deployment's encrypted environment settings.

`https://trygateway.sh/app` is not currently an application API integration in this repository. Do not put its credential in `AI_GATEWAY_API_KEY` unless its provider documentation confirms the Vercel AI Gateway endpoint and authentication contract. A separate adapter needs the service API base URL, supported protocol, free model IDs, and authentication-header contract; never share the actual API key in a README or issue.

## Conductor on macOS with Claude Code

Conductor is a macOS application. This configuration is for **Claude Code's own inference traffic when launched by Conductor**; it is separate from TAMV's server-side Isabella runtime.

1. In Vercel AI Gateway, create a dedicated API key. Apply an appropriate spend budget and expiry for coding-agent use.
2. In Conductor, open **Settings → Environment** for environment variables. Claude Code credentials are managed separately under **Settings → Agents → Claude Code**. Configure these variables in the environment settings:

   ```dotenv
   ANTHROPIC_BASE_URL=https://ai-gateway.vercel.sh/claude-code
   ANTHROPIC_AUTH_TOKEN=<your-vercel-ai-gateway-api-key>
   ANTHROPIC_API_KEY=
   ```

3. Run a trivial prompt, then verify that the request appears in AI Gateway Logs with the expected model and usage.

The dedicated `/claude-code` endpoint is for Claude Code's Anthropic Messages protocol. The generic `/coding-agent` surface is for agents that do not have a dedicated endpoint; clients that append `/v1/messages` themselves use that generic endpoint without a `/v1` suffix. Do not interchange endpoints blindly.

`ANTHROPIC_API_KEY` must be empty so Claude Code uses `ANTHROPIC_AUTH_TOKEN` for the Gateway credential instead of sending a direct Anthropic API key. Do not add these Claude-specific environment variables to the TAMV application runtime.

## Security and cost boundaries

- Keep different API keys for production runtime and interactive coding agents where possible.
- Use separate keys/environments for local, staging, and production, and configure budgets and expiration.
- AI Gateway centralizes model routing, credentials, usage visibility, and observability; it does not make model inference free.
- This integration does not submit blockchain transactions, sponsor gas, configure a relayer, or enable an ERC-4337 paymaster.
- A successful local CLI setup is not proof that a deployed application is using the gateway. Verify a real request in AI Gateway Logs and the expected deployment's runtime.

## Verification checklist

- [ ] The chosen model ID exists in the current AI Gateway model catalog.
- [ ] The credential is held in the intended secret store and is not present in Git.
- [ ] A controlled test request succeeds in the actual runtime.
- [ ] The request appears in AI Gateway Logs under the expected project/key.
- [ ] Spend and model selection are reviewed before enabling broader use.

## Official references

- [Vercel AI Gateway coding agents](https://vercel.com/docs/ai-gateway/coding-agents)
- [Conductor provider configuration](https://www.conductor.build/docs/guides/providers)
- [Vercel AI Gateway model catalog](https://vercel.com/ai-gateway/models)
