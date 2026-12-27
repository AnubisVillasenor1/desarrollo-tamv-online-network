import pytest

from msr import anchor, disclosure
from msr.codec import Rejected

DATA = {"obra": "Manifiesto", "autor": "did:tamv:nvida:abc", "precio_minor": 150000,
        "licencia": "CC-BY-4.0", "borrador": True}


def test_selective_disclosure_roundtrip_and_hiding():
    root, salts = disclosure.commit_fields(DATA)
    d = disclosure.disclose(DATA, salts, ["obra", "licencia"])
    assert disclosure.verify_disclosure(root, d) == {"obra": "Manifiesto", "licencia": "CC-BY-4.0"}
    assert "precio_minor" not in str(d) and "borrador" not in str(d)  # lo no abierto no sale


def test_disclosure_rejects_tampering():
    root, salts = disclosure.commit_fields(DATA)
    d = disclosure.disclose(DATA, salts, ["precio_minor"])
    d["fields"][0]["value"] = 1  # cambiar el precio abierto
    with pytest.raises(Rejected):
        disclosure.verify_disclosure(root, d)
    other_root, _ = disclosure.commit_fields(DATA)  # otra raíz (otras sales): no es la publicada
    with pytest.raises(Rejected):
        disclosure.verify_disclosure(other_root, disclosure.disclose(DATA, salts, ["obra"]))


def test_same_data_gives_different_commitments_so_values_cannot_be_guessed():
    assert disclosure.commit_fields(DATA)[0] != disclosure.commit_fields(DATA)[0]


def test_commit_validates_input():
    with pytest.raises(Rejected):
        disclosure.commit_fields({})
    with pytest.raises(Rejected):
        disclosure.commit_fields({"x": [1]})
    root, salts = disclosure.commit_fields(DATA)
    with pytest.raises(Rejected):
        disclosure.disclose(DATA, salts, ["inexistente"])


def test_anchor_statement_export_and_check(world):
    world.do("seal_epoch", {"epoch": 1}, "operator-1")
    statement = anchor.export_anchor(world.ledger, 1)
    assert statement["format"] == "msr-anchor/1" and statement["epoch"] == 1
    assert anchor.check_anchor(statement, world.ledger)
    forged = {**statement, "master_msr_root": "00" * 32}
    assert not anchor.check_anchor(forged, world.ledger)  # el hash de la declaración no cuadra
    with pytest.raises(Rejected):
        anchor.export_anchor(world.ledger, 9)
