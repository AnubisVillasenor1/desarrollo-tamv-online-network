"""Pruebas funcionales y suite de ataques."""
import copy
import json
import random
import re
import sqlite3
from pathlib import Path

import pytest
from starlette.testclient import TestClient

from msr import merkle
from msr.api import create_app
from msr.cli import audit, local_entries
from msr.client import Client
from msr.codec import Rejected, loads
from msr.crypto import Keypair
from msr.edge import EdgeNode
from msr.ledger import Ledger
from msr.ledger import verify_proof

REPAIR = {"settlement_id": "i1", "offender_cell_id": "b", "amount": 85_000, "reason": "plagio"}


def rejects(code, fn, *args, **kwargs):
    with pytest.raises(Rejected) as info:
        fn(*args, **kwargs)
    assert info.value.code == code, str(info.value)


def snapshot(world):
    return json.dumps([world.ledger.state.tables, world.ledger.core.seq], sort_keys=True)


def test_split_and_double_entry(world):
    world.pay()
    assert [world.pos(c) for c in ("a", "b", "cell-fondo-fenix", "cell-infraestructura")] \
        == [-100_000, 85_000, 5_000, 10_000]
    clocks = {world.ledger.state.tables["cells"][c]["height"] for c in ("a", "b")}
    assert len(clocks) == 1
    world.ledger.state.check_invariants()


@pytest.mark.parametrize("kwargs,code", [
    ({"risk": 151}, "REJECTED_EOCT"), ({"risk": -1}, "REJECTED_EOCT"),
    ({"evaluator": "operator-1"}, "EOCT_UNTRUSTED"),
    ({"creator_bps": 7499}, "CREATOR_FLOOR"), ({"fenix_bps": 0}, "FENIX_SHARE"),
    ({"creator_bps": 9600}, "SPLIT_OVERFLOW"), ({"total": -5}, "BAD_AMOUNT"),
    ({"total": 0}, "BAD_AMOUNT"), ({"total": 1}, "CREATOR_FLOOR"),
    ({"total": True}, "BAD_SCHEMA"), ({"external_ref_commitment": ""}, "BAD_COMMITMENT"),
    ({"currency": "ETH"}, "BAD_CURRENCY"), ({"currency": "BTC"}, "BAD_CURRENCY"),
    ({"currency": "mxn"}, "BAD_CURRENCY"),
])
def test_settlement_fails_closed(world, kwargs, code):
    before = snapshot(world)
    rejects(code, world.pay, **kwargs)
    assert snapshot(world) == before


def test_attestation_cannot_be_reused_for_other_amount(world):
    payload = world.pay_payload(total=1000)
    payload["total_minor"] = 5_000_000
    rejects("BAD_SIGNATURE", world.do, "settlement", payload, "settler-1")


def test_only_authorized_settler_records_payments(world):
    rejects("ISSUER_NOT_AUTHORIZED", world.pay, who="alice")
    rejects("ISSUER_NOT_AUTHORIZED", world.pay, who="operator-1")


def test_there_is_no_way_to_create_value(world):
    rejects("UNKNOWN_TYPE", world.do, "mint", {"cell_id": "a", "amount": 1}, "alice")
    rejects("BAD_SCHEMA", world.do, "create_cell",
            {"cell_id": "z", "federation": "F3-Seguridad", "balance": 10**6}, "alice")
    rng = random.Random(7)
    world.user("carol", "c")
    for n in range(40):
        payer, creator = rng.sample(["a", "b", "c"], 2)
        try:
            world.pay(settlement_id=f"r{n}", total=rng.randint(10, 10**6),
                      payer_cell_id=payer, creator_cell_id=creator)
        except Rejected:
            pass
    world.ledger.state.check_invariants()
    assert sum(world.pos(c) for c in ("a", "b", "c", "cell-fondo-fenix",
                                       "cell-infraestructura")) == 0


def test_no_crypto_assets_in_code():
    forbidden = re.compile(r"\b(ethereum|web3|solidity|erc-?20|polygon|bitcoin|mint|gwei|nft)\b",
                           re.I)
    root = Path(__file__).parent.parent / "msr"
    for path in [*root.glob("*.py"), root / "explorer.html"]:
        assert not forbidden.search(path.read_text()), path.name


def test_replay_and_wrong_chain(world):
    tx = world.tx("settlement", world.pay_payload(), "settler-1")
    world.ledger.submit(tx)
    rejects("BAD_NONCE", world.ledger.submit, tx)
    rejects("WRONG_CHAIN", world.do, "create_cell",
            {"cell_id": "z", "federation": "F3-Seguridad"}, "alice", chain="0" * 64)
    rejects("EXPIRED", world.do, "create_cell",
            {"cell_id": "z", "federation": "F3-Seguridad"}, "alice", expires=world.now - 1)


@pytest.mark.parametrize("algorithm", ["ed25519", "mldsa65"])
def test_both_signatures_required(world, algorithm):
    tx = world.tx("settlement", world.pay_payload(), "settler-1")
    raw = tx["signatures"][0][algorithm]
    tx["signatures"][0][algorithm] = ("0" if raw[0] != "0" else "1") + raw[1:]
    rejects("BAD_SIGNATURE", world.ledger.submit, tx)


def test_identity_cannot_be_impersonated(world):
    world.k["mallory"] = Keypair.generate()
    rejects("DID_MISMATCH", world.do, "register_identity",
            {"public": world.k["alice"].public}, "mallory")


def test_identity_kind_is_validated(world):
    world.k["bot"] = Keypair.generate()
    rejects("BAD_KIND", world.do, "register_identity",
            {"public": world.k["bot"].public, "kind": "wallet"}, "bot")
    world.do("register_identity", {"public": world.k["bot"].public, "kind": "agent"}, "bot")
    assert world.ledger.state.tables["identities"][world.k["bot"].did]["kind"] == "agent"


def test_freeze(world):
    world.do("freeze", {"cell_id": "a", "reason": "r"}, "guardian-1")
    rejects("FROZEN_GUARDIANIA", world.pay)
    rejects("QUORUM", world.do, "unfreeze", {"cell_id": "a", "reason": "r"}, "alice")
    world.do("unfreeze", {"cell_id": "a", "reason": "r"}, "guardian-2")
    world.pay()


def test_reparation_labels_without_erasing(world):
    original = world.pay()
    before = world.ledger.by_hash(original["entry_hash"])
    rejects("QUORUM", world.do, "reparation", REPAIR, "council-1")
    world.do("reparation", REPAIR, "council-1 council-2")
    assert (world.pos("a"), world.pos("b")) == (-15_000, 0)
    assert world.ledger.state.tables["settlements"]["i1"]["status"] == "NOT_APPROVED_BY_TAMV"
    assert world.ledger.by_hash(original["entry_hash"]) == before
    rejects("OVER_RECOVERY", world.do, "reparation", {**REPAIR, "amount": 1},
            "council-1 council-3")
    world.ledger.state.check_invariants()


def test_partial_recovery_records_shortfall(world):
    world.pay()
    world.user("carol", "c")
    world.pay(settlement_id="i2", total=80_000, payer_cell_id="b", creator_cell_id="c")
    world.do("reparation", REPAIR, "council-1 council-2")
    note = world.ledger.state.tables["settlements"]["i1"]["reparations"][0]
    assert (note["recovered"], note["shortfall"]) == (5_000, 80_000)
    world.ledger.state.check_invariants()


def test_restricted_federations(world):
    cert = {"evidence_id": "c1", "federation": "F4-Memoria", "kind": "credential",
            "payload_sha3_512": "ef" * 64}
    rejects("ISSUER_NOT_AUTHORIZED", world.do, "evidence", cert, "alice")
    world.do("evidence", cert, "issuer-1")
    rejects("EVIDENCE_EXISTS", world.do, "evidence", cert, "issuer-1")
    plain = {"evidence_id": "d1", "federation": "F4-Memoria", "payload_sha3_512": "ef" * 64}
    world.do("evidence", plain, "alice")


@pytest.mark.parametrize("federation", ["F1-Cognitiva", "F2-Gobierno", "F7-Estrategica"])
def test_users_cannot_write_into_restricted_federations(world, federation):
    rejects("ISSUER_NOT_AUTHORIZED", world.do, "create_cell",
            {"cell_id": "fake", "federation": federation}, "alice")


def test_council_evidence_needs_quorum(world):
    doc = {"evidence_id": "g1", "federation": "F2-Gobierno", "payload_sha3_512": "ef" * 64}
    rejects("QUORUM", world.do, "evidence", doc, "council-3")
    world.do("evidence", doc, "council-3 council-1")


# --- procedencia de artefactos y modelos -------------------------------------
def artifact(**extra):
    return {"artifact_id": "m1", "kind": "model", "level": "implemented",
            "digest_sha3_512": "aa" * 64, "limitations": "sin auditoría externa", **extra}


def test_artifact_lineage_and_levels(world):
    world.do("attest_artifact", artifact(), "alice")
    world.do("attest_artifact", artifact(artifact_id="m2", parents=["m1"],
                                         digest_sha3_512="bb" * 64), "alice")
    rejects("UNKNOWN_PARENT", world.do, "attest_artifact",
            artifact(artifact_id="m3", parents=["nope"]), "alice")
    rejects("BAD_SCHEMA", world.do, "attest_artifact",
            artifact(artifact_id="m3", parents=["m3"]), "alice")
    verified = artifact(level="verified", basis_sha3_512="cc" * 64)
    rejects("ISSUER_NOT_AUTHORIZED", world.do, "attest_artifact", verified, "alice")
    rejects("BASIS_REQUIRED", world.do, "attest_artifact", artifact(level="verified"),
            "verifier-1")
    rejects("DIGEST_MISMATCH", world.do, "attest_artifact",
            {**verified, "digest_sha3_512": "dd" * 64}, "verifier-1")
    world.do("attest_artifact", verified, "verifier-1")
    rejects("LEVEL_NOT_HIGHER", world.do, "attest_artifact", verified, "verifier-1")
    certified = artifact(level="certified", basis_sha3_512="cc" * 64)
    rejects("QUORUM", world.do, "attest_artifact", certified, "verifier-1")
    world.do("attest_artifact", certified, "verifier-1 council-1 council-2")
    record = world.ledger.state.tables["artifacts"]["m1"]
    assert [h["level"] for h in record["history"]] == ["implemented", "verified", "certified"]
    assert record["author"] == world.k["alice"].did


def test_artifact_requires_stated_limitations(world):
    rejects("LIMITATIONS_REQUIRED", world.do, "attest_artifact", artifact(limitations=""),
            "alice")
    bad = artifact()
    del bad["limitations"]
    rejects("BAD_SCHEMA", world.do, "attest_artifact", bad, "alice")
    rejects("BAD_KIND", world.do, "attest_artifact", artifact(kind="token"), "alice")
    rejects("BAD_LEVEL", world.do, "attest_artifact", artifact(level="perfect"), "alice")


# --- nodos de borde ----------------------------------------------------------
def edge_world(world):
    node = EdgeNode(b"\x05" * 32)
    world.do("register_edge_node", {"node_id": "esp1", "ed25519": node.public}, "operator-1")
    return node


def test_edge_sync_chain_and_antireplay(world):
    rejects("QUORUM", world.do, "register_edge_node",
            {"node_id": "x", "ed25519": "00" * 32}, "alice")
    node = edge_world(world)
    frames = [node.frame(6, 3, 1, b"t=%d" % n) for n in range(4)]
    assert len(frames[0]) == 336
    world.do("edge_sync", {"node_id": "esp1", "frames": frames[:2]}, "alice")
    rejects("FRAME_SEQ", world.do, "edge_sync", {"node_id": "esp1", "frames": frames[:2]}, "alice")
    rejects("FRAME_SEQ", world.do, "edge_sync", {"node_id": "esp1", "frames": frames[3:]}, "alice")
    world.do("edge_sync", {"node_id": "esp1", "frames": frames[2:]}, "alice")
    state = world.ledger.state.tables["edge_nodes"]["esp1"]
    assert (state["seq"], state["frames"]) == (4, 4)


def test_edge_rejects_forgery(world):
    node = edge_world(world)
    good = node.frame(6, 3, 1, b"ok")
    flipped = good[:20] + ("0" if good[20] != "0" else "1") + good[21:]
    rejects("BAD_FRAME_SIGNATURE", world.do, "edge_sync",
            {"node_id": "esp1", "frames": [flipped]}, "alice")
    other = EdgeNode(b"\x06" * 32)
    rejects("BAD_FRAME_SIGNATURE", world.do, "edge_sync",
            {"node_id": "esp1", "frames": [other.frame(6, 3, 1, b"x")]}, "alice")
    for bad in ["zz", good.upper(), good[:-2], good + "00", "00" * 168]:
        rejects("BAD_FRAME", world.do, "edge_sync", {"node_id": "esp1", "frames": [bad]}, "alice")
    rejects("UNKNOWN_NODE", world.do, "edge_sync", {"node_id": "nope", "frames": [good]}, "alice")
    world.do("edge_sync", {"node_id": "esp1", "frames": [good]}, "alice")


def test_edge_chain_break_detected(world):
    node = edge_world(world)
    node.frame(6, 3, 1, b"lost")          # trama que nunca llegó
    frame2 = node.frame(6, 3, 1, b"next")  # seq 2
    rejects("FRAME_SEQ", world.do, "edge_sync", {"node_id": "esp1", "frames": [frame2]}, "alice")
    tampered = EdgeNode(b"\x05" * 32)
    tampered.tip = bytes(range(32))  # prev_hash no corresponde a la cola real
    rejects("FRAME_CHAIN", world.do, "edge_sync",
            {"node_id": "esp1", "frames": [tampered.frame(6, 3, 1, b"x")]}, "alice")


# --- épocas, testigos y réplicas ---------------------------------------------
def test_epoch_and_proofs(world):
    hashes = [world.pay(settlement_id=f"i{n}", total=10_000)["entry_hash"] for n in range(5)]
    world.do("seal_epoch", {"epoch": 1}, "operator-1")
    root = world.ledger.state.tables["anchors"]["1"]["master_msr_root"]
    for entry_hash in hashes:
        proof = world.ledger.inclusion_proof(entry_hash)
        assert verify_proof(proof, root, entry_hash)
        assert not verify_proof(proof, root, "1" * 64)
        forged = copy.deepcopy(proof)
        forged["entry_hash"] = "0" * 64
        assert not verify_proof(forged, root, forged["entry_hash"])
    rejects("EMPTY_EPOCH", world.do, "seal_epoch", {"epoch": 2}, "operator-1")


def test_witness_cosigning(world):
    paid = world.pay()
    world.do("seal_epoch", {"epoch": 1}, "operator-1")
    root = world.ledger.state.tables["anchors"]["1"]["master_msr_root"]
    w = {"epoch": 1, "master_msr_root": root}
    rejects("WITNESS_NOT_AUTHORIZED", world.do, "witness_anchor", w, "alice")
    rejects("ROOT_MISMATCH", world.do, "witness_anchor", {**w, "master_msr_root": "0" * 64},
            "witness-1")
    rejects("UNKNOWN_EPOCH", world.do, "witness_anchor", {**w, "epoch": 9}, "witness-1")
    world.do("witness_anchor", w, "witness-1")
    assert world.ledger.state.tables["anchors"]["1"]["witnessed"] is False
    rejects("ALREADY_WITNESSED", world.do, "witness_anchor", w, "witness-1")
    world.do("witness_anchor", w, "witness-2")
    assert world.ledger.state.tables["anchors"]["1"]["witnessed"] is True
    # la prueba de inclusión sigue siendo válida tras las cofirmas
    assert verify_proof(world.ledger.inclusion_proof(paid["entry_hash"]), root,
                        paid["entry_hash"])


def test_replica_verifies_and_refuses_writes(world, tmp_path):
    world.pay()
    world.do("reparation", REPAIR, "council-1 council-2")
    entries = world.ledger.entries(0, 1000)
    (tmp_path / "rep").mkdir()
    (tmp_path / "rep" / "genesis.json").write_bytes((Path(world.path) / "genesis.json").read_bytes())
    replica = Ledger(tmp_path / "rep")
    for entry in entries:
        replica.ingest(entry)
    assert replica.core.head == world.ledger.core.head
    assert snapshot_of(replica) == snapshot_of(world.ledger)
    rejects("READ_ONLY_REPLICA", replica.submit, world.tx("create_cell",
            {"cell_id": "q", "federation": "F3-Seguridad"}, "alice"))
    replica.close()
    # un líder malicioso no puede colar una entrada alterada
    (tmp_path / "rep2").mkdir()
    (tmp_path / "rep2" / "genesis.json").write_bytes(
        (Path(world.path) / "genesis.json").read_bytes())
    replica = Ledger(tmp_path / "rep2")
    forged = copy.deepcopy(entries)
    forged[-1]["tx"]["body"]["payload"]["amount"] = 1
    for entry in forged[:-1]:
        replica.ingest(entry)
    rejects("BAD_SIGNATURE", replica.ingest, forged[-1])
    replica.close()


def snapshot_of(ledger):
    return json.dumps([ledger.state.tables, ledger.core.seq], sort_keys=True)


@pytest.mark.parametrize("size", range(1, 18))
def test_merkle_all_shapes(size):
    values = [f"v{i}" for i in range(size)]
    for i, value in enumerate(values):
        assert merkle.climb(value, merkle.proof(values, i)) == merkle.root(values)
    assert merkle.root(values + [values[-1]]) != merkle.root(values)


def test_restart_rebuilds_identical_state(world):
    world.pay()
    world.do("reparation", REPAIR, "council-1 council-2")
    before = snapshot(world)
    world.ledger.close()
    world.open()
    assert snapshot(world) == before


def test_second_writer_is_refused(world):
    rejects("ALREADY_RUNNING", world.open)


def test_database_is_append_only(world):
    for statement in ("UPDATE entries SET data='{}'", "DELETE FROM entries"):
        with pytest.raises(sqlite3.IntegrityError):
            world.ledger.db.execute(statement)


def test_tampering_is_detected(world):
    world.pay()
    entries = list(local_entries(world.path))
    genesis = world.genesis()
    assert audit(genesis, entries)["ok"]
    forged = copy.deepcopy(entries)
    forged[-1]["tx"]["body"]["payload"]["total_minor"] = 9999
    rejects("BAD_SIGNATURE", audit, genesis, forged)
    rejects("CHAIN_GAP", audit, genesis, entries[:1] + entries[2:])
    rejects("GENESIS_MISMATCH", audit, genesis, entries, "0" * 64)
    last = entries[-1]
    assert audit(genesis, entries[:-1])["ok"]
    rejects("HISTORY_REWRITTEN", audit, genesis, entries[:-1], None,
            (last["seq"], last["entry_hash"]))


@pytest.mark.parametrize("raw", ['{"a":1,"a":2}', '{"a":1.5}', '{"a":NaN}', "[" * 5000, "{",
                                 '{"a":99999999999999999999}', '"\\ud800"'])
def test_strict_json(raw):
    rejects("BAD_JSON", loads, raw)


def test_http_api(world):
    http = TestClient(create_app(world.ledger))
    tx = world.tx("settlement", world.pay_payload(), "settler-1")
    sim = {"body": tx["body"], "signatures": [world.k["settler-1"].sign("tx-sim", tx["body"])]}
    assert http.post("/v3/tx", json=sim).status_code == 401
    assert http.post("/v3/guard/simulate", json=tx).status_code == 401
    assert http.post("/v3/guard/simulate", json=sim).json()["status"] == "WOULD_APPROVE"
    assert world.pos("a") == 0
    assert http.post("/v3/msr/reparation", json=tx).status_code == 400
    assert http.post("/v3/msr/settlements", json=tx).status_code == 201
    assert http.post("/v3/msr/settlements", json=tx).status_code == 422
    assert http.get("/v3/msr/cells/a/position").json()["position"] == {"MXN": -100_000}
    assert http.get("/v3/msr/settlements/i1").json()["status"] == "APPROVED"
    assert http.get("/v3/msr/cells/nope").status_code == 404
    assert len(http.get("/v3/msr/cells/b/history").json()) == 2
    stats = http.get("/v3/explorer/stats").json()
    assert stats["settlements"] == 1 and "supply_tc" not in stats
    assert http.get("/v3/info").json()["role"] == "leader"
    assert "msr_ledger_size" in http.get("/metrics").text
    assert "default-src 'none'" in http.get("/").headers["content-security-policy"]
    assert http.post("/v3/tx", content=b"x" * 70_000).status_code == 413
    for garbage in (b"[]", b"{}", b'{"body":1,"signatures":[]}', b'{"body":{"type":[]}}'):
        assert 400 <= http.post("/v3/tx", content=garbage).status_code < 500
        assert 400 <= http.post("/v3/msr/settlements", content=garbage).status_code < 500


def test_http_artifacts_and_edge(world):
    http = TestClient(create_app(world.ledger))
    assert http.post("/v3/registry/artifacts",
                     json=world.tx("attest_artifact", artifact(), "alice")).status_code == 201
    assert http.get("/v3/registry/artifacts/m1").json()["level"] == "implemented"
    node = EdgeNode(b"\x09" * 32)
    assert http.post("/v3/edge/nodes", json=world.tx(
        "register_edge_node", {"node_id": "n1", "ed25519": node.public}, "operator-1")
    ).status_code == 201
    assert http.post("/v3/edge/sync", json=world.tx(
        "edge_sync", {"node_id": "n1", "frames": [node.frame(6, 1, 1, b"x")]}, "alice")
    ).status_code == 201
    assert http.get("/v3/edge/nodes/n1").json()["seq"] == 1


def test_rate_limit(world):
    http = TestClient(create_app(world.ledger, rate_per_minute=3))
    assert [http.get("/health").status_code for _ in range(5)].count(429) == 2


def test_malformed_transactions_never_crash(world):
    """Sustituye cada campo por valores hostiles: siempre debe haber rechazo limpio."""
    good = world.tx("settlement", world.pay_payload(), "settler-1")
    junk = [None, True, -1, 0, "", "x" * 200, [], {}, [{}], {"a": 1}]

    def paths(node, prefix=()):
        if isinstance(node, (dict, list)):
            for key, child in (node.items() if isinstance(node, dict) else enumerate(node)):
                yield (*prefix, key)
                yield from paths(child, (*prefix, key))

    http = TestClient(create_app(world.ledger, rate_per_minute=10**6),
                      raise_server_exceptions=False)
    before = snapshot(world)
    count = 0
    for path in paths(good):
        for value in junk:
            tx = copy.deepcopy(good)
            node = tx
            for key in path[:-1]:
                node = node[key]
            if type(node[path[-1]]) is type(value) and node[path[-1]] == value:
                continue  # no es una mutación
            node[path[-1]] = value
            code = http.post("/v3/tx", json=tx).status_code
            assert code < 500 and code != 201, (path, value)
            count += 1
    assert count > 200 and snapshot(world) == before


def test_malformed_edge_and_artifact_payloads_never_crash(world):
    http = TestClient(create_app(world.ledger, rate_per_minute=10**6),
                      raise_server_exceptions=False)
    node = edge_world(world)
    cases = [("edge_sync", {"node_id": "esp1", "frames": [node.frame(6, 1, 1, b"x")]}),
             ("attest_artifact", artifact(parents=["x"], meta={"a": "b"}))]
    junk = [None, True, -1, "", "x" * 600, [], {}, [{}], [None], {"a": []}]
    for kind, payload in cases:
        good = world.tx(kind, payload, "alice")
        for key in payload:
            for value in junk:
                tx = copy.deepcopy(good)
                tx["body"]["payload"][key] = value
                assert http.post("/v3/tx", json=tx).status_code < 500, (kind, key, value)


def test_fenix_share_cannot_be_avoided_by_splitting(world):
    world.pay(total=19, creator_bps=9500)
    assert world.pos("cell-fondo-fenix") == 1


def test_padded_hex_is_rejected(world):
    tx = world.tx("settlement", world.pay_payload(), "settler-1")
    tx["signatures"][0]["mldsa65"] += "  "
    rejects("BAD_SIGNATURE", world.ledger.submit, tx)
    new = Keypair.generate()
    world.k["new"] = new
    rejects("BAD_SIGNATURE", world.do, "register_identity",
            {"public": {**new.public, "mldsa65": new.public["mldsa65"] + " "}}, "new")


def test_client_refuses_to_sign_for_another_chain(world):
    client = Client("http://127.0.0.1:1", "a" * 64)
    client.call = lambda path, data=None: {"chain": "b" * 64}
    rejects("WRONG_CHAIN", client.build, "evidence", {}, [world.k["issuer-1"]])


def test_submit_many_is_equivalent_to_sequential_and_isolates_failures(world):
    # los nonces avanzan con cada entrada, así que se firman a medida
    ledger = world.ledger
    batch = []
    nonce = ledger.state.tables["identities"][world.k["alice"].did]["nonce"]
    for i in range(4):
        body = {"chain": ledger.state.chain, "type": "create_cell", "actor": world.k["alice"].did,
                "nonce": nonce + i, "expires": world.now + 600,
                "payload": {"cell_id": f"lote-{i}", "federation": "F5-Operacional"}}
        batch.append({"body": body, "signatures": [world.k["alice"].sign("tx", body)]})
    bad = {"body": {**batch[0]["body"], "nonce": 999}, "signatures": batch[0]["signatures"]}
    batch.insert(2, bad)  # una inválida en medio
    results = ledger.submit_many(batch)
    assert [r["status"] for r in results] == ["APPROVED", "APPROVED", "REJECTED", "APPROVED",
                                              "APPROVED"]
    head = ledger.core.head
    world.ledger.close()
    world.open()  # recarga desde disco: debe coincidir
    assert world.ledger.core.head == head
    assert all(f"lote-{i}" in world.ledger.state.tables["cells"] for i in range(4))
