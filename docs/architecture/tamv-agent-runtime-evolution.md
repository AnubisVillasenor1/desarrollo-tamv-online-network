# TAMV Governed Agent Runtime — evolution design

**Status:** implementation increment 2 — capability checks now guard internal read dispatch, the registered native-skill runner, public knowledge tools, and the AI Gateway signed-governance boundary; end-user/tenant authorization and durable decision evidence remain incomplete.
**Review date:** 2026-12-13.
**Scope:** native evolution of Isabella/LATAMV; not a Hermes Agent fork or a new agent framework.

## Executive decision

Adopt selected patterns from the supplied Hermes Agent source archive and DeepSeek LLM paper as design inputs, not as claims that TAMV can reproduce their training scale or complete runtime. Keep the existing Next.js/TypeScript/PostgreSQL/Drizzle architecture and extend the Isabella governance boundary in small, testable increments.

The initial increment adds a typed capability registry and a fail-closed evaluator at `lib/isabella/agent-capability-policy.ts`. It is enforced at three internal read-only dispatch boundaries in `lib/isabella/api.ts`, the registered local-skill runner used by Isabella's native tools, and the two public knowledge tools. The AI Gateway and other effectful internal routes use the separate signed LATAMV governance gate. Route-level tests prove a denied decision prevents both the skill runner and model generator from being invoked. This is not full user/tenant authorization: the public tools use a server-owned read-only service scope, while signed-governance user routes pass verified session identity. Durable append-only decision evidence and a complete repository-wide tool/connector inventory remain pending; no connector dispatcher or shell execution has been enabled.

## What to adopt from Hermes — and what not to copy

The supplied archive describes an agent system with skills, persistent and cross-session memory, tool use, scheduled jobs, subagents, multiple execution backends and a broad integration surface. These are useful capability categories. TAMV should adopt the underlying patterns only where they fit its existing architecture:

| Pattern | TAMV-native evolution | Guardrail |
|---|---|---|
| Skills | Versioned, typed skills registered through the existing Isabella ecosystem | Skill text is untrusted input, not policy; every callable action needs a registered capability |
| Memory and recall | Build on existing TAMV knowledge corpus and approved persistence interfaces | Purpose limitation, scope checks, retention and user consent; no silent profile expansion |
| Tool / connector use | Registry plus policy gate before dispatch | Default deny, least privilege, explicit approval for writes and external effects |
| Scheduled automation | Reuse existing Automations / scheduled-job infrastructure where appropriate | Durable run IDs, idempotency, bounded retries, cancellation and audit trail |
| Delegation | Bounded tasks with explicit input/output contracts | No inherited secrets, no unrestricted recursive spawning, quotas and deadline |
| Execution backends | Use existing CI/sandbox/provider interfaces | Never execute untrusted code on the web process; isolate network/filesystem and enforce resource limits |
| Learning loop | Curated, reviewed skill proposals and evidence-based updates | No self-modification of production policy or executable code without review and CI |

No Hermes source code is copied into this increment. The archive identifies its own MIT license; any future direct reuse must preserve notices and undergo file-level license/provenance review. The TAMV repository's existing hybrid licensing boundaries remain authoritative for TAMV assets.

## DeepSeek paper: applicable findings

The paper *DeepSeek LLM: Scaling Open-Source Language Models with Longtermism* (arXiv:2401.02954, 2024) reports experiments with 7B and 67B model configurations. The following lessons are relevant to TAMV's model and retrieval governance, but its training scale is not a realistic direct implementation target for this repository:

1. **Data quality changes the scaling curve.** Version and measure TAMV corpus quality, provenance, duplication, language coverage, freshness and licensing. Do not assume one quality score or scaling relationship transfers between datasets.
2. **Evaluate compute and quality together.** Benchmark latency, token/cost use, retrieval hit rate, answer support, hallucination rate and safety by model, task and corpus snapshot. Avoid optimizing only parameter count or raw throughput.
3. **Use task-specific evaluation.** Separate knowledge retrieval, coding assistance, structured extraction, Spanish-language quality, source attribution and refusal/policy behavior. Preserve held-out sets to reduce benchmark leakage.
4. **Treat alignment as a measured stage.** SFT/DPO are research methods, not a checkbox. Any future fine-tuning needs lawful data provenance, consent/licensing review, a reproducible dataset manifest, safety evaluation and rollbackable model versions.
5. **Publish limitations.** Model output can be stale, unsupported or hallucinated. Isabella should surface citations, source dates and confidence/limitations instead of converting fluent text into verified evidence.

Reference: Bi et al., *DeepSeek LLM: Scaling Open-Source Language Models with Longtermism*, arXiv:2401.02954, https://arxiv.org/abs/2401.02954.

## Capability policy contract

The initial registry is intentionally conservative:

- `knowledge.search`, `evidence.verify`, and `memory.read` are read-only capabilities, each requiring an explicit scope and a meaningful purpose.
- Writes, connector invocation, publication and deployment promotion are disabled by default.
- Shell execution is intentionally unavailable through this policy surface.
- Unknown capability IDs, missing authentication, missing purpose, missing scopes, disallowed environments and missing approval all fail closed.
- The returned `allowed` decision only means the policy checks passed. The three current call sites run after the internal bearer token check and assign scope/purpose server-side; this is service-level authorization, not a replacement for end-user/tenant authorization. Every future caller must enforce the decision before execution and record the result.

This is not a complete policy administration system. There is no remote policy store, approval UI, connector dispatcher, tool sandbox or durable audit integration in this increment. The hard-coded registry is a safe starting contract, not a claim that all TAMV agent actions are already governed.

## Target execution flow

```mermaid
flowchart TD
  A[Authenticated request] --> B[Resolve purpose and tenant]
  B --> C[Select registered skill]
  C --> D[Resolve declared capability]
  D --> E[Evaluate scope, environment and approval]
  E -->|Deny| F[Return safe denial]
  E -->|Allow| G[Invoke isolated adapter]
  G --> H[Validate output schema]
  H --> I[Record BookPI / audit evidence]
  I --> J[Return sourced result]
```

A timeout or ambiguous external result must not be interpreted as success. For writes, require an idempotency key and durable reconciliation before retrying.

## Prioritized implementation backlog

### P0 — before exposing tool execution

- [ ] Wire the policy evaluator into every remaining Isabella skill/tool/connector dispatch path; enumerate all execution entry points first. Current integration covers `POST orion/search`, `POST mnemos/verify`, and `GET mnemos/record/:id`; remaining routes and tool/connector dispatch paths still require inventory and integration.
- [x] Add route-level tests proving read-only internal routes pass the capability gate after internal authentication.
- [x] Add route-level tests proving a signed-governance denial prevents AI Gateway generator invocation before dispatch; add equivalent tests for future effectful adapters before exposing them.
- [ ] Add authenticated principal, tenant and purpose to the evaluation context from trusted server-side sources only.
- [ ] Persist an append-only decision event through the existing BookPI/MSR boundary without storing secrets or raw sensitive payloads.
- [ ] Add bounded timeout, cancellation and output-size limits at adapter boundaries.
- [ ] Run repository CI, CodeQL, secret scanning, SBOM/license checks and Vercel validation on the exact candidate SHA.

### P1 — durable automation and evidence

- [ ] Add durable job records and idempotent delivery for scheduled/long-running work, reusing existing PostgreSQL and outbox contracts.
- [ ] Add explicit approval states for external side effects, expiry, revocation and replay prevention.
- [ ] Add recovery tests for worker crash, lost acknowledgement, provider timeout and concurrent duplicate requests.
- [ ] Define retention, export and deletion/anonymization policy before implementing broad memory writes.
- [ ] Add OpenAPI coverage for every newly exposed route and contract tests for errors/authentication.

### P2 — measured model evolution

- [ ] Create a versioned benchmark manifest by task, language, model, prompt, corpus revision and policy revision.
- [ ] Measure grounded-answer rate, citation precision, refusal correctness, latency and cost on held-out cases.
- [ ] Compare model/provider choices against the current baseline; do not add a model or local GPU requirement without evidence of benefit.
- [ ] Keep training/fine-tuning out of production scope until data rights, compute budget and reproducibility are established.

## Release and evidence gates

Run in the candidate checkout and attach results to the pull request:

```bash
pnpm install --frozen-lockfile
pnpm test
pnpm typecheck
pnpm build
pnpm env:check
pnpm msr:v2:vectors:check
pnpm readiness:scorecard:check
```

The repository currently documents failures in remote CI/security/SBOM/Vercel checks and gaps in PostgreSQL-backed recovery tests, durable outbox delivery, account deletion policy and complete OpenAPI coverage. Those are not resolved by this design document or by the new policy unit tests. Do not label the project production-ready until those gates are green and environment-dependent tests have real evidence.

## Acceptance criteria for increment 1

- The capability registry is typed and immutable.
- Unknown capabilities are denied.
- Authentication, purpose and required scope are checked.
- Risky capabilities remain disabled by default.
- Shell execution cannot be enabled by passing an approval flag.
- Decisions are deterministic, versioned and carry machine-readable denial codes.
- Unit tests cover allow and deny cases.
- Documentation clearly distinguishes the policy primitive from a fully integrated agent runtime.
