# AI RUNWAY Ω 3.0 — Dual AKS + executable CROWN guardrails

Includes native Kubernetes manifest templates, a read-only dual-context diagnostic, and an optional server-side dry-run. It does not provision Azure resources, install a controller, modify a cluster, deploy a model, or claim failover readiness.

## Preflight

~~~sh
python tools/airunway-dual-aks-crown/scripts/dual_aks.py --primary AKS_CONTEXT_A --secondary AKS_CONTEXT_B --output dual-aks-report.json
python -m unittest discover -s tools/airunway-dual-aks-crown/tests -v
~~~

Dry-run only, with an image pinned by digest:

~~~sh
python tools/airunway-dual-aks-crown/scripts/dual_aks.py --primary AKS_CONTEXT_A --secondary AKS_CONTEXT_B --server-dry-run --test-image registry.example.org/model@sha256:REPLACE_WITH_64_HEX_DIGEST
~~~

The dry-run invokes kubectl apply --dry-run=server on each named context and sends a non-persisted Deployment to the API server. This can invoke admission webhooks and requires cluster authorization. It does not prove that the image starts or that inference works.

## Included policy objects

- 00-namespace.yaml: dedicated namespace, restricted Pod Security Admission labels.
- 01-crown-admission.yaml: Kubernetes 1.30+ ValidatingAdmissionPolicy and Binding template (CEL).
- 02-network.yaml: default-deny NetworkPolicy with a narrow DNS egress exception.
- 03-resource-limits.yaml: ResourceQuota and LimitRange examples.
- 04-inference-deployment.template.yaml: standard Deployment template; update its image digest and verify the installed policy/CRDs before use.

Required review before apply: validate the installed API versions, cluster capabilities, DNS labels, provider ports, model registry permissions, egress exceptions, estimated GPU costs and rollback. The namespace label scopes admission policy; unlabelled namespaces are outside its scope.
