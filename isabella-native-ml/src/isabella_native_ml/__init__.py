"""Isabella Native ML Engine — executable reference core (TAMV-ISABELLA-NATIVE-ML-MASTER-v1.0)."""

from isabella_native_ml.engine import LogisticModel, NativeMLEngine
from isabella_native_ml.governance import GATES, Decision, evaluate_allow
from isabella_native_ml.memory.bounded import BoundedMemory, MemoryItem
from isabella_native_ml.provenance.bookpi import (
    GENESIS_HASH,
    EvidenceChain,
    EvidenceEvent,
    canonical_json,
)

__version__ = "1.0.0"

__all__ = [
    "BoundedMemory",
    "Decision",
    "EvidenceChain",
    "EvidenceEvent",
    "GATES",
    "GENESIS_HASH",
    "LogisticModel",
    "MemoryItem",
    "NativeMLEngine",
    "canonical_json",
    "evaluate_allow",
]
