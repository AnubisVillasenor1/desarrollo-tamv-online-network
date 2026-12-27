import copy
import pytest
from toip.core import Signer, TOIPError, content_matches, record_hash, validate_document_payload, verify_signature


def test_primary_signature_and_content():
    s = Signer("X")
    rec = s.primary(b"hola")
    assert verify_signature(rec, s.public_raw)
    assert content_matches(rec, b"hola")
    assert not content_matches(rec, b"hola!")


def test_tampered_metadata_breaks_signature():
    s = Signer("X")
    rec = s.primary(b"hola", metadata={"titulo": "a"})
    bad = copy.deepcopy(rec)
    bad["payload"]["metadata"]["titulo"] = "b"
    assert not verify_signature(bad, s.public_raw)


def test_wrong_key_rejected():
    a, b = Signer("A"), Signer("B")
    assert not verify_signature(a.primary(b"x"), b.public_raw)


def test_deterministic_with_fixed_seed():
    s1 = Signer.from_seed("X", b"\x01" * 32)
    s2 = Signer.from_seed("X", b"\x01" * 32)
    r1 = s1.primary(b"x", record_id="id1", created_at="2026-01-01T00:00:00+00:00")
    r2 = s2.primary(b"x", record_id="id1", created_at="2026-01-01T00:00:00+00:00")
    assert r1 == r2 and record_hash(r1) == record_hash(r2)


def test_pnsao_rules():
    s = Signer("X")
    a = s.primary(b"a")
    d = s.derived(b"b", [a], "SUMMARY")
    assert d["payload"]["authority"] == "NONE"
    bad = copy.deepcopy(d["payload"]); bad["authority"] = "SOURCE_OF_ORIGIN"
    with pytest.raises(TOIPError):
        validate_document_payload(bad)
    bad2 = copy.deepcopy(a["payload"]); bad2["derivation"] = {"type": "SUMMARY", "parents": []}
    with pytest.raises(TOIPError):
        validate_document_payload(bad2)
    with pytest.raises(TOIPError):
        s.derived(b"c", [], "SUMMARY")
    with pytest.raises(TOIPError):
        s.derived(b"c", [a], "INVENTADO")
