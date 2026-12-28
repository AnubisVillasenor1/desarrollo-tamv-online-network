#!/usr/bin/env python3
"""Read-only AI Runway/AKS preflight with bounded output and fail-closed errors."""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Sequence

CONTEXT_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.:@/-]{0,200}$")
NAMESPACE_PATTERN = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$")


class PreflightError(RuntimeError):
    """Sanitized operational error; never includes kubectl stderr or credentials."""


Runner = Callable[..., subprocess.CompletedProcess[str]]


def _run_json(
    argv: Sequence[str],
    runner: Runner = subprocess.run,
    timeout_seconds: int = 20,
) -> dict[str, Any]:
    try:
        result = runner(
            list(argv),
            capture_output=True,
            text=True,
            timeout=timeout_seconds,
            check=False,
        )
    except FileNotFoundError as exc:
        raise PreflightError("KUBECTL_UNAVAILABLE") from exc
    except subprocess.TimeoutExpired as exc:
        raise PreflightError("KUBECTL_TIMEOUT") from exc
    except OSError as exc:
        raise PreflightError("KUBECTL_EXECUTION_FAILED") from exc

    if result.returncode != 0:
        raise PreflightError("KUBECTL_READ_FAILED")
    try:
        decoded = json.loads(result.stdout)
    except (json.JSONDecodeError, TypeError) as exc:
        raise PreflightError("KUBECTL_RETURNED_INVALID_JSON") from exc
    if not isinstance(decoded, dict):
        raise PreflightError("KUBECTL_JSON_SHAPE_INVALID")
    return decoded


def analyze_nodes(payload: dict[str, Any]) -> dict[str, Any]:
    items = payload.get("items")
    if not isinstance(items, list):
        raise PreflightError("NODE_INVENTORY_SHAPE_INVALID")

    ready_nodes = 0
    gpu_total = 0
    gpu_nodes = 0
    node_names: list[str] = []
    issues: list[str] = []

    for node in items:
        if not isinstance(node, dict):
            issues.append("NODE_RECORD_INVALID")
            continue
        metadata = node.get("metadata") if isinstance(node.get("metadata"), dict) else {}
        status = node.get("status") if isinstance(node.get("status"), dict) else {}
        conditions = status.get("conditions") if isinstance(status.get("conditions"), list) else []
        is_ready = any(
            isinstance(condition, dict)
            and condition.get("type") == "Ready"
            and condition.get("status") == "True"
            for condition in conditions
        )
        if is_ready:
            ready_nodes += 1
        name = metadata.get("name")
        if isinstance(name, str) and name and len(node_names) < 200:
            node_names.append(name[:253])

        allocatable = status.get("allocatable") if isinstance(status.get("allocatable"), dict) else {}
        raw_gpu = allocatable.get("nvidia.com/gpu", "0")
        try:
            gpu_count = int(str(raw_gpu))
            if gpu_count < 0:
                raise ValueError
        except (ValueError, TypeError):
            issues.append("GPU_ALLOCATABLE_VALUE_INVALID")
            gpu_count = 0
        if gpu_count > 0:
            gpu_nodes += 1
            gpu_total += gpu_count

    if not items:
        issues.append("NO_NODES")
    if items and ready_nodes == 0:
        issues.append("NO_READY_NODES")
    if gpu_total == 0:
        issues.append("NO_ALLOCATABLE_NVIDIA_GPU")

    return {
        "node_count": len(items),
        "ready_node_count": ready_nodes,
        "gpu_node_count": gpu_nodes,
        "allocatable_gpu_count": gpu_total,
        "node_names": node_names,
        "issues": issues,
    }


def inspect_cluster(
    context: str,
    namespace: str = "crown-inference",
    runner: Runner = subprocess.run,
) -> dict[str, Any]:
    if not CONTEXT_PATTERN.fullmatch(context) or context.startswith("-"):
        raise PreflightError("INVALID_CONTEXT_NAME")
    if not NAMESPACE_PATTERN.fullmatch(namespace):
        raise PreflightError("INVALID_NAMESPACE")

    try:
        listed = runner(
            ["kubectl", "config", "get-contexts", "-o", "name"],
            capture_output=True,
            text=True,
            timeout=15,
            check=False,
        )
    except FileNotFoundError as exc:
        raise PreflightError("KUBECTL_UNAVAILABLE") from exc
    except subprocess.TimeoutExpired as exc:
        raise PreflightError("KUBECTL_CONTEXT_DISCOVERY_TIMEOUT") from exc
    if listed.returncode != 0:
        raise PreflightError("KUBECTL_CONTEXT_DISCOVERY_FAILED")
    contexts = [line.strip() for line in listed.stdout.splitlines() if line.strip()]
    if context not in contexts:
        raise PreflightError("CONTEXT_NOT_FOUND")

    prefix = ["kubectl", "--context", context]
    nodes = _run_json(prefix + ["get", "nodes", "-o", "json"], runner=runner)
    node_report = analyze_nodes(nodes)

    namespace_present = False
    namespace_uid = None
    namespace_error = None
    try:
        namespace_object = _run_json(prefix + ["get", "namespace", namespace, "-o", "json"], runner=runner)
        meta = namespace_object.get("metadata") if isinstance(namespace_object.get("metadata"), dict) else {}
        namespace_present = True
        namespace_uid = meta.get("uid") if isinstance(meta.get("uid"), str) else None
    except PreflightError as exc:
        namespace_error = str(exc)

    crd_present = False
    try:
        crd_object = _run_json(prefix + ["get", "crd", "modeldeployments.airunway.ai", "-o", "json"], runner=runner)
        crd_present = bool(crd_object.get("metadata"))
    except PreflightError:
        crd_present = False

    policy_inventory = "unknown"
    try:
        policy_result = runner(
            prefix + ["get", "validatingadmissionpolicies", "-o", "name"],
            capture_output=True,
            text=True,
            timeout=15,
            check=False,
        )
        policy_inventory = "available" if policy_result.returncode == 0 else "unsupported_or_denied"
    except (FileNotFoundError, subprocess.TimeoutExpired, OSError):
        policy_inventory = "unavailable"

    issues = list(node_report["issues"])
    if not namespace_present:
        issues.append("NAMESPACE_NOT_PRESENT")
    if not crd_present:
        issues.append("AIRUNWAY_MODELDEPLOYMENT_CRD_NOT_CONFIRMED")
    if policy_inventory != "available":
        issues.append("ADMISSION_POLICY_INVENTORY_NOT_CONFIRMED")

    return {
        "schema": "tamv.airunway.aks-preflight.v1",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "mode": "read_only",
        "context": context,
        "namespace": {"name": namespace, "present": namespace_present, "uid": namespace_uid, "error_code": namespace_error},
        "kubernetes": {"api_readable": True, "modeldeployment_crd_confirmed": crd_present, "admission_policy_inventory": policy_inventory},
        "nodes": {key: value for key, value in node_report.items() if key != "issues"},
        "issues": issues,
        "readiness": "ready_for_review" if not issues else "review_required",
        "mutations_performed": False,
        "secrets_recorded": False,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--context", required=True, help="Exact kubectl context name; no wildcard is accepted.")
    parser.add_argument("--namespace", default="crown-inference")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args(argv)

    try:
        report = inspect_cluster(args.context, args.namespace)
    except PreflightError as exc:
        print(json.dumps({"schema": "tamv.airunway.aks-preflight.v1", "readiness": "blocked", "error_code": str(exc), "mutations_performed": False}), file=sys.stderr)
        return 2

    encoded = json.dumps(report, indent=2, ensure_ascii=False) + "\n"
    if args.output:
        try:
            args.output.parent.mkdir(parents=True, exist_ok=True)
            args.output.write_text(encoded, encoding="utf-8")
        except OSError:
            print("OUTPUT_WRITE_FAILED", file=sys.stderr)
            return 3
    else:
        print(encoded, end="")
    return 0 if report["readiness"] == "ready_for_review" else 1


if __name__ == "__main__":
    raise SystemExit(main())
