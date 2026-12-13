"""Verificador independiente (Python) que generó y comprobó los vectores. Requiere: pip install cryptography"""
import json, sys
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
DOM = b"TAMV-MSR-F2\x00"
canon = lambda o: json.dumps(o, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()
def verify(cert, m):
    b = cert["body"]
    if b["federation"] != m["federation"] or b["epoch"] != m["epoch"]: return {"ok": False, "reason": "EPOCH_MISMATCH"}
    seen = set()
    for s in cert["sigs"]:
        v = m["validators"].get(s["validator"])
        if not v or s["alg"] != v["alg"] or s["alg"] != "ed25519" or s["validator"] in seen: continue
        try:
            Ed25519PublicKey.from_public_bytes(bytes.fromhex(v["pub"])).verify(bytes.fromhex(s["sig"]), DOM + canon(b)); seen.add(s["validator"])
        except InvalidSignature: pass
    return {"ok": True, "valid_signers": len(seen)} if len(seen) >= m["quorum"] else {"ok": False, "reason": "QUORUM_NOT_REACHED"}
if __name__ == "__main__":
    d = json.load(open(sys.argv[1])); bad = [c["name"] for c in d["cases"] if verify(c["cert"], d["membership"]) != c["expected"]]
    print("OK" if not bad else f"FALLAN: {bad}"); sys.exit(1 if bad else 0)
