# AI RUNWAY AKS Ω 2.0 — TAMV CROWN

This package adds a governance and preflight layer around Microsoft's upstream airunway-aks-setup workflow. It does not replace the official skill and does not install a controller, create an AKS cluster, provision GPUs or deploy a model.

## Safety contract

- scripts/preflight.py invokes only read commands: current-context inventory, nodes, namespace, CRDs and admission-policy resources.
- No secrets, kubeconfigs, Authorization headers, environment dumps or full node objects are written to the report.
- GPU allocation is computed from status.allocatable["nvidia.com/gpu"]; an empty GPU inventory is a finding, not an invented available device.
- Policy files are templates. Install/upgrade actions require explicit operator review, the exact subscription/cluster identity, an estimated budget, a rollback plan and a separate authenticated authorization gate.
- Version-specific AI Runway CRDs must be checked against the installed controller before applying a ModelDeployment.

## Run

~~~sh
python tools/airunway-crown-evolved/scripts/preflight.py --context CONTEXT --namespace crown-inference --output preflight.json
python -m unittest discover -s tools/airunway-crown-evolved/tests -v
~~~

The script exits nonzero when the selected context is absent, the API is unavailable, or required read checks fail. A report of review means the evidence does not demonstrate readiness; it is not an instruction to deploy.
