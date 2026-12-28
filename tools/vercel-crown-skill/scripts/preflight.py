#!/usr/bin/env python3
"""Sanitized CROWN preflight for Vercel-linked projects; never deploys or mutates."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

SKIP_DIRS = {
    ".git", "node_modules", ".next", ".turbo", "out", "dist", "build",
    "coverage", ".venv", "venv", "__pycache__", ".pytest_cache",
}
SENSITIVE_NAMES = {
    ".env", ".env.local", ".env.production", ".env.development.local", ".env.production.local",
    ".npmrc", ".pypirc", ".netrc", "credentials", "credentials.json", "auth.json",
    "id_rsa", "id_ed25519",
}
PLACEHOLDERS = {
    "", "changeme", "change-me", "replace-me", "replace_with_value", "your_token",
    "your-token", "your-secret", "example", "placeholder", "dummy", "test",
}
MAX_FILE_BYTES = 2 * 1024 * 1024
MAX_FILES = 50_000

PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("private_key", re.compile(r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----")),
    ("aws_access_key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("github_token", re.compile(r"\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b")),
    ("slack_token", re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{16,}\b")),
    ("generic_credential_assignment", re.compile(
        r"""(?i)["']?\b(?:api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|password|secret|vercel[_-]?token)\b["']?\s*[:=]\s*["']?([A-Za-z0-9_./+=-]{12,})"""
    )),
)


@dataclass(frozen=True)
class Finding:
    rule: str
    severity: str
    path: str
    line: int | None
    fingerprint: str | None
    detail: str


def _fingerprint(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8", errors="replace")).hexdigest()


def _placeholder(value: str) -> bool:
    lowered = value.strip().strip("\"' ").lower()
    return (
        lowered in PLACEHOLDERS
        or lowered.startswith("replace_with_")
        or lowered.startswith("your_")
        or (lowered.startswith("<") and lowered.endswith(">"))
    )


def _is_sensitive_name(path: Path, relative_path: str) -> bool:
    name = path.name.lower()
    normalized = relative_path.lower().replace("\\", "/")
    if name in SENSITIVE_NAMES or name.endswith((".pem", ".key", ".p12", ".pfx")):
        return True
    return normalized.startswith(".vercel/") and name in {"auth.json", "token", "credentials.json"}


def _iter_files(root: Path):
    count = 0
    for current, dirs, names in os.walk(root, followlinks=False):
        current_path = Path(current)
        parent_relative = current_path.relative_to(root).as_posix()
        symlink_dirs = [item for item in dirs if (current_path / item).is_symlink()]
        for item in symlink_dirs:
            count += 1
            if count > MAX_FILES:
                yield None, None
                return
            yield current_path / item, (current_path / item).relative_to(root).as_posix()
        dirs[:] = [
            item for item in dirs
            if item not in SKIP_DIRS
            and item not in symlink_dirs
            and not (parent_relative == ".vercel" and item == "output")
        ]
        for name in names:
            path = current_path / name
            try:
                relative_path = path.relative_to(root).as_posix()
            except ValueError:
                continue
            count += 1
            if count > MAX_FILES:
                yield None, None
                return
            # Yield symlink metadata without following the target so sensitive
            # names such as .env.local are still reported and count toward limits.
            if path.is_symlink():
                yield path, relative_path
                continue
            if not path.is_file():
                continue
            yield path, relative_path


def scan_for_secrets(root: Path) -> list[Finding]:
    findings: list[Finding] = []
    for path, relative_path in _iter_files(root):
        if path is None or relative_path is None:
            findings.append(Finding("file_count_limit", "high", ".", None, None, "Scan incomplete: maximum file count exceeded."))
            break
        if path.is_symlink():
            if _is_sensitive_name(path, relative_path) or path.name.lower() == ".vercel":
                findings.append(Finding(
                    "sensitive_file_present", "high", relative_path, None, None,
                    "Sensitive credential/config symlink present; target was not followed.",
                ))
            continue
        if _is_sensitive_name(path, relative_path):
            findings.append(Finding(
                "sensitive_file_present", "high", relative_path, None, None,
                "Sensitive credential/config file present; review outside the preflight report.",
            ))
            if relative_path.lower().replace("\\", "/").startswith(".vercel/") or path.name.lower() in {
                "id_rsa", "id_ed25519", ".netrc", "credentials.json", "auth.json"
            }:
                continue
        try:
            if path.stat().st_size > MAX_FILE_BYTES:
                findings.append(Finding("file_size_limit", "high", relative_path, None, None, "Scan incomplete for this file: size limit exceeded."))
                continue
            text = path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            findings.append(Finding("file_read_error", "high", relative_path, None, None, "Scan incomplete: file could not be read."))
            continue
        for line_number, line in enumerate(text.splitlines(), start=1):
            for rule, pattern in PATTERNS:
                for match in pattern.finditer(line):
                    candidate = match.group(1) if rule == "generic_credential_assignment" and match.lastindex else match.group(0)
                    if _placeholder(candidate):
                        continue
                    findings.append(Finding(
                        rule,
                        "critical" if rule in {"private_key", "aws_access_key", "github_token", "slack_token"} else "high",
                        relative_path,
                        line_number,
                        _fingerprint(candidate),
                        "Credential-like value detected; value redacted.",
                    ))
    return findings


def inspect_git_state(root: Path) -> tuple[bool, bool | None]:
    """Return (is_git_repository, working_tree_clean); never expose git output."""
    try:
        inside = subprocess.run(
            ["git", "-C", str(root), "rev-parse", "--is-inside-work-tree"],
            capture_output=True, text=True, timeout=5, check=False,
        )
        if inside.returncode != 0 or inside.stdout.strip() != "true":
            return False, None
        status = subprocess.run(
            ["git", "-C", str(root), "status", "--porcelain=v1", "--untracked-files=normal"],
            capture_output=True, text=True, timeout=5, check=False,
        )
        if status.returncode != 0:
            return True, None
        return True, not bool(status.stdout.strip())
    except (OSError, subprocess.TimeoutExpired):
        return False, None


def inspect_project(
    root: Path,
    mode: str = "audit",
    expected_project: str | None = None,
    authorize_push: bool = False,
    authorize_production: bool = False,
    authorize_reviewed_diff: bool = False,
) -> dict[str, Any]:
    root = root.expanduser().resolve()
    if not root.exists() or not root.is_dir():
        raise ValueError("PROJECT_PATH_NOT_FOUND")
    if mode not in {"audit", "deploy"}:
        raise ValueError("INVALID_MODE")

    manifest_path = root / "package.json"
    package_ok = False
    if manifest_path.is_file() and not manifest_path.is_symlink():
        try:
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            package_ok = isinstance(manifest, dict)
        except (OSError, json.JSONDecodeError):
            package_ok = False

    link_path = root / ".vercel" / "project.json"
    linked = False
    project_matches = expected_project is None
    if link_path.is_file() and not link_path.is_symlink():
        try:
            project_data = json.loads(link_path.read_text(encoding="utf-8"))
            project_id = project_data.get("projectId") if isinstance(project_data, dict) else None
            org_id = project_data.get("orgId") if isinstance(project_data, dict) else None
            linked = isinstance(project_id, str) and bool(project_id.strip()) and isinstance(org_id, str) and bool(org_id.strip())
            project_matches = linked and (expected_project is None or project_id == expected_project)
        except (OSError, json.JSONDecodeError):
            linked = False
            project_matches = False

    git_repository, working_tree_clean = inspect_git_state(root)
    findings = scan_for_secrets(root)
    blocking_findings = [finding for finding in findings if finding.severity in {"high", "critical"}]
    blockers: list[str] = []
    if not package_ok:
        blockers.append("PACKAGE_MANIFEST_MISSING_OR_INVALID")
    if mode == "deploy" and not linked:
        blockers.append("VERCEL_PROJECT_NOT_LINKED")
    if mode == "deploy" and not project_matches:
        blockers.append("VERCEL_PROJECT_ID_MISMATCH")
    if blocking_findings:
        blockers.append("SECRET_OR_SENSITIVE_FILE_FINDINGS")
    if mode == "deploy":
        if not git_repository or working_tree_clean is None:
            blockers.append("GIT_STATE_UNAVAILABLE")
        elif not working_tree_clean and not authorize_reviewed_diff:
            blockers.append("WORKING_TREE_DIFF_NOT_REVIEWED")
    if mode == "deploy" and not authorize_push:
        blockers.append("PUSH_AUTHORIZATION_REQUIRED")
    if mode == "deploy" and not authorize_production:
        blockers.append("PRODUCTION_AUTHORIZATION_REQUIRED")

    return {
        "schema": "tamv.vercel.crown-preflight.v1",
        "mode": mode,
        "project_root": str(root),
        "package_manifest_valid": package_ok,
        "git_repository": git_repository,
        "working_tree_clean": working_tree_clean,
        "reviewed_diff_authorized": bool(authorize_reviewed_diff and git_repository and working_tree_clean is False),
        "vercel_project_linked": linked,
        "expected_project_matches": project_matches,
        "findings": [asdict(finding) for finding in findings],
        "blockers": blockers,
        "decision": "DENY" if blockers else ("ALLOW_PREFLIGHT_ONLY" if mode == "deploy" else "AUDIT_COMPLETE"),
        "deployment_performed": False,
        "push_performed": False,
        "secret_values_emitted": False,
        "note": "A passing preflight is not an authenticated production approval and does not deploy.",
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--path", type=Path, required=True)
    parser.add_argument("--mode", choices=("audit", "deploy"), default="audit")
    parser.add_argument("--expected-project")
    parser.add_argument("--authorize-push", action="store_true")
    parser.add_argument("--authorize-production", action="store_true")
    parser.add_argument("--authorize-reviewed-diff", action="store_true", help="Record operator intent that the current dirty diff was reviewed; does not authenticate the reviewer.")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args(argv)

    try:
        report = inspect_project(args.path, args.mode, args.expected_project, args.authorize_push, args.authorize_production, args.authorize_reviewed_diff)
    except ValueError as exc:
        print(json.dumps({"schema": "tamv.vercel.crown-preflight.v1", "decision": "DENY", "error_code": str(exc), "deployment_performed": False}), file=sys.stderr)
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
    return 0 if report["decision"] != "DENY" else 1


if __name__ == "__main__":
    raise SystemExit(main())
