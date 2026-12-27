"""Capa de servicio TOIP: validación de admisión, verificación y linaje."""
import hashlib
from datetime import datetime
from typing import Any, Dict, List, Optional

from . import PROTOCOL_VERSION
from .claims import BaselineEvaluator, build_evaluation, verify_claimset_spans
from .core import (Signer, TOIPError, content_matches, now_iso, record_hash, unb64, validate_document_payload,
                   verify_signature)
from .store import Store
from .adapters.bookpi import NullBookPI
from .adapters.msr import NullAnchor

STATUS_TEXT = {
    "VERIFIED_PRIMARY": "Contenido registrado como fuente primaria con firma válida.",
    "VERIFIED_DERIVED": "Contenido registrado como derivado; no tiene autoridad de origen.",
    "CONTESTED_ORIGIN": "Varias fuentes primarias distintas registran el mismo contenido.",
    "AUTHORITY_CLAIM_REJECTED": "Se presentó como primario un contenido registrado como derivado.",
    "PROVENANCE_UNACCREDITED": "No existe registro del contenido; su procedencia no está acreditada.",
    "INVALID_RECORD": "El registro encontrado no supera la verificación.",
}


def _ts(s: str) -> datetime:
    return datetime.fromisoformat(s)


class TOIPService:
    def __init__(self, store: Optional[Store] = None, log_signer: Optional[Signer] = None, bookpi=None, anchor=None):
        self.store = store or Store()
        self.log_signer = log_signer or Signer("toip-log-operator")
        self.store.put_issuer(self.log_signer.issuer_id, self.log_signer.public_b64, status="LOG_OPERATOR")
        self.bookpi = bookpi or NullBookPI()
        self.anchor = anchor or NullAnchor()

    # ---- emisores
    def register_issuer(self, issuer_id: str, public_b64: str) -> str:
        return self.store.put_issuer(issuer_id, public_b64)

    def accredit_issuer(self, key_id: str):
        if not self.store.get_issuer(key_id):
            raise TOIPError("Emisor desconocido")
        self.store.set_issuer_status(key_id, "ACCREDITED")

    # ---- admisión
    def _issuer_ok(self, record) -> Dict[str, Any]:
        try:
            iss = self.store.get_issuer(record["payload"]["issuer"]["key_id"])
        except (KeyError, TypeError):
            raise TOIPError("Registro mal formado")
        if not iss:
            raise TOIPError("Emisor no registrado")
        if iss["issuer_id"] != record["payload"]["issuer"]["id"]:
            raise TOIPError("El emisor declarado no corresponde a la clave")
        if not verify_signature(record, unb64(iss["public_key"])):
            raise TOIPError("Firma inválida")
        return iss

    def _ref_ok(self, ref: Dict[str, str], expect_type: str, expect_class: Optional[str] = None) -> Dict[str, Any]:
        e = self.store.get(ref["record_id"])
        if not e:
            raise TOIPError(f"Antecedente inexistente: {ref['record_id']}")
        if e["record_hash"] != ref["record_hash"]:
            raise TOIPError("El hash del antecedente no coincide")
        p = e["record"]["payload"]
        if p["type"] != expect_type:
            raise TOIPError("Tipo de antecedente inválido")
        if expect_class and p.get("classification") != expect_class:
            raise TOIPError(f"El antecedente debe ser {expect_class}")
        return e

    def submit(self, record: Dict[str, Any], content: Optional[bytes] = None) -> Dict[str, Any]:
        self._issuer_ok(record)
        p = record["payload"]
        t = p.get("type")
        if t == "DOCUMENT":
            validate_document_payload(p)
            if content is not None and not content_matches(record, content):
                raise TOIPError("El contenido no coincide con los hashes declarados")
            if p["classification"] == "DERIVED":
                for ref in p["derivation"]["parents"]:
                    par = self._ref_ok(ref, "DOCUMENT")
                    if _ts(p["created_at"]) < _ts(par["record"]["payload"]["created_at"]):
                        raise TOIPError("Un derivado no puede ser anterior a su antecedente")
        elif t == "CLAIMSET":
            src = self._ref_ok(p["subject"], "DOCUMENT", "PRIMARY")
            if src["content"] is not None:
                if not verify_claimset_spans(record, src["content"].decode("utf-8")):
                    raise TOIPError("Los fragmentos no coinciden con la fuente")
        elif t == "EVALUATION":
            self._ref_ok(p["subject"], "DOCUMENT", "DERIVED")
            self._ref_ok(p["claimset"], "CLAIMSET")
            if p.get("certifies_truth") is not False:
                raise TOIPError("Una evaluación semántica no puede certificar verdad")
            if p.get("epistemic") not in {"DETERMINISTIC", "PROBABILISTIC", "HUMAN"}:
                raise TOIPError("epistemic inválido")
        else:
            raise TOIPError("Tipo de registro desconocido")
        receipt = self.store.append(record, content)
        self.bookpi.record_event({"event": "TOIP_RECORD_APPENDED", "record_id": p["record_id"], "type": t,
                                  "record_hash": receipt["record_hash"], "seq": receipt["seq"]})
        return receipt

    # ---- consulta
    def get(self, record_id: str) -> Optional[Dict[str, Any]]:
        e = self.store.get(record_id)
        return None if not e else {"record": e["record"], "record_hash": e["record_hash"], "seq": e["seq"],
                                   "has_content": e["content"] is not None}

    def lineage(self, record_id: str) -> Dict[str, Any]:
        start = self.store.get(record_id)
        if not start:
            return {"status": "NOT_FOUND", "record_id": record_id}
        chain: List[Dict[str, Any]] = []
        roots: List[str] = []
        seen = set()
        stack = [(record_id, 0)]
        ok = True
        while stack:
            rid, depth = stack.pop()
            if rid in seen:
                continue
            seen.add(rid)
            e = self.store.get(rid)
            if not e:
                ok = False
                continue
            rec, p = e["record"], e["record"]["payload"]
            iss = self.store.get_issuer(p["issuer"]["key_id"])
            sig_ok = bool(iss) and verify_signature(rec, unb64(iss["public_key"])) and record_hash(rec) == e["record_hash"]
            ok = ok and sig_ok
            chain.append({"record_id": rid, "depth": depth, "classification": p.get("classification"),
                          "authority": p.get("authority"), "issuer": p["issuer"]["id"], "signature_valid": sig_ok})
            if p.get("classification") == "PRIMARY":
                roots.append(rid)
            elif p.get("classification") == "DERIVED":
                for ref in p["derivation"]["parents"]:
                    pe = self.store.get(ref["record_id"])
                    if not pe or pe["record_hash"] != ref["record_hash"]:
                        ok = False
                    else:
                        stack.append((ref["record_id"], depth + 1))
        if start["record"]["payload"].get("classification") == "DERIVED" and not roots:
            ok = False
        return {"status": "LINEAGE_VALID" if ok else "LINEAGE_BROKEN", "record_id": record_id,
                "roots": sorted(roots), "chain": sorted(chain, key=lambda c: (c["depth"], c["record_id"]))}

    def verify_content(self, content: bytes, claimed_classification: Optional[str] = None) -> Dict[str, Any]:
        sha = hashlib.sha256(content).hexdigest()
        matches = [m for m in self.store.by_content_sha256(sha) if content_matches(m["record"], content)]
        if not matches:
            return self._v("PROVENANCE_UNACCREDITED", sha)
        primaries = [m for m in matches if m["record"]["payload"]["classification"] == "PRIMARY"]
        derived = [m for m in matches if m["record"]["payload"]["classification"] == "DERIVED"]
        if claimed_classification == "PRIMARY" and not primaries:
            return self._v("AUTHORITY_CLAIM_REJECTED", sha, derived[0]["record"]["payload"]["record_id"])
        pick = primaries[0] if primaries else derived[0]
        rid = pick["record"]["payload"]["record_id"]
        lin = self.lineage(rid)
        if lin["status"] != "LINEAGE_VALID":
            return self._v("INVALID_RECORD", sha, rid, lin)
        if primaries:
            issuers = {m["record"]["payload"]["issuer"]["key_id"] for m in primaries}
            st = "CONTESTED_ORIGIN" if len(issuers) > 1 else "VERIFIED_PRIMARY"
            note = "Orden de registro no prueba autoría." if st == "CONTESTED_ORIGIN" else None
            return self._v(st, sha, rid, lin, [m["record"]["payload"]["record_id"] for m in primaries], note)
        return self._v("VERIFIED_DERIVED", sha, rid, lin)

    def _v(self, status, sha, rid=None, lin=None, candidates=None, note=None):
        out = {"status": status, "explanation": STATUS_TEXT[status], "content_sha256": sha, "record_id": rid}
        if lin:
            out["lineage"] = lin
        if candidates:
            out["candidate_primaries"] = candidates
        if note:
            out["note"] = note
        return out

    # ---- log
    def proof(self, record_id: str) -> Optional[Dict[str, Any]]:
        return self.store.inclusion(record_id)

    def checkpoint(self, anchor: bool = False) -> Dict[str, Any]:
        payload = {"toip": PROTOCOL_VERSION, "type": "CHECKPOINT", "tree_size": self.store.size(),
                   "root_hash": self.store.tree_root().hex(), "timestamp": now_iso(),
                   "issuer": {"id": self.log_signer.issuer_id, "key_id": self.log_signer.key_id}}
        cp = self.log_signer.sign_payload(payload)
        if anchor:
            cp["anchor_receipt"] = self.anchor.anchor(cp)
        return cp

    def integrity(self) -> Dict[str, Any]:
        return self.store.integrity()

    # ---- SPE
    def evaluate(self, derived_id: str, claimset_id: str, signer: Signer, evaluator=None) -> Dict[str, Any]:
        evaluator = evaluator or BaselineEvaluator()
        d, cs = self.store.get(derived_id), self.store.get(claimset_id)
        if not d or not cs or d["content"] is None:
            raise TOIPError("Se requiere el derivado con contenido almacenado y el conjunto de afirmaciones")
        src = self.store.get(cs["record"]["payload"]["subject"]["record_id"])
        if src["content"] is None:
            raise TOIPError("Se requiere la fuente con contenido almacenado")
        ev = evaluator.evaluate(cs["record"]["payload"]["claims"], src["content"].decode("utf-8"), d["content"].decode("utf-8"))
        rec = build_evaluation(signer, d["record"], cs["record"], ev, evaluator.info, evaluator.epistemic)
        self.submit(rec)
        return rec
