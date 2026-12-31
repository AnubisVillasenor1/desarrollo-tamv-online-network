"""TAMV Sonic Engine: modular orchestration for music-generation backends."""
from .core import SonicEngine, list_backends
from .models import GenerationRequest, GenerationResult, AudioBuffer, MusicBackend
from .backends import backend_status, register_backend
from .audio import normalize_peak, apply_fades, compose_segments
from .governance import GenerationLedger

__version__ = "0.2.0"
__all__ = ["SonicEngine", "GenerationRequest", "GenerationResult", "AudioBuffer", "MusicBackend", "list_backends", "backend_status", "register_backend", "normalize_peak", "apply_fades", "compose_segments", "GenerationLedger"]
