"""Certificados de confirmación (0.3.0): una entrada es final cuando >2/3 de los
validadores firmaron su `precommit`. Lo usan los validadores y cualquier auditor."""
from . import crypto
from .codec import Rejected


def need(condition, code, detail=""):
    if not condition:
        raise Rejected(code, detail)


def quorum(n: int) -> int:
    """Más de dos tercios: tolera f fallos bizantinos con n >= 3f + 1."""
    return (2 * n) // 3 + 1


def validators_of(genesis: dict) -> dict:
    """DID -> clave pública, en el orden del génesis. Vacío si la red usa un secuenciador."""
    publics = genesis.get("validators", [])
    table = {crypto.did_of_safe(p): p for p in publics}
    need(len(table) == len(publics), "BAD_GENESIS", "validadores repetidos")
    return table


def vote_body(chain: str, height: int, round_: int, kind: str, value) -> dict:
    return {"chain": chain, "height": height, "round": round_, "kind": kind, "hash": value}


def verify_votes(table: dict, body: dict, sigs: list, minimum: int):
    seen = set()
    for sig in sigs:
        need(isinstance(sig, dict) and set(sig) == {"signer", "ed25519", "mldsa65"},
             "BAD_COMMIT", "firma mal formada")
        did = sig["signer"]
        need(did in table and did not in seen, "BAD_COMMIT", "firmante ajeno o repetido")
        crypto.verify(table[did], "vote", body, sig)
        seen.add(did)
    need(len(seen) >= minimum, "COMMIT_QUORUM", f"{len(seen)}/{minimum} firmas")


def verify_commit(genesis: dict, chain: str, entry: dict):
    table = validators_of(genesis)
    cert = entry["commit"]
    need(isinstance(cert, dict) and set(cert) == {"round", "sigs"} and type(cert["round"]) is int
         and isinstance(cert["sigs"], list), "BAD_COMMIT", "forma")
    body = vote_body(chain, entry["seq"], cert["round"], "precommit", entry["entry_hash"])
    verify_votes(table, body, cert["sigs"], quorum(len(table)))
