"""Fail-closed CROWN constitutional gate.

Mirrors the five constitutional factors already enforced by
``lib/isabella/svp-gate.ts`` (IDENTITY, AUTHORITY, POLICY, EVIDENCE, SAFETY).
A missing, non-boolean or false gate denies; an absent field never authorizes.
"""

from dataclasses import dataclass
from typing import Any, Mapping

POLICY_VERSION = "crown-v1"
GATES: tuple[str, ...] = ("identity", "authority", "policy", "evidence", "safety")


@dataclass(frozen=True)
class Decision:
    allowed: bool
    reason: str
    policy_version: str


def evaluate_allow(context: Mapping[str, Any]) -> Decision:
    if not isinstance(context, Mapping):
        return Decision(False, "invalid_context", POLICY_VERSION)
    if any(k not in context for k in GATES):
        return Decision(False, "missing_gate", POLICY_VERSION)
    if any(type(context[k]) is not bool for k in GATES):
        return Decision(False, "invalid_gate_type", POLICY_VERSION)
    failed = [k for k in GATES if context[k] is not True]
    if failed:
        return Decision(False, "gate_denied:" + ",".join(failed), POLICY_VERSION)
    return Decision(True, "all_gates_passed", POLICY_VERSION)
