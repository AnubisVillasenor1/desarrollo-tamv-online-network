"""Motor de Procedencia Semántica (SPE): capa de afirmaciones.

Principio: la evaluación semántica NO certifica verdad. Distingue resultados
deterministas, probabilísticos y humanos, y siempre declara certifies_truth=false.
"""
import hashlib
import unicodedata
import uuid
from typing import Any, Dict, List, Protocol

from . import PROTOCOL_VERSION
from .core import Signer, TOIPError, now_iso, record_hash

STATUSES = {"PRESERVED", "MODIFIED", "OMITTED", "ADDED", "CONTRADICTED", "UNDETERMINED"}
EPISTEMIC = {"DETERMINISTIC", "PROBABILISTIC", "HUMAN"}


def _norm(s: str) -> str:
    s = unicodedata.normalize("NFKC", s).casefold()
    return " ".join(s.split())


def span_hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def build_claimset(signer: Signer, source_record: Dict[str, Any], source_text: str,
                   claims: List[Dict[str, Any]], extractor: Dict[str, str],
                   record_id=None, created_at=None) -> Dict[str, Any]:
    if source_record["payload"]["classification"] != "PRIMARY":
        raise TOIPError("Las afirmaciones de referencia se extraen de una fuente PRIMARY")
    out = []
    for i, c in enumerate(claims, 1):
        s, e = c["start"], c["end"]
        if not (0 <= s < e <= len(source_text)):
            raise TOIPError("Rango de fragmento inválido")
        out.append({"claim_id": f"c{i}", "text": c["text"], "span": {"start": s, "end": e},
                    "span_sha256": span_hash(source_text[s:e])})
    payload = {"toip": PROTOCOL_VERSION, "type": "CLAIMSET", "record_id": record_id or str(uuid.uuid4()),
               "issuer": {"id": signer.issuer_id, "key_id": signer.key_id}, "created_at": created_at or now_iso(),
               "subject": {"record_id": source_record["payload"]["record_id"], "record_hash": record_hash(source_record)},
               "extractor": extractor, "claims": out}
    return signer.sign_payload(payload)


def verify_claimset_spans(claimset: Dict[str, Any], source_text: str) -> bool:
    try:
        for c in claimset["payload"]["claims"]:
            s, e = c["span"]["start"], c["span"]["end"]
            if not (0 <= s < e <= len(source_text)) or span_hash(source_text[s:e]) != c["span_sha256"]:
                return False
        return True
    except (KeyError, TypeError):
        return False


class Evaluator(Protocol):
    info: Dict[str, str]
    epistemic: str

    def evaluate(self, claims: List[Dict[str, Any]], source_text: str, derived_text: str) -> Dict[str, Any]: ...


class BaselineEvaluator:
    """Determinista: PRESERVED si el fragmento original aparece literalmente (normalizado).
    En cualquier otro caso devuelve UNDETERMINED: no concluye omisión ni contradicción."""
    info = {"kind": "rule", "id": "toip-baseline-exact", "version": "0.2"}
    epistemic = "DETERMINISTIC"

    def evaluate(self, claims, source_text, derived_text):
        d = _norm(derived_text)
        res = []
        for c in claims:
            frag = _norm(source_text[c["span"]["start"]:c["span"]["end"]])
            ok = frag in d
            res.append({"claim_id": c["claim_id"], "status": "PRESERVED" if ok else "UNDETERMINED",
                        "confidence_permille": 1000 if ok else 0})
        return {"results": res, "added_claims_evaluated": False}


def build_evaluation(signer: Signer, derived_record, claimset, evaluation: Dict[str, Any],
                     evaluator_info: Dict[str, str], epistemic: str, record_id=None, created_at=None):
    if epistemic not in EPISTEMIC:
        raise TOIPError("epistemic inválido")
    for r in evaluation["results"]:
        if r["status"] not in STATUSES:
            raise TOIPError("estado de afirmación inválido")
        if isinstance(r.get("confidence_permille"), float) or not 0 <= r["confidence_permille"] <= 1000:
            raise TOIPError("confidence_permille debe ser entero 0..1000")
    payload = {"toip": PROTOCOL_VERSION, "type": "EVALUATION", "record_id": record_id or str(uuid.uuid4()),
               "issuer": {"id": signer.issuer_id, "key_id": signer.key_id}, "created_at": created_at or now_iso(),
               "subject": {"record_id": derived_record["payload"]["record_id"], "record_hash": record_hash(derived_record)},
               "claimset": {"record_id": claimset["payload"]["record_id"], "record_hash": record_hash(claimset)},
               "evaluator": evaluator_info, "epistemic": epistemic, "certifies_truth": False,
               "results": evaluation["results"], "added_claims_evaluated": evaluation["added_claims_evaluated"]}
    return signer.sign_payload(payload)
