"""El vector compartido con el cliente ligero de TypeScript debe seguir siendo válido."""
import json
from pathlib import Path

from msr import commit
from msr.codec import canonical, hobj

VECTOR = json.loads((Path(__file__).parent.parent / "vectors" / "bft-commit-0.3.json").read_text())


def test_vector_chain_and_certificates_verify_in_python():
    genesis, chain, prev = VECTOR["genesis"], hobj("genesis", VECTOR["genesis"]), None
    assert chain == VECTOR["chain"]
    prev = chain
    for entry in VECTOR["entries"]:
        assert entry["prev"] == prev
        commit.verify_commit(genesis, chain, entry)
        prev = entry["entry_hash"]


def test_canonical_samples_match():
    for sample in VECTOR["canonical_samples"]:
        assert canonical(sample["value"]).decode() == sample["canonical"]
