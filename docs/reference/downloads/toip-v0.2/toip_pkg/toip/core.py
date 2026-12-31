"""Registros firmados TOIP: construcción, hashing y verificación."""
import base64
import hashlib
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

from . import PROTOCOL_VERSION
from .canon import canonical_bytes

DERIVATION_TYPES = {"SUMMARY", "EXPANSION", "TRANSLATION", "QUOTATION", "AI_INTERPRETATION", "EDIT", "OTHER"}
RECORD_TYPES = {"DOCUMENT", "CLAIMSET", "EVALUATION"}
SIG_ALG = "Ed25519"


class TOIPError(ValueError):
    pass


def b64(b: bytes) -> str:
    return base64.b64encode(b).decode("ascii")


def unb64(s: str) -> bytes:
    return base64.b64decode(s, validate=True)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def key_id_of(public_raw: bytes) -> str:
    return hashlib.sha256(public_raw).hexdigest()[:32]


def content_descriptor(content: bytes, media_type: str = "text/plain; charset=utf-8") -> Dict[str, Any]:
    return {
        "media_type": media_type,
        "length": len(content),
        "sha256": hashlib.sha256(content).hexdigest(),
        "sha512": hashlib.sha512(content).hexdigest(),
    }


def record_hash(record: Dict[str, Any]) -> str:
    return hashlib.sha256(canonical_bytes(record)).hexdigest()


class Signer:
    """Titular de una clave Ed25519 que emite registros."""

    def __init__(self, issuer_id: str, private_key: Optional[Ed25519PrivateKey] = None):
        if not issuer_id or not issuer_id.strip():
            raise TOIPError("issuer_id es obligatorio")
        self.issuer_id = issuer_id
        self._sk = private_key or Ed25519PrivateKey.generate()
        self.public_raw = self._sk.public_key().public_bytes(
            serialization.Encoding.Raw, serialization.PublicFormat.Raw)
        self.key_id = key_id_of(self.public_raw)

    @classmethod
    def from_seed(cls, issuer_id: str, seed: bytes) -> "Signer":
        if len(seed) != 32:
            raise TOIPError("La semilla debe tener 32 bytes")
        return cls(issuer_id, Ed25519PrivateKey.from_private_bytes(seed))

    @property
    def public_b64(self) -> str:
        return b64(self.public_raw)

    def sign_payload(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        sig = self._sk.sign(canonical_bytes(payload))
        return {"payload": payload, "signature": {"alg": SIG_ALG, "key_id": self.key_id, "value": b64(sig)}}

    def _issuer(self) -> Dict[str, str]:
        return {"id": self.issuer_id, "key_id": self.key_id}

    def primary(self, content: bytes, media_type="text/plain; charset=utf-8", metadata=None,
                record_id=None, created_at=None) -> Dict[str, Any]:
        payload = {
            "toip": PROTOCOL_VERSION, "type": "DOCUMENT", "record_id": record_id or str(uuid.uuid4()),
            "issuer": self._issuer(), "classification": "PRIMARY", "authority": "SOURCE_OF_ORIGIN",
            "derivation": None, "created_at": created_at or now_iso(),
            "content": content_descriptor(content, media_type), "metadata": metadata or {},
        }
        return self.sign_payload(payload)

    def derived(self, content: bytes, parents: List[Dict[str, Any]], derivation_type: str,
                tool: Optional[Dict[str, str]] = None, media_type="text/plain; charset=utf-8",
                metadata=None, record_id=None, created_at=None) -> Dict[str, Any]:
        if derivation_type not in DERIVATION_TYPES:
            raise TOIPError("derivation_type inválido")
        if not parents:
            raise TOIPError("Un registro derivado requiere al menos un antecedente")
        refs = [{"record_id": p["payload"]["record_id"], "record_hash": record_hash(p)} for p in parents]
        payload = {
            "toip": PROTOCOL_VERSION, "type": "DOCUMENT", "record_id": record_id or str(uuid.uuid4()),
            "issuer": self._issuer(), "classification": "DERIVED", "authority": "NONE",
            "derivation": {"type": derivation_type, "parents": refs, "tool": tool or {}},
            "created_at": created_at or now_iso(),
            "content": content_descriptor(content, media_type), "metadata": metadata or {},
        }
        return self.sign_payload(payload)


def verify_signature(record: Dict[str, Any], public_raw: bytes) -> bool:
    try:
        sig = record["signature"]
        if sig["alg"] != SIG_ALG or sig["key_id"] != key_id_of(public_raw):
            return False
        if record["payload"]["issuer"]["key_id"] != sig["key_id"]:
            return False
        Ed25519PublicKey.from_public_bytes(public_raw).verify(unb64(sig["value"]), canonical_bytes(record["payload"]))
        return True
    except (InvalidSignature, KeyError, TypeError, ValueError):
        return False


def content_matches(record: Dict[str, Any], content: bytes) -> bool:
    try:
        c = record["payload"]["content"]
        return (c["length"] == len(content) and c["sha256"] == hashlib.sha256(content).hexdigest()
                and c["sha512"] == hashlib.sha512(content).hexdigest())
    except (KeyError, TypeError):
        return False


def validate_document_payload(p: Dict[str, Any]) -> None:
    """Reglas estructurales y el Principio de No Sustitución de Autoridad de Origen (PNSAO)."""
    if p.get("toip") != PROTOCOL_VERSION:
        raise TOIPError("Versión de protocolo no soportada")
    cls, auth, der = p.get("classification"), p.get("authority"), p.get("derivation")
    if cls == "PRIMARY":
        if der is not None:
            raise TOIPError("PNSAO: un registro PRIMARY no declara derivación")
        if auth != "SOURCE_OF_ORIGIN":
            raise TOIPError("PRIMARY debe tener authority=SOURCE_OF_ORIGIN")
    elif cls == "DERIVED":
        if auth != "NONE":
            raise TOIPError("PNSAO: un registro DERIVED no puede reclamar autoridad de origen")
        if not der or not der.get("parents"):
            raise TOIPError("DERIVED requiere antecedentes")
        if der.get("type") not in DERIVATION_TYPES:
            raise TOIPError("derivation.type inválido")
    else:
        raise TOIPError("classification inválida")
    for k in ("record_id", "issuer", "created_at", "content"):
        if k not in p:
            raise TOIPError(f"Falta el campo {k}")
