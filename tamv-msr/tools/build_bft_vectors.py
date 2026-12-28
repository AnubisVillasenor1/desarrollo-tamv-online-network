"""Genera un vector BFT real: génesis con 4 validadores y 3 entradas con certificado.
Solo contiene claves PÚBLICAS. Lo consumen el verificador de Python y el cliente ligero
de TypeScript (`lib/msr/bft-light-client.ts`). Ejecutar desde `tamv-msr/`:
    python tools/build_bft_vectors.py [salida.json]"""
import json
import shutil
import sys
import tempfile
from pathlib import Path

from msr import bft
from msr.cli import init_network
from msr.codec import canonical, hobj
from msr.crypto import Keypair
from msr.ledger import Ledger

NOW = 2_000_000_000


def build(out: Path):
    root = Path(tempfile.mkdtemp())
    init_network(root / "v1", "vector-net", plaintext=True, validators=4)
    keys = {p.stem: Keypair.load(p) for p in (root / "v1" / "keys").glob("*.key")}
    validators = {}
    for i in range(1, 5):
        d = root / f"v{i}"
        d.mkdir(exist_ok=True)
        if i > 1:
            shutil.copy(root / "v1" / "genesis.json", d / "genesis.json")
        key = keys[f"validator-{i}"]
        validators[key.did] = bft.Validator(Ledger(d, None, clock=lambda: NOW), key,
                                            clock=lambda: NOW)
    cluster = bft.Cluster(validators)
    any_v = next(iter(validators.values()))
    chain = any_v.chain
    actor = keys["council-1"]
    for n in range(3):
        body = {"chain": chain, "type": "create_cell", "actor": actor.did, "nonce": n,
                "expires": NOW + 600,
                "payload": {"cell_id": f"vec-{n}", "federation": "F5-Operacional"}}
        cluster.submit({"body": body, "signatures": [actor.sign("tx", body)]})
        cluster.run(n + 1)
    assert cluster.height() == 3
    genesis = json.loads((root / "v1" / "genesis.json").read_bytes())
    doc = {"format": "msr-bft-vector/1", "chain": hobj("genesis", genesis), "genesis": genesis,
           "entries": any_v.ledger.entries(0, 100),
           "canonical_samples": [{"value": v, "canonical": canonical(v).decode()} for v in (
               {"b": 1, "a": [True, None, "ñ€"], "c": {"z": 0, "y": "x\n\"q\""}},
               {"seq": 9007199254740991, "neg": -5})]}
    out.write_text(json.dumps(doc, indent=1, sort_keys=True, ensure_ascii=False) + "\n")
    for v in validators.values():
        v.ledger.close()


if __name__ == "__main__":
    build(Path(sys.argv[1] if len(sys.argv) > 1 else "vectors/bft-commit-0.3.json"))
