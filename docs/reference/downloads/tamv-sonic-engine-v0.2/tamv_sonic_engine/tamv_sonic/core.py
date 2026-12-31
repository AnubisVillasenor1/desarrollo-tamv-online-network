"""Public orchestration API for TAMV Sonic Engine."""
from dataclasses import asdict
from pathlib import Path
from datetime import datetime, timezone
import hashlib, json, os, tempfile
import numpy as np
from .models import GenerationRequest, GenerationResult, AudioBuffer
from .backends import BACKEND_FACTORIES, list_backends
from .audio.processing import as_frames_channels, normalize_peak, apply_fades, compose_segments
from .governance import GenerationLedger

class SonicEngine:
    def __init__(self, output_dir="outputs", *, ledger_path=None, peak=0.98):
        self.output_dir = Path(output_dir)
        self.peak = peak
        self.ledger = GenerationLedger(ledger_path or self.output_dir / "generation-ledger.jsonl")

    def generate(self, request: GenerationRequest, filename="generated.wav") -> GenerationResult:
        request.validate()
        if request.backend not in BACKEND_FACTORIES:
            raise ValueError(f"Unknown backend: {request.backend}")
        buffer = BACKEND_FACTORIES[request.backend]().generate(request)
        return self.save_audio(buffer.samples, buffer.sample_rate, request, filename,
                               backend=buffer.backend, model=buffer.model, backend_metadata=buffer.metadata)

    def save_audio(self, audio, sample_rate, request: GenerationRequest, filename="generated.wav", *, backend=None, model=None, backend_metadata=None):
        request.validate()
        if not isinstance(sample_rate, int) or isinstance(sample_rate, bool) or sample_rate <= 0:
            raise ValueError("Invalid sample rate")
        if not isinstance(filename, str) or Path(filename).name != filename or Path(filename).suffix.lower() != ".wav" or filename in (".", ".."):
            raise ValueError("Filename must be a simple .wav name")
        arr = as_frames_channels(audio)
        frames = min(len(arr), max(1, round(request.duration * sample_rate)))
        arr = normalize_peak(arr[:frames], self.peak)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        path = self.output_dir / filename
        meta_path = path.with_suffix(".json")
        # Atomic replace prevents consumers from reading a partially written file.
        import soundfile as sf
        with tempfile.NamedTemporaryFile(dir=self.output_dir, suffix=".wav", delete=False) as tmp:
            tmp_path = Path(tmp.name)
        try:
            sf.write(str(tmp_path), arr, sample_rate, subtype="PCM_16")
            digest = hashlib.sha256(tmp_path.read_bytes()).hexdigest()
            os.replace(tmp_path, path)
        finally:
            if tmp_path.exists(): tmp_path.unlink()
        event = {
            "schema_version": "1.0", "request": asdict(request),
            "timestamp_utc": datetime.now(timezone.utc).isoformat(),
            "backend": backend or request.backend, "model": model or request.model or "backend-default",
            "audio_sha256": digest, "sample_rate": sample_rate, "samples": len(arr),
            "channels": int(arr.shape[1]), "duration_seconds": len(arr) / sample_rate,
            "license_review_required": True, "backend_metadata": backend_metadata or {},
        }
        record = self.ledger.append(event)
        metadata = {**event, "ledger_event_hash": record["event_hash"], "ledger_previous_hash": record["previous_hash"]}
        with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=self.output_dir, suffix=".json", delete=False) as tmp:
            json.dump(metadata, tmp, ensure_ascii=False, indent=2)
            tmp.write("\n"); tmp_path = Path(tmp.name)
        os.replace(tmp_path, meta_path)
        return GenerationResult(str(path), str(meta_path), sample_rate, len(arr), digest, backend or request.backend, model or request.model or "backend-default")

    def compose(self, segments, request: GenerationRequest, filename="composition.wav", *, crossfade=0.0, fade_in=0.0, fade_out=0.0):
        """Compose pre-generated (audio, sample_rate) segments and export WAV."""
        request.validate()
        audio = compose_segments(segments, crossfade=crossfade)
        sr = int(segments[0][1])
        audio = apply_fades(audio, sr, fade_in=fade_in, fade_out=fade_out)
        return self.save_audio(audio, sr, request, filename, backend="composition", model="tamv-segment-composer")

__all__ = ["SonicEngine", "GenerationRequest", "GenerationResult", "list_backends"]
