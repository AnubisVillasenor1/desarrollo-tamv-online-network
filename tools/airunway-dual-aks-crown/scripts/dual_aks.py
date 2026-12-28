#!/usr/bin/env python3
"""Compare two existing kubectl contexts; optionally run a server-side dry-run only."""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

SCRIPT_DIR = Path(__file__).resolve().parents[2] / "airunway-crown-evolved" / "scripts"
sys.path.insert(0, str(SCRIPT_DIR))
import preflight

IMAGE_DIGEST = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._/:@-]*@sha256:[a-f0-9]{64}$", re.ASCII)
Runner = Callable[..., subprocess.CompletedProcess[str]]


def validate_context_pair(primary: str, secondary: str) -> None:
    if primary == secondary:
        raise ValueError("PRIMARY_AND_SECONDARY_MUST_DIFFER")
    for value in (primary, secondary):
        if not preflight.CONTEXT_PATTERN.fullmatch(value) or value.startswith("-"):
            raise ValueError("INVALID_CONTEXT_NAME")


def deployment_manifest(namespace: str, image: str) -> dict[str, Any]:
    if not preflight.NAMESPACE_PATTERN.fullmatch(namespace):
        raise ValueError("INVALID_NAMESPACE")
    if not IMAGE_DIGEST.fullmatch(image):
        raise ValueError("IMAGE_MUST_BE_PINNED_BY_SHA256_DIGEST")
    return {
        "apiVersion": "apps/v1",
        "kind": "Deployment",
        "metadata": {
            "name": "crown-inference-preflight",
            "namespace": namespace,
            "labels": {"app.kubernetes.io/part-of": "tamv-ai-inference", "tamv.online/crown-dry-run": "true"},
        },
        "spec": {
            "replicas": 1,
            "selector": {"matchLabels": {"app.kubernetes.io/name": "crown-inference-preflight"}},
            "template": {
                "metadata": {"labels": {"app.kubernetes.io/name": "crown-inference-preflight", "app.kubernetes.io/part-of": "tamv-ai-inference"}},
                "spec": {
                    "automountServiceAccountToken": False,
                    "securityContext": {"runAsNonRoot": True, "runAsUser": 10001, "seccompProfile": {"type": "RuntimeDefault"}},
                    "containers": [{
                        "name": "preflight",
                        "image": image,
                        "imagePullPolicy": "IfNotPresent",
                        "ports": [{"name": "http", "containerPort": 8080}],
                        "securityContext": {
                            "runAsNonRoot": True,
                            "allowPrivilegeEscalation": False,
                            "readOnlyRootFilesystem": True,
                            "capabilities": {"drop": ["ALL"]},
                        },
                        "resources": {
                            "requests": {"cpu": "100m", "memory": "128Mi"},
                            "limits": {"cpu": "500m", "memory": "256Mi"},
                        },
                    }],
                },
            },
        },
    }


def run_server_dry_run(
    context: str,
    namespace: str,
    image: str,
    runner: Runner = subprocess.run,
) -> dict[str, Any]:
    manifest = deployment_manifest(namespace, image)
    argv = [
        "kubectl", "--context", context, "apply",
        "--dry-run=server", "--field-validation=Strict", "-f", "-",
    ]
    try:
        result = runner(
            argv,
            input=json.dumps(manifest),
            capture_output=True,
            text=True,
            timeout=30,
            check=False,
        )
    except FileNotFoundError as exc:
        raise RuntimeError("KUBECTL_UNAVAILABLE") from exc
    except subprocess.TimeoutExpired as exc:
        raise RuntimeError("SERVER_DRY_RUN_TIMEOUT") from exc
    if result.returncode != 0:
        return {"status": "rejected", "error_code": "SERVER_DRY_RUN_REJECTED", "exit_code": result.returncode}
    return {"status": "accepted", "error_code": None, "exit_code": 0}


def run_dual(
    primary: str,
    secondary: str,
    namespace: str,
    server_dry_run: bool = False,
    test_image: str | None = None,
    runner: Runner = subprocess.run,
) -> dict[str, Any]:
    validate_context_pair(primary, secondary)
    if server_dry_run and not test_image:
        raise ValueError("TEST_IMAGE_REQUIRED_FOR_SERVER_DRY_RUN")
    if not server_dry_run and test_image:
        raise ValueError("TEST_IMAGE_REQUIRES_SERVER_DRY_RUN")

    reports: dict[str, Any] = {}
    for label, context in (("primary", primary), ("secondary", secondary)):
        try:
            cluster = preflight.inspect_cluster(context, namespace=namespace, runner=runner)
            dry_result = None
            if server_dry_run:
                dry_result = run_server_dry_run(context, namespace, test_image or "", runner=runner)
            reports[label] = {
                "context": context,
                "readiness": cluster["readiness"],
                "nodes": cluster["nodes"],
                "namespace_present": cluster["namespace"]["present"],
                "modeldeployment_crd_confirmed": cluster["kubernetes"]["modeldeployment_crd_confirmed"],
                "issues": cluster["issues"],
                "server_dry_run": dry_result,
            }
        except (preflight.PreflightError, ValueError, RuntimeError) as exc:
            reports[label] = {"context": context, "readiness": "blocked", "error_code": str(exc), "mutations_performed": False}

    passed = all(report.get("readiness") == "ready_for_review" for report in reports.values())
    if server_dry_run:
        passed = passed and all(report.get("server_dry_run", {}).get("status") == "accepted" for report in reports.values())
    return {
        "schema": "tamv.airunway.dual-aks-report.v1",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "namespace": namespace,
        "status": "review_required" if not passed else "ready_for_review",
        "server_dry_run_requested": server_dry_run,
        "mutations_performed": False,
        "clusters": reports,
        "note": "A successful server-side dry-run is not a model deployment or inference/failover test.",
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--primary", required=True)
    parser.add_argument("--secondary", required=True)
    parser.add_argument("--namespace", default="crown-inference")
    parser.add_argument("--server-dry-run", action="store_true")
    parser.add_argument("--test-image")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args(argv)
    try:
        report = run_dual(args.primary, args.secondary, args.namespace, args.server_dry_run, args.test_image)
    except ValueError as exc:
        print(json.dumps({"status": "blocked", "error_code": str(exc), "mutations_performed": False}), file=sys.stderr)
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
    return 0 if report["status"] == "ready_for_review" else 1


if __name__ == "__main__":
    raise SystemExit(main())
