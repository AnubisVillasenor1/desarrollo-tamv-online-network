<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/federacion/TAMV Native AI Gateway research synthesis and target architecture.md
Migration status: curated source document; research/specification only; no implementation claim.
Content SHA-256: 3e71e46a83a2ed413df6e2fde31b14cf3f24e53d1b577b7015f151bb3b544259
Rights status: review required before redistribution or reuse of third-party material.
-->

# TAMV Native AI Gateway — research synthesis and target architecture
**Status:** Preliminary technical synthesis; deep literature search is running.  
**Scope:** TAMV Online Network / Isabella AI, federated F1–F7, production execution gateway.  
**Decision rule:** CAPABILITY ≠ AUTHORITY ≠ EXECUTION ≠ EVIDENCE ≠ LEARNING ≠ PRODUCTION.

## Executive decision

Build a native **policy-enforcing execution gateway** for TAMV, and use mature gateway products as comparative evidence—not as the authority layer. Keep the native gateway as the only path for model invocation and tool side effects. Do not equate a unified provider API with secure agent execution.

Adopt these design patterns:
1. **One logical API, pluggable providers:** normalized request/response envelope, capability registry, provider adapters, model aliases and policy-bound routing.
2. **Separate control plane and data plane:** signed, versioned policy bundles; hot-reload with validation; data plane continues only under a valid, non-expired policy snapshot; fail closed for protected actions if policy freshness/verification is lost.
3. **Identity and authorization before execution:** derive actor, tenant, federation, purpose and session from trusted server context; treat client-supplied identity claims as untrusted; authorize every model call and every tool call independently.
4. **Capability tokens with narrow scope:** short-lived, audience-bound, action-specific, resource-scoped grants; no ambient credentials; no model-issued permission grants; re-check authorization at the execution boundary.
5. **Durable audit before side effects:** append-only BookPI/MSR event, request/decision linkage, canonical event encoding, monotonic sequence, hash linkage/checkpoints, idempotency key, concurrency-safe transaction; if durable audit cannot be committed, protected side effects do not execute.
6. **Multi-dimensional routing:** policy eligibility first, then health/latency/cost/quality/region/privacy constraints. The router must never route around a policy denial, consent requirement, data-residency constraint, or provider allowlist.
7. **Resilience without duplicate effects:** timeouts, bounded retries with jitter, circuit breakers, health scores and fallback chains for inference; tools with side effects require idempotency or an explicit reconciliation protocol before retry.
8. **No prompt-only security:** treat prompts, retrieved documents, tool outputs, memory and model-generated tool arguments as untrusted data. Enforce schemas, provenance, egress policy, filesystem/network sandboxing and argument-level authorization outside the model.
9. **Privacy-minimizing observability:** OpenTelemetry-compatible traces and metrics; default metadata-only logging; payload capture disabled unless explicit purpose, consent, retention and access rules allow it.
10. **Independent evaluations:** benchmark policy bypass, prompt injection, tenant isolation, fallback safety, audit tampering, replay, concurrency, budget exhaustion and recovery.

## Competitive landscape: capabilities to learn from

This is a feature-oriented comparison, not a claim that any vendor is universally best. Capabilities and licensing can change; verify current documentation and run TAMV-specific benchmarks before adoption.

### Model/API gateways
- **LiteLLM:** strong reference for provider breadth, OpenAI-compatible proxy, virtual keys, per-team/project budgets, retries/fallbacks, spend tracking, guardrails, and self-hosting. Use as a reference or temporary adapter, not as the source of TAMV identity or policy authority. Docs: https://docs.litellm.ai/docs/simple_proxy
- **Portkey:** useful patterns for ordered fallbacks, retries, load balancing and request/response guardrail chaining. Validate the exact feature split between self-hosted and managed offerings. Comparative overview: https://vercel.com/i/open-source-ai-gateways
- **Envoy AI Gateway / Agent Router ecosystem:** relevant where Kubernetes, Envoy data-plane performance, traffic policies and provider abstraction dominate. Verify project name, status, current scope and migration path against official repository before selecting.
- **Bifrost:** useful high-performance Go implementation to benchmark; treat latency claims as vendor-reported until independently reproduced on TAMV workload, concurrency and network conditions.
- **Kong AI Gateway:** particularly relevant because its documented control/data-plane split handles LLM, MCP and A2A traffic with provider/model/agent/MCP entities, mTLS-connected data planes, policies, credentials, routing, usage/cost telemetry and configurable payload logging. Preserve the default metadata-only posture. Architecture: https://developer.konghq.com/ai-gateway/architecture/
- **Cloudflare AI Gateway:** useful patterns for model aliases, conditional routing, multi-provider routing, caching, rate limiting, spend/model-access policies, observability and fallback. The documented Dec 2026 release adds multi-provider routing and identity-based model/spend policies. Managed dependency and data-handling boundaries need explicit assessment. Docs: https://developers.cloudflare.com/ai-gateway/
- **Vercel AI Gateway:** strong reference for unified provider access, virtual models, fallback chains, per-team/project/key/user budgets, provider allowlists, OIDC short-lived credentials, telemetry, regional inference, and private endpoints. The vendor's production fallback statistics are self-reported and must not be treated as independent evidence. Docs: https://vercel.com/ai-gateway
- **OpenRouter:** useful as a broad model catalog/aggregation comparator; do not make a third-party aggregator a mandatory dependency for core TAMV execution or assume it supplies TAMV's identity, consent, federation governance or durable audit guarantees.
- **Cloud provider stacks (AWS Bedrock/AgentCore, Azure AI Foundry, Google Vertex AI):** evaluate for managed identity, private networking, regional controls, policy integration and enterprise observability. Avoid coupling the native authorization model to any one cloud.

### MCP/tool and agent gateway layer
Kong's documented model/MCP/A2A convergence and LiteLLM's unified model/MCP/agent access demonstrate the value of shared policy and telemetry, but shared transport does not mean shared trust. TAMV should use a common policy decision interface while retaining protocol-specific validators and separate trust boundaries for LLM calls, MCP tools and A2A agent tasks.

Security references:
- OWASP DevSecOps AI Agent and MCP Security guide lists policy engines (OPA/Cedar), Docker MCP Gateway, prompt-injection scanning proxies, sandboxing and agent permission controls as relevant tools/patterns: https://owasp.github.io/DevSecOpsGuideline/2-Process/2-2-Develop/2-2-5-AI-Agent-and-MCP-Security/
- NIST AI RMF: governance and lifecycle risk management, not proof of a control's efficacy: https://www.nist.gov/itl/ai-risk-management-framework
- NIST Generative AI Profile: use for lifecycle risk identification, measurement and governance: https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence
- MCP security best practices: https://modelcontextprotocol.io/specification/
- OWASP Top 10 for LLM Applications: https://owasp.org/www-project-top-10-for-large-language-model-applications/
- OWASP Top 10 for Agentic Applications: https://owasp.org/www-project-top-10-for-agentic-applications/

## Evidence from existing TAMV literature workspace

Prior Undermind reviews already support several architectural decisions:
- Indirect prompt injection is a structural threat when untrusted content can influence agents with tools; prompts alone are not an adequate boundary [Abd23, Deb24, Zha24c].
- CaMeL and information-flow control support separating planning from authority/data flows; published benchmark results are environment-bounded and do not constitute production guarantees [Deb25, Cos25].
- AgentDojo and related benchmarks support adversarial, dynamic evaluation rather than one-time prompt testing [Deb24].
- OAuth/OIDC federation requires correctly scoped tokens and explicit resource/tenant boundaries. A shared identity provider or API catalogue does not automatically create cross-domain trust [Lod25, Cam20b, Bra20b, Cam20, Fet23, Ros19].
- Versioned API contracts, consumer/provider tests, idempotent event processing and explicit schema evolution reduce integration drift; “exactly once” at a broker does not create a global exactly-once transaction [Ler23, God20, Wan21, Ove21].
- NIST AI RMF and its generative profile are governance frameworks, not experimental validation of any particular gateway implementation [Nis23, Rob24].

## Proposed native TAMV architecture

### A. Request ingress
1. Authenticate user or workload at the server boundary (session/OIDC for user; short-lived workload identity for service-to-service).
2. Resolve trusted actor, tenant, federation F1–F7, role, purpose, consent state and request correlation ID from server-side context.
3. Validate request size, content type, schema, replay/idempotency key and API version.
4. Apply coarse abuse protection and per-tenant request/token/concurrency limits.

### B. Policy decision point (PDP) and capability broker
5. Resolve the requested operation against a versioned capability registry; never infer authority from a model name, prompt, user text or tool description.
6. Evaluate identity × authority × policy × evidence × safety, with explicit DENY / ALLOW / REPAIR / DEGRADE / REJECT / ESCALATE outcomes.
7. Check model/provider allowlists, data classification, residency, purpose, consent, risk tier, spend budget and whether human approval is required.
8. Mint a short-lived, audience-bound capability grant for exactly one operation or bounded sequence. Bind it to tenant, subject, resource, action, policy version, expiration, nonce and request ID. No grant is reusable across tenants or unrelated tools.

### C. Execution plane
9. Route eligible model calls through provider adapters; normalize streaming, cancellation, usage and errors. Keep provider credentials in a secret manager, never in prompts or client responses.
10. Route tool calls through a separate tool executor with argument validation, resource-level authorization, outbound-network allowlists, filesystem/process sandboxing and per-tool timeouts.
11. For state-changing tools, require idempotency/reconciliation; retries are not automatic unless duplicate effects are prevented.
12. Run response validation and output DLP/egress checks before returning or persisting sensitive content.

### D. Resilience and routing
13. Use explicit provider/model aliases and policy-constrained fallback plans. Fallback must preserve the original data classification, consent, residency, approved-provider set, capability, risk ceiling and output contract.
14. Implement bounded exponential backoff with jitter, per-provider circuit breakers, concurrency bulkheads, deadline propagation and cancellation.
15. Do not retry side effects merely because a response timed out. First resolve whether the action committed; use idempotency keys and operation status.
16. Use semantic caching only for eligible, non-sensitive, policy-equivalent requests. Cache keys must include tenant, policy/model version, relevant context and privacy scope; never allow cross-tenant cache leakage.

### E. BookPI/MSR evidence plane
17. Create a decision event before any protected side effect, recording event ID, request ID, actor/workload identity, tenant/federation, action, resource reference, policy version/hash, capability ID, decision, reason code, idempotency key and previous hash.
18. Persist through a concurrency-safe append-only transaction; use the existing canonical serialization/hash-chain verifier instead of creating a competing ledger algorithm.
19. Record execution outcome as a linked follow-up event; distinguish decision accepted, action started, action committed, action failed and action outcome unknown.
20. Keep payloads out of audit by default. Store sensitive payload references separately with retention and access controls only when justified.
21. Alert on hash-chain gaps, sequence conflicts, duplicate event IDs, clock anomalies, policy version drift and audit-sink unavailability.

### F. Federated control plane
22. Each federation owns its data and node identity; central control distributes signed policy bundles, capability definitions and provider allowlists, not ambient credentials.
23. Nodes authenticate with mTLS/workload identity and verify signed configuration, version, expiry and anti-rollback metadata before applying it.
24. Federation-to-federation calls use explicit trust agreements, audience-scoped tokens, data contracts, quotas and revocation. One federation cannot grant authority on behalf of another.
25. Offline behavior is policy-specific: safe read-only local inference may continue under a signed, unexpired policy snapshot; privileged writes and cross-federation actions fail closed if revocation/authorization state cannot be verified.

### G. Observability and evaluation
26. Trace request → policy decision → selected model/provider → retries/fallbacks → tool calls → audit commit → response, using OpenTelemetry-compatible spans.
27. Metrics: success/error/deny rates, p50/p95/p99 latency, time to first token, tokens, cost, fallback ratio, provider saturation, cache hit ratio, queue age, audit commit latency, policy staleness, tool side effects and recovery outcomes.
28. Default to metadata-only logs, redaction and sampling. Prompt/response capture requires explicit opt-in, purpose, retention and access authorization.
29. Maintain offline regression datasets and live canaries; release policy/model changes gradually with rollback.
30. Test with adversarial prompt-injection suites, tool-call smuggling, tenant-confusion attempts, replay, expired/revoked grants, forged approval provenance, provider outages, budget races, audit-store failure, crash-after-side-effect and federation partition scenarios.

## Policy precedence

Apply the following order; lower layers cannot override a denial from a higher layer:
1. Legal/safety boundary and global deny.
2. Authenticated identity and tenant/federation boundary.
3. Explicit user authority, purpose and consent.
4. Capability contract and resource/action authorization.
5. Data classification, privacy, residency and approved provider constraints.
6. Risk tier and human approval.
7. Budget/quota/deadline and reliability constraints.
8. Model/provider selection and optimization.
9. Output validation and audit completion.

A fallback is a routing decision, not a permission escalation. A model response is not evidence that an action was authorized. A successful HTTP response is not proof that a side effect committed exactly once.

## Suggested SLOs to baseline, not yet claims of achieved performance

Set initial targets only after workload measurement:
- Gateway internal overhead: p95 ≤ 25 ms for non-streaming policy/routing path, excluding provider inference; measure p99 separately.
- Policy decision availability: ≥ 99.95% monthly for the gateway's own decision path, with explicit maintenance windows.
- Protected side effects without durable pre-execution evidence: 0.
- Cross-tenant authorization leakage in test corpus: 0.
- Unapproved model/provider/residency violations: 0.
- Audit chain integrity verification: 100% of committed events, with detectable gaps and alerts.
- Duplicate state-changing effects under retries/crashes: 0 in tested scenarios.
- Trace correlation coverage: ≥ 99% of gateway requests, and 100% for privileged tool operations.
- Cost attribution completeness: ≥ 99% for provider-reported usage; label estimates separately.
- Recovery tests: provider failover, database/audit outage and federation partition executed on every release candidate.

These are proposed acceptance criteria, not measured TAMV results.

## Implementation order

**P0 — trust and execution boundary**
- Wire the gateway into Isabella chat, agent/tool dispatch and MCP/A2A entry points.
- Derive identity and tenant only from trusted server context.
- Enforce capability allowlists and policy decision at every side-effect boundary.
- Add negative tests proving no bypass through direct routes, retries, streaming, fallback or federation.

**P1 — durable evidence**
- Reuse and verify the canonical BookPI/MSR event/hash-chain implementation.
- Add concurrency-safe append, idempotency, event linking and audit failure tests.
- Ensure failure to record the mandatory pre-action event blocks protected execution.

**P2 — provider adapters and resilience**
- Normalize provider protocols and streaming/cancellation.
- Add provider health, bounded retries, circuit breakers, fallback policy and per-request cost attribution.
- Test that fallback never weakens policy, privacy or data residency.

**P3 — federation and operations**
- Signed versioned policy bundles, mTLS/workload identity, revocation and anti-rollback.
- OpenTelemetry tracing, privacy-preserving logs, alerts and runbooks.
- Fault injection, load tests and disaster-recovery rehearsals.

**P4 — optimization**
- Model quality/cost/latency routing, semantic cache, adaptive routing and model cascade only after safety, attribution and evaluation baselines are stable.

## Adoption rule

Do not clone every vendor feature. TAMV should own identity, capability policy, consent, tenant isolation, execution authorization, audit semantics and federation trust. Use or adapt proven libraries for protocol adapters, transport, telemetry and model SDK compatibility where they reduce maintenance burden. Keep provider selection replaceable and independently testable. Do not claim production readiness until the exact commit passes typecheck, unit/integration/security tests, database migration replay, drift checks and staged operational validation.

## Current external source links
- Kong AI Gateway architecture: https://developer.konghq.com/ai-gateway/architecture/
- Cloudflare AI Gateway docs and feature set: https://developers.cloudflare.com/ai-gateway/ and https://developers.cloudflare.com/ai-gateway/features/
- Vercel AI Gateway: https://vercel.com/ai-gateway
- LiteLLM proxy: https://docs.litellm.ai/docs/simple_proxy
- Open-source gateway comparison (vendor-authored, treat comparative claims cautiously): https://vercel.com/i/open-source-ai-gateways
- OWASP agent and MCP security: https://owasp.github.io/DevSecOpsGuideline/2-Process/2-2-Develop/2-2-5-AI-Agent-and-MCP-Security/
- NIST AI RMF: https://www.nist.gov/itl/ai-risk-management-framework
- MCP specification/security: https://modelcontextprotocol.io/specification/
- OWASP LLM risks: https://owasp.org/www-project-top-10-for-large-language-model-applications/
- OWASP agentic risks: https://owasp.org/www-project-top-10-for-agentic-applications/

## Source limitations and follow-up
The Perplexity and Claude session URLs supplied by the user were inaccessible through the current web connector, so their contents have not been inferred. Import their exports or pasted text before final cross-source synthesis. The Undermind deep literature search titled “Production-grade AI Gateway systems and native TAMV gateway architecture” is running asynchronously; update this memo with its ranked papers, full-text findings, DOIs and any corrections when it completes.
