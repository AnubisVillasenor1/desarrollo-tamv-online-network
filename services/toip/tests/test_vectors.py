import json, os
from toip.core import Signer, record_hash, verify_signature
from toip.canon import canonical_bytes

VEC = os.path.join(os.path.dirname(__file__), "..", "testvectors", "toip-vectors-0.2.json")


def test_vectors_reproducible():
    v = json.load(open(VEC, encoding="utf-8"))
    s = Signer.from_seed("TAMV Online Network", bytes.fromhex(v["seed_hex"]))
    assert s.public_b64 == v["public_key_b64"] and s.key_id == v["key_id"]
    a = s.primary(v["content_a"].encode(), record_id=v["primary"]["payload"]["record_id"], created_at=v["primary"]["payload"]["created_at"])
    assert a == v["primary"] and record_hash(a) == v["primary_record_hash"]
    assert canonical_bytes(a["payload"]).decode() == v["primary_canonical_payload"]
    d = s.derived(v["content_b"].encode(), [a], "SUMMARY", record_id=v["derived"]["payload"]["record_id"], created_at=v["derived"]["payload"]["created_at"])
    assert d == v["derived"]
    assert verify_signature(d, s.public_raw)
