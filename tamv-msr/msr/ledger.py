"""Ledger append-only en SQLite. El estado se reconstruye re-ejecutando todo."""
import fcntl
import json
import sqlite3
import threading
import time
from pathlib import Path

from . import commit, crypto, rules
from .codec import Rejected, canonical, hobj, loads

SCHEMA = """
CREATE TABLE IF NOT EXISTS entries(seq INTEGER PRIMARY KEY, entry_hash TEXT UNIQUE NOT NULL,
                                   data TEXT NOT NULL);
CREATE TRIGGER IF NOT EXISTS entries_no_update BEFORE UPDATE ON entries
  BEGIN SELECT RAISE(ABORT, 'append-only'); END;
CREATE TRIGGER IF NOT EXISTS entries_no_delete BEFORE DELETE ON entries
  BEGIN SELECT RAISE(ABORT, 'append-only'); END;
"""


def entry_header(entry: dict) -> dict:
    return {"seq": entry["seq"], "ts": entry["ts"], "prev": entry["prev"],
            "tx_hash": entry["tx_hash"], "sigs_hash": hobj("sigs", entry["tx"]["signatures"]),
            "delta_hash": entry["delta_hash"]}


class Replayer:
    """Verifica entradas una a una. La usan el nodo y cualquier auditor externo."""

    def __init__(self, genesis: dict):
        self.state = rules.State(genesis)
        self.node_public = genesis["node_public"]
        self.validators = commit.validators_of(genesis)
        self.seq, self.head, self.ts = 0, self.state.chain, genesis["created"]
        self.history: dict[str, list[int]] = {}  # célula -> seq que la tocaron
        self.sealed: dict[str, tuple[str, str]] = {}  # entry_hash -> (época, federación)

    def prepare(self, tx, ts):
        tx_hash, changes, federation = rules.evaluate(self.state, tx, ts)
        entry = {"seq": self.seq + 1, "ts": ts, "prev": self.head, "tx": tx, "tx_hash": tx_hash,
                 "delta_hash": hobj("delta", changes)}
        entry["entry_hash"] = hobj("entry", entry_header(entry))
        return entry, changes, federation

    def advance(self, entry, changes, federation):
        self.state.apply(changes)
        for table, key, value in changes:
            if table == "cells":
                self.history.setdefault(key, []).append(entry["seq"])
            elif table == "anchors":
                for fed, leaves in value["leaves"].items():
                    self.sealed.update({h: (key, fed) for h in leaves})
        if federation is None:
            self.state.pending = []
        else:
            self.state.pending.append((federation, entry["entry_hash"]))
        self.seq, self.head, self.ts = entry["seq"], entry["entry_hash"], entry["ts"]

    def replay(self, entry: dict):
        bft = bool(self.validators)
        rules.fields(entry, {"seq": int, "ts": int, "prev": str, "tx": dict, "tx_hash": str,
                             "delta_hash": str, "entry_hash": str,
                             **({"commit": dict} if bft else {"node_signature": dict})})
        rules.need(entry["seq"] == self.seq + 1, "CHAIN_GAP", f"seq {entry['seq']}")
        rules.need(entry["prev"] == self.head, "CHAIN_BROKEN", f"seq {entry['seq']}")
        rules.need(entry["ts"] >= self.ts, "CHAIN_TIME", f"seq {entry['seq']}")
        expected, changes, federation = self.prepare(entry["tx"], entry["ts"])
        for key in ("tx_hash", "delta_hash", "entry_hash"):
            rules.need(expected[key] == entry[key], "CHAIN_TAMPERED", f"{key} seq {entry['seq']}")
        if bft:  # red BFT: la finalidad la da el certificado de >2/3 de validadores
            commit.verify_commit(self.state.genesis, self.state.chain, entry)
        else:
            crypto.verify(self.node_public, "entry", entry["entry_hash"], entry["node_signature"])
        self.advance(entry, changes, federation)


class Ledger:
    def __init__(self, data_dir, node_key: crypto.Keypair | None = None, clock=time.time):
        """Sin `node_key` el nodo es una réplica verificadora: solo acepta entradas ya
        firmadas por el líder y las re-ejecuta una a una."""
        self.dir = Path(data_dir)
        self.genesis = loads((self.dir / "genesis.json").read_bytes())
        rules.need(node_key is None or node_key.public == self.genesis["node_public"],
                   "WRONG_NODE_KEY")
        self.key, self.clock, self.lock = node_key, clock, threading.RLock()
        # Un solo escritor por directorio de datos.
        self._lockfile = open(self.dir / "node.lock", "w")
        try:
            fcntl.flock(self._lockfile, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            self._lockfile.close()
            raise Rejected("ALREADY_RUNNING", str(self.dir))
        self.db = sqlite3.connect(self.dir / "ledger.db", check_same_thread=False,
                                  isolation_level=None)
        self.db.execute("PRAGMA journal_mode=WAL")
        self.db.execute("PRAGMA synchronous=FULL")
        self.db.executescript(SCHEMA)
        self.core = Replayer(self.genesis)
        for (data,) in self.db.execute("SELECT data FROM entries ORDER BY seq"):
            self.core.replay(loads(data))
        self.core.state.check_invariants()

    @property
    def replica(self):
        return self.key is None

    @property
    def state(self):
        return self.core.state

    def close(self):
        self.db.close()
        self._lockfile.close()

    def _now(self):
        return max(int(self.clock()), self.core.ts)

    def ingest(self, entry: dict) -> dict:
        """Réplica: verifica la entrada del líder con las mismas reglas y la guarda."""
        rules.need(self.replica, "NOT_A_REPLICA")
        with self.lock:
            self.core.replay(entry)
            self.db.execute("INSERT INTO entries VALUES(?,?,?)",
                            (entry["seq"], entry["entry_hash"], canonical(entry).decode()))
            return {"seq": entry["seq"], "entry_hash": entry["entry_hash"]}

    def submit(self, tx: dict) -> dict:
        rules.need(not self.replica, "READ_ONLY_REPLICA", "envía las transacciones al líder")
        rules.need(not self.core.validators, "USE_CONSENSUS",
                   "esta red es BFT: las entradas las confirman los validadores")
        with self.lock:
            canonical(tx)
            entry, changes, federation = self.core.prepare(tx, self._now())
            entry["node_signature"] = self.key.sign("entry", entry["entry_hash"])
            self.db.execute("INSERT INTO entries VALUES(?,?,?)",
                            (entry["seq"], entry["entry_hash"], canonical(entry).decode()))
            self.core.advance(entry, changes, federation)
            return {"seq": entry["seq"], "tx_hash": entry["tx_hash"],
                    "entry_hash": entry["entry_hash"], "status": "APPROVED"}

    def _reload(self):
        self.core = Replayer(self.genesis)
        for (data,) in self.db.execute("SELECT data FROM entries ORDER BY seq"):
            self.core.replay(loads(data))

    def submit_many(self, txs: list) -> list:
        """Lote: una sola escritura durable (un fsync) para todo el grupo. Cada
        transacción se valida por separado; las inválidas se informan y no afectan al resto."""
        rules.need(not self.replica, "READ_ONLY_REPLICA", "envía las transacciones al líder")
        rules.need(not self.core.validators, "USE_CONSENSUS",
                   "esta red es BFT: las entradas las confirman los validadores")
        rules.need(1 <= len(txs) <= 1000, "BAD_SCHEMA", "1 a 1000 transacciones por lote")
        results = []
        with self.lock:
            self.db.execute("BEGIN IMMEDIATE")
            try:
                ts = self._now()
                for tx in txs:
                    try:
                        canonical(tx)
                        entry, changes, federation = self.core.prepare(tx, ts)
                    except Rejected as error:
                        results.append({"status": "REJECTED", "code": error.code,
                                        "detail": error.detail})
                        continue
                    entry["node_signature"] = self.key.sign("entry", entry["entry_hash"])
                    self.db.execute("INSERT INTO entries VALUES(?,?,?)",
                                    (entry["seq"], entry["entry_hash"], canonical(entry).decode()))
                    self.core.advance(entry, changes, federation)
                    results.append({"seq": entry["seq"], "tx_hash": entry["tx_hash"],
                                    "entry_hash": entry["entry_hash"], "status": "APPROVED"})
                self.db.execute("COMMIT")
            except BaseException:
                self.db.execute("ROLLBACK")
                self._reload()  # la memoria vuelve a coincidir con lo que quedó en disco
                raise
        return results

    def simulate(self, tx: dict) -> dict:
        with self.lock:
            tx_hash, changes, _ = rules.evaluate(self.state, tx, self._now(), "tx-sim")
            return {"status": "WOULD_APPROVE", "tx_hash": tx_hash,
                    "cells": [v for t, _, v in changes if t == "cells"]}

    def entries(self, after=0, limit=100):
        with self.lock:
            rows = self.db.execute("SELECT data FROM entries WHERE seq>? ORDER BY seq LIMIT ?",
                                   (after, limit)).fetchall()
        return [json.loads(r[0]) for r in rows]

    def by_hash(self, entry_hash):
        with self.lock:
            row = self.db.execute("SELECT data FROM entries WHERE entry_hash=?",
                                  (entry_hash,)).fetchone()
        return json.loads(row[0]) if row else None

    def cell_history(self, cell_id: str, limit: int = 100):
        with self.lock:
            seqs = self.core.history.get(cell_id, [])[-limit:]
            marks = ",".join("?" * len(seqs))
            rows = self.db.execute(f"SELECT data FROM entries WHERE seq IN ({marks}) ORDER BY seq",
                                   seqs).fetchall()
        return [json.loads(r[0]) for r in rows]

    def inclusion_proof(self, entry_hash: str):
        from . import merkle
        with self.lock:
            if entry_hash not in self.core.sealed:
                return None
            epoch, fed = self.core.sealed[entry_hash]
            anchor = self.state.tables["anchors"][epoch]
        leaves, names = anchor["leaves"][fed], rules.FEDERATIONS
        items = [f"{f}:{anchor['federation_roots'][f]}" for f in names]
        return {"entry_hash": entry_hash, "epoch": anchor["epoch"], "federation": fed,
                "federation_path": merkle.proof(leaves, leaves.index(entry_hash)),
                "master_path": merkle.proof(items, names.index(fed)),
                "master_msr_root": anchor["master_msr_root"]}


def verify_proof(proof: dict, trusted_master_root: str, expected_entry_hash: str) -> bool:
    """Prueba que ESA entrada está bajo ESA raíz. La época declarada no se verifica."""
    from . import merkle, rules
    try:
        if (proof["entry_hash"] != expected_entry_hash
                or proof["federation"] not in rules.FEDERATIONS):
            return False
        fed_root = merkle.climb(proof["entry_hash"], proof["federation_path"])
        return merkle.climb(f"{proof['federation']}:{fed_root}",
                            proof["master_path"]) == trusted_master_root
    except (KeyError, TypeError, ValueError):
        return False
