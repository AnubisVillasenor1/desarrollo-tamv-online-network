import subprocess
import unittest
from pathlib import Path
import sys

SCRIPT_DIR = Path(__file__).resolve().parents[1] / "scripts"
sys.path.insert(0, str(SCRIPT_DIR))
import preflight


def node(name, ready=True, gpu=0):
    return {
        "metadata": {"name": name},
        "status": {
            "conditions": [{"type": "Ready", "status": "True" if ready else "False"}],
            "allocatable": {"cpu": "8", "memory": "32Gi", "nvidia.com/gpu": str(gpu)},
        },
    }


class FakeRunner:
    def __init__(self, responses):
        self.responses = list(responses)
        self.calls = []

    def __call__(self, argv, **kwargs):
        self.calls.append(list(argv))
        if not self.responses:
            return subprocess.CompletedProcess(argv, 1, "", "sensitive simulated stderr")
        code, stdout = self.responses.pop(0)
        return subprocess.CompletedProcess(argv, code, stdout, "sensitive simulated stderr")


class PreflightTests(unittest.TestCase):
    def test_empty_node_inventory_is_not_ready(self):
        report = preflight.analyze_nodes({"items": []})
        self.assertEqual(report["node_count"], 0)
        self.assertIn("NO_NODES", report["issues"])
        self.assertIn("NO_ALLOCATABLE_NVIDIA_GPU", report["issues"])

    def test_gpu_inventory_uses_allocatable_not_capacity(self):
        report = preflight.analyze_nodes({"items": [node("gpu-1", gpu=2), node("cpu-1", gpu=0)]})
        self.assertEqual(report["allocatable_gpu_count"], 2)
        self.assertEqual(report["gpu_node_count"], 1)

    def test_node_without_gpu_is_reported_without_inventing_capacity(self):
        report = preflight.analyze_nodes({"items": [node("cpu-1")]})
        self.assertEqual(report["allocatable_gpu_count"], 0)
        self.assertIn("NO_ALLOCATABLE_NVIDIA_GPU", report["issues"])

    def test_invalid_node_payload_fails_closed(self):
        with self.assertRaisesRegex(preflight.PreflightError, "NODE_INVENTORY_SHAPE_INVALID"):
            preflight.analyze_nodes({"nodes": []})

    def test_invalid_context_is_rejected_before_kubectl(self):
        runner = FakeRunner([])
        with self.assertRaisesRegex(preflight.PreflightError, "INVALID_CONTEXT_NAME"):
            preflight.inspect_cluster("../prod", runner=runner)
        self.assertEqual(runner.calls, [])

    def test_missing_context_is_rejected_without_cluster_queries(self):
        runner = FakeRunner([(0, "dev\nstaging\n")])
        with self.assertRaisesRegex(preflight.PreflightError, "CONTEXT_NOT_FOUND"):
            preflight.inspect_cluster("production", runner=runner)
        self.assertEqual(len(runner.calls), 1)

    def test_kubectl_stderr_is_not_leaked(self):
        runner = FakeRunner([(0, "dev\n"), (1, "")])
        with self.assertRaises(preflight.PreflightError) as context:
            preflight.inspect_cluster("dev", runner=runner)
        self.assertEqual(str(context.exception), "KUBECTL_READ_FAILED")
        self.assertNotIn("sensitive simulated stderr", str(context.exception))

    def test_namespace_input_validation(self):
        runner = FakeRunner([])
        with self.assertRaisesRegex(preflight.PreflightError, "INVALID_NAMESPACE"):
            preflight.inspect_cluster("dev", namespace="prod;delete", runner=runner)
        self.assertEqual(runner.calls, [])


if __name__ == "__main__":
    unittest.main()
