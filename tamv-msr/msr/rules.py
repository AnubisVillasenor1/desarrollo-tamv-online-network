"""Reglas constitucionales. Cada manejador es PURO: valida contra el estado y
devuelve los cambios [tabla, clave, valor]. Si algo falla, no se muta nada."""
import re

from . import crypto, edge, merkle
from .codec import Rejected, hobj

FEDERATIONS = ["F1-Cognitiva", "F2-Gobierno", "F3-Seguridad", "F4-Memoria", "F5-Operacional",
               "F6-Infraestructural", "F7-Estrategica"]
RESTRICTED_FEDERATIONS = {"F1-Cognitiva", "F2-Gobierno", "F7-Estrategica"}
SETTLEMENT_FED = "F5-Operacional"
KINDS = {"person", "agent", "process", "tool", "dataset", "org"}
ARTIFACT_KINDS = {"code": "F5-Operacional", "build": "F5-Operacional", "model": "F1-Cognitiva",
                  "dataset": "F4-Memoria", "document": "F4-Memoria"}
LEVELS = ["hypothesis", "implemented", "verified", "certified"]
ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}\Z")
HEX64 = re.compile(r"^[0-9a-f]{64}\Z")
HEX128 = re.compile(r"^[0-9a-f]{128}\Z")
CURRENCY = re.compile(r"^[A-Z]{3}\Z")
MAX_TTL = 86400
MAX_AMOUNT = 10**15


def need(condition, code, detail=""):
    if not condition:
        raise Rejected(code, detail)


def fields(obj, required: dict, optional: dict | None = None):
    optional = optional or {}
    need(isinstance(obj, dict), "BAD_SCHEMA", "se esperaba un objeto")
    need(set(required) <= set(obj), "BAD_SCHEMA", f"faltan: {sorted(set(required) - set(obj))}")
    need(set(obj) <= set(required) | set(optional), "BAD_SCHEMA",
         f"sobran: {sorted(set(obj) - set(required) - set(optional))}")
    for key, value in obj.items():
        kind = required.get(key, optional.get(key))
        need(type(value) is kind, "BAD_SCHEMA", f"{key} debe ser {kind.__name__}")
    return obj


def ident(value):
    need(isinstance(value, str) and ID_RE.match(value), "BAD_ID", str(value)[:100])
    return value


def amount(value):
    need(type(value) is int and 0 < value <= MAX_AMOUNT, "BAD_AMOUNT")
    return value


class State:
    def __init__(self, genesis: dict):
        self.genesis = genesis
        self.chain = hobj("genesis", genesis)
        self.params = genesis["params"]
        self.tables = {name: {} for name in
                       ("identities", "aliases", "cells", "settlements", "evidence", "artifacts",
                        "edge_nodes", "anchors", "meta")}
        for public in genesis["identities"]:
            self.tables["identities"][crypto.did_of(public)] = {"public": public, "nonce": 0}
        council = genesis["roles"]["council"]["members"][0]
        for cell_id in (genesis["fenix_cell"], genesis["infra_cell"]):
            self.tables["cells"][cell_id] = self._new_cell(cell_id, SETTLEMENT_FED, council,
                                                           system=True)
        self.tables["meta"] = {"epoch": 0}
        self.pending: list[tuple[str, str]] = []  # (federación, entry_hash) sin sellar

    @staticmethod
    def _new_cell(cell_id, federation, owner, system=False):
        """`position` es contabilidad por moneda de pagos hechos FUERA del ledger.
        El ledger no custodia, emite ni transfiere valor."""
        return {"cell_id": cell_id, "federation": federation, "owner": owner, "position": {},
                "height": 0, "frozen": False, "system": system,
                "state_root": hobj("cell-new", [cell_id, owner])}

    def get(self, table, key, code):
        value = self.tables[table].get(key)
        need(value is not None, code, str(key)[:100])
        return value

    def cell(self, cell_id):
        copy = dict(self.get("cells", ident(cell_id), "UNKNOWN_CELL"))
        copy["position"] = dict(copy["position"])
        return copy

    def apply(self, changes):
        for table, key, value in changes:
            self.tables[table][key] = value

    def check_invariants(self):
        """Partida doble: por moneda, las posiciones de todas las células suman cero."""
        totals: dict[str, int] = {}
        for c in self.tables["cells"].values():
            for currency, value in c["position"].items():
                totals[currency] = totals.get(currency, 0) + value
        need(all(v == 0 for v in totals.values()), "INVARIANT_DOUBLE_ENTRY", str(totals))
        for s in self.tables["settlements"].values():
            need(sum(s["shares"].values()) == s["total"], "INVARIANT_SHARES", s["settlement_id"])


def _tick(cells: list[dict], tx_hash: str):
    """Reloj de Lamport: las células que interactúan comparten el nuevo instante."""
    clock = max(c["height"] for c in cells) + 1
    for c in cells:
        c["height"] = clock
        c["state_root"] = hobj("cell", [c["cell_id"], c["position"], c["frozen"], clock,
                                        c["state_root"], tx_hash])
    return [["cells", c["cell_id"], c] for c in cells]


def _role(state, signers, role):
    spec = state.genesis["roles"][role]
    have = len(set(signers) & set(spec["members"]))
    need(have >= spec["threshold"], "QUORUM", f"{role}: {have}/{spec['threshold']} firmas")


def _issuer(state, ctx, key):
    need(ctx["actor"] in state.genesis["issuers"].get(key, []), "ISSUER_NOT_AUTHORIZED", key)
    if key == "F2-Gobierno":
        _role(state, ctx["signers"], "council")


def text(value, code="BAD_SCHEMA", limit=280, minimum=1):
    need(isinstance(value, str) and minimum <= len(value) <= limit, code)
    return value


# --- identidad y células -----------------------------------------------------
def register_identity(state, ctx, p):
    fields(p, {"public": dict}, {"alias": str, "kind": str})
    fields(p["public"], {"ed25519": str, "mldsa65": str})
    need(crypto.did_of_safe(p["public"]) == ctx["actor"], "DID_MISMATCH")
    need(ctx["actor"] not in state.tables["identities"], "IDENTITY_EXISTS")
    record = {"public": p["public"], "nonce": 0}
    if "kind" in p:
        need(p["kind"] in KINDS, "BAD_KIND", p["kind"][:40])
        record["kind"] = p["kind"]
    changes = [["identities", ctx["actor"], record]]
    if "alias" in p:
        need(ident(p["alias"]) not in state.tables["aliases"], "ALIAS_TAKEN")
        changes.append(["aliases", p["alias"], ctx["actor"]])
    return changes, "F3-Seguridad"


def create_cell(state, ctx, p):
    fields(p, {"cell_id": str, "federation": str})
    need(p["federation"] in FEDERATIONS, "BAD_FEDERATION")
    need(ident(p["cell_id"]) not in state.tables["cells"], "CELL_EXISTS")
    if p["federation"] in RESTRICTED_FEDERATIONS:
        _issuer(state, ctx, p["federation"])
    cell = state._new_cell(p["cell_id"], p["federation"], ctx["actor"])
    return [["cells", p["cell_id"], cell]], p["federation"]


# --- reparto de ingresos (registro de pagos externos, sin moneda propia) -----
def attestation_body(chain: str, settlement: dict, att: dict) -> dict:
    return {"chain": chain, "settlement": settlement, "risk_score": att["risk_score"],
            "policy_hash": att["policy_hash"], "expires": att["expires"]}


SETTLEMENT_FIELDS = {"settlement_id": str, "payer_cell_id": str, "creator_cell_id": str,
                     "currency": str, "total_minor": int, "creator_bps": int, "fenix_bps": int,
                     "external_ref_commitment": str}


def settlement(state, ctx, p):
    """Un emisor autorizado atestigua que un pago ocurrió por canales bancarios y el
    ledger comprueba y registra el reparto. No mueve dinero."""
    fields(p, {**SETTLEMENT_FIELDS, "eoct": dict})
    att = fields(p["eoct"], {"risk_score": int, "policy_hash": str, "expires": int,
                             "signature": dict})
    _issuer(state, ctx, "settlements")
    need(ident(p["settlement_id"]) not in state.tables["settlements"], "SETTLEMENT_EXISTS")
    need(p["currency"] in state.params["currencies"], "BAD_CURRENCY", p["currency"][:10])
    payer, creator = state.cell(p["payer_cell_id"]), state.cell(p["creator_cell_id"])
    fenix, infra = state.cell(state.genesis["fenix_cell"]), state.cell(state.genesis["infra_cell"])
    need(not payer["system"] and not creator["system"], "BAD_CELL")
    need(payer["cell_id"] != creator["cell_id"], "BAD_CREATOR")
    need(creator["owner"] != payer["owner"], "SELF_DEALING")
    for c in (payer, creator, fenix, infra):
        need(not c["frozen"], "FROZEN_GUARDIANIA", c["cell_id"])
    need(HEX128.match(p["external_ref_commitment"]), "BAD_COMMITMENT", "SHA3-512 en hex")

    # EOCT: el riesgo lo atestigua un evaluador autorizado, no el propio usuario.
    evaluator = att["signature"].get("signer")
    need(evaluator in state.genesis["roles"]["evaluators"]["members"], "EOCT_UNTRUSTED")
    body = attestation_body(state.chain, {k: p[k] for k in SETTLEMENT_FIELDS}, att)
    crypto.verify(state.get("identities", evaluator, "UNKNOWN_IDENTITY")["public"],
                  "eoct", body, att["signature"])
    need(HEX64.match(att["policy_hash"]), "BAD_SCHEMA", "policy_hash")
    need(ctx["ts"] <= att["expires"] <= ctx["ts"] + MAX_TTL, "EOCT_EXPIRED")
    need(0 <= att["risk_score"] <= state.params["eoct_max_risk"], "REJECTED_EOCT",
         f"riesgo {att['risk_score']}")

    total = amount(p["total_minor"])
    creator_bps, fenix_bps = p["creator_bps"], p["fenix_bps"]
    need(state.params["creator_min_bps"] <= creator_bps <= 10000, "CREATOR_FLOOR")
    need(fenix_bps == state.params["fenix_bps"], "FENIX_SHARE")
    need(creator_bps + fenix_bps <= 10000, "SPLIT_OVERFLOW")
    creator_share = total * creator_bps // 10000
    fenix_share = (total * fenix_bps + 9999) // 10000  # hacia arriba: fraccionar no la evita
    infra_share = total - creator_share - fenix_share
    need(infra_share >= 0, "SPLIT_OVERFLOW", "el redondeo excede el total")
    need(creator_share * 10000 >= total * state.params["creator_min_bps"], "CREATOR_FLOOR",
         "el redondeo deja al creador bajo el mínimo")

    cur = p["currency"]
    for c, delta in ((payer, -total), (creator, creator_share), (fenix, fenix_share),
                     (infra, infra_share)):
        c["position"][cur] = c["position"].get(cur, 0) + delta
    record = {"settlement_id": p["settlement_id"], "status": "APPROVED", "currency": cur,
              "payer": payer["cell_id"], "creator": creator["cell_id"], "total": total,
              "external_ref_commitment": p["external_ref_commitment"], "tx_hash": ctx["tx_hash"],
              "shares": {creator["cell_id"]: creator_share, fenix["cell_id"]: fenix_share,
                         infra["cell_id"]: infra_share},
              "recovered": {}, "reparations": []}
    return (_tick([payer, creator, fenix, infra], ctx["tx_hash"])
            + [["settlements", p["settlement_id"], record]]), SETTLEMENT_FED


def _set_frozen(state, ctx, p, frozen):
    fields(p, {"cell_id": str, "reason": str})
    _role(state, ctx["signers"], "guardians")
    cell = state.cell(p["cell_id"])
    need(not cell["system"], "SYSTEM_CELL")
    need(cell["frozen"] is not frozen, "NO_CHANGE")
    text(p["reason"])
    cell["frozen"] = frozen
    return _tick([cell], ctx["tx_hash"]), "F2-Gobierno"


def freeze(state, ctx, p):
    return _set_frozen(state, ctx, p, True)


def unfreeze(state, ctx, p):
    return _set_frozen(state, ctx, p, False)


def reparation(state, ctx, p):
    """Reparar sin borrar: etiqueta el original y añade el asiento compensatorio."""
    fields(p, {"settlement_id": str, "offender_cell_id": str, "amount": int, "reason": str})
    _role(state, ctx["signers"], "council")
    record = dict(state.get("settlements", ident(p["settlement_id"]), "UNKNOWN_SETTLEMENT"))
    offender_id = ident(p["offender_cell_id"])
    need(offender_id in record["shares"], "NOT_A_RECIPIENT")
    text(p["reason"])
    offender, victim = state.cell(offender_id), state.cell(record["payer"])
    cur, already = record["currency"], record["recovered"].get(offender_id, 0)
    requested = amount(p["amount"])
    need(requested <= record["shares"][offender_id] - already, "OVER_RECOVERY")
    moved = min(requested, max(0, offender["position"].get(cur, 0)))
    offender["position"][cur] = offender["position"].get(cur, 0) - moved
    victim["position"][cur] = victim["position"].get(cur, 0) + moved
    if not offender["system"]:
        offender["frozen"] = True
    record["recovered"] = {**record["recovered"], offender_id: already + moved}
    record["status"] = "NOT_APPROVED_BY_TAMV"
    record["reparations"] = record["reparations"] + [{
        "tx_hash": ctx["tx_hash"], "offender": offender_id, "requested": requested,
        "recovered": moved, "shortfall": requested - moved, "reason": p["reason"]}]
    return (_tick([offender, victim], ctx["tx_hash"])
            + [["settlements", record["settlement_id"], record]]), "F2-Gobierno"


# --- evidencia, artefactos y modelos -----------------------------------------
def evidence(state, ctx, p):
    fields(p, {"evidence_id": str, "federation": str, "payload_sha3_512": str},
           {"doi_or_uri": str, "kind": str})
    need(p["federation"] in FEDERATIONS, "BAD_FEDERATION")
    kind = p.get("kind", "document")
    need(kind in ("document", "credential"), "BAD_KIND", kind[:40])
    if p["federation"] in RESTRICTED_FEDERATIONS:
        _issuer(state, ctx, p["federation"])
    if kind == "credential":
        _issuer(state, ctx, "credentials")
    need(ident(p["evidence_id"]) not in state.tables["evidence"], "EVIDENCE_EXISTS")
    need(HEX128.match(p["payload_sha3_512"]), "BAD_HASH", "SHA3-512 en hex")
    need(len(p.get("doi_or_uri", "")) <= 512, "BAD_SCHEMA", "doi_or_uri")
    record = {**p, "kind": kind, "author": ctx["actor"], "ts": ctx["ts"],
              "tx_hash": ctx["tx_hash"]}
    return [["evidence", p["evidence_id"], record]], p["federation"]


def attest_artifact(state, ctx, p):
    """Procedencia de código, builds, modelos y datos. Principio del manifiesto:
    no se afirma más de lo demostrado, así que `limitations` es obligatorio y los
    niveles verified/certified exigen verificadores autorizados."""
    fields(p, {"artifact_id": str, "kind": str, "digest_sha3_512": str, "level": str,
               "limitations": str},
           {"source_uri": str, "parents": list, "claims": str, "basis_sha3_512": str,
            "meta": dict})
    need(p["kind"] in ARTIFACT_KINDS, "BAD_KIND", p["kind"][:40])
    need(p["level"] in LEVELS, "BAD_LEVEL", p["level"][:40])
    need(HEX128.match(p["digest_sha3_512"]), "BAD_HASH", "SHA3-512 en hex")
    text(p["limitations"], "LIMITATIONS_REQUIRED", 1000)
    text(p.get("claims", "-"), limit=1000)
    need(len(p.get("source_uri", "")) <= 512, "BAD_SCHEMA", "source_uri")
    parents = p.get("parents", [])
    need(len(parents) <= 16 and len(set(parents)) == len(parents), "BAD_SCHEMA", "parents")
    for parent in parents:
        need(parent != p["artifact_id"], "BAD_SCHEMA", "se cita a sí mismo")
        need(ident(parent) in state.tables["artifacts"], "UNKNOWN_PARENT", parent)
    meta = p.get("meta", {})
    need(len(meta) <= 16, "BAD_SCHEMA", "meta")
    for k, v in meta.items():
        need(isinstance(v, str) and len(k) <= 64 and len(v) <= 200, "BAD_SCHEMA", "meta")
    rank = LEVELS.index(p["level"])
    if rank >= LEVELS.index("verified"):
        _issuer(state, ctx, "verifiers")
        need(HEX128.match(p.get("basis_sha3_512", "")), "BASIS_REQUIRED",
             "hash SHA3-512 del informe de verificación")
    if p["level"] == "certified":
        _role(state, ctx["signers"], "council")
    step = {"level": p["level"], "by": ctx["actor"], "ts": ctx["ts"], "tx_hash": ctx["tx_hash"],
            **({"basis_sha3_512": p["basis_sha3_512"]} if "basis_sha3_512" in p else {})}
    existing = state.tables["artifacts"].get(ident(p["artifact_id"]))
    if existing is None:
        record = {**p, "author": ctx["actor"], "history": [step]}
        record.pop("basis_sha3_512", None)
    else:
        need(existing["digest_sha3_512"] == p["digest_sha3_512"], "DIGEST_MISMATCH")
        need(rank > LEVELS.index(existing["level"]), "LEVEL_NOT_HIGHER", existing["level"])
        record = {**existing, "level": p["level"], "limitations": p["limitations"],
                  "history": existing["history"] + [step]}
    return [["artifacts", p["artifact_id"], record]], ARTIFACT_KINDS[p["kind"]]


# --- nodos de borde ----------------------------------------------------------
def register_edge_node(state, ctx, p):
    fields(p, {"node_id": str, "ed25519": str})
    _role(state, ctx["signers"], "operators")
    need(ident(p["node_id"]) not in state.tables["edge_nodes"], "NODE_EXISTS")
    need(HEX64.match(p["ed25519"]), "BAD_KEY", "Ed25519 en hex minúsculo")
    node = {"node_id": p["node_id"], "ed25519": p["ed25519"], "seq": 0, "tip": edge.ZERO_TIP,
            "frames": 0, "registered_by": ctx["actor"]}
    return [["edge_nodes", p["node_id"], node]], "F6-Infraestructural"


def edge_sync(state, ctx, p):
    """Vuelca la cola offline de un nodo: tramas contiguas, encadenadas y firmadas."""
    fields(p, {"node_id": str, "frames": list})
    need(1 <= len(p["frames"]) <= 32, "BAD_SCHEMA", "1 a 32 tramas")
    node = dict(state.get("edge_nodes", ident(p["node_id"]), "UNKNOWN_NODE"))
    for hexframe in p["frames"]:
        frame = edge.parse(hexframe)
        need(frame["seq"] == node["seq"] + 1, "FRAME_SEQ", f"se esperaba {node['seq'] + 1}")
        need(frame["prev"] == node["tip"], "FRAME_CHAIN")
        edge.check_signature(frame, node["ed25519"])
        node["seq"], node["tip"], node["frames"] = frame["seq"], edge.tip_of(frame["raw"]), \
            node["frames"] + 1
    return [["edge_nodes", p["node_id"], node]], "F6-Infraestructural"


# --- épocas y testigos -------------------------------------------------------
def seal_epoch(state, ctx, p):
    fields(p, {"epoch": int})
    _role(state, ctx["signers"], "operators")
    epoch = state.tables["meta"]["epoch"] + 1
    need(p["epoch"] == epoch, "BAD_EPOCH", f"se esperaba {epoch}")
    need(state.pending, "EMPTY_EPOCH")
    leaves = {f: [h for fed, h in state.pending if fed == f] for f in FEDERATIONS}
    roots = {f: merkle.root(leaves[f], f) for f in FEDERATIONS}
    master = merkle.root([f"{f}:{roots[f]}" for f in FEDERATIONS])
    anchor = {"epoch": epoch, "federation_roots": roots, "master_msr_root": master,
              "sealed_records_count": len(state.pending), "leaves": leaves, "ts": ctx["ts"],
              "witnesses": [], "witnessed": False}
    return [["anchors", str(epoch), anchor], ["meta", "epoch", epoch]], None


def witness_anchor(state, ctx, p):
    """Cofirma de la raíz maestra por un testigo. Sustituye al anclaje en cadenas
    públicas: la integridad la respaldan varias partes que re-ejecutaron el ledger."""
    fields(p, {"epoch": int, "master_msr_root": str})
    spec = state.genesis["roles"]["witnesses"]
    need(ctx["actor"] in spec["members"], "WITNESS_NOT_AUTHORIZED")
    anchor = dict(state.get("anchors", str(p["epoch"]), "UNKNOWN_EPOCH"))
    need(anchor["master_msr_root"] == p["master_msr_root"], "ROOT_MISMATCH")
    need(all(w["did"] != ctx["actor"] for w in anchor["witnesses"]), "ALREADY_WITNESSED")
    anchor["witnesses"] = anchor["witnesses"] + [
        {"did": ctx["actor"], "ts": ctx["ts"], "tx_hash": ctx["tx_hash"]}]
    anchor["witnessed"] = len(anchor["witnesses"]) >= spec["threshold"]
    return [["anchors", str(p["epoch"]), anchor]], "F2-Gobierno"


# --- ciclo de vida de claves (0.3.0) ------------------------------------------
def rotation_body(chain: str, did: str, new_public: dict, key_version: int) -> dict:
    """Lo que firma la CLAVE NUEVA para demostrar que la posee (prueba de posesión)."""
    return {"chain": chain, "did": did, "new_public": new_public, "key_version": key_version}


def _check_new_key(state, did, p):
    identity = state.get("identities", ident(did), "UNKNOWN_IDENTITY")
    need(not identity.get("revoked"), "IDENTITY_REVOKED", did)
    public = fields(p["new_public"], {"ed25519": str, "mldsa65": str})
    fields(p["possession"], {"signer": str, "ed25519": str, "mldsa65": str})
    new_did = crypto.did_of_safe(public)
    need(p["possession"]["signer"] == new_did, "BAD_SIGNATURE", "la posesión la firma la clave nueva")
    used = [identity["public"], *identity.get("key_history", [])]
    need(public not in used, "KEY_REUSED", "esa clave ya se usó para esta identidad")
    need(new_did not in state.tables["identities"], "KEY_IN_USE", "otra identidad usa esa clave")
    version = identity.get("key_version", 0)
    crypto.verify(public, "rotate", rotation_body(state.chain, did, public, version),
                  p["possession"])
    return {**identity, "public": public, "key_version": version + 1,
            "key_history": [*identity.get("key_history", []), identity["public"]]}


def rotate_key(state, ctx, p):
    """La identidad (mismo DID, mismos roles) cambia a una clave nueva. Firma la clave
    vigente y la nueva demuestra posesión. Las firmas de la clave anterior dejan de valer."""
    fields(p, {"new_public": dict, "possession": dict})
    return [["identities", ctx["actor"], _check_new_key(state, ctx["actor"], p)]], "F3-Seguridad"


def council_rekey(state, ctx, p):
    """Recuperación: el Consejo (2 de 3) reasigna la clave de una identidad perdida o
    comprometida, y la identidad conserva DID, roles y nonce."""
    fields(p, {"did": str, "new_public": dict, "possession": dict, "reason": str})
    _role(state, ctx["signers"], "council")
    text(p["reason"])
    return [["identities", p["did"], _check_new_key(state, p["did"], p)]], "F2-Gobierno"


def revoke_identity(state, ctx, p):
    """Revocación sin borrado: la identidad queda en el registro, marcada, y ya no puede
    firmar. La pide ella misma o el Consejo (2 de 3)."""
    fields(p, {"did": str, "reason": str})
    identity = state.get("identities", ident(p["did"]), "UNKNOWN_IDENTITY")
    need(not identity.get("revoked"), "NO_CHANGE", "ya estaba revocada")
    if ctx["actor"] != p["did"]:
        _role(state, ctx["signers"], "council")
    text(p["reason"])
    record = {**identity, "revoked": True, "revoked_at": ctx["ts"], "revoked_tx": ctx["tx_hash"],
              "revoked_reason": p["reason"]}
    changes = [["identities", p["did"], record]]
    return changes, "F2-Gobierno"


HANDLERS = {f.__name__: f for f in (
    register_identity, create_cell, settlement, freeze, unfreeze, reparation, evidence,
    attest_artifact, register_edge_node, edge_sync, seal_epoch, witness_anchor,
    rotate_key, council_rekey, revoke_identity)}


def evaluate(state: State, tx: dict, ts: int, domain: str = "tx"):
    """Autentica y valida una transacción. No muta. Devuelve (tx_hash, cambios, federación)."""
    fields(tx, {"body": dict, "signatures": list})
    body = fields(tx["body"], {"chain": str, "type": str, "actor": str, "nonce": int,
                               "expires": int, "payload": dict})
    need(body["chain"] == state.chain, "WRONG_CHAIN")
    need(body["type"] in HANDLERS, "UNKNOWN_TYPE")
    need(ts <= body["expires"] <= ts + MAX_TTL, "EXPIRED")
    need(1 <= len(tx["signatures"]) <= 10, "BAD_SIGNATURE", "número de firmas")
    registering = body["type"] == "register_identity"
    signers = []
    for sig in tx["signatures"]:
        fields(sig, {"signer": str, "ed25519": str, "mldsa65": str})
        did = sig["signer"]
        need(did not in signers, "BAD_SIGNATURE", "firmante repetido")
        if registering:
            need(did == body["actor"], "BAD_SIGNATURE", "solo firma la propia identidad")
            public = fields(body["payload"].get("public"), {"ed25519": str, "mldsa65": str})
            need(crypto.did_of_safe(public) == did, "DID_MISMATCH")
        else:
            record = state.get("identities", did, "UNKNOWN_IDENTITY")
            need(not record.get("revoked"), "IDENTITY_REVOKED", did)
            public = record["public"]
        crypto.verify(public, domain, body, sig)
        signers.append(did)
    need(body["actor"] in signers, "BAD_SIGNATURE", "falta la firma del actor")
    expected = state.tables["identities"].get(body["actor"], {}).get("nonce", 0)
    need(body["nonce"] == expected, "BAD_NONCE", f"se esperaba {expected}")

    tx_hash = hobj("tx", body)
    ctx = {"actor": body["actor"], "signers": signers, "ts": ts, "tx_hash": tx_hash}
    changes, federation = HANDLERS[body["type"]](state, ctx, body["payload"])
    identity = next((v for t, k, v in changes if t == "identities" and k == body["actor"]),
                    None) or state.tables["identities"][body["actor"]]
    changes = [c for c in changes if not (c[0] == "identities" and c[1] == body["actor"])]
    return tx_hash, changes + [["identities", body["actor"], {**identity, "nonce": expected + 1}]], \
        federation
