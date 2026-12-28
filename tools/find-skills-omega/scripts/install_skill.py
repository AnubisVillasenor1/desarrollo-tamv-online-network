#!/usr/bin/env python3
"""CROWN-gated local skill install/update; no remote fetch or package execution."""

from __future__ import annotations

import argparse
import hashlib
import hmac
import json
import os
import re
import shutil
import stat
import sys
import tempfile
import uuid
from datetime import datetime, timezone, timedelta
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR))
from audit_skill import SKIP_DIRS, audit_skill

APPROVAL_SCHEMA = "tamv.crown.skill-approval.v1"
DESTINATION_PREFIXES = (".agents/skills/", ".claude/skills/")
NONCE_PATTERN = re.compile(r"^[A-Za-z0-9_-]{16,128}$")


def canonical_json(value: dict) -> bytes:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def approval_signature(payload: dict, secret: str) -> str:
    unsigned = {key: value for key, value in payload.items() if key != "signature"}
    return hmac.new(secret.encode("utf-8"), canonical_json(unsigned), hashlib.sha256).hexdigest()


def validate_target(repo_root: Path, target_path: str) -> tuple[Path, str]:
    if not target_path or target_path.startswith(("/", "\\")) or "\x00" in target_path:
        raise ValueError("TARGET_PATH_INVALID")
    normalized = target_path.replace("\\", "/")
    if any(part in {"", ".", ".."} for part in normalized.split("/")):
        raise ValueError("TARGET_PATH_TRAVERSAL")
    if not any(normalized.startswith(prefix) for prefix in DESTINATION_PREFIXES):
        raise ValueError("TARGET_PATH_OUTSIDE_SKILL_DIRECTORIES")
    root = repo_root.resolve(strict=True)
    target = root.joinpath(*normalized.split("/"))
    parent = target.parent
    relative_parent = parent.relative_to(root)
    current = root
    for part in relative_parent.parts:
        current = current / part
        if current.is_symlink():
            raise ValueError("TARGET_PARENT_SYMLINK")
    if target.is_symlink():
        raise ValueError("TARGET_IS_SYMLINK")
    if target.exists() and not target.is_dir():
        raise ValueError("TARGET_NOT_DIRECTORY")
    return target, normalized


def verify_approval(
    approval_path: Path,
    secret: str,
    action: str,
    target_path: str,
    inventory_sha256: str,
    now: datetime | None = None,
) -> dict:
    if len(secret) < 32:
        raise ValueError("CROWN_APPROVAL_SECRET_TOO_SHORT")
    try:
        payload = json.loads(approval_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ValueError("APPROVAL_FILE_INVALID") from exc
    if not isinstance(payload, dict) or payload.get("schema") != APPROVAL_SCHEMA:
        raise ValueError("APPROVAL_SCHEMA_INVALID")
    required = {"schema", "action", "targetPath", "sourceInventorySha256", "approvedBy", "expiresAt", "nonce", "signature"}
    if not required.issubset(payload) or any(not isinstance(payload.get(key), str) or not payload[key] for key in required):
        raise ValueError("APPROVAL_FIELDS_INVALID")
    if payload["action"] != action or payload["targetPath"] != target_path or payload["sourceInventorySha256"] != inventory_sha256:
        raise ValueError("APPROVAL_SCOPE_MISMATCH")
    if not re.fullmatch(r"[a-f0-9]{64}", payload["sourceInventorySha256"]):
        raise ValueError("APPROVAL_DIGEST_INVALID")
    if not NONCE_PATTERN.fullmatch(payload["nonce"]):
        raise ValueError("APPROVAL_NONCE_INVALID")
    try:
        expires = datetime.fromisoformat(payload["expiresAt"].replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValueError("APPROVAL_EXPIRY_INVALID") from exc
    if expires.tzinfo is None:
        raise ValueError("APPROVAL_EXPIRY_MUST_HAVE_TIMEZONE")
    current = now or datetime.now(timezone.utc)
    if expires <= current:
        raise ValueError("APPROVAL_EXPIRED")
    if expires > current + timedelta(hours=24):
        raise ValueError("APPROVAL_EXPIRY_EXCEEDS_POLICY")
    expected = approval_signature(payload, secret)
    if not hmac.compare_digest(expected, payload["signature"]):
        raise ValueError("APPROVAL_SIGNATURE_INVALID")
    return payload


def _validate_install_artifacts(source: Path) -> None:
    """Refuse packages whose declared runtime entrypoints are omitted by the audited copy."""
    manifest_path = source / "package.json"
    if not manifest_path.is_file():
        return
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ValueError("PACKAGE_JSON_INVALID") from exc
    if not isinstance(manifest, dict):
        raise ValueError("PACKAGE_JSON_INVALID")

    dependencies = manifest.get("dependencies")
    if isinstance(dependencies, dict) and dependencies:
        raise ValueError("INSTALL_RUNTIME_DEPENDENCIES_NOT_BUNDLED")

    entrypoints: list[str] = []
    for key in ("main", "module", "types", "typings"):
        value = manifest.get(key)
        if isinstance(value, str) and value.strip():
            entrypoints.append(value.strip())
    bin_value = manifest.get("bin")
    if isinstance(bin_value, str):
        entrypoints.append(bin_value)
    elif isinstance(bin_value, dict):
        entrypoints.extend(value for value in bin_value.values() if isinstance(value, str))
    def collect_exports(value: object) -> None:
        if isinstance(value, str):
            entrypoints.append(value)
        elif isinstance(value, dict):
            for child in value.values():
                collect_exports(child)
        elif isinstance(value, list):
            for child in value:
                collect_exports(child)
    collect_exports(manifest.get("exports"))

    source_root = source.resolve(strict=True)
    for entrypoint in entrypoints:
        if not entrypoint or entrypoint.startswith(("#", "http:", "https:", "node:")):
            continue
        normalized = entrypoint.removeprefix("./")
        candidate = (source_root / normalized).resolve(strict=False)
        try:
            candidate.relative_to(source_root)
        except ValueError as exc:
            raise ValueError("INSTALL_ENTRYPOINT_OUTSIDE_SOURCE") from exc
        first_part = Path(normalized).parts[0] if Path(normalized).parts else ""
        if first_part in SKIP_DIRS or not candidate.is_file():
            raise ValueError("INSTALL_REQUIRED_ARTIFACT_MISSING_OR_EXCLUDED")


def _copy_audited_tree(source: Path, stage: Path, file_records: list[dict]) -> None:
    stage.mkdir(mode=0o700)
    for record in file_records:
        relative = Path(record["path"])
        if relative.is_absolute() or ".." in relative.parts:
            raise ValueError("AUDIT_INVENTORY_PATH_INVALID")
        original = source / relative
        if original.is_symlink() or not original.is_file():
            raise ValueError("SOURCE_CHANGED_AFTER_AUDIT")
        raw = original.read_bytes()
        if hashlib.sha256(raw).hexdigest() != record["sha256"] or len(raw) != record["sizeBytes"]:
            raise ValueError("SOURCE_CHANGED_AFTER_AUDIT")
        destination = stage / relative
        destination.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        destination.write_bytes(raw)
        mode = stat.S_IMODE(original.stat().st_mode) & 0o755
        destination.chmod(mode & ~0o022)


def execute_install(
    source_path: Path,
    repo_root: Path,
    target_path: str,
    approval_path: Path,
    secret: str,
    now: datetime | None = None,
) -> dict:
    if source_path.is_symlink():
        raise ValueError("SOURCE_ROOT_MUST_NOT_BE_SYMLINK")
    source = source_path.resolve(strict=True)
    if not source.is_dir():
        raise ValueError("SOURCE_NOT_DIRECTORY")
    target, normalized_target = validate_target(repo_root, target_path)
    initial = audit_skill(source)
    if initial["status"] == "BLOCKED" or initial["summary"]["maximumRisk"] in {"HIGH", "CRITICAL"}:
        raise ValueError("SOURCE_AUDIT_BLOCKED")
    _validate_install_artifacts(source)
    action = "update" if target.exists() else "install"
    approval = verify_approval(approval_path, secret, action, normalized_target, initial["summary"]["inventorySha256"], now)

    target.parent.mkdir(parents=True, exist_ok=True)
    if target.parent.is_symlink():
        raise ValueError("TARGET_PARENT_SYMLINK")
    stage = Path(tempfile.mkdtemp(prefix=".crown-skill-stage-", dir=target.parent))
    stage.rmdir()
    backup = target.parent / (".crown-skill-backup-" + uuid.uuid4().hex)
    moved_existing = False
    backup_cleanup_pending = False
    try:
        _copy_audited_tree(source, stage, initial["files"])
        staged_audit = audit_skill(stage)
        if staged_audit["summary"]["inventorySha256"] != initial["summary"]["inventorySha256"]:
            raise ValueError("STAGED_INVENTORY_MISMATCH")
        if staged_audit["status"] == "BLOCKED":
            raise ValueError("STAGED_AUDIT_BLOCKED")

        # Re-resolve every parent and re-check the install/update state after
        # staging. A concurrent target change invalidates the signed action.
        target, normalized_target = validate_target(repo_root, normalized_target)
        current_action = "update" if target.exists() else "install"
        if current_action != action:
            raise ValueError("TARGET_STATE_CHANGED_AFTER_APPROVAL")

        if target.exists():
            os.replace(target, backup)
            moved_existing = True
        try:
            os.replace(stage, target)
        except OSError:
            if moved_existing and backup.exists():
                os.replace(backup, target)
                moved_existing = False
            raise
        if moved_existing:
            try:
                shutil.rmtree(backup)
                moved_existing = False
            except OSError:
                # The new target is already installed; report the orphaned backup
                # instead of misreporting the successful replacement as failed.
                backup_cleanup_pending = True
        return {
            "schema": "tamv.find-skills.install-result.v1",
            "status": "INSTALLED" if action == "install" else "UPDATED",
            "action": action,
            "targetPath": normalized_target,
            "sourceInventorySha256": initial["summary"]["inventorySha256"],
            "approvalId": approval["nonce"],
            "approvedBy": approval["approvedBy"],
            "installedFiles": len(initial["files"]),
            "backupCleanupPending": backup_cleanup_pending,
            "candidateCodeExecuted": False,
        }
    finally:
        if stage.exists():
            shutil.rmtree(stage, ignore_errors=True)
        if moved_existing and backup.exists() and not target.exists():
            os.replace(backup, target)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, required=True)
    parser.add_argument("--repo-root", type=Path, required=True)
    parser.add_argument("--target", required=True)
    parser.add_argument("--approval", type=Path, required=True)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--plan", action="store_true")
    mode.add_argument("--execute", action="store_true")
    args = parser.parse_args(argv)

    try:
        source = args.source.expanduser().resolve(strict=True)
        target, normalized_target = validate_target(args.repo_root, args.target)
        audit = audit_skill(source)
        action = "update" if target.exists() else "install"
        result = {
            "schema": "tamv.find-skills.install-plan.v1",
            "action": action,
            "targetPath": normalized_target,
            "sourceInventorySha256": audit["summary"]["inventorySha256"],
            "auditStatus": audit["status"],
            "maximumRisk": audit["summary"]["maximumRisk"],
            "findingsBySeverity": audit["summary"]["findingsBySeverity"],
            "candidateCodeExecuted": False,
            "installationPerformed": False,
        }
        if args.plan:
            print(json.dumps(result, indent=2, ensure_ascii=False))
            return 0 if audit["status"] != "BLOCKED" else 1
        secret = os.environ.get("TAMV_CROWN_SKILL_APPROVAL_SECRET", "")
        final = execute_install(args.source, args.repo_root, args.target, args.approval, secret)
        print(json.dumps(final, indent=2, ensure_ascii=False))
        return 0
    except (ValueError, OSError) as exc:
        print(json.dumps({
            "schema": "tamv.find-skills.install-result.v1",
            "status": "DENIED",
            "errorCode": str(exc),
            "installationPerformed": False,
            "candidateCodeExecuted": False,
        }, ensure_ascii=False), file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
