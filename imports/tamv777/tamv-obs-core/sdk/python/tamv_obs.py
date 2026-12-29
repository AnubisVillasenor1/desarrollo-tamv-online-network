# Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
# SDK Python mínimo para TAMV OBS CORE Ω 2.0 (Observabilidad != Autorización).

from datetime import datetime, timezone
from typing import Any, Dict, Optional


def build_tamv_obs_event(
    service: str,
    operation: str,
    latency_ms: float,
    federation: str = "F6",
    method: Optional[str] = None,
    status_code: Optional[int] = None,
    payload: Optional[Dict[str, Any]] = None,
    decision: str = "NOT_EVALUATED",
    authorization_verified: bool = False,
    policy_ref: Optional[str] = None,
) -> Dict[str, Any]:
    safe_decision = (
        decision
        if authorization_verified and decision in ("ALLOW", "DENY")
        else "NOT_EVALUATED"
    )
    return {
        "schema": "tamv.obs.v2",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "federation": federation,
        "service": service,
        "operation": operation,
        "method": method,
        "statusCode": status_code,
        "latencyMs": max(0.0, float(latency_ms)),
        "payload": payload or {},
        "governance": {
            "decision": safe_decision,
            "authorizationVerified": safe_decision != "NOT_EVALUATED",
            "policyRef": policy_ref if safe_decision != "NOT_EVALUATED" else None,
        },
    }
