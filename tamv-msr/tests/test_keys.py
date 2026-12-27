"""Ciclo de vida de claves: rotación, recuperación por el Consejo y revocación."""
import pytest

from msr import rules
from msr.codec import Rejected
from msr.crypto import Keypair


def rotation_proof(world, did, new, version=0):
    return new.sign("rotate", rules.rotation_body(world.ledger.state.chain, did, new.public,
                                                  version))


def test_rotation_keeps_did_and_invalidates_old_key(world):
    old = world.k["alice"]
    new = Keypair.generate()
    world.do("rotate_key", {"new_public": new.public,
                            "possession": rotation_proof(world, old.did, new)}, "alice")
    record = world.ledger.state.tables["identities"][old.did]
    assert record["public"] == new.public and record["key_version"] == 1
    assert record["key_history"] == [old.public]
    # la clave vieja ya no firma
    with pytest.raises(Rejected) as e:
        world.do("create_cell", {"cell_id": "z", "federation": "F5-Operacional"}, "alice")
    assert e.value.code == "BAD_SIGNATURE"
    # la nueva, con el mismo DID, sí (la firma lleva el DID de la identidad)
    world.k["alice"] = new
    body = {"chain": world.ledger.state.chain, "type": "create_cell", "actor": old.did,
            "nonce": record["nonce"], "expires": world.now + 600,
            "payload": {"cell_id": "z", "federation": "F5-Operacional"}}
    sig = {**new.sign("tx", body), "signer": old.did}
    assert world.ledger.submit({"body": body, "signatures": [sig]})["status"] == "APPROVED"


def test_rotation_requires_possession_of_new_key(world):
    new, other = Keypair.generate(), Keypair.generate()
    with pytest.raises(Rejected) as e:  # prueba firmada por otra clave
        world.do("rotate_key", {"new_public": new.public,
                                "possession": rotation_proof(world, world.k["alice"].did, other)},
                 "alice")
    assert e.value.code == "BAD_SIGNATURE"
    with pytest.raises(Rejected) as e:  # prueba de otra identidad (reproducción)
        world.do("rotate_key", {"new_public": new.public,
                                "possession": rotation_proof(world, world.k["bob"].did, new)},
                 "alice")
    assert e.value.code == "BAD_SIGNATURE"


def test_rotation_cannot_reuse_a_key_or_take_another_identity_key(world):
    with pytest.raises(Rejected) as e:
        world.do("rotate_key", {"new_public": world.k["bob"].public,
                                "possession": world.k["bob"].sign("rotate", rules.rotation_body(
                                    world.ledger.state.chain, world.k["alice"].did,
                                    world.k["bob"].public, 0))}, "alice")
    assert e.value.code == "KEY_IN_USE"
    with pytest.raises(Rejected) as e:  # la clave actual como "nueva"
        a = world.k["alice"]
        world.do("rotate_key", {"new_public": a.public, "possession": rotation_proof(
            world, a.did, a)}, "alice")
    assert e.value.code == "KEY_REUSED"


def test_old_rotation_proof_cannot_be_replayed_after_rotating_again(world):
    a = world.k["alice"]
    k1, k2 = Keypair.generate(), Keypair.generate()
    world.do("rotate_key", {"new_public": k1.public, "possession": rotation_proof(world, a.did, k1)},
             "alice")
    proof_k2_v0 = rotation_proof(world, a.did, k2, version=0)  # versión vieja
    world.k["alice"] = k1
    record = world.ledger.state.tables["identities"][a.did]
    body = {"chain": world.ledger.state.chain, "type": "rotate_key", "actor": a.did,
            "nonce": record["nonce"], "expires": world.now + 600,
            "payload": {"new_public": k2.public, "possession": proof_k2_v0}}
    with pytest.raises(Rejected):
        world.ledger.submit({"body": body, "signatures": [{**k1.sign("tx", body), "signer": a.did}]})


def test_council_rekey_recovers_a_lost_key(world):
    lost = world.k["alice"].did
    new = Keypair.generate()
    payload = {"did": lost, "new_public": new.public, "reason": "clave perdida",
               "possession": rotation_proof(world, lost, new)}
    with pytest.raises(Rejected) as e:  # un solo miembro no basta
        world.do("council_rekey", payload, "council-1")
    assert e.value.code == "QUORUM"
    world.do("council_rekey", payload, "council-1 council-2")
    assert world.ledger.state.tables["identities"][lost]["public"] == new.public


def test_revocation_by_self_or_council_blocks_signing_but_keeps_history(world):
    bob = world.k["bob"].did
    with pytest.raises(Rejected) as e:  # un tercero sin Consejo no puede
        world.do("revoke_identity", {"did": bob, "reason": "x"}, "alice")
    assert e.value.code == "QUORUM"
    world.do("revoke_identity", {"did": bob, "reason": "robo de dispositivo"},
             "council-1 council-2")
    record = world.ledger.state.tables["identities"][bob]
    assert record["revoked"] and record["revoked_reason"] == "robo de dispositivo"
    with pytest.raises(Rejected) as e:
        world.do("create_cell", {"cell_id": "q", "federation": "F5-Operacional"}, "bob")
    assert e.value.code == "IDENTITY_REVOKED"
    with pytest.raises(Rejected) as e:  # tampoco como cofirmante
        world.do("create_cell", {"cell_id": "q", "federation": "F5-Operacional"}, "alice bob")
    assert e.value.code == "IDENTITY_REVOKED"


def test_self_revocation_and_replay_from_disk(world):
    alice = world.k["alice"].did
    world.do("revoke_identity", {"did": alice, "reason": "baja voluntaria"}, "alice")
    world.ledger.close()
    world.open()  # re-ejecuta todo el ledger desde disco
    assert world.ledger.state.tables["identities"][alice]["revoked"]
