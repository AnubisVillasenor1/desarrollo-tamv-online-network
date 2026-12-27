"""Consenso BFT: seguridad ante validadores bizantinos, avance con cambio de ronda,
certificados falsos y recuperación de rezagados."""
import copy
import shutil
from pathlib import Path

import pytest

from msr import bft, commit, rules
from msr.cli import init_network
from msr.codec import Rejected, loads
from msr.crypto import Keypair
from msr.ledger import Ledger

NOW = 2_000_000_000


class Net:
    def __init__(self, tmp, n=4):
        self.root = Path(tmp)
        first = self.root / "v1"
        init_network(first, "bft-test", plaintext=True, validators=n)
        self.keys = {p.stem: Keypair.load(p) for p in (first / "keys").glob("*.key")}
        self.vkeys = [self.keys[f"validator-{i}"] for i in range(1, n + 1)]
        validators = {}
        for i, key in enumerate(self.vkeys, 1):
            d = self.root / f"v{i}"
            d.mkdir(exist_ok=True)
            if i > 1:
                shutil.copy(first / "genesis.json", d / "genesis.json")
            ledger = Ledger(d, None, clock=lambda: NOW)
            validators[key.did] = bft.Validator(ledger, key, clock=lambda: NOW)
        self.cluster = bft.Cluster(validators)
        self.v = validators
        self.any = next(iter(validators.values()))

    def tx(self, kind, payload, who, nonce=None):
        signers = [self.keys[w] for w in who.split()]
        state = self.any.ledger.state
        ident = state.tables["identities"].get(signers[0].did, {"nonce": 0})
        body = {"chain": state.chain, "type": kind, "actor": signers[0].did,
                "nonce": ident["nonce"] if nonce is None else nonce, "expires": NOW + 600,
                "payload": payload}
        return {"body": body, "signatures": [s.sign("tx", body) for s in signers]}

    def heads(self, alive_only=True):
        return {d: v.ledger.core.head for d, v in self.v.items()
                if not (alive_only and d in self.cluster.down)}

    def close(self):
        for v in self.v.values():
            v.ledger.close()


@pytest.fixture
def net(tmp_path):
    n = Net(tmp_path)
    yield n
    n.close()


def cell_tx(net, cell_id, who="council-1"):
    return net.tx("create_cell", {"cell_id": cell_id, "federation": "F5-Operacional"}, who)


def register(net, name):
    net.keys[name] = Keypair.generate()
    return net.tx("register_identity", {"public": net.keys[name].public}, name)


def test_all_honest_commit_and_agree(net):
    net.cluster.submit(cell_tx(net, "c1"))
    assert net.cluster.run(1) == 1
    assert len(set(net.heads().values())) == 1
    entry = net.any.ledger.entries()[0]
    assert "commit" in entry and "node_signature" not in entry
    assert len(entry["commit"]["sigs"]) >= 3


def test_a_chain_of_blocks_and_replay_from_disk(net):
    for i in range(3):
        net.cluster.submit(cell_tx(net, f"c{i}", "council-1"))
        net.cluster.run(i + 1)
    assert net.cluster.height() == 3
    head = net.any.ledger.core.head
    net.close()
    reopened = Ledger(net.root / "v1", None, clock=lambda: NOW)  # re-ejecuta y re-verifica certs
    assert reopened.core.head == head
    reopened.close()
    net.v = {}


def test_crashed_validator_does_not_stop_the_network(net):
    dead = net.vkeys[3].did
    net.cluster.down.add(dead)
    net.cluster.submit(cell_tx(net, "c1"))
    assert net.cluster.run(1) == 1
    assert len(set(net.heads().values())) == 1


def test_silent_proposer_triggers_round_change(net):
    first_proposer = net.any.proposer(1, 0)
    net.cluster.down.add(first_proposer)
    net.cluster.submit(cell_tx(net, "c1"))
    assert net.cluster.run(1) == 1
    entry = [v for d, v in net.v.items() if d != first_proposer][0].ledger.entries()[0]
    assert entry["commit"]["round"] >= 1  # se confirmó en una ronda posterior


def test_two_validators_down_cannot_commit_and_nothing_forks(net):
    net.cluster.down.update({net.vkeys[2].did, net.vkeys[3].did})
    net.cluster.submit(cell_tx(net, "c1"))
    assert net.cluster.run(1, max_timeouts=12) == 0  # sin quórum no hay avance...
    assert set(v.ledger.core.seq for v in net.v.values()) == {0}  # ...ni bifurcación
    net.cluster.down.clear()  # al volver, avanza
    assert net.cluster.run(1) == 1
    assert len(set(net.heads().values())) == 1


def test_equivocating_proposer_cannot_fork(net):
    """El proponente envía una entrada distinta a cada mitad. No puede haber dos
    confirmaciones y la equivocación queda como evidencia verificable."""
    proposer_did = net.any.proposer(1, 0)
    proposer = net.v[proposer_did]
    tx_a, tx_b = cell_tx(net, "fork-a"), cell_tx(net, "fork-b")
    for v in net.v.values():
        v.receive({"t": "tx", "tx": tx_a})
    others = [d for d in net.v if d != proposer_did]

    def alt_proposal():
        entry = proposer.ledger.core.prepare(tx_b, NOW)[0]
        body = bft.proposal_body(proposer.chain, 1, 0, entry["entry_hash"], -1)
        return {"t": "proposal", "height": 1, "round": 0, "entry": entry, "valid_round": -1,
                "pol": [], "from": proposer_did, "sig": proposer.key.sign("proposal", body)}
    forged = alt_proposal()

    def evil(src, dst, msg):
        if msg["t"] == "proposal" and src == proposer_did and dst in others[:1]:
            return forged
        return msg
    net.cluster.filter = evil
    net.cluster.run(1)
    heads = {v.ledger.core.head for v in net.v.values() if v.ledger.core.seq == 1}
    assert len(heads) <= 1  # jamás dos cabezas distintas en la misma altura
    assert net.cluster.height() >= 1


def test_double_voting_validator_is_recorded_as_evidence(net):
    liar = net.vkeys[1]
    net.cluster.submit(cell_tx(net, "c1"))
    victim = next(v for d, v in net.v.items() if d != liar.did)
    victim.kick()
    a = {"t": "vote", "height": 1, "round": 0, "kind": "prevote", "hash": "aa" * 32,
         "sig": liar.sign("vote", commit.vote_body(victim.chain, 1, 0, "prevote", "aa" * 32))}
    b = {**a, "hash": "bb" * 32,
         "sig": liar.sign("vote", commit.vote_body(victim.chain, 1, 0, "prevote", "bb" * 32))}
    victim.receive(a)
    victim.receive(b)
    assert any(e["type"] == "equivocation" and e["validator"] == liar.did
               for e in victim.evidence)
    # cualquiera puede comprobar la evidencia: dos votos firmados por el mismo validador
    ev = victim.evidence[0]
    for vote in (ev["a"], ev["b"]):
        commit.verify_votes(victim.table, commit.vote_body(
            victim.chain, 1, 0, "prevote", vote["hash"]), [vote["sig"]], 1)


def test_one_byzantine_validator_cannot_block_or_split(net):
    """Un validador que vota basura (firmas inválidas) en todo no frena al resto."""
    liar = net.vkeys[2].did

    def garble(src, dst, msg):
        if src == liar and msg["t"] == "vote":
            return {**msg, "hash": "cc" * 32}  # firma ya no corresponde al voto
        return msg
    net.cluster.filter = garble
    net.cluster.submit(cell_tx(net, "c1"))
    assert net.cluster.run(1) == 1
    assert len({v.ledger.core.head for v in net.v.values() if v.ledger.core.seq == 1}) == 1


def test_lagging_validator_catches_up_with_verified_state_transfer(net):
    lag = net.vkeys[3].did
    net.cluster.down.add(lag)
    for i in range(2):
        net.cluster.submit(cell_tx(net, f"c{i}", "council-1"))
        net.cluster.run(i + 1)
    net.cluster.down.clear()
    net.cluster.submit(cell_tx(net, "c9", "council-1"))
    net.cluster.run(3)
    assert len(set(net.heads().values())) == 1
    assert net.v[lag].ledger.core.seq == 3


def test_commit_certificate_forgeries_are_rejected(net):
    net.cluster.submit(cell_tx(net, "c1"))
    net.cluster.run(1)
    good = net.any.ledger.entries()[0]
    genesis, chain = net.any.ledger.genesis, net.any.ledger.state.chain

    def check(entry):
        commit.verify_commit(genesis, chain, entry)

    check(good)
    for mutate, code in (
        (lambda e: e["commit"].update(sigs=e["commit"]["sigs"][:2]), "COMMIT_QUORUM"),
        (lambda e: e["commit"].update(sigs=e["commit"]["sigs"][:2] * 2), "BAD_COMMIT"),
        (lambda e: e["commit"].update(round=e["commit"]["round"] + 1), "BAD_SIGNATURE"),
        (lambda e: e.update(entry_hash="00" * 32), "BAD_SIGNATURE"),
    ):
        bad = copy.deepcopy(good)
        mutate(bad)
        with pytest.raises(Rejected) as e:
            check(bad)
        assert e.value.code == code
    outsider = Keypair.generate()  # un tercero que no es validador
    bad = copy.deepcopy(good)
    body = commit.vote_body(chain, 1, good["commit"]["round"], "precommit", good["entry_hash"])
    bad["commit"]["sigs"] = [*good["commit"]["sigs"][:2], outsider.sign("vote", body)]
    with pytest.raises(Rejected) as e:
        check(bad)
    assert e.value.code == "BAD_COMMIT"


def test_bft_network_refuses_single_node_submit(net):
    with pytest.raises(Rejected):
        net.any.ledger.submit(cell_tx(net, "x"))


def test_init_requires_at_least_four_validators(tmp_path):
    with pytest.raises(Rejected) as e:
        init_network(tmp_path / "x", "t", plaintext=True, validators=3)
    assert e.value.code == "BAD_VALIDATORS"


def test_rotated_identity_works_through_consensus(net):
    """Dos funciones nuevas juntas: la entrada con clave rotada se confirma por BFT."""
    net.cluster.submit(register(net, "alice"))
    net.cluster.run(1)
    alice, new = net.keys["alice"], Keypair.generate()
    proof = new.sign("rotate", rules.rotation_body(net.any.ledger.state.chain, alice.did,
                                                   new.public, 0))
    net.cluster.submit(net.tx("rotate_key", {"new_public": new.public, "possession": proof},
                              "alice"))
    net.cluster.run(2)
    assert net.any.ledger.state.tables["identities"][alice.did]["public"] == new.public


@pytest.mark.parametrize("seed", range(12))
def test_safety_under_random_message_loss_and_one_crash(tmp_path, seed):
    """Propiedad de seguridad: pase lo que pase con la red, dos validadores jamás
    confirman entradas distintas en la misma altura."""
    import random
    rng = random.Random(seed)
    n = Net(tmp_path)
    try:
        n.cluster.down.add(n.vkeys[rng.randrange(4)].did)
        n.cluster.filter = lambda s, d, m: None if rng.random() < 0.25 else m
        for i in range(3):
            n.cluster.submit(cell_tx(n, f"f{seed}-{i}", "council-1"))
            n.cluster.run(i + 1, max_timeouts=25)
        by_height = {}
        for v in n.v.values():
            for entry in v.ledger.entries(0, 100):
                by_height.setdefault(entry["seq"], set()).add(entry["entry_hash"])
        assert all(len(hashes) == 1 for hashes in by_height.values())
    finally:
        n.close()
