"""Static scan for untrusted proposal files. Never executes, signs, or publishes them."""
from __future__ import annotations
import argparse, hashlib, json, os, re, sys
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit
from tamv_bridge import _read_regular_file, scan_text, write_json_atomic

ALLOWED_EXTENSIONS = {".md", ".json"}
MAX_FILE_BYTES = 512 * 1024
MAX_TOTAL_BYTES = 4 * 1024 * 1024
MAX_FILES = 100
MAX_JSON_DEPTH = 64
URL_RE = re.compile(r"""https?://[^\s)\]}>\"']+""", re.I)

def _json_depth_exceeds(value: str, limit: int = MAX_JSON_DEPTH) -> bool:
    depth = 0
    in_string = False
    escaped = False
    for char in value:
        if in_string:
            if escaped:
                escaped = False
            elif char == "\\\\":
                escaped = True
            elif char == '"':
                in_string = False
            continue
        if char == '"':
            in_string = True
        elif char in "[{":
            depth += 1
            if depth > limit:
                return True
        elif char in "]}":
            depth -= 1
            if depth < 0:
                return False
    return False

def scan_payload_files(files: list[dict[str, str]], allowed_domains: set[str] | None = None) -> dict[str, Any]:
    findings: list[dict[str, Any]] = []
    inventory: list[dict[str, Any]] = []
    total = 0
    seen: set[str] = set()
    domains = {d.lower().strip(".") for d in (allowed_domains or set())}
    if len(files) > MAX_FILES:
        return {"schema": "tamv.pqc.proposal-scan.v1", "status": "BLOCKED", "findings": [{"rule": "FILE_COUNT_LIMIT", "severity": "CRITICAL"}], "files": []}
    for item in files:
        name, content = item.get("name"), item.get("content")
        if not isinstance(name, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,127}", name) or name in seen:
            findings.append({"rule": "FILENAME_INVALID_OR_DUPLICATE", "severity": "HIGH"})
            continue
        seen.add(name)
        suffix = Path(name).suffix.lower()
        if suffix not in ALLOWED_EXTENSIONS:
            findings.append({"rule": "FILE_TYPE_NOT_ALLOWED", "severity": "HIGH", "file": name})
            continue
        if not isinstance(content, str):
            findings.append({"rule": "CONTENT_NOT_TEXT", "severity": "HIGH", "file": name})
            continue
        raw = content.encode("utf-8")
        total += len(raw)
        if len(raw) > MAX_FILE_BYTES:
            findings.append({"rule": "FILE_SIZE_LIMIT", "severity": "HIGH", "file": name})
            continue
        if total > MAX_TOTAL_BYTES:
            findings.append({"rule": "TOTAL_SIZE_LIMIT", "severity": "CRITICAL"})
            break
        if "\x00" in content:
            findings.append({"rule": "BINARY_CONTENT", "severity": "HIGH", "file": name})
            continue
        for rule in scan_text(content):
            severity = "CRITICAL" if rule in {"PRIVATE_KEY_MARKER", "AWS_ACCESS_KEY", "GITHUB_TOKEN", "SLACK_TOKEN", "REMOTE_SHELL_PIPE"} else "HIGH"
            findings.append({"rule": rule, "severity": severity, "file": name})
        if suffix == ".json":
            if _json_depth_exceeds(content):
                findings.append({"rule": "JSON_DEPTH_LIMIT", "severity": "HIGH", "file": name})
            else:
                try:
                    json.loads(content)
                except (ValueError, RecursionError):
                    findings.append({"rule": "INVALID_JSON", "severity": "HIGH", "file": name})
        for match in URL_RE.finditer(content):
            try:
                hostname = (urlsplit(match.group(0)).hostname or "").lower().rstrip(".")
            except ValueError:
                hostname = ""
            if not hostname or hostname not in domains:
                findings.append({"rule": "EXTERNAL_URL_REQUIRES_REVIEW", "severity": "MODERATE", "file": name, "host": hostname or "invalid"})
        inventory.append({"name": name, "sizeBytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()})
    inventory.sort(key=lambda row: row["name"])
    findings.sort(key=lambda row: (row["severity"], row.get("file", ""), row["rule"]))
    rank = {"LOW": 0, "MODERATE": 1, "HIGH": 2, "CRITICAL": 3}
    maximum = max((item["severity"] for item in findings), key=lambda value: rank[value], default="LOW")
    status = "BLOCKED" if maximum in {"HIGH", "CRITICAL"} else ("REVIEW_REQUIRED" if maximum == "MODERATE" else "STATIC_CHECKS_PASSED")
    stable = json.dumps(inventory, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    return {
        "schema": "tamv.pqc.proposal-scan.v1",
        "status": status,
        "executedCandidateCode": False,
        "submittedOrPublished": False,
        "limitations": ["heuristic_patterns", "not_a_security_guarantee", "human_review_required_before_merge"],
        "summary": {
            "filesScanned": len(inventory),
            "bytesScanned": sum(row["sizeBytes"] for row in inventory),
            "maximumRisk": maximum,
            "inventorySha256": hashlib.sha256(stable).hexdigest(),
        },
        "files": inventory,
        "findings": findings,
    }

def scan_directory(root: Path, allowed_domains: set[str] | None = None) -> dict[str, Any]:
    if root.is_symlink():
        raise PermissionError("PROPOSAL_ROOT_SYMLINK")
    directory = root.expanduser().resolve(strict=True)
    if not directory.is_dir():
        raise ValueError("PROPOSAL_ROOT_NOT_DIRECTORY")
    records: list[dict[str, str]] = []
    file_count, total = 0, 0
    def fail_on_walk_error(error: OSError) -> None:
        raise error

    for current, dirs, filenames in os.walk(directory, topdown=True, followlinks=False, onerror=fail_on_walk_error):
        base = Path(current)
        for child in list(dirs):
            if (base / child).is_symlink():
                dirs.remove(child)
                records.append({"name": child + ".symlink", "content": "SYMLINK_BLOCKED"})
        for filename in filenames:
            path = base / filename
            if path.is_symlink():
                records.append({"name": filename + ".symlink", "content": "SYMLINK_BLOCKED"})
                continue
            if path.suffix.lower() not in ALLOWED_EXTENSIONS:
                records.append({"name": filename + ".unsupported", "content": "UNSUPPORTED_FILE_TYPE"})
                continue
            file_count += 1
            if file_count > MAX_FILES:
                raise ValueError("PROPOSAL_FILE_COUNT_LIMIT")
            try:
                raw = _read_regular_file(path)
                if len(raw) > MAX_FILE_BYTES:
                    records.append({"name": filename + ".oversize", "content": "FILE_SIZE_OR_TYPE_BLOCKED"})
                    continue
            except ValueError as exc:
                reason = "FILE_SIZE_OR_TYPE_BLOCKED" if str(exc) == "FILE_SIZE_LIMIT" else "FILE_READ_FAILED"
                records.append({"name": filename + ".unreadable", "content": reason})
                continue
            except OSError:
                records.append({"name": filename + ".unreadable", "content": "FILE_READ_FAILED"})
                continue
            total += len(raw)
            if total > MAX_TOTAL_BYTES:
                raise ValueError("PROPOSAL_TOTAL_SIZE_LIMIT")
            try:
                content = raw.decode("utf-8", errors="strict")
            except UnicodeDecodeError:
                content = "\x00"
            safe_name = path.relative_to(directory).as_posix().replace("/", "__")
            records.append({"name": safe_name, "content": content})
    return scan_payload_files(records, allowed_domains)

def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--allow-domain", action="append", default=[])
    parser.add_argument("--json", type=Path, dest="json_path")
    args = parser.parse_args(argv)
    try:
        report = scan_directory(args.directory, set(args.allow_domain))
    except (ValueError, PermissionError, OSError) as exc:
        print(json.dumps({"schema": "tamv.pqc.proposal-scan.v1", "status": "BLOCKED", "errorCode": str(exc)}, ensure_ascii=False), file=sys.stderr)
        return 2
    if args.json_path:
        try:
            write_json_atomic(args.json_path, report)
        except (OSError, ValueError) as exc:
            print(json.dumps({"schema": "tamv.pqc.proposal-scan.v1", "status": "BLOCKED", "errorCode": str(exc)}, ensure_ascii=False), file=sys.stderr)
            return 2
    else:
        print(json.dumps(report, indent=2, ensure_ascii=False) + "\n", end="")
    return 1 if report["status"] == "BLOCKED" else 0

if __name__ == "__main__":
    raise SystemExit(main())
