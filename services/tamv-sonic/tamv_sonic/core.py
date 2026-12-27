"""Backend adapters with lazy optional imports and a common WAV contract."""
from dataclasses import dataclass, asdict
from pathlib import Path
from datetime import datetime, timezone
import hashlib
import json
import math
import wave
import numpy as np

BACKENDS = ("transformers", "diffusers", "audiocraft", "stabletools", "magenta")

def list_backends():
    return BACKENDS

@dataclass(frozen=True)
class GenerationRequest:
    prompt: str
    duration: float = 8.0
    backend: str = "transformers"
    model: str = ""
    seed: int = 42
    device: str = "auto"
    steps: int = 50

    def validate(self):
        if not self.prompt.strip():
            raise ValueError("Prompt must not be empty")
        if not math.isfinite(self.duration) or not 0 < self.duration <= 300:
            raise ValueError("Duration must be between 0 and 300 seconds")
        if self.backend not in BACKENDS:
            raise ValueError(f"Unknown backend: {self.backend}")
        if not 0 <= self.seed < 2**63:
            raise ValueError("Seed must be a nonnegative 63-bit integer")
        if not 1 <= self.steps <= 500:
            raise ValueError("Steps must be between 1 and 500")

@dataclass(frozen=True)
class GenerationResult:
    audio_path: str
    metadata_path: str
    sample_rate: int
    samples: int
    sha256: str

def _device(request):
    import torch
    if request.device != "auto":
        return request.device
    return "cuda" if torch.cuda.is_available() else "cpu"

def _mono_or_channels_first(array):
    """Return audio as [frames, channels], preserving stereo."""
    a = np.asarray(array, dtype=np.float32)
    if a.ndim == 1:
        return a[:, None]
    if a.ndim != 2:
        raise ValueError("Expected one- or two-dimensional audio")
    if a.shape[0] <= 8 and a.shape[1] > a.shape[0]:
        return a.T
    return a

def _generate_transformers(req):
    import torch
    from transformers import AutoProcessor, MusicgenForConditionalGeneration
    model_id = req.model or "facebook/musicgen-small"
    device = _device(req)
    processor = AutoProcessor.from_pretrained(model_id)
    model = MusicgenForConditionalGeneration.from_pretrained(model_id).to(device)
    inputs = processor(text=[req.prompt], padding=True, return_tensors="pt").to(device)
    sr = int(model.config.audio_encoder.sampling_rate)
    max_tokens = min(1500, max(1, math.ceil(req.duration * 50)))
    generator = torch.Generator(device=device).manual_seed(req.seed)
    with torch.inference_mode():
        audio = model.generate(**inputs, do_sample=True, max_new_tokens=max_tokens, generator=generator)
    return audio[0].detach().cpu().float().numpy(), sr

def _generate_diffusers(req):
    import torch
    from diffusers import StableAudioPipeline
    model_id = req.model or "stabilityai/stable-audio-open-1.0"
    if req.duration > 47:
        raise ValueError("Stable Audio Open supports up to 47 seconds")
    device = _device(req)
    pipe = StableAudioPipeline.from_pretrained(model_id, torch_dtype=torch.float16 if device == "cuda" else torch.float32).to(device)
    generator = torch.Generator(device=device).manual_seed(req.seed)
    output = pipe(req.prompt, audio_end_in_s=req.duration, num_inference_steps=req.steps, generator=generator).audios
    audio = output[0]
    if hasattr(audio, "detach"):
        audio = audio.detach().cpu().float().numpy()
    return audio, int(pipe.vae.sampling_rate)

def _generate_audiocraft(req):
    from audiocraft.models import MusicGen
    model = MusicGen.get_pretrained(req.model or "facebook/musicgen-small", device=_device(req))
    model.set_generation_params(duration=req.duration)
    audio = model.generate([req.prompt], progress=False)[0].detach().cpu().float().numpy()
    return audio, int(model.sample_rate)

def _generate_stabletools(req):
    import torch
    from stable_audio_tools import get_pretrained_model
    from stable_audio_tools.inference.generation import generate_diffusion_cond
    if req.duration > 47:
        raise ValueError("Stable Audio Open supports up to 47 seconds")
    device = _device(req)
    model, config = get_pretrained_model(req.model or "stabilityai/stable-audio-open-1.0")
    model = model.to(device).train(False)  # train(False) activa en PyTorch el modo inferencia (sin dropout ni gradientes)
    torch.manual_seed(req.seed)
    sr = int(config["sample_rate"])
    sample_size = int(config["sample_size"])
    conditioning = [{"prompt": req.prompt, "seconds_start": 0, "seconds_total": req.duration}]
    with torch.inference_mode():
        audio = generate_diffusion_cond(model, steps=req.steps, cfg_scale=7, conditioning=conditioning, sample_size=sample_size, sigma_min=0.3, sigma_max=500, sampler_type="dpmpp-3m-sde", device=device)
    return audio[0].detach().cpu().float().numpy(), sr

class SonicEngine:
    def __init__(self, output_dir="outputs"):
        self.output_dir = Path(output_dir)

    def generate(self, request: GenerationRequest, filename="generated.wav") -> GenerationResult:
        request.validate()
        if request.backend == "magenta":
            raise NotImplementedError("Magenta RealTime requires a dedicated streaming session; no offline adapter is provided")
        runners = {"transformers": _generate_transformers, "diffusers": _generate_diffusers, "audiocraft": _generate_audiocraft, "stabletools": _generate_stabletools}
        audio, sr = runners[request.backend](request)
        return self.save_audio(audio, sr, request, filename)

    def save_audio(self, audio, sample_rate, request, filename="generated.wav"):
        request.validate()
        import soundfile as sf
        if not isinstance(sample_rate, int) or sample_rate <= 0:
            raise ValueError("Invalid sample rate")
        arr = _mono_or_channels_first(audio)
        if arr.size == 0 or not np.isfinite(arr).all():
            raise ValueError("Audio must be nonempty and finite")
        frames = min(len(arr), max(1, round(request.duration * sample_rate)))
        arr = arr[:frames]
        peak = float(np.max(np.abs(arr)))
        if peak > 1:
            arr = arr / peak
        self.output_dir.mkdir(parents=True, exist_ok=True)
        name = Path(filename)
        if name.name != filename or name.suffix.lower() != ".wav":
            raise ValueError("Filename must be a simple .wav name")
        path = self.output_dir / filename
        sf.write(path, arr, sample_rate, subtype="PCM_16")
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        metadata = {"request": asdict(request), "timestamp_utc": datetime.now(timezone.utc).isoformat(), "sha256": digest, "sample_rate": sample_rate, "samples": len(arr), "model_license_review_required": True}
        meta_path = path.with_suffix(".json")
        meta_path.write_text(json.dumps(metadata, ensure_ascii=False, indent=2), encoding="utf-8")
        return GenerationResult(str(path), str(meta_path), sample_rate, len(arr), digest)
