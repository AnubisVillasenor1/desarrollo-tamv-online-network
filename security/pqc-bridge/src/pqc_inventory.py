"""Regex-based candidate inventory for classical/PQC crypto migration review; not coverage proof."""
from __future__ import annotations
import argparse, hashlib, json, os, re, sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

MAX_FILES = 100_000
MAX_FILE_BYTES = 2 * 1024 * 1024
SOURCE_EXTENSIONS = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".py", ".rs", ".go", ".java", ".cs", ".c", ".h", ".cpp", ".hpp", ".sql", ".yaml", ".yml", ".json", ".toml", ".sh"}
SKIP_DIRS = {".git", "node_modules", ".next", ".turbo", "dist", "build", "coverage", ".venv", "venv", "__pycache__", ".pytest_cache", ".pnpm-store"}
RULES = (
    ("CLASSICAL_RSA", "HIGH", re.compile(r"\bRSA(?:[-_ ]?(?:2048|3072|4096))?\b|rsa-pss|rsassa", re.I)),
    ("CLASSICAL_ECDSA", "HIGH", re.compile(r"\bECDSA\b|secp(?:256r1|384r1)|prime256v1", re.I)),
    ("CLASSICAL_ECDH_X25519", "HIGH", re.compile(r"\bX25519\b|\bECDH\b|diffieHellman\s*\(", re.I)),
    ("CLASSICAL_ED25519", "HIGH", re.compile(r"\bEd25519\b|ed25519", re.I)),
    ("LEGACY_SHA1", "HIGH", re.compile(r"\bSHA[-_]?1\b|sha1\s*\(", re.I)),
    ("CLASSIC_DH", "HIGH", re.compile(r"\b(?:DH|DHE|ECDHE)\b", re.I)),
    ("PQC_ML_KEM", "INFO", re.compile(r"\bML[-_ ]?KEM(?:[-_ ]?(?:512|768|1024))?\b|MLKEM", re.I)),
    ("PQC_ML_DSA", "INFO", re.compile(r"\bML[-_ ]?DSA(?:[-_ ]?(?:44|65|87))?\b|MLDSA", re.I)),
    ("PQC_SLH_DSA", "INFO", re.compile(r"\bSLH[-_ ]?DSA\b|SPHINCS\+", re.I)),
    ("STATEFUL_HASH_SIGNATURE", "MODERATE", re.compile(r"\b(?:XMSS|LMS|HSS)\b", re.I)),
    ("LIBOQS_REFERENCE", "MODERATE", re.compile(r"\bliboqs\b|open-quantum-safe", re.I)),
)

def inventory(root: Path) -> dict[str, Any]:
    if root.is_symlink():
        raise PermissionError("INVENTORY_ROOT_SYMLINK")
    root = root.expanduser().resolve(strict=True)
    if not root.is_dir():
        raise ValueError("INVENTORY_ROOT_NOT_DIRECTORY")
    findings, visited, scanned, skipped_large, total_bytes = [], 0, 0, 0, 0
    for current, dirs, filenames in os.walk(root, topdown=True, followlinks=False):
        base = Path(current)
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS and not (base / d).is_symlink()]
        for filename in filenames:
            path = base / filename
            if path.is_symlink() or path.suffix.lower() not in SOURCE_EXTENSIONS:
                continue
            visited += 1
            if visited > MAX_FILES:
                raise ValueError("INVENTORY_FILE_COUNT_LIMIT")
            try:
                if path.stat(follow_symlinks=False).st_size > MAX_FILE_BYTES:
                    skipped_large += 1
                    continue
                raw = path.read_bytes()
                text = raw.decode("utf-8", errors="strict")
            except (OSError, UnicodeDecodeError):
                continue
            scanned += 1
            total_bytes += len(raw)
            rel = path.relative_to(root).as_posix()
            for line_number, line in enumerate(text.splitlines(), 1):
                for rule, severity, pattern in RULES:
                    if pattern.search(line):
                        findings.append({"rule": rule, "severity": severity, "path": rel, "line": line_number})
    findings.sort(key=lambda row: (row["path"], row["line"], row["rule"]))
    summary = {
        "filesVisited": visited, "filesScanned": scanned, "filesSkippedOversize": skipped_large,
        "bytesScanned": total_bytes, "findings": len(findings),
        "byRule": {rule: sum(1 for item in findings if item["rule"] == rule) for rule, _, _ in RULES},
    }
    stable = json.dumps({"summary": summary, "findings": findings}, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    return {
        "schema": "tamv.pqc.crypto-inventory.v1",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "root": str(root),
        "status": "CANDIDATE_INVENTORY_REQUIRES_REVIEW",
        "coverageLimitations": ["regex-based candidate discovery", "does not resolve runtime provider configuration", "may include documentation strings", "absence of findings is not proof of absence of classical cryptography"],
        "summary": summary,
        "inventorySha256": hashlib.sha256(stable).hexdigest(),
        "findings": findings,
    }

def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[3])
    parser.add_argument("--output", type=Path)
    args = parser.parse_args(argv)
    try:
        report = inventory(args.root)
    except (OSError, ValueError, PermissionError) as exc:
        print(json.dumps({"schema": "tamv.pqc.crypto-inventory.v1", "status": "BLOCKED", "errorCode": str(exc)}), file=sys.stderr)
        return 2
    encoded = json.dumps(report, indent=2, ensure_ascii=False) + "\n"
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(encoded, encoding="utf-8")
    else:
        print(encoded, end="")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
