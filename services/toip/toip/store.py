"""Registro append-only en SQLite con cadena de hashes y árbol de Merkle."""
import hashlib
import json
import sqlite3
import threading
from typing import Any, Dict, List, Optional, Tuple

from . import merkle
from .canon import canonical_bytes
from .core import b64, now_iso, record_hash, unb64, verify_signature, key_id_of, TOIPError

GENESIS = "0" * 64

SCHEMA = """
CREATE TABLE IF NOT EXISTS issuers(key_id TEXT PRIMARY KEY, issuer_id TEXT NOT NULL, public_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'SELF_REGISTERED', registered_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS log(seq INTEGER PRIMARY KEY AUTOINCREMENT, record_id TEXT NOT NULL UNIQUE,
  record_hash TEXT NOT NULL, prev_entry_hash TEXT NOT NULL, entry_hash TEXT NOT NULL, rtype TEXT NOT NULL,
  content_sha256 TEXT, record_json TEXT NOT NULL, content BLOB, appended_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_log_content ON log(content_sha256);
CREATE TRIGGER IF NOT EXISTS log_no_update BEFORE UPDATE ON log BEGIN SELECT RAISE(ABORT,'log is append-only'); END;
CREATE TRIGGER IF NOT EXISTS log_no_delete BEFORE DELETE ON log BEGIN SELECT RAISE(ABORT,'log is append-only'); END;
"""


def entry_hash(prev: str, rhash: str) -> str:
    return hashlib.sha256(bytes.fromhex(prev) + bytes.fromhex(rhash)).hexdigest()


class Store:
    def __init__(self, path: str = ":memory:"):
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.db.row_factory = sqlite3.Row
        self.lock = threading.RLock()
        with self.lock:
            self.db.executescript(SCHEMA)
            self.db.commit()

    def close(self):
        self.db.close()

    # emisores
    def put_issuer(self, issuer_id: str, public_b64: str, status="SELF_REGISTERED") -> str:
        raw = unb64(public_b64)
        if len(raw) != 32:
            raise TOIPError("Clave pública Ed25519 inválida")
        kid = key_id_of(raw)
        with self.lock:
            row = self.db.execute("SELECT * FROM issuers WHERE key_id=?", (kid,)).fetchone()
            if row:
                if row["issuer_id"] != issuer_id:
                    raise TOIPError("La clave ya está registrada para otro emisor")
                return kid
            self.db.execute("INSERT INTO issuers VALUES(?,?,?,?,?)", (kid, issuer_id, public_b64, status, now_iso()))
            self.db.commit()
        return kid

    def get_issuer(self, key_id: str) -> Optional[Dict[str, Any]]:
        r = self.db.execute("SELECT * FROM issuers WHERE key_id=?", (key_id,)).fetchone()
        return dict(r) if r else None

    def set_issuer_status(self, key_id: str, status: str):
        with self.lock:
            self.db.execute("UPDATE issuers SET status=? WHERE key_id=?", (status, key_id))
            self.db.commit()

    # log
    def size(self) -> int:
        return self.db.execute("SELECT COUNT(*) FROM log").fetchone()[0]

    def append(self, record: Dict[str, Any], content: Optional[bytes] = None) -> Dict[str, Any]:
        rid = record["payload"]["record_id"]
        rh = record_hash(record)
        with self.lock:
            last = self.db.execute("SELECT entry_hash FROM log ORDER BY seq DESC LIMIT 1").fetchone()
            prev = last["entry_hash"] if last else GENESIS
            eh = entry_hash(prev, rh)
            csha = record["payload"].get("content", {}).get("sha256")
            try:
                cur = self.db.execute(
                    "INSERT INTO log(record_id,record_hash,prev_entry_hash,entry_hash,rtype,content_sha256,record_json,content,appended_at)"
                    " VALUES(?,?,?,?,?,?,?,?,?)",
                    (rid, rh, prev, eh, record["payload"]["type"], csha,
                     canonical_bytes(record).decode("utf-8"), content, now_iso()))
            except sqlite3.IntegrityError:
                raise TOIPError("record_id duplicado")
            self.db.commit()
            return {"seq": cur.lastrowid, "index": cur.lastrowid - 1, "record_hash": rh, "entry_hash": eh}

    def get(self, record_id: str) -> Optional[Dict[str, Any]]:
        r = self.db.execute("SELECT * FROM log WHERE record_id=?", (record_id,)).fetchone()
        if not r:
            return None
        return {"seq": r["seq"], "record": json.loads(r["record_json"]), "record_hash": r["record_hash"],
                "entry_hash": r["entry_hash"], "content": r["content"], "appended_at": r["appended_at"]}

    def by_content_sha256(self, sha: str) -> List[Dict[str, Any]]:
        rows = self.db.execute("SELECT record_id FROM log WHERE content_sha256=? AND rtype='DOCUMENT' ORDER BY seq", (sha,)).fetchall()
        return [self.get(r["record_id"]) for r in rows]

    def record_hashes(self) -> List[bytes]:
        return [bytes.fromhex(r["record_hash"]) for r in self.db.execute("SELECT record_hash FROM log ORDER BY seq")]

    def leaf_hashes(self) -> List[bytes]:
        return [merkle.leaf_hash(h) for h in self.record_hashes()]

    def tree_root(self) -> bytes:
        return merkle.root(self.leaf_hashes())

    def inclusion(self, record_id: str) -> Optional[Dict[str, Any]]:
        e = self.get(record_id)
        if not e:
            return None
        leaves = self.leaf_hashes()
        idx = e["seq"] - 1
        return {"record_id": record_id, "leaf_index": idx, "tree_size": len(leaves),
                "record_hash": e["record_hash"], "audit_path": [h.hex() for h in merkle.inclusion_path(idx, leaves)],
                "root_hash": merkle.root(leaves).hex()}

    def integrity(self) -> Dict[str, Any]:
        problems: List[str] = []
        prev = GENESIS
        rows = self.db.execute("SELECT * FROM log ORDER BY seq").fetchall()
        for i, r in enumerate(rows, 1):
            rec = json.loads(r["record_json"])
            if r["seq"] != i:
                problems.append(f"seq {r['seq']}: hueco en la secuencia")
            if record_hash(rec) != r["record_hash"]:
                problems.append(f"seq {r['seq']}: record_hash no coincide")
            if r["prev_entry_hash"] != prev or entry_hash(prev, r["record_hash"]) != r["entry_hash"]:
                problems.append(f"seq {r['seq']}: cadena rota")
            prev = r["entry_hash"]
            iss = self.get_issuer(rec["payload"]["issuer"]["key_id"])
            if not iss or not verify_signature(rec, unb64(iss["public_key"])):
                problems.append(f"seq {r['seq']}: firma inválida o emisor desconocido")
        return {"ok": not problems, "entries": len(rows), "problems": problems}
