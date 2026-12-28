import json
import subprocess
import tempfile
import unittest
from pathlib import Path
import sys

SCRIPT_DIR = Path(__file__).resolve().parents[1] / "scripts"
sys.path.insert(0, str(SCRIPT_DIR))
import preflight


class VercelCrownPreflightTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="vercel-crown-test-")
        self.root = Path(self.temp.name)
        (self.root / "package.json").write_text(json.dumps({"name": "test-project", "scripts": {"build": "next build"}}), encoding="utf-8")
        subprocess.run(["git", "init", str(self.root)], check=True, capture_output=True, text=True)
        subprocess.run(["git", "-C", str(self.root), "config", "user.name", "TAMV Test"], check=True, capture_output=True, text=True)
        subprocess.run(["git", "-C", str(self.root), "config", "user.email", "tamv-test@example.invalid"], check=True, capture_output=True, text=True)
        subprocess.run(["git", "-C", str(self.root), "add", "package.json"], check=True, capture_output=True, text=True)
        subprocess.run(["git", "-C", str(self.root), "commit", "-m", "test baseline"], check=True, capture_output=True, text=True)

    def tearDown(self):
        self.temp.cleanup()

    def link_project(self, project_id="prj_test123"):
        link = self.root / ".vercel"
        link.mkdir(exist_ok=True)
        (link / "project.json").write_text(json.dumps({"projectId": project_id, "orgId": "team_test"}), encoding="utf-8")
        # Force-add: developer machines and the Vercel CLI often ignore .vercel/ globally.
        subprocess.run(["git", "-C", str(self.root), "add", "-f", ".vercel/project.json"], check=True, capture_output=True, text=True)
        subprocess.run(["git", "-C", str(self.root), "commit", "-m", "add test Vercel link"], check=True, capture_output=True, text=True)

    def test_nonexistent_path_fails_closed(self):
        with self.assertRaisesRegex(ValueError, "PROJECT_PATH_NOT_FOUND"):
            preflight.inspect_project(self.root / "missing")

    def test_empty_project_without_package_manifest_is_denied(self):
        (self.root / "package.json").unlink()
        report = preflight.inspect_project(self.root)
        self.assertEqual(report["decision"], "DENY")
        self.assertIn("PACKAGE_MANIFEST_MISSING_OR_INVALID", report["blockers"])

    def test_env_file_is_flagged_without_reading_value_to_report(self):
        secret = "ghp_" + "A" * 36
        (self.root / ".env.local").write_text("TOKEN=" + secret, encoding="utf-8")
        report = preflight.inspect_project(self.root, mode="deploy", authorize_push=True, authorize_production=True)
        self.assertIn("SECRET_OR_SENSITIVE_FILE_FINDINGS", report["blockers"])
        self.assertNotIn(secret, json.dumps(report))
        self.assertFalse(report["secret_values_emitted"])

    def test_github_token_pattern_is_fingerprinted_not_returned(self):
        token = "github_pat_" + "AbCd1234_" * 4
        (self.root / "config.txt").write_text("api_token=" + token, encoding="utf-8")
        findings = preflight.scan_for_secrets(self.root)
        self.assertTrue(any(item.rule == "github_token" for item in findings))
        self.assertNotIn(token, json.dumps([item.__dict__ for item in findings]))
        self.assertTrue(all(item.fingerprint is None or len(item.fingerprint) == 64 for item in findings))

    def test_quoted_json_credentials_are_detected(self):
        (self.root / "config.json").write_text(
            json.dumps({"api_key": "real-credential-value-12345", "password": "another-secret-value-67890"}),
            encoding="utf-8",
        )
        findings = preflight.scan_for_secrets(self.root)
        self.assertGreaterEqual(sum(item.rule == "generic_credential_assignment" for item in findings), 2)
        self.assertNotIn("real-credential-value-12345", json.dumps([item.__dict__ for item in findings]))
        self.assertNotIn("another-secret-value-67890", json.dumps([item.__dict__ for item in findings]))

    def test_scanner_checks_all_assignments_after_placeholders(self):
        (self.root / "config.txt").write_text(
            'const secret = "YOUR_TOKEN"; const password = "real-secret-value-123456";',
            encoding="utf-8",
        )
        findings = preflight.scan_for_secrets(self.root)
        self.assertTrue(any(item.rule == "generic_credential_assignment" for item in findings))

    def test_package_metadata_cannot_echo_a_recognized_token(self):
        token = "ghp_" + "A" * 36
        (self.root / "package.json").write_text(json.dumps({"name": token}), encoding="utf-8")
        report = preflight.inspect_project(self.root)
        self.assertNotIn(token, json.dumps(report))
        self.assertNotIn("package_name", report)

    def test_env_example_placeholder_is_allowed(self):
        (self.root / ".env.example").write_text("API_KEY=YOUR_TOKEN\nSECRET=replace_with_value\n", encoding="utf-8")
        self.assertEqual(preflight.scan_for_secrets(self.root), [])

    def test_invalid_vercel_link_is_not_trusted(self):
        link = self.root / ".vercel"
        link.mkdir()
        (link / "project.json").write_text("{not valid json", encoding="utf-8")
        report = preflight.inspect_project(self.root, mode="deploy", expected_project="prj_test123", authorize_push=True, authorize_production=True)
        self.assertFalse(report["vercel_project_linked"])
        self.assertIn("VERCEL_PROJECT_NOT_LINKED", report["blockers"])

    def test_expected_project_mismatch_blocks(self):
        self.link_project("prj_other")
        report = preflight.inspect_project(self.root, mode="deploy", expected_project="prj_expected", authorize_push=True, authorize_production=True)
        self.assertIn("VERCEL_PROJECT_ID_MISMATCH", report["blockers"])

    def test_missing_production_approval_blocks(self):
        self.link_project()
        report = preflight.inspect_project(self.root, mode="deploy", expected_project="prj_test123", authorize_push=True)
        self.assertIn("PRODUCTION_AUTHORIZATION_REQUIRED", report["blockers"])
        self.assertFalse(report["deployment_performed"])

    def test_missing_push_approval_blocks(self):
        self.link_project()
        report = preflight.inspect_project(self.root, mode="deploy", expected_project="prj_test123", authorize_production=True)
        self.assertIn("PUSH_AUTHORIZATION_REQUIRED", report["blockers"])

    def test_secret_finding_blocks_even_if_operator_flags_are_present(self):
        self.link_project()
        (self.root / ".env").write_text("SECRET=some_real_credential_123456789", encoding="utf-8")
        report = preflight.inspect_project(self.root, mode="deploy", expected_project="prj_test123", authorize_push=True, authorize_production=True)
        self.assertEqual(report["decision"], "DENY")
        self.assertIn("SECRET_OR_SENSITIVE_FILE_FINDINGS", report["blockers"])

    def test_dirty_worktree_blocks_deploy_without_reviewed_diff_intent(self):
        self.link_project()
        (self.root / "changed.ts").write_text("const value = 1;\\n", encoding="utf-8")
        report = preflight.inspect_project(self.root, mode="deploy", expected_project="prj_test123", authorize_push=True, authorize_production=True)
        self.assertIn("WORKING_TREE_DIFF_NOT_REVIEWED", report["blockers"])
        self.assertFalse(report["reviewed_diff_authorized"])

    def test_dirty_worktree_requires_explicit_reviewed_diff_intent(self):
        self.link_project()
        (self.root / "changed.ts").write_text("const value = 1;\\n", encoding="utf-8")
        report = preflight.inspect_project(
            self.root, mode="deploy", expected_project="prj_test123",
            authorize_push=True, authorize_production=True, authorize_reviewed_diff=True,
        )
        self.assertNotIn("WORKING_TREE_DIFF_NOT_REVIEWED", report["blockers"])
        self.assertTrue(report["reviewed_diff_authorized"])
        self.assertEqual(report["decision"], "ALLOW_PREFLIGHT_ONLY")

    def test_linked_clean_project_only_passes_preflight_not_deploy(self):
        self.link_project()
        report = preflight.inspect_project(self.root, mode="deploy", expected_project="prj_test123", authorize_push=True, authorize_production=True)
        self.assertEqual(report["decision"], "ALLOW_PREFLIGHT_ONLY")
        self.assertFalse(report["deployment_performed"])
        self.assertFalse(report["push_performed"])

    def test_symlinked_secret_file_is_reported_without_following_target(self):
        target = self.root / "private.txt"
        target.write_text("safe text", encoding="utf-8")
        (self.root / ".env.local").symlink_to(target)
        findings = preflight.scan_for_secrets(self.root)
        self.assertTrue(any(item.rule == "sensitive_file_present" and item.path == ".env.local" for item in findings))
        self.assertFalse(any(item.path == "private.txt" and item.rule == "sensitive_file_present" for item in findings))

    def test_symlinked_vercel_directory_is_reported_without_following_target(self):
        external = self.root.parent / (self.root.name + "-external-vercel")
        external.mkdir()
        (external / "auth.json").write_text('{"token":"not-for-report"}', encoding="utf-8")
        (self.root / ".vercel").symlink_to(external, target_is_directory=True)
        try:
            findings = preflight.scan_for_secrets(self.root)
            self.assertTrue(any(item.rule == "sensitive_file_present" and item.path == ".vercel" for item in findings))
            self.assertNotIn("not-for-report", json.dumps([item.__dict__ for item in findings]))
        finally:
            import shutil
            shutil.rmtree(external, ignore_errors=True)

    def test_large_file_marks_scan_incomplete(self):
        (self.root / "huge.txt").write_text("x" * (preflight.MAX_FILE_BYTES + 1), encoding="utf-8")
        findings = preflight.scan_for_secrets(self.root)
        self.assertTrue(any(item.rule == "file_size_limit" for item in findings))

    def test_invalid_mode_fails_closed(self):
        with self.assertRaisesRegex(ValueError, "INVALID_MODE"):
            preflight.inspect_project(self.root, mode="auto-deploy")

    def test_credentials_in_private_key_file_are_not_read_or_emitted(self):
        key_file = self.root / "id_rsa"
        key_file.write_text("-----BEGIN PRIVATE KEY-----\nFAKE\n-----END PRIVATE KEY-----", encoding="utf-8")
        findings = preflight.scan_for_secrets(self.root)
        self.assertTrue(any(item.rule == "sensitive_file_present" and item.path == "id_rsa" for item in findings))
        self.assertNotIn("FAKE", json.dumps([item.__dict__ for item in findings]))


if __name__ == "__main__":
    unittest.main()
