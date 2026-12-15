# AI Gateway for TAMV and coding agents

> This is **Vercel AI Gateway** for model inference. It is separate from TryGateway, the SSH/MCP remote-server service described in [the TryGateway guide](trygateway-remote-server.md).

## Scope

TAMV's server-side Isabella agent uses the Vercel AI SDK Gateway provider. The model is selected by `TAMV_ISABELLA_MODEL`; its default preserves the existing `openai/gpt-5-mini` selection. Configure a model ID only after confirming it appears in the live catalog:

```sh
curl -fsSL https://ai-gateway.vercel.sh/v1/models -H "Authorization: Bearer $AI_GATEWAY_API_KEY"
```

For local development, CI, or a non-Vercel server, put an AI Gateway API key in the process environment as `AI_GATEWAY_API_KEY`. On Vercel, use the linked project's OIDC authentication where available and correctly configured. Do not commit keys, print them in logs, expose them with a `NEXT_PUBLIC_` variable, or paste them into source control. A key is not required in the repository merely because the app uses AI Gateway.

Example local-only environment entries:

```dotenv
AI_GATEWAY_API_KEY=
TAMV_ISABELLA_MODEL=openai/gpt-5-mini
```

Leave the key blank in committed templates. Configure the real value in the local secret store or the deployment's encrypted environment settings.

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
