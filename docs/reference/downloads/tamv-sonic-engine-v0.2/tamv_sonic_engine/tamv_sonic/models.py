"""Public request/result models and backend contracts."""
from dataclasses import dataclass, field
from typing import Any, Protocol, runtime_checkable
import math

@dataclass(frozen=True)
class GenerationRequest:
    prompt: str
    duration: float = 8.0
    backend: str = "transformers"
    model: str = ""
    seed: int = 42
    device: str = "auto"
    steps: int = 50
    guidance_scale: float = 7.0
    sample_rate: int | None = None
    metadata: dict[str, Any] = field(default_factory=dict)

    def validate(self) -> None:
        if not isinstance(self.prompt, str) or not self.prompt.strip():
            raise ValueError("Prompt must be a non-empty string")
        if not math.isfinite(self.duration) or not 0 < self.duration <= 300:
            raise ValueError("Duration must be greater than 0 and at most 300 seconds")
        if not self.backend or not isinstance(self.backend, str):
            raise ValueError("Backend must be a non-empty string")
        if not isinstance(self.seed, int) or isinstance(self.seed, bool) or not 0 <= self.seed < 2**63:
            raise ValueError("Seed must be a nonnegative 63-bit integer")
        if not isinstance(self.steps, int) or not 1 <= self.steps <= 500:
            raise ValueError("Steps must be between 1 and 500")
        if not math.isfinite(self.guidance_scale) or not 0 <= self.guidance_scale <= 30:
            raise ValueError("guidance_scale must be between 0 and 30")
        if self.sample_rate is not None and (not isinstance(self.sample_rate, int) or not 8000 <= self.sample_rate <= 192000):
            raise ValueError("sample_rate must be between 8000 and 192000 Hz")
        if not isinstance(self.metadata, dict):
            raise ValueError("metadata must be a dictionary")

@dataclass(frozen=True)
class AudioBuffer:
    samples: Any
    sample_rate: int
    model: str = "unknown"
    backend: str = "unknown"
    metadata: dict[str, Any] = field(default_factory=dict)

@dataclass(frozen=True)
class GenerationResult:
    audio_path: str
    metadata_path: str
    sample_rate: int
    samples: int
    sha256: str
    backend: str = "unknown"
    model: str = "unknown"

@runtime_checkable
class MusicBackend(Protocol):
    name: str
    def generate(self, request: GenerationRequest) -> AudioBuffer: ...
