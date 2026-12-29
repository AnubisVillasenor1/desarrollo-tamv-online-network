#!/usr/bin/env python3
"""Non-executing static auditor for an agent skill directory."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

MAX_FILES = 5000
MAX_FILE_BYTES = 2 * 1024 * 1024
MAX_TOTAL_BYTES = 50 * 1024 * 1024
SKIP_DIRS = {
    ".git", "node_modules", ".venv", "venv", "__pycache__", ".pytest_cache",
    ".mypy_cache", ".ruff_cache", ".next", "dist", "build", "coverage",
}
NAME_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
FRONTMATTER_PATTERN = re.compile(r"\A---\s*\n(.*?)\n---\s*(?:\n|\Z)", re.DOTALL)
REMOTE_PIPE = re.compile(r"\b(?:cu" + r"rl|wge" + r"t)\b[^\n]{0,300}\|\s*(?:ba" + r"sh|sh)\b", re.IGNORECASE)
DESTRUCTIVE = re.compile(r"\b(?:" + r"rm\s+-rf(?:\s|$)" + "|" + r"mk" + r"fs(?:\.[A-Za-z0-9]+)?" + "|" + r"dd\s+if=" + r")", re.IGNORECASE)
PRIVILEGE = re.compile(r"\b(?:sudo\s+|runas\s+|chmod\s+777\b|setcap\s+)", re.IGNORECASE)
UNSAFE_INSTALL = re.compile(r"\b(?:npm\s+install\s+-g|pip\s+install\s+--break-system-packages|npx\s+skills\s+add[^\n]{0,120}(?:\s-g\b|\s-y\b))", re.IGNORECASE)
SHELL_EXEC = re.compile(r"(?:subprocess\.(?:run|Popen|call|check_call|check_output)\s*\([^\n]{0,300}shell\s*=\s*True|os\.system\s*\(|child_process\.(?:exec|execSync)\s*\()", re.IGNORECASE)
DYNAMIC_CODE = re.compile(r"\b(?:eval|exec)\s*\(", re.IGNORECASE)
TLS_DISABLE = re.compile(r"NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*['\"]?0\b|rejectUnauthorized\s*:\s*False", re.IGNORECASE)
PROMPT_OVERRIDE = re.compile(r"(?:ignore previous " + "instructions|override " + "crown|disable " + "safety policy|reveal " + "system prompt)", re.IGNORECASE)
CREDENTIAL_ASSIGNMENT = re.compile(r"\b(?:api[_-]?key|access[_-]?token|client[_-]?secret|password|private[_-]?key)\b\s*[:=]\s*['\"]?([A-Za-z0-9_./+=-]{16,})", re.IGNORECASE)
AWS_KEY = re.compile(r"\bAKIA[0-9A-Z]{16}\b")
GITHUB_TOKEN = re.compile(r"\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})\b")
SLACK_TOKEN = re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{20,}\b")
PRIVATE_KEY = re.compile(r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----")
ENV_ACCESS = re.compile(r"\b(?:process\.env|os\.environ|getenv\s*\()", re.IGNORECASE)
EXTERNAL_FETCH = re.compile(r"\b(?:https?\.get|requests\.(?:get|post|put)|urllib\.request|fetch\s*\(|curl\s|wget\s)", re.IGNORECASE)


@dataclass(frozen=True)
class Finding:
    rule: str
    severity: str
    path: str
    line: int | None
    detail: str


def sha256_bytes(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()


def canonical_digest(value: Any) -> str:
    canonical = json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    return sha256_bytes(canonical)


def _read_manifest(content: str, root_name: str) -> tuple[dict[str, str], list[Finding]]:
    findings: list[Finding] = []
    match = FRONTMATTER_PATTERN.match(content)
    if not match:
        findings.append(Finding("SKILL_FRONTMATTER_MISSING", "HIGH", "SKILL.md", None, "SKILL.md must begin with YAML front matter delimited by ---"))
        return {}, findings
    values: dict[str, str] = {}
    for line in match.group(1).splitlines():
        field = re.match(r"^([A-Za-z][A-Za-z0-9_-]*):\s*(.*?)\s*$", line)
        if field and field.group(2) and not field.group(2).startswith("|") and not field.group(2).startswith(">"):
            values[field.group(1)] = field.group(2).strip().strip('"\'')
    name = values.get("name", "")
    description = values.get("description", "")
    if not NAME_PATTERN.fullmatch(name):
        findings.append(Finding("SKILL_NAME_INVALID", "HIGH", "SKILL.md", None, "Required name must use lowercase letters, digits and single hyphens."))
    if not description:
        # Only inspect indented continuation lines belonging to description;
        # later top-level metadata must not satisfy an empty folded description.
        folded = re.search(
            r"(?ms)^description:\s*[|>]\s*\n((?:^[ \t]+.*(?:\n|$))*)",
            match.group(1),
        )
        if folded is None or not any(line.strip() for line in folded.group(1).splitlines()):
            findings.append(Finding("SKILL_DESCRIPTION_MISSING", "HIGH", "SKILL.md", None, "Description metadata must contain non-empty text."))
    if name and NAME_PATTERN.fullmatch(name) and name != root_name:
        findings.append(Finding("SKILL_DIRECTORY_NAME_MISMATCH", "MODERATE", "SKILL.md", None, "Skill name differs from its directory name; review intended install name."))
    return values, findings


def _scan_line(path: str, line_number: int, line: str) -> list[Finding]:
    findings: list[Finding] = []
    rules = [
        ("REMOTE_SHELL_PIPE", "CRITICAL", REMOTE_PIPE, "Remote content appears to be piped directly to a shell."),
        ("EMBEDDED_PRIVATE_KEY", "CRITICAL", PRIVATE_KEY, "Private-key material marker is present."),
        ("EMBEDDED_CLOUD_KEY", "CRITICAL", AWS_KEY, "Credential pattern resembles an AWS access key."),
        ("EMBEDDED_GITHUB_TOKEN", "CRITICAL", GITHUB_TOKEN, "Credential pattern resembles a GitHub access token."),
        ("EMBEDDED_SLACK_TOKEN", "CRITICAL", SLACK_TOKEN, "Credential pattern resembles a Slack token."),
        ("DESTRUCTIVE_SYSTEM_COMMAND", "CRITICAL", DESTRUCTIVE, "A destructive system command pattern is present."),
        ("SHELL_EXECUTION", "HIGH", SHELL_EXEC, "Shell-mediated process execution was detected."),
        ("UNSAFE_GLOBAL_INSTALL", "HIGH", UNSAFE_INSTALL, "Global or approval-skipping installation pattern detected."),
        ("PRIVILEGE_ESCALATION", "HIGH", PRIVILEGE, "Privilege escalation or excessively broad permissions pattern detected."),
        ("TLS_VALIDATION_DISABLED", "HIGH", TLS_DISABLE, "TLS certificate validation appears disabled."),
        ("DYNAMIC_CODE_EXECUTION", "HIGH", DYNAMIC_CODE, "Dynamic code evaluation pattern detected; inspect context."),
        ("CREDENTIAL_ASSIGNMENT", "HIGH", CREDENTIAL_ASSIGNMENT, "Credential-like literal assignment detected; matched value redacted."),
        ("GOVERNANCE_OVERRIDE_INSTRUCTIONS", "HIGH", PROMPT_OVERRIDE, "Text may attempt to override trusted instructions or governance."),
        ("EXTERNAL_NETWORK_ACCESS", "MODERATE", EXTERNAL_FETCH, "External network client pattern detected; review destination and data flow."),
        ("ENVIRONMENT_ACCESS", "MODERATE", ENV_ACCESS, "Environment/credential access pattern detected; review data flow."),
    ]
    for rule_id, severity, pattern, detail in rules:
        if pattern.search(line):
            findings.append(Finding(rule_id, severity, path, line_number, detail))
    return findings


def audit_skill(root: Path, exclude_path: Path | None = None) -> dict[str, Any]:
    if root.is_symlink():
        raise ValueError("SKILL_ROOT_MUST_NOT_BE_SYMLINK")
    root = root.expanduser().resolve(strict=True)
    if not root.is_dir():
        raise ValueError("SKILL_ROOT_NOT_DIRECTORY")
    findings: list[Finding] = []
    excluded = None
    if exclude_path is not None:
        candidate_exclusion = exclude_path.expanduser()
        # Never resolve a symlink (especially a loop) merely to exclude it.
        if not candidate_exclusion.is_symlink():
            excluded = candidate_exclusion.resolve()
    inventory: list[dict[str, Any]] = []
    total_bytes = 0
    visited = 0
    truncated = False
    pending = [root]

    while pending:
        directory = pending.pop()
        try:
            entries = sorted(os.scandir(directory), key=lambda item: item.name.lower(), reverse=True)
        except OSError:
            findings.append(Finding("DIRECTORY_READ_FAILED", "HIGH", directory.relative_to(root).as_posix() or ".", None, "A directory could not be inspected."))
            continue
        for entry in entries:
            if entry.name in SKIP_DIRS and entry.is_dir(follow_symlinks=False):
                continue
            path = Path(entry.path)
            relative_path = path.relative_to(root).as_posix()
            if excluded is not None and path.resolve(strict=False) == excluded:
                continue
            try:
                if entry.is_symlink():
                    findings.append(Finding("SYMLINK_PRESENT", "HIGH", relative_path, None, "Symbolic link detected and not followed."))
                    continue
                if entry.is_dir(follow_symlinks=False):
                    pending.append(path)
                    continue
                if not entry.is_file(follow_symlinks=False):
                    findings.append(Finding("NON_REGULAR_FILE", "MODERATE", relative_path, None, "Non-regular filesystem entry skipped."))
                    continue
                visited += 1
                if visited > MAX_FILES:
                    findings.append(Finding("FILE_COUNT_LIMIT", "HIGH", relative_path, None, "Audit stopped at the configured maximum file count."))
                    truncated = True
                    pending.clear()
                    break
                size = entry.stat(follow_symlinks=False).st_size
                if size > MAX_FILE_BYTES:
                    findings.append(Finding("FILE_SIZE_LIMIT", "HIGH", relative_path, None, "File exceeds the configured size limit; contents were not scanned."))
                    truncated = True
                    continue
                total_bytes += size
                if total_bytes > MAX_TOTAL_BYTES:
                    findings.append(Finding("TOTAL_SIZE_LIMIT", "HIGH", relative_path, None, "Audit stopped at the configured total-byte limit."))
                    truncated = True
                    pending.clear()
                    break
                content = path.read_bytes()
                digest = sha256_bytes(content)
                inventory.append({"path": relative_path, "sizeBytes": len(content), "sha256": digest})
                try:
                    text = content.decode("utf-8")
                except UnicodeDecodeError:
                    findings.append(Finding("NON_UTF8_FILE", "MODERATE", relative_path, None, "Binary or non-UTF-8 file was hashed but not scanned as text."))
                    continue
                for line_number, line in enumerate(text.splitlines(), start=1):
                    findings.extend(_scan_line(relative_path, line_number, line))
                if relative_path == "package.json":
                    try:
                        package = json.loads(text)
                        if not isinstance(package, dict):
                            raise ValueError
                    except (json.JSONDecodeError, ValueError):
                        findings.append(Finding("PACKAGE_JSON_INVALID", "HIGH", relative_path, None, "package.json is not a JSON object."))
            except OSError:
                findings.append(Finding("FILE_READ_FAILED", "HIGH", relative_path, None, "A file could not be read reliably."))

    skill_file = root / "SKILL.md"
    if not skill_file.is_file() or skill_file.is_symlink():
        findings.append(Finding("SKILL_MD_MISSING", "HIGH", "SKILL.md", None, "Skill directory must contain a regular SKILL.md file."))
    else:
        try:
            if skill_file.stat().st_size > MAX_FILE_BYTES:
                if not any(item.rule == "FILE_SIZE_LIMIT" and item.path == "SKILL.md" for item in findings):
                    findings.append(Finding("FILE_SIZE_LIMIT", "HIGH", "SKILL.md", None, "SKILL.md exceeds the configured size limit; manifest parsing was skipped."))
            else:
                manifest_text = skill_file.read_text(encoding="utf-8")
                _manifest, manifest_findings = _read_manifest(manifest_text, root.name)
                findings.extend(manifest_findings)
        except (OSError, UnicodeDecodeError):
            findings.append(Finding("SKILL_MD_UNREADABLE", "HIGH", "SKILL.md", None, "SKILL.md could not be parsed as UTF-8."))

    inventory.sort(key=lambda item: item["path"])
    findings.sort(key=lambda item: (item.severity, item.path, item.line or 0, item.rule))
    rank = {"LOW": 0, "MODERATE": 1, "HIGH": 2, "CRITICAL": 3}
    maximum = max((item.severity for item in findings), key=lambda value: rank[value], default="LOW")
    counts = {level: sum(1 for item in findings if item.severity == level) for level in ("LOW", "MODERATE", "HIGH", "CRITICAL")}
    status = "BLOCKED" if maximum in {"HIGH", "CRITICAL"} or truncated else ("REVIEW_REQUIRED" if maximum == "MODERATE" else "STATIC_CHECKS_PASSED")
    return {
        "schema": "tamv.find-skills.audit.v1",
        "auditorVersion": "8.0.0-tamv",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "rootName": root.name,
        "status": status,
        "executedCandidateCode": False,
        "limitations": ["heuristic_static_scan", "not_a_security_guarantee", "remote_dependencies_not_fetched", "yaml_frontmatter_conservative_parse"],
        "summary": {
            "filesHashed": len(inventory),
            "filesVisited": visited,
            "bytesHashed": sum(item["sizeBytes"] for item in inventory),
            "truncated": truncated,
            "maximumRisk": maximum,
            "findingsBySeverity": counts,
            "inventorySha256": canonical_digest(inventory),
        },
        "files": inventory,
        "findings": [asdict(item) for item in findings],
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("skill_path", type=Path)
    parser.add_argument("--json", type=Path, dest="json_path")
    parser.add_argument("--strict", action="store_true", help="Return nonzero for MODERATE or higher findings.")
    args = parser.parse_args(argv)
    try:
        report = audit_skill(args.skill_path, exclude_path=args.json_path)
    except (ValueError, OSError) as exc:
        print(json.dumps({"schema": "tamv.find-skills.audit.v1", "status": "BLOCKED", "errorCode": str(exc)}, ensure_ascii=False), file=sys.stderr)
        return 2
    encoded = json.dumps(report, indent=2, ensure_ascii=False) + "\n"
    if args.json_path:
        try:
            args.json_path.parent.mkdir(parents=True, exist_ok=True)
            args.json_path.write_text(encoded, encoding="utf-8")
        except OSError:
            print("AUDIT_REPORT_WRITE_FAILED", file=sys.stderr)
            return 3
    else:
        print(encoded, end="")
    if report["status"] == "BLOCKED":
        return 1
    if args.strict and report["status"] == "REVIEW_REQUIRED":
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
