"""Adaptador PROPUESTO de anclaje externo (MSR). No se verificó su existencia ni su API."""
import hashlib
from typing import Any, Dict, List, Protocol

from ..canon import canonical_bytes


class AnchorAdapter(Protocol):
    def anchor(self, checkpoint: Dict[str, Any]) -> Dict[str, Any]: ...


class NullAnchor:
    def anchor(self, checkpoint):
        return {"anchored": False}


class InMemoryAnchor:
    """Doble de prueba: simula un recibo de anclaje sin garantías externas."""
    def __init__(self):
        self.receipts: List[Dict[str, Any]] = []

    def anchor(self, checkpoint):
        r = {"anchored": True, "simulated": True,
             "checkpoint_sha256": hashlib.sha256(canonical_bytes(checkpoint["payload"])).hexdigest(),
             "ref": f"sim-{len(self.receipts) + 1}"}
        self.receipts.append(r)
        return r
