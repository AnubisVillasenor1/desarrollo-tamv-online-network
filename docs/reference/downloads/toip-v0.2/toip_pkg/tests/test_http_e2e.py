import base64, json, threading, urllib.error, urllib.request
import pytest
from toip.core import Signer
from toip.http_api import serve
from toip.service import TOIPService
from toip import merkle


@pytest.fixture
def server():
    svc = TOIPService()
    srv = serve(svc, port=0)
    t = threading.Thread(target=srv.serve_forever, daemon=True); t.start()
    base = f"http://127.0.0.1:{srv.server_address[1]}"
    yield base, svc
    srv.shutdown(); srv.server_close()


def call(base, method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(base + path, data=data, method=method, headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read())


def b(x): return base64.b64encode(x).decode()


def test_end_to_end_flow(server):
    base, _ = server
    s = Signer("TAMV Online Network")
    assert call(base, "GET", "/v1/health")[1]["status"] == "ok"
    assert call(base, "POST", "/v1/issuers", {"issuer_id": s.issuer_id, "public_key": s.public_b64})[0] == 201
    A, B, C = b"original", b"original ampliado", b"resumen"
    a = s.primary(A)
    assert call(base, "POST", "/v1/records", {"record": a, "content_b64": b(A)})[0] == 201
    d1 = s.derived(B, [a], "EXPANSION")
    assert call(base, "POST", "/v1/records", {"record": d1, "content_b64": b(B)})[0] == 201
    d2 = s.derived(C, [d1], "SUMMARY")
    assert call(base, "POST", "/v1/records", {"record": d2, "content_b64": b(C)})[0] == 201

    code, v = call(base, "POST", "/v1/verify", {"content_b64": b(A)})
    assert code == 200 and v["status"] == "VERIFIED_PRIMARY"
    code, v = call(base, "POST", "/v1/verify", {"content": "resumen", "claimed_classification": "PRIMARY"})
    assert v["status"] == "AUTHORITY_CLAIM_REJECTED"
    assert call(base, "POST", "/v1/verify", {"content": "desconocido"})[1]["status"] == "PROVENANCE_UNACCREDITED"

    code, lin = call(base, "GET", f"/v1/lineage/{d2['payload']['record_id']}")
    assert lin["status"] == "LINEAGE_VALID" and len(lin["chain"]) == 3

    code, p = call(base, "GET", f"/v1/records/{d1['payload']['record_id']}/proof")
    assert merkle.verify_inclusion(merkle.leaf_hash(bytes.fromhex(p["record_hash"])), p["leaf_index"], p["tree_size"],
                                   [bytes.fromhex(x) for x in p["audit_path"]], bytes.fromhex(p["root_hash"]))
    code, cp = call(base, "GET", "/v1/log/checkpoint?anchor=1")
    assert cp["payload"]["tree_size"] == 3 and cp["anchor_receipt"]["anchored"] is False
    assert call(base, "GET", "/v1/log/integrity")[1]["ok"] is True


def test_http_errors(server):
    base, _ = server
    s = Signer("X")
    assert call(base, "POST", "/v1/records", {"record": s.primary(b"x")})[0] == 422
    assert call(base, "POST", "/v1/records", {"nada": 1})[0] == 400
    assert call(base, "GET", "/v1/records/no-existe")[0] == 404
    assert call(base, "GET", "/v1/lineage/no-existe")[0] == 404
    assert call(base, "GET", "/v1/otra")[0] == 404
