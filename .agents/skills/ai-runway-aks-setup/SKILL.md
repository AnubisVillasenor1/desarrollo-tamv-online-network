---
name: ai-runway-aks-setup
description: >
  Set up and verify AI Runway inference on an existing AKS cluster, with TAMV
  CROWN gates, GPU and budget preflight, least privilege, manifest validation,
  server-side dry-run and recovery planning.
metadata:
  organization: TAMV Online Network
  ecosystem: Isabella AI
  governance: CROWN
  default_policy: deny-unsafe
---

# AI Runway AKS Ω — TAMV CROWN extension

Use Microsoft's upstream `airunway-aks-setup` flow as the source of truth for supported controller and provider versions. Do not invent a CRD schema or install controller components based only on this extension.

1. Verify the named AKS context and current Kubernetes server version.
2. Inventory node readiness, `nvidia.com/gpu` allocatable capacity, namespace, quotas and admission controls.
3. Confirm expected Azure subscription/resource group/cluster identity outside this script before mutation.
4. Require budget, owner, change window, rollback and human approval before provisioning GPU or applying manifests.
5. Use digest-pinned images, non-root containers, CPU/memory/GPU quotas, Pod Security Admission and explicit NetworkPolicy exceptions.
6. Prefer `kubectl apply --dry-run=server` against the named context before proposing writes.
7. Do not claim that a model is ready until its observed Kubernetes condition and an authorized inference smoke test pass.

Read `tools/airunway-crown-evolved/` and `tools/airunway-dual-aks-crown/`. These packages include local tests and read-only diagnostics; Azure credentials and cluster access remain external prerequisites.
