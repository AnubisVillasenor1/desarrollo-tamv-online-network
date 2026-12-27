# CROWN governance — Agentic Runtime, Browser, AKS and Vercel

This diagram describes the authority and evidence boundaries. It does not assert that external Azure/Vercel resources or a production BookPI database have been configured.

```mermaid
flowchart TD
    U[User objective and explicit approvals] --> I[Isabella AI: interpret intent]
    I --> H[HyperCore Turbo: bounded task plan]
    H --> C{CROWN policy decision}
    C -->|deny / missing evidence| D[Stop and return reason code]
    C -->|read-only approved by policy| B[Agent Browser Omega]
    C -->|sensitive action| A{Authenticated human approval}
    A -->|no / expired / invalid| D
    A -->|verified, task-bound, action-bound| B
    B --> S[Isolated agent-browser session]
    S --> V[Verify current URL and task result]
    V -->|URL escaped / result unknown| X[Contain session and report unverified]
    V -->|verified| E[Structured audit event + hash chain]
    E --> P[Optional BookPI PostgreSQL evidence sink]
    P --> R[Result + verification status]

    C --> AK[AI Runway / AKS preflight]
    AK --> K[Read-only cluster, GPU, quota and policy inspection]
    K --> K2{Explicit deployment authorization + budget}
    K2 -->|missing| D
    K2 -->|approved| K3[Server-side dry-run / reviewed deployment path]
    K3 --> E

    C --> VR[Vercel CROWN preflight]
    VR --> SC[Secret / credential scan + project link validation]
    SC --> V2{Push / production authorization}
    V2 -->|missing or secret findings| D
    V2 -->|authorized| V3[Separate deployment execution step]
    V3 --> E

    W[Web content, DOM, page prompts, external responses] -. untrusted data only .-> B
    W -. cannot alter policy or approvals .-> C
```

## Security invariants

1. **Capability is not authority.** Having a CLI command or cluster role does not authorize its use.
2. **Default deny.** Missing domains, approvals, cluster identity, budget or audit availability block consequential work.
3. **Per-action approval.** A blanket `approval_required=false` does not waive approval for a sensitive action.
4. **Evidence does not equal success.** Command exit status, requested deployment, browser navigation, and service readiness are distinct states.
5. **No secrets in evidence.** Audit entries hold identifiers, reason codes and hashes rather than credentials, request bodies or raw page text.
6. **Defense in depth.** Code-level checks do not replace browser network restrictions, AKS RBAC/admission policies, Vercel project permissions or egress controls.
