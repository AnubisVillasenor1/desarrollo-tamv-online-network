"""Local hash-chained evidence log (SHA3-512, canonical JSON).

This is an in-process reference chain, not a WORM distributed ledger: it has
no signatures, no external anchoring and keeps events in RAM. It is the
artifact validated by ``EvidenceChain.verify()`` once a durable, signed store
exists behind the same contract.
"""

import hashlib
import json
import time
from dataclasses import dataclass
from typing import Any

GENESIS_HASH = "0" * 128


def canonical_json(value: Any) -> bytes:
    return json.dumps(
        value, ensure_ascii=False, sort_keys=True,
        separators=(",", ":"), allow_nan=False,
    ).encode("utf-8")


@dataclass(frozen=True)
class EvidenceEvent:
    sequence: int
    timestamp_ms: int
    event_type: str
    payload: dict[str, Any]
    previous_hash: str
    entry_hash: str


class EvidenceChain:
    def __init__(self):
        self._events: list[EvidenceEvent] = []

    @property
    def head(self) -> str:
        return self._events[-1].entry_hash if self._events else GENESIS_HASH

    def append(self, event_type: str, payload: dict[str, Any]) -> EvidenceEvent:
        if not event_type or not isinstance(payload, dict):
            raise ValueError("event_type y payload son obligatorios")
        body = {
            "sequence": len(self._events) + 1,
            "timestamp_ms": int(time.time() * 1000),
            "event_type": event_type,
            "payload": payload,
            "previous_hash": self.head,
        }
        digest = hashlib.sha3_512(canonical_json(body)).hexdigest()
        event = EvidenceEvent(
            body["sequence"], body["timestamp_ms"], event_type,
            payload, body["previous_hash"], digest,
        )
        self._events.append(event)
        return event

    def verify(self) -> bool:
        previous = GENESIS_HASH
        for seq, event in enumerate(self._events, 1):
            body = {
                "sequence": event.sequence,
                "timestamp_ms": event.timestamp_ms,
                "event_type": event.event_type,
                "payload": event.payload,
                "previous_hash": event.previous_hash,
            }
            if event.sequence != seq or event.previous_hash != previous:
                return False
            if hashlib.sha3_512(canonical_json(body)).hexdigest() != event.entry_hash:
                return False
            previous = event.entry_hash
        return True
