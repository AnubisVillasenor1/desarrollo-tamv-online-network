"""Red BFT real: 4 nodos, 4 servidores HTTP en localhost, relojes y temporizadores reales."""
import json
import shutil
import socket
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

import pytest
import uvicorn

from msr import netbft
from msr.cli import init_network
from msr.codec import canonical
from msr.crypto import Keypair
from msr.ledger import Ledger

FAST = {"propose": 0.6, "prevote": 0.4, "precommit": 0.4, "delta": 0.2}


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def post(url, data, raw=None):
    req = urllib.request.Request(url, data=raw if raw is not None else canonical(data),
                                 headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        return e.code, json.load(e)


def get(url):
    with urllib.request.urlopen(url, timeout=5) as r:
        return json.load(r)


class Member:
    def __init__(self, idx, directory, key, port):
        self.idx, self.dir, self.key, self.port = idx, directory, key, port
        self.node = self.server = self.thread = None

    @property
    def url(self):
        return f"http://127.0.0.1:{self.port}"

    def start(self, peers):
        ledger = Ledger(self.dir, None)
        self.node = netbft.BftNode(ledger, self.key, peers, timeouts=FAST, resend_every=0.5,
                                   sync_every=0.7)
        self.node.start()
        config = uvicorn.Config(netbft.create_app(self.node), host="127.0.0.1", port=self.port,
                                log_level="critical")
        self.server = uvicorn.Server(config)
        self.thread = threading.Thread(target=self.server.run, daemon=True)
        self.thread.start()
        while not self.server.started:
            time.sleep(0.02)

    def stop(self):
        if self.server:
            self.server.should_exit = True
            self.thread.join(timeout=5)
            self.node.close()
            self.node.v.ledger.close()
            self.server = None


class Network:
    def __init__(self, tmp, n=4):
        root = Path(tmp)
        init_network(root / "m1", "net-test", plaintext=True, validators=n)
        self.keys = {p.stem: Keypair.load(p) for p in (root / "m1" / "keys").glob("*.key")}
        self.members = []
        for i in range(1, n + 1):
            d = root / f"m{i}"
            d.mkdir(exist_ok=True)
            if i > 1:
                shutil.copy(root / "m1" / "genesis.json", d / "genesis.json")
            self.members.append(Member(i, d, self.keys[f"validator-{i}"], free_port()))
        for m in self.members:
            m.start(self.peers_of(m))
        self.chain = get(self.members[0].url + "/bft/status")["chain"]

    def peers_of(self, me):
        return {m.key.did: m.url for m in self.members if m is not me}

    def tx(self, kind, payload, who="council-1", nonce=0):
        k = self.keys[who]
        body = {"chain": self.chain, "type": kind, "actor": k.did, "nonce": nonce,
                "expires": int(time.time()) + 600, "payload": payload}
        return {"body": body, "signatures": [k.sign("tx", body)]}

    def heights(self, only=None):
        return [get(m.url + "/bft/status")["height"] for m in (only or self.members) if m.server]

    def wait_height(self, h, only=None, seconds=40):
        end = time.time() + seconds
        while time.time() < end:
            if all(x >= h for x in self.heights(only)):
                return True
            time.sleep(0.1)
        return False

    def close(self):
        for m in self.members:
            m.stop()


@pytest.fixture
def network(tmp_path):
    n = Network(tmp_path)
    yield n
    n.close()


def cell(net, name, nonce):
    return net.tx("create_cell", {"cell_id": name, "federation": "F5-Operacional"}, nonce=nonce)


def heads(net):
    return {get(m.url + "/bft/status")["head"] for m in net.members if m.server}


def test_four_nodes_over_http_commit_and_converge(network):
    code, body = post(network.members[0].url + "/v3/tx", cell(network, "h1", 0))
    assert code == 202 and body["status"] == "ACCEPTED"
    assert network.wait_height(1)
    assert len(heads(network)) == 1
    entries = get(network.members[2].url + "/bft/entries?after=0")["entries"]
    assert entries[0]["commit"]["sigs"] and len(entries[0]["commit"]["sigs"]) >= 3


def test_a_node_goes_down_the_rest_continue_and_it_catches_up_after_restart(network):
    down = network.members[3]
    down.stop()
    live = network.members[:3]
    assert post(live[0].url + "/v3/tx", cell(network, "a", 0))[0] == 202
    assert network.wait_height(1, only=live)
    assert post(live[1].url + "/v3/tx", cell(network, "b", 1))[0] == 202
    assert network.wait_height(2, only=live)
    down.start(network.peers_of(down))  # vuelve con su disco: ve el ledger re-verificado
    assert network.wait_height(2)       # y se pone al día por transferencia de estado
    assert len(heads(network)) == 1


def test_silent_proposer_over_http_changes_round(network):
    proposer = network.members[0].node.v.proposer(1, 0)
    victim = next(m for m in network.members if m.key.did == proposer)
    victim.stop()
    live = [m for m in network.members if m is not victim]
    assert post(live[0].url + "/v3/tx", cell(network, "r", 0))[0] == 202
    assert network.wait_height(1, only=live)
    entry = get(live[0].url + "/bft/entries?after=0")["entries"][0]
    assert entry["commit"]["round"] >= 1


def test_forged_or_garbage_messages_do_not_change_anything(network):
    m = network.members[0]
    before = get(m.url + "/bft/status")
    liar = Keypair.generate()  # no es validador
    from msr import commit
    body = commit.vote_body(network.chain, 1, 0, "precommit", "aa" * 32)
    fake = {"t": "vote", "height": 1, "round": 0, "kind": "precommit", "hash": "aa" * 32,
            "sig": liar.sign("vote", body)}
    assert post(m.url + "/bft/msg", fake)[0] == 200  # se acepta el sobre, se descarta el voto
    real = network.members[1].key  # un validador real, pero el hash no coincide con su firma
    good_body = commit.vote_body(network.chain, 1, 0, "precommit", "bb" * 32)
    tampered = {"t": "vote", "height": 1, "round": 0, "kind": "precommit", "hash": "cc" * 32,
                "sig": real.sign("vote", good_body)}
    post(m.url + "/bft/msg", tampered)
    assert post(m.url + "/bft/msg", None, raw=b"{not json")[0] == 400
    assert post(m.url + "/bft/msg", {"t": "otro"})[0] == 400
    assert post(m.url + "/bft/msg", None, raw=b"x" * (netbft.MAX_BODY + 10))[0] == 413
    assert post(m.url + "/v3/tx", {"body": 1})[0] in (400, 422)
    time.sleep(0.5)
    after = get(m.url + "/bft/status")
    assert after["height"] == before["height"] == 0 and after["evidence"] == 0


def test_rejects_transactions_that_would_fail(network):
    bad = cell(network, "x", 7)  # nonce equivocado
    code, body = post(network.members[0].url + "/v3/tx", bad)
    assert code == 422 and body["code"] == "BAD_NONCE"


def test_peers_must_be_other_genesis_validators(tmp_path):
    n = Network(tmp_path / "x")
    try:
        with pytest.raises(Exception):
            netbft.BftNode(n.members[0].node.v.ledger, n.members[0].key,
                           {Keypair.generate().did: "http://127.0.0.1:1"})
    finally:
        n.close()


def test_consensus_survives_network_latency_and_jitter(network, monkeypatch):
    """Latencia de 40-160 ms en cada mensaje entre validadores (no sustituye una prueba
    entre máquinas distintas, pero ejercita temporizadores y retransmisión con retraso)."""
    import random
    real = urllib.request.urlopen
    rng = random.Random(7)

    def slow(req, *a, **kw):
        if "/bft/msg" in getattr(req, "full_url", ""):
            time.sleep(rng.uniform(0.04, 0.16))
        return real(req, *a, **kw)
    monkeypatch.setattr(netbft.urllib.request, "urlopen", slow)
    for nonce in range(3):
        assert post(network.members[nonce].url + "/v3/tx", cell(network, f"lat{nonce}", nonce))[0] == 202
        assert network.wait_height(nonce + 1, seconds=60)
    assert len(heads(network)) == 1
