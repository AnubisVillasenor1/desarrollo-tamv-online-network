from pathlib import Path

import pytest

from msr import rules
from msr.cli import init_network
from msr.codec import loads
from msr.crypto import Keypair
from msr.ledger import Ledger

NOW = 2_000_000_000


class World:
    def __init__(self, path):
        self.path, self.now = path, NOW
        init_network(path, "test", plaintext=True)
        self.k = {p.stem: Keypair.load(p) for p in (Path(path) / "keys").glob("*.key")}
        # génesis usa la hora real; las pruebas usan un reloj controlado posterior
        self.open()

    def open(self):
        self.ledger = Ledger(self.path, self.k["node"], clock=lambda: self.now)

    def keys(self, names):
        return [self.k[n] for n in names.split()]

    def tx(self, kind, payload, who, **override):
        signers = self.keys(who)
        identity = self.ledger.state.tables["identities"].get(signers[0].did, {"nonce": 0})
        body = {"chain": self.ledger.state.chain, "type": kind, "actor": signers[0].did,
                "nonce": identity["nonce"], "expires": self.now + 600, "payload": payload,
                **override}
        return {"body": body, "signatures": [s.sign("tx", body) for s in signers]}

    def do(self, kind, payload, who, **override):
        return self.ledger.submit(self.tx(kind, payload, who, **override))

    def user(self, name, cell):
        self.k[name] = Keypair.generate()
        self.do("register_identity", {"public": self.k[name].public}, name)
        self.do("create_cell", {"cell_id": cell, "federation": "F5-Operacional"}, name)

    def pay_payload(self, settlement_id="i1", total=100_000, risk=12, evaluator="evaluator-1",
                    **extra):
        body = {"settlement_id": settlement_id, "payer_cell_id": "a", "creator_cell_id": "b",
                "currency": "MXN", "total_minor": total, "creator_bps": 8500, "fenix_bps": 500,
                "external_ref_commitment": "ab" * 64, **extra}
        att = {"risk_score": risk, "policy_hash": "0" * 64, "expires": self.now + 600}
        att["signature"] = self.k[evaluator].sign(
            "eoct", rules.attestation_body(self.ledger.state.chain, body, att))
        return {**body, "eoct": att}

    def pay(self, who="settler-1", **kw):
        return self.do("settlement", self.pay_payload(**kw), who)

    def pos(self, cell, currency="MXN"):
        return self.ledger.state.tables["cells"][cell]["position"].get(currency, 0)

    def genesis(self):
        return loads((Path(self.path) / "genesis.json").read_bytes())


@pytest.fixture
def world(tmp_path):
    w = World(tmp_path / "net")
    w.user("alice", "a")
    w.user("bob", "b")
    yield w
    w.ledger.close()
