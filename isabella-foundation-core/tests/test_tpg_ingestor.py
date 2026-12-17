from __future__ import annotations

from pathlib import Path

import pytest

from canon.tpg_bookpi_ingestor import (
    GENESIS_HASH, CuratedRecord, ManifestError, RawDocument, build_bookpi_manifest,
    canonical_json, curate_documents, merkle_root, normalize_text, sha3_512_hex,
    verify_manifest_signature,
)

def document(doc_id: str, text: str, **changes) -> RawDocument:
    value = {
        "doc_id": doc_id, "text": text, "source_uri": "https://example.test/paper",
        "license_spdx": "CC-BY-4.0", "federation_scope": "F4",
        "consent_verified": True, "provenance_chain": ("source-export", "rights-review"),
    }
    value.update(changes)
    return RawDocument(**value)

def test_normalization_and_sha3_are_deterministic():
    assert normalize_text("  una línea  \r\n\r\n\r\n otra línea \t") == "una línea\n\n otra línea"
    assert len(sha3_512_hex("TAMV")) == 128
    assert sha3_512_hex("x") == sha3_512_hex("x")
    assert sha3_512_hex("x") != sha3_512_hex("y")

def test_curator_rejects_consent_license_provenance_and_secret():
    secret = "This long item includes a credential-like token ghp_" + ("A" * 30)
    accepted, rejected = curate_documents([
        document("ok", "A clean sufficiently long paragraph for a governed corpus."),
        document("no-consent", "A clean sufficiently long paragraph but no consent.", consent_verified=False),
        document("license", "A clean sufficiently long paragraph with unknown rights.", license_spdx="UNKNOWN"),
        document("provenance", "A clean sufficiently long paragraph without provenance.", provenance_chain=()),
        document("secret", secret),
    ], min_chars=30)
    assert [row.doc_id for row in accepted] == ["ok"]
    assert {row["code"] for row in rejected} == {
        "CONSENT_NOT_VERIFIED", "LICENSE_NOT_ALLOWED", "PROVENANCE_INCOMPLETE", "SECRET_PATTERN_DETECTED",
    }

def test_curator_deduplicates_exact_normalized_content():
    text1 = "A long paragraph with identical normalized content, including deterministic hashing."
    text2 = "  A long paragraph with identical normalized content, including deterministic hashing. \r\n"
    accepted, rejected = curate_documents([document("a", text1), document("b", text2)], min_chars=20)
    assert len(accepted) == 1 and accepted[0].doc_id == "a"
    assert rejected == [{"doc_id": "b", "code": "EXACT_DUPLICATE"}]

def test_merkle_root_rejects_empty_and_is_order_sensitive():
    a, b = sha3_512_hex("a"), sha3_512_hex("b")
    with pytest.raises(ManifestError):
        merkle_root([])
    assert merkle_root([a, b]) != merkle_root([b, a])
    assert merkle_root([a]) == merkle_root([a])

def test_ed25519_manifest_signs_and_verifies(tmp_path: Path):
    pytest.importorskip("cryptography")
    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
    key = Ed25519PrivateKey.generate()
    key_path = tmp_path / "signing-key.pem"
    key_path.write_bytes(key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    ))
    accepted, rejected = curate_documents([document("doc", "A sufficiently long evidence record with rights and provenance.")], min_chars=20)
    assert not rejected
    manifest = build_bookpi_manifest("dataset-test-v1", accepted, key_path, GENESIS_HASH, "2026-12-16T00:00:00Z")
    assert verify_manifest_signature(manifest) is True
    altered = {**manifest, "record_count": manifest["record_count"] + 1}
    assert verify_manifest_signature(altered) is False

def test_manifest_rejects_mixed_license_or_federation_partition(tmp_path: Path):
    records = [
        CuratedRecord("r1", "a", "https://example.test/a", "F1", "CC-BY-4.0", sha3_512_hex("a"), 80, 20, "a" * 80, ("p",)),
        CuratedRecord("r2", "b", "https://example.test/b", "F1", "MIT", sha3_512_hex("b"), 80, 20, "b" * 80, ("p",)),
    ]
    with pytest.raises(ManifestError, match="exactly one license"):
        build_bookpi_manifest("dataset-test-v1", records, tmp_path / "missing.pem")

def test_canonical_json_is_sorted_and_disallows_nan():
    assert canonical_json({"b": 2, "a": 1}) == b'{"a":1,"b":2}'
    with pytest.raises(ValueError):
        canonical_json({"bad": float("nan")})
