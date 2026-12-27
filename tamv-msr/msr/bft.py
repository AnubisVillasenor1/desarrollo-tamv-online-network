"""Consenso BFT de 3 fases (propuesta, prevoto, precommit) al estilo Tendermint.

Con n = 3f + 1 validadores tolera f fallos bizantinos: seguridad (nunca dos entradas
distintas en la misma altura) mientras haya <= f validadores deshonestos, y avance
mientras haya conectividad con >2/3. Sin red síncrona no hay avance, pero tampoco
bifurcación. El transporte es abstracto: `Validator` recibe y devuelve mensajes; los
tiempos de espera los dispara quien lo ejecute (`Cluster` en pruebas)."""
import time

from . import commit, crypto
from .codec import Rejected, hobj
from .ledger import Ledger

MAX_DRIFT = 60  # segundos de adelanto aceptados respecto al reloj local


def proposal_body(chain, height, round_, entry_hash, valid_round):
    return {"chain": chain, "height": height, "round": round_, "entry_hash": entry_hash,
            "valid_round": valid_round}


class Validator:
    def __init__(self, ledger: Ledger, key: crypto.Keypair, clock=time.time):
        self.ledger, self.key, self.clock = ledger, key, clock
        genesis = ledger.genesis
        self.table = commit.validators_of(genesis)
        self.order = list(self.table)
        assert key.did in self.table, "la clave no es de un validador del génesis"
        self.n, self.q = len(self.order), commit.quorum(len(self.order))
        self.chain = ledger.state.chain
        self.mempool: dict[str, dict] = {}
        self.evidence: list[dict] = []
        self.out: list[dict] = []
        self._new_height()

    # --- estado por altura ------------------------------------------------------
    def _new_height(self):
        self.height = self.ledger.core.seq + 1
        self.round, self.step = -1, "idle"
        self.locked = None        # (ronda, hash) del último precommit emitido por valor
        self.valid = None         # (ronda, entrada) vista con >2/3 de prevotos
        self.proposals: dict[tuple, dict] = {}  # (ronda, hash) -> mensaje de propuesta
        self.votes: dict[tuple, dict] = {}      # (ronda, tipo) -> {did: voto}
        self.sent: set[tuple] = set()

    def proposer(self, height, round_):
        return self.order[(height - 1 + round_) % self.n]

    def drain(self):
        out, self.out = self.out, []
        return out

    # --- entrada -----------------------------------------------------------------
    def receive(self, msg: dict):
        try:
            kind = msg["t"]
            {"tx": self._on_tx, "proposal": self._on_proposal, "vote": self._on_vote}[kind](msg)
            if self.step == "idle" and (self.proposals or self.votes):
                self._start_round(0)  # el resto ya trabaja en esta altura: me uno
            self._progress()
        except (Rejected, KeyError, TypeError, ValueError):
            pass  # mensaje inválido: se ignora, nunca cambia el estado
        return self.drain()

    def kick(self):
        """Empieza la ronda 0 si hay trabajo."""
        if self.step == "idle" and self.mempool:
            self._start_round(0)
            self._progress()
        return self.drain()

    def on_timeout(self):
        """El plazo de la fase actual venció. Lo invoca el reloj del nodo (o la simulación)."""
        if self.step == "propose":
            self._cast("prevote", self.round, None)
            self.step = "prevote"
        elif self.step == "prevote":
            self._cast("precommit", self.round, None)
            self.step = "precommit"
        elif self.step == "precommit":
            self._start_round(self.round + 1)
        self._progress()
        return self.drain()

    # --- mensajes ------------------------------------------------------------------
    MAX_MEMPOOL = 5000

    def _on_tx(self, msg):
        tx = msg["tx"]
        tx_hash = hobj("tx", tx["body"])
        if tx_hash in self.mempool:
            return
        commit.need(len(self.mempool) < self.MAX_MEMPOOL, "MEMPOOL_FULL")
        with self.ledger.lock:  # solo entra lo que hoy sería válido: firmas, nonce y reglas
            self.ledger.core.prepare(tx, max(int(self.clock()), self.ledger.core.ts))
        self.mempool[tx_hash] = tx

    def gossip_state(self):
        """Mis propuestas y votos de esta altura, para reenviarlos: sin esto, un mensaje
        perdido (par caído, red cortada) dejaría a un nodo sin enterarse de la ronda."""
        mine = [m for m in self.proposals.values() if m["from"] == self.key.did]
        for slot in self.votes.values():
            mine += [v for did, v in slot.items() if did == self.key.did]
        return mine

    def _sign_vote(self, kind, round_, value):
        body = commit.vote_body(self.chain, self.height, round_, kind, value)
        return {"t": "vote", "height": self.height, "round": round_, "kind": kind, "hash": value,
                "sig": self.key.sign("vote", body)}

    def _cast(self, kind, round_, value):
        if (round_, kind) in self.sent:
            return
        self.sent.add((round_, kind))
        vote = self._sign_vote(kind, round_, value)
        self._store_vote(vote)
        self.out.append(vote)

    def _store_vote(self, vote):
        did = vote["sig"]["signer"]
        slot = self.votes.setdefault((vote["round"], vote["kind"]), {})
        if did in slot:
            if slot[did]["hash"] != vote["hash"]:
                self.evidence.append({"type": "equivocation", "validator": did,
                                      "height": self.height, "round": vote["round"],
                                      "kind": vote["kind"], "a": slot[did], "b": vote})
            return
        slot[did] = vote

    def _on_vote(self, vote):
        if vote["height"] != self.height or vote["kind"] not in ("prevote", "precommit"):
            return
        did = vote["sig"]["signer"]
        commit.need(did in self.table and type(vote["round"]) is int and vote["round"] >= 0,
                    "BAD_VOTE")
        body = commit.vote_body(self.chain, vote["height"], vote["round"], vote["kind"],
                                vote["hash"])
        crypto.verify(self.table[did], "vote", body, vote["sig"])
        self._store_vote({k: vote[k] for k in ("t", "height", "round", "kind", "hash", "sig")})

    def _on_proposal(self, msg):
        if msg["height"] != self.height:
            return
        entry, round_ = msg["entry"], msg["round"]
        commit.need(msg["from"] == self.proposer(self.height, round_), "BAD_PROPOSER")
        body = proposal_body(self.chain, self.height, round_, entry["entry_hash"],
                             msg["valid_round"])
        crypto.verify(self.table[msg["from"]], "proposal", body, msg["sig"])
        same_round = [m for (r, _), m in self.proposals.items() if r == round_]
        if any(m["entry"]["entry_hash"] != entry["entry_hash"] for m in same_round):
            self.evidence.append({"type": "equivocation", "validator": msg["from"],
                                  "height": self.height, "round": round_, "kind": "proposal",
                                  "a": same_round[0]["sig"], "b": msg["sig"]})
            return
        self.proposals[(round_, entry["entry_hash"])] = msg

    # --- reglas --------------------------------------------------------------------
    def _start_round(self, round_):
        self.round, self.step = round_, "propose"
        if self.proposer(self.height, round_) == self.key.did:
            self._propose(round_)

    def _propose(self, round_):
        if self.valid:  # re-propone lo que ya vio con >2/3 de prevotos
            valid_round, entry = self.valid
        else:
            valid_round, entry = -1, self._build_entry()
        if entry is None:
            return
        body = proposal_body(self.chain, self.height, round_, entry["entry_hash"], valid_round)
        pol = ([v["sig"] for v in self.votes.get((valid_round, "prevote"), {}).values()
                if v["hash"] == entry["entry_hash"]] if valid_round >= 0 else [])
        msg = {"t": "proposal", "height": self.height, "round": round_, "entry": entry,
               "valid_round": valid_round, "pol": pol, "from": self.key.did,
               "sig": self.key.sign("proposal", body)}
        self.proposals[(round_, entry["entry_hash"])] = msg
        self.out.append(msg)

    def _build_entry(self):
        ts = max(int(self.clock()), self.ledger.core.ts)
        for tx_hash, tx in list(self.mempool.items()):
            try:
                with self.ledger.lock:
                    entry = self.ledger.core.prepare(tx, ts)[0]
                return entry
            except Rejected:
                del self.mempool[tx_hash]  # nonce viejo, vencida o inválida
        return None

    def _acceptable(self, entry) -> bool:
        core = self.ledger.core
        try:
            if (entry["seq"] != self.height or entry["prev"] != core.head
                    or entry["ts"] < core.ts or entry["ts"] > int(self.clock()) + MAX_DRIFT):
                return False
            with self.ledger.lock:
                expected = core.prepare(entry["tx"], entry["ts"])[0]
            return all(expected[k] == entry[k] for k in
                       ("seq", "ts", "prev", "tx_hash", "delta_hash", "entry_hash"))
        except (Rejected, KeyError, TypeError):
            return False

    def _tally(self, round_, kind):
        counts: dict = {}
        for vote in self.votes.get((round_, kind), {}).values():
            counts[vote["hash"]] = counts.get(vote["hash"], 0) + 1
        return counts

    def _polka(self, round_, value, sigs):
        body = commit.vote_body(self.chain, self.height, round_, "prevote", value)
        try:
            commit.verify_votes(self.table, body, sigs, self.q)
            return True
        except Rejected:
            return False

    def _progress(self):
        changed = True
        while changed and self.step != "idle":
            changed = False
            if self._try_commit():
                return
            # saltar a una ronda posterior si f+1 validadores ya están en ella
            ahead = {}
            for (round_, _), slot in self.votes.items():
                if round_ > self.round:
                    ahead.setdefault(round_, set()).update(slot)
            for round_, who in sorted(ahead.items()):
                if len(who) >= (self.n - 1) // 3 + 1:
                    self._start_round(round_)
                    changed = True
                    break
            if self.step == "propose":
                changed |= self._maybe_prevote()
            if self.step == "prevote":
                changed |= self._maybe_precommit()

    def _maybe_prevote(self):
        candidates = [m for (r, _), m in self.proposals.items() if r == self.round]
        if not candidates:
            return False
        msg = candidates[0]
        entry, hash_ = msg["entry"], msg["entry"]["entry_hash"]
        ok = self._acceptable(entry)
        if ok and self.locked and self.locked[1] != hash_:
            vr, pol = msg["valid_round"], msg.get("pol", [])
            ok = (self.locked[0] <= vr < self.round and self._polka(vr, hash_, pol))
        self._cast("prevote", self.round, hash_ if ok else None)
        self.step = "prevote"
        return True

    def _maybe_precommit(self):
        for value, count in self._tally(self.round, "prevote").items():
            if value is not None and count >= self.q:
                entry = next((m["entry"] for (r, h), m in self.proposals.items()
                              if r == self.round and h == value), None)
                if entry is not None and self._acceptable(entry):
                    self.locked, self.valid = (self.round, value), (self.round, entry)
                    self._cast("precommit", self.round, value)
                    self.step = "precommit"
                    return True
        return False

    def _try_commit(self):
        for (round_, kind), slot in list(self.votes.items()):
            if kind != "precommit":
                continue
            for value, count in self._tally(round_, kind).items():
                if value is None or count < self.q:
                    continue
                msg = next((m for (r, h), m in self.proposals.items()
                            if r == round_ and h == value), None)
                if msg is None:
                    self.need_sync = True
                    continue
                sigs = [v["sig"] for v in slot.values() if v["hash"] == value]
                entry = {**msg["entry"], "commit": {"round": round_, "sigs": sigs}}
                self.ledger.ingest(entry)
                done = {hobj("tx", entry["tx"]["body"])}
                self.mempool = {h: t for h, t in self.mempool.items() if h not in done}
                self._new_height()
                if self.mempool:
                    self._start_round(0)
                return True
        return False

    need_sync = False

    def catch_up(self, entries):
        """Transferencia de estado: las entradas llegan con su certificado y se verifican."""
        for entry in entries:
            if entry["seq"] == self.ledger.core.seq + 1:
                self.ledger.ingest(entry)
        self.need_sync = False
        self._new_height()
        if self.mempool:
            self._start_round(0)
            self._progress()
        return self.drain()


class Cluster:
    """Red simulada determinista: cola FIFO, validadores caídos y filtros bizantinos."""

    def __init__(self, validators: dict[str, Validator]):
        self.v, self.down, self.queue = validators, set(), []
        self.filter = lambda src, dst, msg: msg   # devuelve el mensaje (o None) a entregar
        self.delivered = 0

    def broadcast(self, src, msgs):
        for msg in msgs:
            for dst in self.v:
                self.queue.append((src, dst, msg))

    def submit(self, tx):
        self.broadcast(None, [{"t": "tx", "tx": tx}])

    def _pump(self, limit=100000):
        while self.queue and limit:
            limit -= 1
            src, dst, msg = self.queue.pop(0)
            if dst in self.down or (src in self.down):
                continue
            msg = self.filter(src, dst, msg)
            if msg is None:
                continue
            self.delivered += 1
            self.broadcast(dst, self.v[dst].receive(msg))

    def height(self):
        return max(v.ledger.core.seq for d, v in self.v.items() if d not in self.down)

    def run(self, target_height, max_timeouts=40):
        """Avanza hasta que algún validador activo alcance `target_height`."""
        for did, v in self.v.items():  # re-difusión: quien estuvo caído también las recibe
            if did not in self.down:
                self.broadcast(did, [{"t": "tx", "tx": t} for t in v.mempool.values()])
        self._pump()  # primero llegan las transacciones a todos
        for did, v in self.v.items():
            if did not in self.down:
                self.broadcast(did, v.kick())
        timeouts = 0
        while True:
            self._pump()
            alive = [d for d in self.v if d not in self.down]
            best = max(self.v[d].ledger.core.seq for d in alive)
            for d in alive:  # los rezagados piden estado a un par
                v = self.v[d]
                if v.ledger.core.seq < best:
                    peer = next(p for p in alive if self.v[p].ledger.core.seq == best)
                    self.broadcast(d, v.catch_up(self.v[peer].ledger.entries(v.ledger.core.seq)))
            self._pump()
            if self.height() >= target_height or timeouts >= max_timeouts:
                return self.height()
            timeouts += 1
            for d in alive:
                self.broadcast(d, self.v[d].on_timeout())
