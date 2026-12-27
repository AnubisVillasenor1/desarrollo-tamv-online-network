"""Banco de pruebas del nodo. Mide en ESTA máquina; los números no son una promesa."""
import json
import platform
import sys
import tempfile
import time
from pathlib import Path

from msr import crypto
from msr.cli import init_network
from msr.ledger import Ledger


def main(n=200):
    tmp = Path(tempfile.mkdtemp())
    init_network(tmp / "net", "bench", plaintext=True)
    keys = {p.stem: crypto.Keypair.load(p) for p in (tmp / "net" / "keys").glob("*.key")}
    now = int(time.time())

    def build(count, offset=0):
        ledger_state = ledger.state
        user = keys["council-1"]
        nonce = ledger_state.tables["identities"][user.did]["nonce"] + offset
        out = []
        for i in range(count):
            body = {"chain": ledger_state.chain, "type": "create_cell", "actor": user.did,
                    "nonce": nonce + i, "expires": now + 3000,
                    "payload": {"cell_id": f"b{offset}-{i}-{time.time_ns()}",
                                "federation": "F5-Operacional"}}
            out.append({"body": body, "signatures": [user.sign("tx", body)]})
        return out

    ledger = Ledger(tmp / "net", keys["node"])
    t = time.perf_counter(); sample = build(n); sign_s = time.perf_counter() - t
    t = time.perf_counter()
    for tx in sample[:n // 2]:
        ledger.submit(tx)
    single = (n // 2) / (time.perf_counter() - t)
    t = time.perf_counter()
    results = ledger.submit_many(sample[n // 2:])
    batch = len(results) / (time.perf_counter() - t)
    ledger.close()
    t = time.perf_counter()
    reopened = Ledger(tmp / "net", keys["node"])
    replay = reopened.core.seq / (time.perf_counter() - t)
    reopened.close()
    print(json.dumps({
        "machine": platform.platform(), "python": sys.version.split()[0], "entries": n,
        "sign_tx_per_s": round(n / sign_s, 1), "submit_single_tx_per_s": round(single, 1),
        "submit_batch_tx_per_s": round(batch, 1), "replay_entries_per_s": round(replay, 1),
        "note": "firma híbrida Ed25519 + ML-DSA-65; una sola CPU; SQLite synchronous=FULL"},
        indent=2))


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 200)
