from __future__ import annotations

import argparse
import base64
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import sys
from typing import Any, Iterable, Mapping, Sequence

ALLOWED_LICENSES = frozenset({
    "CC-BY-4.0", "CC0-1.0", "Apache-2.0", "MIT",
    "BSD-3-Clause", "TAMV-SOVEREIGN-OWNED",
})
ALLOWED_FEDERATIONS = frozenset({"F1", "F2", "F3", "F4", "F5", "F6", "F7", "SHARED"})
GENESIS_HASH = "0" * 128

# High-confidence patterns only; this is hygiene, not a comprehensive secret scanner.
SECRET_PATTERNS = (
    re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----", re.IGNORECASE),
    re.compile(r"\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{30,})\b"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"\bsk-[A-Za-z0-9_-]{24,}\b"),
    re.compile(r"(?i)\bBearer\s+[A-Za-z0-9._~+/=-]{24,}"),
)

class ManifestError(ValueError):
    """The supplied corpus or manifest violates an ingestion contract."""

@dataclass(frozen=True)
class RawDocument:
    doc_id: str
    text: str
    source_uri: str
    license_spdx: str
    federation_scope: str
    consent_verified: bool
    provenance_chain: tuple[str, ...]

    @classmethod
    def from_mapping(cls, item: Mapping[str, Any]) -> "RawDocument":
        required = ("doc_id", "text", "source_uri", "license_spdx", "federation_scope", "consent_verified", "provenance_chain")
        missing = [key for key in required if key not in item]
        if missing:
            raise ManifestError("missing_fields:" + ",".join(missing))
        if not isinstance(item["provenance_chain"], (list, tuple)):
            raise ManifestError("provenance_chain_must_be_array")
        if not isinstance(item["consent_verified"], bool):
            raise ManifestError("consent_verified_must_be_boolean")
        if not all(isinstance(item[key], str) for key in ("doc_id", "text", "source_uri", "license_spdx", "federation_scope")):
            raise ManifestError("document_text_and_identifiers_must_be_strings")
        return cls(
            doc_id=item["doc_id"],
            text=item["text"],
            source_uri=item["source_uri"],
            license_spdx=item["license_spdx"],
            federation_scope=item["federation_scope"],
            consent_verified=item["consent_verified"],
            provenance_chain=tuple(str(v) for v in item["provenance_chain"]),
        )

@dataclass(frozen=True)
class CuratedRecord:
    record_id: str
    doc_id: str
    source_uri: str
    federation_scope: str
    license_spdx: str
    sha3_512: str
    char_len: int
    approx_tokens: int
    text: str
    provenance_chain: tuple[str, ...]

def sha3_512_hex(data: bytes | str) -> str:
    raw = data.encode("utf-8") if isinstance(data, str) else data
    return hashlib.sha3_512(raw).hexdigest()

def canonical_json(value: Any) -> bytes:
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False).encode("utf-8")

def normalize_text(text: str) -> str:
    if not isinstance(text, str):
        raise TypeError("document text must be a string")
    normalized = text.replace("\r\n", "\n").replace("\r", "\n")
    normalized = "\n".join(line.rstrip() for line in normalized.split("\n")).strip()
    return re.sub(r"\n{3,}", "\n\n", normalized)

def contains_secret(text: str) -> bool:
    return any(pattern.search(text) for pattern in SECRET_PATTERNS)

def curate_documents(
    docs: Iterable[RawDocument],
    min_chars: int = 80,
    max_chars: int = 120_000,
) -> tuple[list[CuratedRecord], list[dict[str, str]]]:
    if min_chars < 1 or max_chars < min_chars:
        raise ValueError("length bounds must satisfy 1 <= min_chars <= max_chars")
    seen_digests: set[str] = set()
    accepted: list[CuratedRecord] = []
    rejected: list[dict[str, str]] = []
    for doc in docs:
        if not doc.doc_id.strip():
            rejected.append({"doc_id": "<unknown>", "code": "EMPTY_DOC_ID"})
            continue
        if not doc.consent_verified:
            rejected.append({"doc_id": doc.doc_id, "code": "CONSENT_NOT_VERIFIED"})
            continue
        if doc.license_spdx not in ALLOWED_LICENSES:
            rejected.append({"doc_id": doc.doc_id, "code": "LICENSE_NOT_ALLOWED"})
            continue
        if doc.federation_scope not in ALLOWED_FEDERATIONS:
            rejected.append({"doc_id": doc.doc_id, "code": "FEDERATION_SCOPE_INVALID"})
            continue
        if not doc.source_uri.strip() or not doc.provenance_chain or any(not value.strip() for value in doc.provenance_chain):
            rejected.append({"doc_id": doc.doc_id, "code": "PROVENANCE_INCOMPLETE"})
            continue
        text = normalize_text(doc.text)
        if len(text) < min_chars or len(text) > max_chars:
            rejected.append({"doc_id": doc.doc_id, "code": "TEXT_LENGTH_OUT_OF_RANGE"})
            continue
        if contains_secret(text):
            rejected.append({"doc_id": doc.doc_id, "code": "SECRET_PATTERN_DETECTED"})
            continue
        digest = sha3_512_hex(text)
        if digest in seen_digests:
            rejected.append({"doc_id": doc.doc_id, "code": "EXACT_DUPLICATE"})
            continue
        seen_digests.add(digest)
        accepted.append(CuratedRecord(
            record_id="rec_" + digest[:24],
            doc_id=doc.doc_id,
            source_uri=doc.source_uri,
            federation_scope=doc.federation_scope,
            license_spdx=doc.license_spdx,
            sha3_512=digest,
            char_len=len(text),
            approx_tokens=max(1, len(text) // 4),
            text=text,
            provenance_chain=doc.provenance_chain,
        ))
    return accepted, rejected

def merkle_root(record_digests: Sequence[str]) -> str:
    if not record_digests:
        raise ManifestError("cannot build a Merkle root from an empty dataset")
    level: list[bytes] = []
    for digest in record_digests:
        if not re.fullmatch(r"[0-9a-f]{128}", digest):
            raise ManifestError("invalid SHA3-512 record digest")
        level.append(hashlib.sha3_512(b"\x00" + bytes.fromhex(digest)).digest())
    while len(level) > 1:
        if len(level) % 2:
            level.append(level[-1])
        level = [
            hashlib.sha3_512(b"\x01" + level[i] + level[i + 1]).digest()
            for i in range(0, len(level), 2)
        ]
    return level[0].hex()

def _ed25519_private_key(key_path: Path):
    try:
        from cryptography.hazmat.primitives import serialization
        from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
    except ImportError as exc:
        raise RuntimeError("Ed25519 signing requires the optional cryptography package; no substitute signature is generated.") from exc
    raw = key_path.read_bytes()
    try:
        key = serialization.load_pem_private_key(raw, password=None)
        if not isinstance(key, Ed25519PrivateKey):
            raise ManifestError("the supplied PEM key is not Ed25519")
        return key
    except ValueError:
        text = raw.strip()
        if re.fullmatch(rb"[0-9a-fA-F]{64}", text):
            raw = bytes.fromhex(text.decode("ascii"))
        if len(raw) != 32:
            raise ManifestError("private key must be Ed25519 PEM or a raw 32-byte seed/64-char hex seed")
        return Ed25519PrivateKey.from_private_bytes(raw)

def _manifest_payload(
    dataset_id: str, federation_scope: str, source_uri: str, license_spdx: str,
    provenance_chain: Sequence[str], record_count: int, token_estimate: int,
    dataset_digest: str, prev_hash: str, created_at_utc: str,
) -> dict[str, Any]:
    return {
        "manifest_version": "1.0.0", "dataset_id": dataset_id,
        "federation_scope": federation_scope, "source_uri": source_uri,
        "license_spdx": license_spdx, "consent_verified": True,
        "provenance_chain": list(provenance_chain), "record_count": record_count,
        "token_estimate": token_estimate, "sha3_512_digest": dataset_digest,
        "bookpi_prev_hash": prev_hash, "created_at_utc": created_at_utc,
    }

def build_bookpi_manifest(
    dataset_id: str, records: Sequence[CuratedRecord], signer_key_path: Path,
    prev_bookpi_hash: str = GENESIS_HASH, created_at_utc: str | None = None,
) -> dict[str, Any]:
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._:-]{3,199}", dataset_id):
        raise ManifestError("dataset_id must be 4-200 safe identifier characters")
    if not records:
        raise ManifestError("cannot create a dataset manifest with zero accepted records")
    if not re.fullmatch(r"[0-9a-f]{128}", prev_bookpi_hash):
        raise ManifestError("previous BookPI hash must be 128 lowercase hexadecimal characters")
    licenses = {record.license_spdx for record in records}
    scopes = {record.federation_scope for record in records}
    if len(licenses) != 1 or len(scopes) != 1:
        raise ManifestError("one manifest represents exactly one license and one federation scope; partition mixed datasets first")
    if next(iter(licenses)) not in ALLOWED_LICENSES or next(iter(scopes)) not in ALLOWED_FEDERATIONS:
        raise ManifestError("dataset license or federation scope is not allowed")
    provenance = sorted({step for record in records for step in (record.source_uri, *record.provenance_chain)})
    if not provenance:
        raise ManifestError("provenance chain is empty")
    created = created_at_utc or datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    source_uri = "urn:tamv:dataset:" + dataset_id
    dataset_digest = merkle_root([record.sha3_512 for record in records])
    payload = _manifest_payload(
        dataset_id, next(iter(scopes)), source_uri, next(iter(licenses)), provenance,
        len(records), sum(record.approx_tokens for record in records), dataset_digest,
        prev_bookpi_hash, created,
    )
    entry_hash = sha3_512_hex(b"TAMV-BOOKPI-V1\x00" + bytes.fromhex(prev_bookpi_hash) + canonical_json(payload))
    signing_bytes = canonical_json({**payload, "bookpi_entry_hash": entry_hash})
    private_key = _ed25519_private_key(signer_key_path)
    signature = private_key.sign(signing_bytes)
    from cryptography.hazmat.primitives import serialization
    public_raw = private_key.public_key().public_bytes(
        encoding=serialization.Encoding.Raw, format=serialization.PublicFormat.Raw,
    )
    manifest = {
        **payload, "bookpi_entry_hash": entry_hash,
        "ed25519_signature_b64": base64.b64encode(signature).decode("ascii"),
        "ed25519_public_key_hex": public_raw.hex(),
    }
    validate_manifest_contract(manifest)
    return manifest

def validate_manifest_contract(manifest: Mapping[str, Any]) -> None:
    required = {
        "manifest_version", "dataset_id", "federation_scope", "source_uri", "license_spdx",
        "consent_verified", "provenance_chain", "record_count", "token_estimate",
        "sha3_512_digest", "bookpi_prev_hash", "bookpi_entry_hash",
        "ed25519_signature_b64", "ed25519_public_key_hex", "created_at_utc",
    }
    if set(manifest) != required:
        raise ManifestError("manifest property set differs from canonical schema")
    if manifest["manifest_version"] != "1.0.0" or manifest["consent_verified"] is not True:
        raise ManifestError("invalid manifest version or unverified consent")
    if manifest["license_spdx"] not in ALLOWED_LICENSES or manifest["federation_scope"] not in ALLOWED_FEDERATIONS:
        raise ManifestError("invalid license or federation scope")
    if not isinstance(manifest["provenance_chain"], list) or not manifest["provenance_chain"]:
        raise ManifestError("manifest provenance_chain must be a non-empty array")
    if not isinstance(manifest["record_count"], int) or isinstance(manifest["record_count"], bool) or manifest["record_count"] < 1:
        raise ManifestError("record_count must be positive")
    if not isinstance(manifest["token_estimate"], int) or isinstance(manifest["token_estimate"], bool) or manifest["token_estimate"] < 1:
        raise ManifestError("token_estimate must be positive")
    for field in ("sha3_512_digest", "bookpi_prev_hash", "bookpi_entry_hash"):
        if not isinstance(manifest[field], str) or not re.fullmatch(r"[0-9a-f]{128}", manifest[field]):
            raise ManifestError("invalid digest field: " + field)
    if not isinstance(manifest["ed25519_public_key_hex"], str) or not re.fullmatch(r"[0-9a-f]{64}", manifest["ed25519_public_key_hex"]):
        raise ManifestError("invalid Ed25519 public key encoding")
    try:
        signature = base64.b64decode(manifest["ed25519_signature_b64"], validate=True)
    except (ValueError, TypeError) as exc:
        raise ManifestError("invalid base64 signature") from exc
    if len(signature) != 64:
        raise ManifestError("Ed25519 signatures must be exactly 64 bytes")
    if not isinstance(manifest["created_at_utc"], str) or not manifest["created_at_utc"].endswith("Z"):
        raise ManifestError("created_at_utc must be an ISO-8601 UTC timestamp ending in Z")

def verify_manifest_signature(manifest: Mapping[str, Any]) -> bool:
    validate_manifest_contract(manifest)
    payload_fields = (
        "manifest_version", "dataset_id", "federation_scope", "source_uri", "license_spdx",
        "consent_verified", "provenance_chain", "record_count", "token_estimate",
        "sha3_512_digest", "bookpi_prev_hash", "created_at_utc",
    )
    payload = {key: manifest[key] for key in payload_fields}
    expected_entry_hash = sha3_512_hex(b"TAMV-BOOKPI-V1\x00" + bytes.fromhex(manifest["bookpi_prev_hash"]) + canonical_json(payload))
    if expected_entry_hash != manifest["bookpi_entry_hash"]:
        return False
    try:
        from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
        Ed25519PublicKey.from_public_bytes(bytes.fromhex(manifest["ed25519_public_key_hex"])).verify(
            base64.b64decode(manifest["ed25519_signature_b64"], validate=True),
            canonical_json({**payload, "bookpi_entry_hash": expected_entry_hash}),
        )
        return True
    except ImportError as exc:
        raise RuntimeError("Ed25519 verification requires the optional cryptography package.") from exc
    except Exception:
        return False

def read_jsonl(path: Path) -> tuple[list[RawDocument], list[dict[str, str]]]:
    documents: list[RawDocument] = []
    rejected: list[dict[str, str]] = []
    with path.open("r", encoding="utf-8") as handle:
        for line_number, line in enumerate(handle, start=1):
            if not line.strip():
                continue
            try:
                value = json.loads(line)
                if not isinstance(value, dict):
                    raise ManifestError("each JSONL line must be an object")
                documents.append(RawDocument.from_mapping(value))
            except (json.JSONDecodeError, ManifestError, TypeError) as exc:
                rejected.append({"doc_id": f"line:{line_number}", "code": "INPUT_INVALID:" + str(exc)})
    return documents, rejected

def _write_jsonl(path: Path, values: Iterable[Mapping[str, Any]]) -> None:
    with path.open("w", encoding="utf-8", newline="\n") as handle:
        for value in values:
            handle.write(json.dumps(value, ensure_ascii=False, sort_keys=True) + "\n")

def ingest_file(
    input_path: Path, out_dir: Path, dataset_id: str, key_path: Path,
    prev_hash: str = GENESIS_HASH, min_chars: int = 80, max_chars: int = 120_000,
) -> dict[str, Any]:
    docs, input_rejections = read_jsonl(input_path)
    records, curation_rejections = curate_documents(docs, min_chars=min_chars, max_chars=max_chars)
    out_dir.mkdir(parents=True, exist_ok=True)
    rejects = input_rejections + curation_rejections
    if not records:
        _write_jsonl(out_dir / (dataset_id + ".rejected.jsonl"), rejects)
        raise ManifestError("no eligible records remain; only the rejection report was written")
    manifest = build_bookpi_manifest(dataset_id, records, key_path, prev_hash)
    _write_jsonl(out_dir / (dataset_id + ".jsonl"), (asdict(record) for record in records))
    (out_dir / (dataset_id + ".manifest.json")).write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    _write_jsonl(out_dir / (dataset_id + ".rejected.jsonl"), rejects)
    return {"accepted": len(records), "rejected": len(rejects), "dataset_sha3_512": manifest["sha3_512_digest"], "bookpi_entry_hash": manifest["bookpi_entry_hash"]}

def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Curate JSONL data and create a SHA3-512/Ed25519 TPG/BookPI manifest.")
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--dataset-id", required=True)
    parser.add_argument("--private-key", required=True, type=Path, help="Ed25519 PEM key or raw 32-byte seed; keep outside repository.")
    parser.add_argument("--prev-hash", default=GENESIS_HASH)
    parser.add_argument("--min-chars", type=int, default=80)
    parser.add_argument("--max-chars", type=int, default=120_000)
    args = parser.parse_args(argv)
    try:
        result = ingest_file(args.input, args.out, args.dataset_id, args.private_key, args.prev_hash, args.min_chars, args.max_chars)
    except (OSError, ValueError, RuntimeError) as exc:
        print("TPG ingestion blocked: " + str(exc), file=sys.stderr)
        return 2
    print(json.dumps(result, ensure_ascii=False, sort_keys=True))
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
