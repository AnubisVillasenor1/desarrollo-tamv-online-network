import copy
import pytest
from toip.core import Signer, TOIPError, record_hash
from toip.claims import BaselineEvaluator, build_claimset, build_evaluation

A = "TAMV es una iniciativa independiente. TAMV desarrolla infraestructura digital."
B = "TAMV es una iniciativa independiente que desarrolla infraestructura."
C = "TAMV: iniciativa independiente."


def chain(svc, s):
    a = s.primary(A.encode()); svc.submit(a, A.encode())
    b = s.derived(B.encode(), [a], "EXPANSION"); svc.submit(b, B.encode())
    c = s.derived(C.encode(), [b], "SUMMARY"); svc.submit(c, C.encode())
    return a, b, c


def test_original_derived_and_transitive_lineage(env):
    svc, s, bp, _ = env
    a, b, c = chain(svc, s)
    assert svc.verify_content(A.encode())["status"] == "VERIFIED_PRIMARY"
    assert svc.verify_content(B.encode())["status"] == "VERIFIED_DERIVED"
    lin = svc.lineage(c["payload"]["record_id"])
    assert lin["status"] == "LINEAGE_VALID" and lin["roots"] == [a["payload"]["record_id"]]
    assert [x["depth"] for x in lin["chain"]] == [0, 1, 2]
    assert len(bp.events) == 3


def test_derived_cannot_pass_as_primary(env):
    svc, s, *_ = env
    chain(svc, s)
    assert svc.verify_content(C.encode(), "PRIMARY")["status"] == "AUTHORITY_CLAIM_REJECTED"


def test_unregistered_content_is_unaccredited_not_invented(env):
    svc, s, *_ = env
    chain(svc, s)
    assert svc.verify_content((A + " ").encode())["status"] == "PROVENANCE_UNACCREDITED"


def test_rejects_missing_parent_and_hash_mismatch(env):
    svc, s, *_ = env
    a = s.primary(b"a")  # no enviado al log
    d = s.derived(b"b", [a], "SUMMARY")
    with pytest.raises(TOIPError, match="inexistente"):
        svc.submit(d, b"b")
    svc.submit(a, b"a")
    d2 = s.derived(b"c", [a], "SUMMARY")
    d2 = copy.deepcopy(d2)
    d2["payload"]["derivation"]["parents"][0]["record_hash"] = "0" * 64
    d2 = s.sign_payload(d2["payload"])
    with pytest.raises(TOIPError, match="hash del antecedente"):
        svc.submit(d2, b"c")


def test_rejects_unregistered_issuer_bad_signature_and_content_mismatch(env):
    svc, s, *_ = env
    other = Signer("Otro")
    with pytest.raises(TOIPError, match="no registrado"):
        svc.submit(other.primary(b"x"), b"x")
    rec = s.primary(b"x")
    forged = copy.deepcopy(rec); forged["payload"]["metadata"] = {"k": "v"}
    with pytest.raises(TOIPError, match="Firma"):
        svc.submit(forged)
    with pytest.raises(TOIPError, match="contenido"):
        svc.submit(rec, b"y")


def test_rejects_issuer_impersonation(env):
    svc, s, *_ = env
    evil = Signer("TAMV Online Network")  # mismo nombre, otra clave
    with pytest.raises(TOIPError):
        svc.submit(evil.primary(b"x"), b"x")
    with pytest.raises(TOIPError, match="otro emisor"):
        svc.register_issuer("Alguien", s.public_b64)


def test_duplicate_record_id_and_time_order(env):
    svc, s, *_ = env
    a = s.primary(b"a", record_id="r1", created_at="2026-02-01T00:00:00+00:00"); svc.submit(a, b"a")
    with pytest.raises(TOIPError, match="duplicado"):
        svc.submit(s.primary(b"z", record_id="r1"), b"z")
    early = s.derived(b"b", [a], "SUMMARY", created_at="2026-01-01T00:00:00+00:00")
    with pytest.raises(TOIPError, match="anterior"):
        svc.submit(early, b"b")


def test_contested_origin_when_two_issuers_claim_same_content(env):
    svc, s, *_ = env
    t2 = Signer("Otro Emisor"); svc.register_issuer(t2.issuer_id, t2.public_b64)
    svc.submit(s.primary(b"igual"), b"igual"); svc.submit(t2.primary(b"igual"), b"igual")
    r = svc.verify_content(b"igual")
    assert r["status"] == "CONTESTED_ORIGIN" and len(r["candidate_primaries"]) == 2


def test_proofs_checkpoint_and_anchor(env):
    svc, s, _, an = env
    from toip import merkle
    a, b, c = chain(svc, s)
    p = svc.proof(b["payload"]["record_id"])
    assert merkle.verify_inclusion(merkle.leaf_hash(bytes.fromhex(p["record_hash"])), p["leaf_index"],
                                   p["tree_size"], [bytes.fromhex(x) for x in p["audit_path"]], bytes.fromhex(p["root_hash"]))
    cp = svc.checkpoint(anchor=True)
    from toip.core import verify_signature
    assert verify_signature(cp, s.public_raw) is False
    assert verify_signature(cp, svc.log_signer.public_raw)
    assert cp["payload"]["tree_size"] == 3 and cp["anchor_receipt"]["simulated"] is True
    assert len(an.receipts) == 1


def test_log_integrity_and_detects_privileged_tampering(env):
    svc, s, *_ = env
    chain(svc, s)
    assert svc.integrity()["ok"]
    with pytest.raises(Exception, match="append-only"):
        svc.store.db.execute("UPDATE log SET record_hash=? WHERE seq=1", ("0" * 64,))
    with pytest.raises(Exception, match="append-only"):
        svc.store.db.execute("DELETE FROM log WHERE seq=2")
    svc.store.db.execute("DROP TRIGGER log_no_update")  # simula administrador de la base de datos
    svc.store.db.execute("UPDATE log SET record_hash=? WHERE seq=1", ("0" * 64,))
    r = svc.integrity()
    assert not r["ok"] and any("record_hash" in x for x in r["problems"])


def test_claims_spe_baseline_is_conservative(env):
    svc, s, *_ = env
    a, b, c = chain(svc, s)
    f1, f2 = "TAMV es una iniciativa independiente", "TAMV desarrolla infraestructura digital"
    claims = [{"text": f1, "start": A.index(f1), "end": A.index(f1) + len(f1)},
              {"text": f2, "start": A.index(f2), "end": A.index(f2) + len(f2)}]
    cs = build_claimset(s, a, A, claims, {"kind": "human", "id": "edwin", "version": "1"})
    svc.submit(cs)
    ev = svc.evaluate(b["payload"]["record_id"], cs["payload"]["record_id"], s)
    st = {r["claim_id"]: r["status"] for r in ev["payload"]["results"]}
    assert st["c1"] == "PRESERVED" and st["c2"] == "UNDETERMINED"
    assert "OMITTED" not in st.values() and ev["payload"]["certifies_truth"] is False
    assert ev["payload"]["added_claims_evaluated"] is False


def test_claims_reject_bad_spans_and_truth_certification(env):
    svc, s, *_ = env
    a, b, c = chain(svc, s)
    with pytest.raises(TOIPError):
        build_claimset(s, a, A, [{"text": "x", "start": 5, "end": 9999}], {"kind": "human", "id": "e", "version": "1"})
    with pytest.raises(TOIPError):
        build_claimset(s, b, B, [{"text": "x", "start": 0, "end": 5}], {"kind": "human", "id": "e", "version": "1"})
    cs = build_claimset(s, a, A, [{"text": "t", "start": 0, "end": 10}], {"kind": "human", "id": "e", "version": "1"})
    forged = copy.deepcopy(cs); forged["payload"]["claims"][0]["span"]["end"] = 11
    forged = s.sign_payload(forged["payload"])
    with pytest.raises(TOIPError, match="fragmentos"):
        svc.submit(forged)
    svc.submit(cs)
    ev = build_evaluation(s, c, cs, BaselineEvaluator().evaluate(cs["payload"]["claims"], A, C), BaselineEvaluator.info, "DETERMINISTIC")
    bad = copy.deepcopy(ev); bad["payload"]["certifies_truth"] = True
    with pytest.raises(TOIPError, match="certificar"):
        svc.submit(s.sign_payload(bad["payload"]))
