from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
import hashlib
import json
from typing import Any, Mapping

GENESIS_SHA3_512 = "0" * 128

class GovernanceDenied(PermissionError):
    """An operation was rejected because its governance evidence is incomplete."""

@dataclass(frozen=True)
class GovernanceDecision:
    allowed: bool
    operation: str
    subject_id: str
    policy_id: str
    reason: str
    decided_at_utc: str


def canonical_json(value: Any) -> bytes:
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False).encode("utf-8")


def sha3_512_hex(value: bytes | str) -> str:
    raw = value.encode("utf-8") if isinstance(value, str) else value
    return hashlib.sha3_512(raw).hexdigest()


def authorize_operation(*, operation: str, subject_id: str, policy_id: str,
                         identity_verified: bool, policy_allows: bool,
                         evidence_verified: bool, safety_passed: bool) -> GovernanceDecision:
    """Fail-closed local gate; production must still use authenticated CROWN policy."""
    fields = {"identity": identity_verified, "policy": policy_allows,
              "evidence": evidence_verified, "safety": safety_passed}
    missing = [name for name, passed in fields.items() if passed is not True]
    now = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    identifiers_valid = all(isinstance(v, str) and v.strip() for v in (operation, subject_id, policy_id))
    allowed = not missing and identifiers_valid
    reason = "ALLOW_ALL_GATES_PASSED" if allowed else "DENY:" + ",".join(missing or ["IDENTIFIERS_REQUIRED"])
    return GovernanceDecision(allowed, operation, subject_id, policy_id, reason, now)


def require_training_consent(manifest: Mapping[str, Any], *, expected_dataset_id: str,
                             expected_territory: str, expected_purpose: str,
                             expected_digest: str, now: datetime | None = None) -> None:
    """Check manifest-level consent evidence; a DB-backed authority check remains mandatory."""
    consent = manifest.get("consent")
    if not isinstance(consent, Mapping):
        raise GovernanceDenied("TRAINING_CONSENT_MISSING")
    if consent.get("status") != "verified":
        raise GovernanceDenied("TRAINING_CONSENT_NOT_VERIFIED")
    if manifest.get("dataset_id") != expected_dataset_id:
        raise GovernanceDenied("DATASET_ID_MISMATCH")
    if manifest.get("territory_id") != expected_territory:
        raise GovernanceDenied("TERRITORY_MISMATCH")
    if consent.get("purpose") != expected_purpose:
        raise GovernanceDenied("CONSENT_PURPOSE_MISMATCH")
    digest = manifest.get("content_digest")
    if not isinstance(digest, Mapping) or str(digest.get("value", "")).lower() != expected_digest.lower():
        raise GovernanceDenied("DATASET_DIGEST_MISMATCH")
    if len(expected_digest) != 64 or any(c not in "0123456789abcdefABCDEF" for c in expected_digest):
        raise GovernanceDenied("DATASET_DIGEST_INVALID")
    for key, code in (("consent_ref", "CONSENT_REFERENCE_MISSING"), ("verified_by", "CONSENT_VERIFIER_MISSING")):
        if not isinstance(consent.get(key), str) or not consent[key].strip():
            raise GovernanceDenied(code)
    evidence_digest = consent.get("evidence_digest")
    if not isinstance(evidence_digest, str) or len(evidence_digest) != 64 or any(c not in "0123456789abcdefABCDEF" for c in evidence_digest):
        raise GovernanceDenied("CONSENT_EVIDENCE_DIGEST_INVALID")
    expires_at = consent.get("expires_at")
    if expires_at:
        try:
            expiry = datetime.fromisoformat(str(expires_at).replace("Z", "+00:00"))
        except ValueError as exc:
            raise GovernanceDenied("CONSENT_EXPIRY_INVALID") from exc
        instant = now or datetime.now(timezone.utc)
        if expiry.tzinfo is None or expiry <= instant:
            raise GovernanceDenied("CONSENT_EXPIRED")
    if consent.get("revoked_at") is not None:
        raise GovernanceDenied("CONSENT_REVOKED")


class HashChain:
    """In-process SHA3-512 tamper-evident chain; not a durable or distributed ledger."""
    def __init__(self, previous_hash: str = GENESIS_SHA3_512, sequence: int = 0) -> None:
        if len(previous_hash) != 128 or any(c not in "0123456789abcdef" for c in previous_hash.lower()):
            raise ValueError("PREVIOUS_HASH_INVALID")
        if sequence < 0:
            raise ValueError("SEQUENCE_INVALID")
        self._previous_hash, self._sequence = previous_hash.lower(), sequence

    def append(self, event: Mapping[str, Any]) -> dict[str, Any]:
        if not isinstance(event, Mapping) or not event:
            raise ValueError("EVENT_INVALID")
        payload = {"sequence": self._sequence + 1, "previous_hash": self._previous_hash, "event": dict(event)}
        digest = sha3_512_hex(canonical_json(payload))
        record = {**payload, "event_hash": digest}
        self._sequence, self._previous_hash = payload["sequence"], digest
        return record

    @staticmethod
    def verify(records: list[Mapping[str, Any]], *, previous_hash: str = GENESIS_SHA3_512,
               start_sequence: int = 0) -> bool:
        expected_prev, expected_seq = previous_hash.lower(), start_sequence
        for record in records:
            try:
                seq, prev, event, digest = record["sequence"], record["previous_hash"], record["event"], record["event_hash"]
            except (KeyError, TypeError):
                return False
            if seq != expected_seq + 1 or prev != expected_prev or not isinstance(event, Mapping):
                return False
            if sha3_512_hex(canonical_json({"sequence": seq, "previous_hash": prev, "event": dict(event)})) != digest:
                return False
            expected_seq, expected_prev = seq, digest
        return True
