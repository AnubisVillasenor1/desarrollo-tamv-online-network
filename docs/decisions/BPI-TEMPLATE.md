# BPI Decision Template (TAMV / BookPI)

Use this template for architecture, security, governance, and operational decisions that need traceable evidence.

```yaml
id: BPI-YYYY-XXXX
title: ""
status: proposed # proposed | accepted | rejected | superseded
date: YYYY-MM-DD

context:
  problem: ""
  trigger: ""
  affected_components: []

decision:
  selected_option: ""
  rationale: ""
  alternatives_considered: []

risks:
  - description: ""
    mitigation: ""

validation:
  tests: []
  evidence: []

rollback:
  procedure: ""

links:
  issues: []
  pull_requests: []
  commits: []
```

## Rules

- Do not mark `accepted` without evidence links (commit/PR/test/runbook).
- Do not claim production impact without deployment evidence.
- If a decision changes contracts/APIs/schemas, list affected consumers and migration/rollback.
- Security fixes must include root-cause trigger and non-regression check.
- Status vocabulary must stay honest: `SPECIFIED ≠ IMPLEMENTED ≠ TESTED ≠ PRODUCTION`.
