<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/federacion/Production-grade AI Gateway systems and native TAMV gateway architecture
Migration status: research report snapshot; ranked results are not a complete bibliography and are not independent verification.
Content SHA-256: 70967077d19f19904f2e31416a93e34e7d8ffbd5a1c18591e52258cb76ac2229
-->

/investigacion-integral/federacion/Production-grade AI Gateway systems and native TAMV gateway architecture (status: completed, finished: 2026-12-18)
  Research goal:
  ```
  Conduct a comprehensive, evidence-based technical review to design a production-grade native AI Gateway for TAMV Online Network / Isabella AI, current through December 2026. Compare the most advanced real-world AI gateways and adjacent control planes: model/API gateways and routing (e.g. LiteLLM, Portkey, Kong AI Gateway, Envoy AI Gateway, Cloudflare AI Gateway, Vercel AI Gateway, AWS Bedrock/AgentCore, Azure AI Foundry, Google Vertex AI, OpenRouter); agent and tool/MCP gateways and security (e.g. MCP gateway/proxy patterns, tool authorization, workload identity, OAuth/OIDC, SPIFFE/SPIRE, zero trust, policy-as-code OPA/Cedar, prompt injection defenses, sandboxing, secrets, egress controls); inference serving and model routing; multi-tenant governance; cost budgets and rate limits; resilience/fallback/circuit breakers; semantic caching and data privacy; observability/tracing/evaluation; durable audit and cryptographic provenance; human approval and risk-based execution; federated deployments and edge/on-prem sovereignty; model supply-chain/security; governance frameworks NIST AI RMF, ISO/IEC 42001, OWASP Top 10 for LLM Applications, OWASP Agentic AI threats, MCP security guidance. Prioritize primary sources, peer-reviewed/systematic technical literature and authoritative standards, and distinguish vendor claims from independently supported evidence. For each capability explain mechanism, maturity, tradeoffs, failure modes, operational costs, and what is appropriate to adopt, adapt, defer or reject for TAMV. Produce a ranked reference-backed synthesis and concrete target architecture plus implementation roadmap, measurable SLOs and adversarial test plan. Explicitly respect TAMV's constraints: fail-closed defaults; CAPABILITY != AUTHORITY != EXECUTION != EVIDENCE != LEARNING != PRODUCTION; identity and tenant derived from trusted server context; policy and consent enforcement before side effects; append-only hash-linked BookPI/MSR audit; seven federations F1-F7; id-nvida identity evidence; model-agnostic routing; local/federated fallback; no claims of production readiness without tests. The user also supplied two private session links (Perplexity and Claude) that could not be accessed by the current web connector; do not infer their contents. Focus on actionable design, not a generic product roundup.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  The AI-gateway literature is moving from model-call mediation toward a broader control plane, but evidence is uneven: operational reports show that multi-provider routing, streaming translation, identity-aware budgets, and large MCP catalogs can be mediated at scale, while agent-side authorization, durable evidence, and cross-federation guarantees are mostly newer designs or bounded prototypes [Sas26, Li26ae, Wu26j]. The decisive design lesson is to keep model output as an untrusted proposal and put independent, fail-closed controls at both the model-request boundary and every side-effect boundary. For TAMV, that means trusted server-derived identity and tenant context; policy and consent checks before effects; exact-action, single-use execution authority; and a durable BookPI/MSR evidence path that is distinct from telemetry, learning, and production promotion [San26p, Ton26b, Jav26b].
  
  ### What the evidence establishes
  
  The most useful mental model is two gateways with different jobs. A **model/API gateway** governs which inference service receives which data, under what identity, budget, and routing constraints. A separate **tool/effect gateway** governs whether a specific proposed action may change state. Treating the second as merely another HTTP proxy leaves important MCP semantics, argument-level authorization, approval binding, and retry state outside the control boundary.
  
  - **Model traffic mediation has credible operational patterns, not a universal product winner.** Cosmos describes a latency-split Envoy design: an external service handles identity, authorization, budgets, DLP, and credential brokering; an in-proxy filter translates formats and meters streams. Its reported production scale is an operator account, and its synthetic-upstream benchmark measures only request-path overhead to the start of the response—not full streaming or production capacity [Sas26]. Alibaba’s MCP gateway reports substantial tool-catalog conversion and retrieval experience, while also exposing the cost of session-affinity coordination [Li26ae]. These are useful design cases, not independent comparative evaluations of LiteLLM, Portkey, Kong, Cloudflare, Vercel, OpenRouter, or cloud-native services.
  - **MCP catalog shaping helps scale and can reduce some exposure, but is not authorization.** A 2026 benchmark found hierarchical discovery more token-efficient as catalogs grew, with attack effects varying by model, harness, and attack type; it did not show that discovery prevents direct prompt injection or enforces safe execution [Zhe26f]. A gateway that authenticates the transport and filters tool names can still miss malicious tool-description changes, response-mediated attacks, or effects hidden in backend object resolution [Ten26, Sto26b, Ngu26h].
  - **Action-boundary controls are the strongest architectural convergence.** A systematic review of 58 runtime-enforcement studies finds diverse mechanisms but a recurring separation between an agent’s proposal and an independently controlled decision to execute it; its study counts indicate research prevalence, not comparative effectiveness [Wu26j]. Commit-time authorization work shows why an earlier allow decision is insufficient if state, approval, target, or policy can change before the durable effect [San26, Ton26b].
  - **Prompt-injection defenses are complementary, not a substitute for least authority.** Provenance-aware or quarantined processing can constrain how untrusted data influences actions, but residual risks remain in argument selection, transformations, tool behavior, and incomplete mediation. CaMeL reports benchmark-specific attack resistance with utility and integration costs; neither its results nor filtering systems imply universal immunity [Deb25, Wan26f].
  - **Standards frame governance; they do not implement runtime controls.** Use NIST AI RMF and ISO/IEC 42001 to organize risk ownership, review, and continual improvement, and OWASP LLM/agentic threat material to build a test taxonomy. Translate those obligations into versioned, executable policy and evidence requirements: standards alignment is not proof that an action was authorized or safely executed [Jos26c, Ach26].
  
  ### Native TAMV target architecture
  
  Make the gateway a set of explicit trust boundaries, not one all-powerful proxy. Keep the data plane model-agnostic and fast; keep policy, identity, and execution authority independently verifiable; and treat missing, stale, ambiguous, or unrecorded decisions as denial for protected operations.
  
  1. **Trusted ingress and context construction.** Authenticate the user and workload separately. Derive tenant, federation, roles, consent, and request purpose from authenticated server-side context—not request headers or agent-supplied claims. Validate the TAMV `id-nvida` identity evidence through a defined verifier and record its issuer, subject, validity, and verification result; do not treat an identity assertion as permission. OIDC user identity plus a distinct workload identity is a useful pattern, but independent downstream verification and audience checks matter, and bearer workload tokens do not provide channel binding by themselves [Bud26d, Kum26q].
  2. **Model/API mediation.** Use a validated model registry containing provider, deployment, region, modality, format, price, and policy eligibility. Broker provider credentials server-side; apply tenant and principal quotas before dispatch; and route only among eligible endpoints. Keep routing decisions and fallback transcripts attributable to a request. A local or federated fallback may be used only if it satisfies the same data-residency, consent, model-eligibility, and budget policy. Preserve conversation state only within the authorized tenant/session; failover continuity must not override privacy or route restrictions [Sas26, Pan26b].
  3. **Policy decision and admission.** Use a deterministic PDP such as OPA or Cedar for policy decisions, with deny precedence and explicit obligations. The PDP returns a decision; a separate enforcement point performs the resulting action. Pin the decision to a policy version and a canonical request or action manifest. For unavailable or inconsistent policy state, deny protected operations rather than silently falling back to a permissive local policy [Moh26, Sha26aa].
  4. **Non-bypassable tool and effect gateway.** Agents receive no direct mutation credentials. Mediate every MCP, HTTP, native-runtime, shell, database, and egress path capable of a side effect. Check not only tool and scope but the exact resource, operation, arguments, data provenance, and relevant resource version. Bind any approval to a trusted rendering of that exact effect; atomically consume a single-use permit before dispatch. An agent’s capability to propose, a policy’s decision to allow, authority to execute, evidence that a decision was made, learning from an event, and production promotion are separate things—not interchangeable tokens or states [Aka26b, Kod26d, San26p].
  5. **Durable evidence path.** Before returning an ALLOW or dispatching a protected effect, durably append a BookPI/MSR decision or intent record. After dispatch, append the authenticated outcome or an explicit `Unknown` state. Link identity evidence, tenant and federation, policy and consent versions, action digest, approval, permit consumption, tool/schema version, and result receipt. Keep raw prompts and secrets out of the ledger where possible; record commitments and governed metadata. OpenTelemetry remains valuable for performance and debugging, but sampled or lost spans are not the audit record [Jav26b].
  6. **Federation and state boundaries.** Treat F1–F7 as independent policy, identity, and data-governance domains. Cross-federation requests require an explicit, attenuated authorization for the destination federation; do not infer cross-domain trust from a shared gateway or protocol. Maintain local enforcement and auditable policy versions, with a common event contract and verifiable links between federation records. If shared linearizable state or a required federation decision is unavailable, fail closed for side effects; restrict offline fallback to explicitly approved inference routes and bounded policy snapshots.
  7. **Separate evidence, learning, and production.** BookPI/MSR events can support later evaluation, but must not automatically become training data or update production policy. Create a separately governed, privacy-reviewed learning dataset from eligible evidence; require human or authorized change control to promote policy, model, tool, or schema changes. Record the artifact and approval lineage for each promotion.
  
  ### Adopt, adapt, defer, or reject
  
  | Area | TAMV disposition | Reason and boundary |
  |---|---|---|
  | Model routing and translation | **Adopt** a validated registry, brokered credentials, streaming-aware adapters, explicit route eligibility, and bounded retries. **Adapt** Envoy-style separation of slow policy work from stream processing. | The Cosmos case demonstrates a concrete operational decomposition, but its availability and throughput figures are author-reported; its tested fallback is narrow, and automatic cost/quality routing was future work [Sas26]. |
  | MCP discovery | **Adopt** authenticated, tenant-filtered discovery and schema/version pinning. **Use** hierarchical discovery when catalogs justify it. | Discovery can reduce context and some tool-injection exposure, but does not establish permission or prevent direct injection; validate retrieval quality and session isolation under TAMV’s workloads [Li26ae, Zhe26f]. |
  | Tool authorization | **Adopt** deterministic pre-effect checks, typed argument/provenance constraints, exact-action binding, and delegation attenuation. **Require** independent approval for high-impact effects. | Policy inclusion or a valid token does not prove a particular call was approved. Exact-effect permits and commit-time checks help, but depend on complete mediation, correct adapters, and shared state [Aka26b, Li26b, San26]. |
  | Execution and retries | **Adopt** one-use authority, idempotency where the target supports it, and explicit `Unknown` outcomes. **Do not** automatically retry ambiguous external effects. | A lost response is not evidence of no effect. Some protocols require keeping quota reserved until a provider establishes terminal no-effect and fencing; exactly-once effects cannot be promised without target cooperation [Ton26b, Xu26h]. |
  | Audit and provenance | **Adopt** synchronous durable decision records, hash chaining, signed receipts, and independent checkpoints or anchoring. Reconcile client-visible requests against the ledger. | A valid chain can still be truncated; a signed receipt establishes a claim, not truth, completeness, or execution. Durability has measurable cost: one prototype reports roughly 16 ms median for sync modes versus 142 μs buffered on its single host, so capacity must be tested rather than assumed [Sha26z, Bes26, Bin26]. |
  | Semantic caching | **Defer** for sensitive or cross-tenant traffic. Start with exact caching only where policy permits and key it by the full effective request, tenant, identity, purpose, model/version, and policy context. | Tenant partitioning reduces leakage risk but can reduce hit rate; semantic matching can disclose or return stale, context-inappropriate content. Evidence on hit-rate and isolation trade-offs remains limited [Pra25g, Arg26]. |
  | TEE inference provenance | **Defer** to a defined threat case. Consider only as an additional attestation layer. | An attested gateway can bind the runtime, route, and stream it observed; it cannot prove the provider’s actual model execution, output correctness, or authorization, and it adds key, release, and availability dependencies [Wan26ab]. |
  | Pattern filters and model judges | **Reject as authorities**; retain as secondary detection, redaction, or escalation signals with measured false positives and bypass tests. | Semantic attacks routinely evade lightweight inspection; probabilistic DLP reduces exposure but does not eliminate it. A model-generated approval or policy proposal must never supersede deterministic denial [Sas26, Sto26b, Sur26]. |
  | Public-chain anchoring | **Defer unless** independent parties need public dispute resolution. | WORM storage, signed checkpoints, or a transparency service may be simpler. Anchoring proves commitment timing/integrity under assumptions, not that capture was complete or events were true [Bin26]. |
  
  ### Assurance targets and adversarial validation
  
  The following are **proposed initial TAMV objectives**, not performance results established by the cited papers. Measure gateway time separately from provider/model time, and publish results by tenant, federation, model class, and operation type.
  
  | Measure | Initial objective | Measurement rule |
  |---|---|---|
  | Protected-effect authorization | Zero unauthorized or unapproved effects in the release suite; zero bypass routes in the effect-surface inventory. | Exercise every side-effect path and inspect actual target state, not only PDP decisions. A missing route or contract is a release blocker. |
  | Decision/effect evidence | No returned ALLOW without a durable decision record; every protected dispatch has a linked permit and outcome or explicit unresolved status. | Crash, timeout, retry, and acknowledgment-loss injection; independently reconcile requests, replies, ledger entries, and target outcomes. A chain hash alone does not establish completeness [Sha26z]. |
  | Tenant/federation isolation | Zero cross-tenant state, cache, tool, credential, or audit leakage in concurrency and isolation tests. | Race sessions, reuse caller-controlled IDs, change federation context, and test shared caches, queues, retries, and streaming state [Pan26b]. |
  | Gateway availability | Initial target: 99.95% monthly for TAMV-controlled ingress and enforcement, reported separately from upstream provider availability. | Enforce fail-closed behavior during PDP, ledger, credential broker, registry, and federation outages; report denied-safe availability separately from successful inference. |
  | Latency | Initial target: model admission overhead p95 ≤ 25 ms and p99 ≤ 75 ms; tool authorization plus durable intent append p95 ≤ 50 ms and p99 ≤ 150 ms, excluding model/provider/tool execution. | Load-test with production-shaped payloads, streaming, durable storage, high cardinality, and failover. Revisit targets after measuring the durability and coordination costs on TAMV infrastructure. |
  | Failover continuity | At least 99% correct continuity on a held-out eligible failover suite, with zero cross-session contamination. | Include context limits, redaction, residency restrictions, repeated failovers, and streaming; successful HTTP responses alone do not count as continuity [Pan26b]. |
  | Revocation and policy freshness | No effect admitted under stale or revoked authority; publish and test an explicit revocation-propagation bound. | Race policy updates, permit consumption, retries, and federation changes against the effect commit boundary [Mup26b, San26]. |
  
  Before each release, run adversarial tests across these classes:
  
  - **Identity and tenancy:** forged tenant/federation headers; mismatched OIDC audience; expired, replayed, or wrong-workload credentials; spoofed `id-nvida` evidence; user-to-service-account confusion; and tenant switching during streaming or resume.
  - **Policy and action binding:** altered recipient, amount, resource, destination, or arguments after approval; duplicate JSON keys, Unicode and canonicalization edge cases; stale resource versions; revoked permits; delegation widening; concurrent replay; and permit reuse after timeout.
  - **MCP integrity and backend effects:** tool-description rug pulls, schema additions, unpinned versions, poisoned tool output, cross-server data flows, related-object reads/writes, and effects not represented in the request attributes the policy evaluates. Inspect backend state and returned facts, not just gateway allow/deny logs [Ten26, Ach26, Ngu26h].
  - **Prompt injection and data flow:** indirect injection in retrieved content, tool output, and memory; sensitive argument substitution; exfiltration through permitted tools; taint loss across transformations; and attempts to turn evidence or data into authority. Require least authority and sink-aware controls even when content classifiers miss the attack [Deb25, Sto26b].
  - **Resilience and streaming:** provider timeouts, rate limits, malformed partial tool-call streams, retries and retry storms, out-of-order events, session-store failure, cross-session races, and fallback to a route disallowed by data policy [Pan26, Pan26b].
  - **Audit and operations:** crash before and after append, fsync failure, lost acknowledgment, duplicate retry, chain truncation, fork, stale checkpoint, withheld suffix, key rotation, corrupt policy bundle, and restore from backup. Verify that the response mode matches the actual durable state [Bes26, Bin26].
  
  ### Implementation roadmap
  
  1. **Inventory and contracts.** Enumerate all inference routes, tool servers, native tools, credentials, data classes, side effects, federation boundaries, and current bypasses. Define canonical request/action schemas, policy obligations, `id-nvida` verification, tool effect contracts, failure codes, and evidence event types. Establish attack-suite baselines before changing behavior.
  2. **Model-gateway foundation.** Deploy trusted context derivation, model registry, brokered secrets, per-tenant budgets, policy-constrained routing, DLP/redaction where justified, streaming-safe translation, and explicit retry limits. Begin with static, explainable routing; introduce dynamic cost/quality routing only after route eligibility, privacy, and quality evaluation are measured.
  3. **Evidence-first enforcement.** Implement the BookPI/MSR append path and receipts before enabling protected ALLOWs. Add hash-linked records, durable acknowledgment semantics, recovery tests, external checkpointing, client-to-ledger reconciliation, retention controls, and cardinality/privacy review. Benchmark the real storage topology and provision for peak load plus failure recovery.
  4. **Tool-effect gateway.** Remove direct agent mutation credentials; mediate all effect paths; add deterministic policy, resource/argument/provenance checks, one-use action-bound permits, approval rendering, target idempotency, and `Unknown` recovery. Start with low-risk read-only and draft actions, then expand only after adversarial and fault-injection gates pass.
  5. **Federation and local fallback.** Bring F1–F7 online with explicit local authority and cross-federation permits, separate keys and policy versions, tested revocation, and linked evidence. Add local/federated model fallback only for the same authorized data class and policy envelope. Keep protected side effects unavailable when required authority state cannot be reached.
  6. **Shadow, enforce, and promote deliberately.** Run new policies in shadow mode, compare decisions against authored expectations, measure false blocks and review burden, then enforce narrow cases. Require signed, reviewed policy/tool/model changes and tests before production promotion; never let shadow decisions execute or let audit records automatically update learning or production systems.
  
  The literature supports these as architecture patterns and testable controls—not as a certificate of readiness. Production claims for TAMV should be made only after its own complete-mediation inventory, end-to-end effect tests, audit-completeness tests, federation failure tests, and SLO measurements pass.
  ```
  Relevant References (showing 1-20 of 334):
    [Sas26] r=1.292 - Governing Enterprise AI Traffic at Scale: Design and Operation of a Policy-Driven, Multi-Vendor LLM Gateway on Envoy (2026)
    ArXiv
    By Mithun Sasidharan, ..., and Anand Gautam - 2 citations - 4.0 cit./yr
    Full text ✓
    Full text summary: This paper describes PayPal’s Envoy-based, multi-vendor LLM gateway, separating policy and identity checks from in-proxy format translation and streaming metering, with reported large-scale production operation.
    + Its split control/data path, brokered credentials, fail-closed policy checks, and validated model registry offer concrete patterns for TAMV’s model gateway.
    + It details OPA policy rollout, shadow evaluation, user/workflow budgets, DLP options, and usage attribution relevant to enterprise governance.
    • Scale and availability figures are author-reported; the latency benchmark used a synthetic upstream, excluded streamed responses, and stopped at about 2,257 requests/s.
    − It does not detail MCP/tool execution security, cryptographic hash-linked audit, TAMV’s federation or identity requirements, or automatic cost/latency-aware routing.
    [Ten26] r=1.264 - MCP-Guard: Runtime Capability Enforcement and Tamper-Evident Audit for MCP in Agentic AI Systems (2026)
    2026 IEEE Conference on Generative AI for Secure Systems (GAISS), pp. 1-6
    By Aniket Tendulkar, Kuldeep Marganache
    Full text X
    Abstract-only summary: This paper presents and evaluates a transparent proxy that enforces runtime capabilities for MCP tools, sanitizes responses, detects anomalies, and records HMAC-chained audit logs.
    + Across 800 adversarial cases, it reports 97.2% interception at 2.4% false positives, with 2.1 ms median added latency.
    + A 30-day, 1.24-million-call pilot reports low overhead and discovery of capability escalations after a third-party server update.
    • Its focus is MCP tool-call enforcement and audit; it does not evaluate the broader model-gateway, identity, federation, or governance architecture in your review.
    [Aka26b] r=1.248 - Execution-Bound Authorization for Delegated AI Agents (2026)
    Unknown Journal
    By Ali Akarma, ..., and Mansur Arief - 2 citations - 4.0 cit./yr
    Full text ✓
    Full text summary: This paper specifies and evaluates a gateway protocol that binds delegated-agent tool execution to a signed, single-use approval of the exact canonical call, with scope checks and hash-linked receipts.
    + Its formal guarantees model every agent as adversarial and directly address the gap between having permission and executing the specifically approved action.
    + Confirmed exact-call approval eliminated attacks in the reported AgentDojo test, though task utility fell from 68.0% to 60.8%.
    • Those results assume a trusted gateway, atomic state, complete tool mediation, and a sound approval source; automatic approval left attacks nearly unchanged.
    − Evidence is a prototype, not production validation: federated revocation and replay races, approver error, and externally anchored audit completeness remain unestablished.
    [Sto26b] r=1.225 - A Federated MCP Gateway: Enforceable Isolation and Measuring Residual Semantic Attacks (2026)
    NOMS 2026-2026 IEEE Network Operations and Management Symposium, pp. 1-6
    By Fatemeh Stodt, Christoph Reich, Jan Stodt
    Full text X
    Abstract-only summary: This paper presents and adversarially evaluates a tenant-controlled federated MCP gateway for controlling tool discovery and invocation.
    + It combines origin binding, catalog sanitization, policy authorization, auditing, and budget hooks—controls relevant to a native MCP gateway.
    + A reproducible 93-case suite finds identity and tenant-isolation checks hold, while lightweight pattern inspection often misses semantic and tool-output attacks.
    + The evaluation motivates concrete defenses: rigorous canonicalization, separating tool outputs from instructions, and sink-aware policies.
    [Bud26d] r=1.214 - Zero-Trust Identity for Autonomous AI Agents: Unifying SPIFFE, OAuth 2.1 with PKCE, OIDC, and OPA in Multi-Agent Architectures (2026)
    International Journal of Scientific Research in Computer Science, Engineering and Information Technology
    By Venkata Krishna Prasanth Budigi, ..., and Srinivas Rao Marri
    Full text ✓
    Full text summary: This paper implements a LangGraph/MCP multi-agent identity and authorization design combining OIDC/OAuth with PKCE, SPIFFE workload tokens, and OPA policies that check user roles and calling-service identity at orchestration and agent APIs.
    + Offers a directly relevant pattern for propagating user and workload identities separately, with downstream services making their own authorization checks.
    + Reports default-deny Rego policies and 20 tests for authorization and lateral-movement cases.
    • Its reported 6.7–11.9 ms mean overhead comes from 100 local requests, not a broad production performance evaluation.
    − It does not address gateway-wide controls such as tool consent, sandboxing, egress, durable audit, tenant governance, or model routing; federation and user/workload token binding are also absent.
    [Jav26b] r=1.208 - Faogf: Auditable Evidence Provenance ForAutonomous Financial Ai Agents On Opentelemetry (2026)
    International journal of data science and machine learning
    By Sowmith Javvaji
    Full text ✓
    Full text summary: This paper presents an OpenTelemetry-compatible gateway audit layer that binds model calls and actions to versioned evidence, authority, policy decisions, and approvals, then durably records those links separately from exported traces.
    + Its synchronous hash-chained audit path addresses TAMV’s need for durable, tamper-evident BookPI/MSR evidence even when traces are sampled, dropped, or altered.
    + In tested workloads, it exactly answered seven audit queries; live filing tests support evidence-version and untrusted-context recording, with about 0.2 ms median overhead.
    • Its context-taint policy offers a risk-based approval pattern, but blocking injected actions was shown only with a simulated susceptible agent, not the live models.
    − It covers audit provenance, not the broader gateway requirements; prototype tests do not establish production readiness, and context reporting depends on a trusted runtime.
    [Wu26j] r=1.202 - Beyond Guardrails: Runtime Enforcement for Secure AI Agents-A Systematic Review of Action Control, Isolation, and Policy Enforcement (2026)
    Journal of Reliable and Secure Computing
    By Jimmy Ming-Tai Wu, ..., and Mu-En Wu - 2 citations - 4.0 cit./yr
    Full text ✓
    Full text summary: This paper systematically reviews 58 studies of runtime controls that constrain or block AI agents’ externally effective actions, classifying enforcement placement, mechanisms, and assurance.
    + Its central design finding—treat model actions as proposals and let an independent component authorize execution—directly supports TAMV’s separation of capability, authority, and execution.
    + It distinguishes authorization, action validation, and isolation, helping structure complementary gateway controls rather than relying on model-centric guardrails.
    • It flags durable/revocable authority, delegated permissions, cross-layer policy composition, and partial-commit recovery as unresolved design challenges.
    − This is a security-control literature review, not a gateway architecture or product comparison; its heterogeneous studies do not establish production readiness or comparable effectiveness.
    [San26p] r=1.197 - Context-to-Execution Integrity for LLM Agents (2026)
    ArXiv
    By Igor Santos-Grueiro - 21 citations - 42 cit./yr
    Full text ✓
    Full text summary: This paper proposes and tests a fail-closed execution gate for LLM agents that checks authority over protected fields, the sink-interpreted effect, and the invocation before permitting side effects.
    + Binds all three checks to one action manifest and consumes invocation authority before execution, a concrete pattern for TAMV’s tool-control boundary.
    + Reports zero observed admission escapes in tested AgentDojo and code-agent cases, while separating gate failures from task-quality failures.
    • Results support only the tested policies, adapters, and mediation assumptions; they do not establish production readiness or complete sink coverage.
    − It does not design model routing, federation, identity, or a durable hash-linked audit trail, so it informs only one layer of TAMV’s gateway.
    [Sur26] r=1.191 - AGENTCAP: Capability-Based Runtime Authorization for Secure LLM Agent Execution (2026)
    Unknown Journal
    By Aravinda Kashyap Kabbinamakki Suresh, Peng Gao - 3 citations - 6.0 cit./yr
    Full text ✓
    Full text summary: This paper presents AgentCap, an MCP tool-call authorization layer that independently checks each model-proposed action and issues short-lived, attenuated capabilities before execution.
    + Its tool-boundary pattern fits fail-closed authorization: bind permissions to session, action, resource, lifetime, and budget; check sensitive-argument provenance.
    + A predeployment policy analyzer checks capability combinations and risky data-to-communication paths; evaluations report reduced attack success on AgentDojo and InjecAgent.
    • Results vary by model and benchmark; detailed utility results conflict with the abstract’s headline, and each model–benchmark condition used one run.
    − It addresses agent tool authorization, not a full AI gateway; it does not establish append-only hash-linked audit, federated deployment, or routing and cost controls.
    [He26j] r=1.191 - KedgeFlow: A Programmable Control Plane for Enterprise AI Agents (2026)
    ArXiv
    By Jun-Fei He, De-Ying Yu - 1 citations - 2.0 cit./yr
    Full text ✓
    Full text summary: This paper specifies and prototypes a controller-to-gateway contract that binds approval to exact, single-use authority for consequential agent actions.
    + Its atomic claim and request-binding mechanisms directly address altered, concurrent, or retried agent tool calls at the privileged execution boundary.
    • An MCP-facing Rust prototype tests the flow with etcd and a mock target; it is not a general model-routing gateway.
    − The conditional safety results assume trusted issuance, durable coordinated state, and complete mediation; real-target exactly-once effects and crash recovery are unproven.
    − It does not establish TAMV’s append-only cryptographic audit, nor does it cover routing, tenant cost governance, or broader gateway capabilities.
    [Ton26b] r=1.186 - AID-Guard: Stateful Authorization for Delegated Agent Effects (Unknown Year)
    Unknown Journal
    By Unknown Authors
    Full text ✓
    Full text summary: This paper proposes and tests a stateful protocol that binds delegated agent actions to exact approved requests through provider execution, retries, and recovery.
    + It revalidates requests at commit and keeps quota reserved during ambiguous delivery, requiring provider-enforced fencing before a successor can act.
    + Its separate, non-executable evidence plane links authorization, execution, and outcomes, a useful pattern for TAMV’s audit design.
    − It addresses the effect-execution boundary, not gateway routing or federation; results come from a Python/SQLite prototype and bounded provider tests, not production deployment.
    [Sha26z] r=1.186 - No Decision Without a Record: Fail-Closed Evidence Completeness and Its Cost in an Agent Policy Decision Point (2026)
    Unknown Journal
    By Animesh Shaw
    Full text ✓
    Full text summary: This paper experimentally tests a policy decision point that durably records each authorization decision in a per-tenant hash chain before responding, and returns 503 when it cannot commit.
    + Its client-side reconciliation oracle detected acknowledged-record loss that ordinary hash-chain verification missed in an asynchronous-commit control.
    + The tested pattern—commit before ALLOW, fail closed on commit failure, and reconcile requests against records—directly informs TAMV’s audit-gated authorization design.
    • Records establish decisions, not execution: failures produced recorded decisions that clients never received in time.
    • Per-tenant serialization limited throughput; the measured 58.5 decisions per second came from one laptop, not a production-scale deployment.
    − Tests cover one implementation and narrow fault scenarios; they do not establish resistance to malicious operators, bypasses, federation, or production readiness.
    [Li26ae] r=1.180 - Scaling LLM Agent Tool Access: The MCP Gateway (2026)
    Proceedings of the 2026 ACM SIGOPS Annual Technical Conference
    By Ming-Xing Li, ..., and Shun-Min Zhu - 2 citations - 4.0 cit./yr
    Full text ✓
    Full text summary: This paper describes and evaluates a cloud-scale MCP gateway that adapts legacy APIs, narrows large tool catalogs, enforces tool permissions, and routes stateful sessions.
    + Its hybrid search retrieved about 97.6% of relevant tools in the top 15 across catalogs of up to 3,616 tools; evaluations also found lower token use and selection time.
    + It offers a concrete MCP integration and session-routing pattern, with deployment reported across five or more cloud regions; deployment scale is author-reported.
    • Centralized session coordination is a notable cost: at about 100 QPS, it accounted for roughly 75% of mean request time in tests.
    − It does not establish consent or approval gates, argument-level authorization, sandboxing, durable audit, or provenance, so it is not a complete TAMV security or governance control plane.
    [Kum26q] r=1.180 - A Gateway Architecture for Enterprise MCP Authentication: Unifying Heterogeneous Auth, Identity Delegation, and the User / Non-User Persona Problem (2026)
    ArXiv
    By Suraj Kumar, Amy Wang, Srinivasan Manoharan - 1 citations - 2.0 cit./yr
    Full text ✓
    Full text summary: This paper describes an enterprise deployment of a centralized MCP gateway that authenticates users and workloads, provisions downstream credentials, aggregates tools, and centralizes coarse authorization and audit.
    + Its user-versus-workload identity model and separate gateway and downstream authorization checks offer concrete patterns for delegated tool access.
    • The authors report deployment across dozens of MCP servers, but provide no quantitative SLOs or independent security evaluation.
    − It focuses on authentication and authorization, not broader controls such as prompt-injection defense, sandboxing, cryptographic audit, or federated sovereignty.
    − It includes ROPC for service-account callers; this deployment choice is not evidence that ROPC is a safe default.
    [Wan26ab] r=1.174 - Evidence-Bound Gateway-Path Provenance for Third-Party LLM Inference (2026)
    ArXiv
    By Fei Wang, Ze-Bai Tian - 4 citations - 7.6 cit./yr
    Full text ✓
    Full text summary: This paper designs and prototypes an attested LLM gateway that enforces per-request route and fallback constraints, protects streamed responses, and produces client-verifiable evidence linking execution, routing, and usage observations.
    + Its explicit authorization of fallback transitions and verifiable route, endpoint, stream, and usage evidence are relevant patterns for TAMV’s fail-closed, model-agnostic gateway and audit design.
    + It reports low software-path overhead, but measurements are preliminary and do not establish production capacity.
    • Evidence depends on a trusted measured runtime, attestation and release keys, and upstream TLS; the prototype covers a limited chat/SSE path.
    − It does not establish trusted tenant identity, durable append-only BookPI/MSR storage, or tool authorization and agent safety; it attests gateway mediation, not provider model behavior.
    [Zhe26f] r=1.174 - GatewayBench: Unified Capability and Security Evaluation Platform for MCP Gateways (2026)
    ArXiv
    By Yi-Tian Zheng, ..., and Bo Li - 2 citations - 4.0 cit./yr
    Full text ✓
    Full text summary: This paper introduces GatewayBench, a benchmark comparing MCP gateway designs on agent task success, tool-use efficiency, and selected attacks as the available tool set grows.
    + It finds hierarchical, on-demand tool discovery keeps token use steadier and can reduce tool-injection success at large tool-set scales.
    + The benchmark offers concrete tasks and measures that could inform TAMV’s adversarial evaluation of tool-surface shaping.
    • Results depend on model and agent harness: flattened exposure can be faster with few tools, and hierarchy does not reduce direct prompt-injection success.
    − It does not test authorization, consent, tenant isolation, side-effect controls, or durable audit, and its mock irrelevant tools do not model live adversarial services.
    [Li26b] r=1.169 - ToolFence: Fine-Grained Authorization for Secure Tool-Using LLM Agents (2026)
    ArXiv
    By Yan-Jie Li, ..., and Bin Xiao - 4 citations - 8.0 cit./yr
    Full text ✓
    Full text summary: This paper presents ToolFence, an inference-time agent authorization layer that checks proposed tool calls against task-scoped permissions, including argument provenance and call budgets, before dispatch.
    + Its parameter-level checks address within-tool hijacking—such as changing a recipient or destination—that simple tool allowlists can miss.
    + On AgentDojo, it reports sharply reduced attack success, but these are benchmark results rather than production evidence.
    • The transferable pattern is a deterministic pre-side-effect monitor; the LLM-generated blueprint and judge should not be treated as authoritative policy.
    − The described fallback to a per-call judge may allow actions after capability denial, a potential conflict with TAMV’s fail-closed requirement.
    − It does not establish tenant isolation, trusted identity or consent enforcement, or append-only audit, so it addresses only one layer of TAMV’s gateway design.
    [Xu26h] r=1.169 - Beyond Single-Use Tokens: Durable Authorization State for Replay-Resistant LLM Agent Actions (2026)
    ArXiv
    By Jing-Heng Xu, ..., and Han-Kai Liu - 22 citations - 44 cit./yr
    Full text ✓
    Full text summary: This paper proposes and evaluates CapLease, a durable transactional authorization-consumption layer intended to stop agent retries, replanning, and delegation from exceeding an approval’s execution budget.
    + Addresses TAMV’s policy-before-side-effects boundary: approval is bound to a canonical action and confirmation, then each permitted execution is durably consumed.
    + Tests retries, concurrency, delegation, revocation races, and crash recovery; reports that durable state blocks excess admission where single-use tokens do not.
    • Its guarantee depends on trusted identity and action canonicalization plus a durable, non-rollback, linearizable ledger; exactly-once effects also require sink idempotency.
    − This is an execution-authorization component, not a gateway architecture or evidence for production readiness; its prototype does not establish ledger rollback resistance.
    [Vee26b] r=1.169 - AgentForge: A Survey of Harness Engineering for Reliable Agentic AI and a State-Bound Action-Control Framework for Enterprise Workflows (2026)
    International Scientific Journal of Engineering and Management
    By Aparna A. Veer, ..., and Suraj Bichitkar
    Full text X
    Abstract-only summary: This paper surveys agent reliability and safety work, then proposes AgentForge, a gateway for governing state-changing agent actions.
    + It binds human approval to a state fingerprint, revalidates before commit, and uses idempotency and optimistic concurrency to address stale or duplicate effects.
    + It combines typed contracts, current-state and policy checks, postcondition verification, and OpenTelemetry tracing into an end-to-end execution path.
    • The demonstration uses simulated procurement; stated evaluation thresholds are targets for a proposed protocol, not reported performance results.
    • Its focus is agent tool-execution governance, rather than model/API routing, multi-tenant gateway operation, or federated inference.
    [Pan26b] r=1.163 - ContinuityBench: A Benchmark and Systems Study of Stateful Failover in Multi-Provider LLM Routing (2026)
    ArXiv
    By Vishal Pandey, Gopal Singh - 4 citations - 8.0 cit./yr
    Full text ✓
    Full text summary: This paper defines metrics and an open benchmark for preserving conversational context during LLM-provider failover, then evaluates a proxy that forwards conversation history to a fallback model.
    + Its 750-event test found 99.2% factual-anchor recall with history forwarding versus 0% for a baseline that deliberately stripped history.
    + It identifies concurrency-safe session isolation and jittered, capped retries as important gateway failover requirements.
    • The benchmark offers candidate continuity metrics and tests to adapt, but covers only synthetic text conversations and one provider pair.
    − It does not evaluate existing gateway products, authorization, privacy, tenant enforcement, audit, or whether forwarded history is safe to share with fallback providers.

Scores (r): r=1 is the 'precisely relevant' threshold — a reference that just barely meets the search goal. Everything else is relative importance: r=2 is 2× as relevant, r=0.5 is half as relevant.

Full text symbols - ✓ Full text available; X No full text available; … Full text download in progress

Use get_reference_info for abstracts.

When presenting references in your reply, fetch their DOIs or links with get_reference_info (include=['links']) and present cite keys as [[cite_key]](url) — using https://doi.org/<DOI> when a DOI is returned, or the Link returned by get_reference_info otherwise.
