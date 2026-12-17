from __future__ import annotations

from dataclasses import dataclass, field
import hashlib
import math
import re
from typing import Optional

class GovernanceDenied(PermissionError):
    """An operation failed a governance precondition."""

def safe_kill_threshold(epsilon: float, lam: float, delta: float) -> float:
    """PRIMUS Theorem 4.1 threshold with explicit feasibility check."""
    if not math.isfinite(epsilon) or not 0.0 <= epsilon < 1.0:
        raise ValueError("epsilon must be finite and in [0, 1)")
    if not math.isfinite(lam) or not 0.0 <= lam < 1.0:
        raise ValueError("lambda must be finite and in [0, 1)")
    if not math.isfinite(delta) or not 0.0 < delta < 1.0:
        raise ValueError("delta must be finite and in (0, 1)")
    theta = epsilon / (1.0 - lam) + math.sqrt(math.log(1.0 / delta) / (2.0 * (1.0 - lam * lam)))
    maximum = 1.0 / (1.0 - lam)
    if not math.isfinite(theta) or theta >= maximum:
        raise ValueError(f"infeasible safe-kill threshold: theta={theta!r} must be < {maximum!r}")
    return theta

def regime_crossover_gamma(f: int, c_msg: float, p_down: float, c_dmg: float) -> float:
    """gamma* = ((3f+1)^2 c_msg)/(f p_down c_dmg)."""
    if not isinstance(f, int) or isinstance(f, bool) or f < 1:
        raise ValueError("f must be a positive integer")
    if not all(math.isfinite(x) for x in (c_msg, p_down, c_dmg)):
        raise ValueError("cost and probability parameters must be finite")
    if c_msg < 0.0 or not 0.0 < p_down <= 1.0 or c_dmg <= 0.0:
        raise ValueError("require c_msg >= 0, p_down in (0,1], c_dmg > 0")
    return ((3 * f + 1) ** 2 * c_msg) / (f * p_down * c_dmg)

@dataclass
class MonotonicEpochFence:
    """Process-local fencing only; distributed use must persist and CAS this value."""
    current_epoch: int = 0

    def __post_init__(self) -> None:
        if not isinstance(self.current_epoch, int) or isinstance(self.current_epoch, bool) or self.current_epoch < 0:
            raise ValueError("current_epoch must be a non-negative integer")

    def check(self, epoch: int) -> bool:
        if not isinstance(epoch, int) or isinstance(epoch, bool):
            raise GovernanceDenied("EPOCH_INVALID")
        if epoch != self.current_epoch:
            raise GovernanceDenied("STALE_OR_UNFENCED_EPOCH")
        return True

    def advance(self, *, expected_current: int, new_epoch: int) -> int:
        if expected_current != self.current_epoch:
            raise GovernanceDenied("EPOCH_CAS_CONFLICT")
        if not isinstance(new_epoch, int) or isinstance(new_epoch, bool) or new_epoch <= self.current_epoch:
            raise GovernanceDenied("EPOCH_MUST_INCREASE_MONOTONICALLY")
        self.current_epoch = new_epoch
        return self.current_epoch

@dataclass
class ActionGuard:
    """In-process intent/evidence gate; not a signed policy engine or a durable ledger."""
    fence: MonotonicEpochFence = field(default_factory=MonotonicEpochFence)
    seen_nonces: set[str] = field(default_factory=set)

    def authorize(
        self, *, principal_id: Optional[str], identity_verified: bool, authority_verified: bool,
        intent_bound: bool, policy_compliant: bool, evidence_digest: Optional[str],
        safety_passed: bool, epoch: int, nonce: str,
    ) -> tuple[bool, str]:
        try:
            self.fence.check(epoch)
        except GovernanceDenied as exc:
            return False, str(exc)
        if not isinstance(nonce, str) or not nonce or len(nonce) > 200:
            return False, "NONCE_INVALID"
        if nonce in self.seen_nonces:
            return False, "NONCE_REPLAY"
        if not principal_id or not identity_verified:
            return False, "IDENTITY_UNVERIFIED"
        if not authority_verified:
            return False, "AUTHORITY_UNVERIFIED"
        if not intent_bound:
            return False, "INTENT_NOT_BOUND"
        if not policy_compliant:
            return False, "POLICY_DENIED"
        if not isinstance(evidence_digest, str) or not re.fullmatch(r"[0-9a-f]{128}", evidence_digest):
            return False, "EVIDENCE_DIGEST_INVALID"
        if not safety_passed:
            return False, "SAFETY_DENIED"
        self.seen_nonces.add(nonce)
        receipt = hashlib.sha3_512(f"{principal_id}:{epoch}:{nonce}:{evidence_digest}".encode("utf-8")).hexdigest()
        return True, receipt
