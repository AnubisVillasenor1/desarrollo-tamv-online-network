"""Tamper-evident (hash-linked) local generation ledger; not a digital signature."""
from pathlib import Path
from datetime import datetime, timezone
import hashlib, json, os

def canonical_json(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":"), default=str)

def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()

class GenerationLedger:
    def __init__(self, path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)

    def append(self, event):
        # Single-process append. Multi-worker deployments must serialize writes externally.
        previous = "0" * 64
        if self.path.exists():
            lines = [line for line in self.path.read_text(encoding="utf-8").splitlines() if line.strip()]
            if lines:
                previous = json.loads(lines[-1])["event_hash"]
        record = {"timestamp_utc": datetime.now(timezone.utc).isoformat(), "previous_hash": previous, "event": event}
        record["event_hash"] = hashlib.sha256(canonical_json(record).encode("utf-8")).hexdigest()
        with self.path.open("a", encoding="utf-8") as f:
            f.write(canonical_json(record) + "\n")
            f.flush(); os.fsync(f.fileno())
        return record

    def verify(self):
        previous = "0" * 64
        if not self.path.exists():
            return True
        for line_no, line in enumerate(self.path.read_text(encoding="utf-8").splitlines(), 1):
            if not line.strip():
                continue
            record = json.loads(line)
            actual = record.pop("event_hash", None)
            if record.get("previous_hash") != previous:
                return False
            expected = hashlib.sha256(canonical_json(record).encode("utf-8")).hexdigest()
            if actual != expected:
                return False
            previous = actual
        return True
