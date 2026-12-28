import json
import subprocess
import unittest
from pathlib import Path
import sys

SCRIPT_DIR = Path(__file__).resolve().parents[1] / "scripts"
sys.path.insert(0, str(SCRIPT_DIR))
import dual_aks


def fake_ok(argv, **kwargs):
    if argv[:4] == ["kubectl", "config", "get-contexts", "-o"]:
        return subprocess.CompletedProcess(argv, 0, "a\nb\n", "")
    if "get" in argv and "nodes" in argv:
        payload = {"items": [{
            "metadata": {"name": "node-1"},
            "status": {"conditions": [{"type": "Ready", "status": "True"}], "allocatable": {"nvidia.com/gpu": "1"}},
        }]}
        return subprocess.CompletedProcess(argv, 0, json.dumps(payload), "")
    if "get" in argv and "namespace" in argv:
        return subprocess.CompletedProcess(argv, 0, json.dumps({"metadata": {"uid": "namespace-uid"}}), "")
    if "get" in argv and "crd" in argv:
        return subprocess.CompletedProcess(argv, 0, json.dumps({"metadata": {"name": "modeldeployments.airunway.ai"}}), "")
    if "validatingadmissionpolicies" in argv:
        return subprocess.CompletedProcess(argv, 0, "validatingadmissionpolicy.crown\n", "")
    if "apply" in argv and "--dry-run=server" in argv:
        return subprocess.CompletedProcess(argv, 0, "server dry-run accepted", "")
    return subprocess.CompletedProcess(argv, 1, "", "credential=must-not-leak")


class DualAksTests(unittest.TestCase):
    def test_same_contexts_are_rejected(self):
        with self.assertRaisesRegex(ValueError, "PRIMARY_AND_SECONDARY_MUST_DIFFER"):
            dual_aks.validate_context_pair("prod", "prod")

    def test_context_syntax_is_validated(self):
        with self.assertRaisesRegex(ValueError, "INVALID_CONTEXT_NAME"):
            dual_aks.validate_context_pair("-bad", "other")

    def test_image_must_be_pinned_by_sha256(self):
        with self.assertRaisesRegex(ValueError, "IMAGE_MUST_BE_PINNED_BY_SHA256_DIGEST"):
            dual_aks.deployment_manifest("crown-inference", "registry/model:latest")
        manifest = dual_aks.deployment_manifest("crown-inference", "registry/model@sha256:" + "a" * 64)
        self.assertFalse(manifest["spec"]["template"]["spec"]["automountServiceAccountToken"])
        self.assertTrue(manifest["spec"]["template"]["spec"]["securityContext"]["runAsNonRoot"])
        self.assertTrue(manifest["spec"]["template"]["spec"]["containers"][0]["securityContext"]["runAsNonRoot"])

    def test_server_dry_run_requires_test_image(self):
        with self.assertRaisesRegex(ValueError, "TEST_IMAGE_REQUIRED_FOR_SERVER_DRY_RUN"):
            dual_aks.run_dual("a", "b", "crown-inference", server_dry_run=True)

    def test_server_dry_run_uses_dry_run_server_and_no_secret_output(self):
        commands = []
        def runner(argv, **kwargs):
            commands.append((argv, kwargs))
            return fake_ok(argv, **kwargs)
        result = dual_aks.run_server_dry_run("a", "crown-inference", "registry/model@sha256:" + "b" * 64, runner=runner)
        self.assertEqual(result["status"], "accepted")
        argv, kwargs = commands[0]
        self.assertIn("--dry-run=server", argv)
        self.assertEqual(argv[-2:], ["-f", "-"])
        self.assertNotIn("credential=", json.dumps(result))

    def test_dual_preflight_never_claims_deployment_or_inference(self):
        report = dual_aks.run_dual("a", "b", "crown-inference", runner=fake_ok)
        self.assertFalse(report["mutations_performed"])
        self.assertIn("not a model deployment", report["note"])
        self.assertEqual(report["clusters"]["primary"]["readiness"], "ready_for_review")


if __name__ == "__main__":
    unittest.main()
