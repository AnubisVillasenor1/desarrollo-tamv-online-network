"""Optional generation backend adapters. Heavy imports are lazy."""
from ..models import AudioBuffer, GenerationRequest

def _device(request):
    import torch
    return request.device if request.device != "auto" else ("cuda" if torch.cuda.is_available() else "cpu")

class TransformersMusicGen:
    name = "transformers"
    def generate(self, req: GenerationRequest) -> AudioBuffer:
        import torch
        from transformers import AutoProcessor, MusicgenForConditionalGeneration
        model_id = req.model or "facebook/musicgen-small"
        device = _device(req)
        processor = AutoProcessor.from_pretrained(model_id)
        model = MusicgenForConditionalGeneration.from_pretrained(model_id).to(device).eval()
        inputs = processor(text=[req.prompt], padding=True, return_tensors="pt").to(device)
        sr = int(model.config.audio_encoder.sampling_rate)
        max_tokens = min(1500, max(1, round(req.duration * 50)))
        generator = torch.Generator(device=device).manual_seed(req.seed)
        with torch.inference_mode():
            audio = model.generate(**inputs, do_sample=True, max_new_tokens=max_tokens, generator=generator)
        return AudioBuffer(audio[0].detach().cpu().float().numpy(), sr, model_id, self.name)

class AudioCraftMusicGen:
    name = "audiocraft"
    def generate(self, req: GenerationRequest) -> AudioBuffer:
        from audiocraft.models import MusicGen
        model_id = req.model or "facebook/musicgen-small"
        model = MusicGen.get_pretrained(model_id, device=_device(req))
        model.set_generation_params(duration=req.duration, use_sampling=True, top_k=250, temperature=1.0)
        # AudioCraft's generation API does not expose a portable per-call generator across versions.
        import torch
        torch.manual_seed(req.seed)
        audio = model.generate([req.prompt], progress=False)[0].detach().cpu().float().numpy()
        return AudioBuffer(audio, int(model.sample_rate), model_id, self.name, {"seed_reproducibility": "framework-dependent"})

class DiffusersStableAudio:
    name = "diffusers"
    def generate(self, req: GenerationRequest) -> AudioBuffer:
        import torch
        from diffusers import StableAudioPipeline
        if req.duration > 47:
            raise ValueError("Stable Audio Open adapter supports at most 47 seconds")
        model_id = req.model or "stabilityai/stable-audio-open-1.0"
        device = _device(req)
        dtype = torch.float16 if device == "cuda" else torch.float32
        pipe = StableAudioPipeline.from_pretrained(model_id, torch_dtype=dtype).to(device)
        generator = torch.Generator(device=device).manual_seed(req.seed)
        with torch.inference_mode():
            output = pipe(prompt=req.prompt, audio_end_in_s=req.duration, num_inference_steps=req.steps, guidance_scale=req.guidance_scale, generator=generator)
        audio = output.audios[0]
        if hasattr(audio, "detach"):
            audio = audio.detach().cpu().float().numpy()
        return AudioBuffer(audio, int(pipe.vae.sampling_rate), model_id, self.name)

class StableAudioTools:
    name = "stabletools"
    def generate(self, req: GenerationRequest) -> AudioBuffer:
        import torch
        from stable_audio_tools import get_pretrained_model
        from stable_audio_tools.inference.generation import generate_diffusion_cond
        if req.duration > 47:
            raise ValueError("Stable Audio Tools adapter supports at most 47 seconds")
        model_id = req.model or "stabilityai/stable-audio-open-1.0"
        device = _device(req)
        model, config = get_pretrained_model(model_id, device=device)
        model = model.to(device).eval()
        torch.manual_seed(req.seed)
        sr, sample_size = int(config["sample_rate"]), int(config["sample_size"])
        conditioning = [{"prompt": req.prompt, "seconds_start": 0, "seconds_total": req.duration}]
        with torch.inference_mode():
            audio = generate_diffusion_cond(model, steps=req.steps, cfg_scale=req.guidance_scale, conditioning=conditioning, sample_size=min(sample_size, round(req.duration * sr)), sigma_min=0.3, sigma_max=500, sampler_type="dpmpp-3m-sde", device=device)
        return AudioBuffer(audio[0].detach().cpu().float().numpy(), sr, model_id, self.name)

class MagentaRealtime:
    name = "magenta"
    def generate(self, req: GenerationRequest) -> AudioBuffer:
        raise NotImplementedError("Magenta RealTime is session/stream oriented; use a streaming adapter once its runtime contract is configured")

BACKEND_FACTORIES = {
    "transformers": TransformersMusicGen,
    "audiocraft": AudioCraftMusicGen,
    "diffusers": DiffusersStableAudio,
    "stabletools": StableAudioTools,
    "magenta": MagentaRealtime,
}

def register_backend(name, factory, *, replace=False):
    """Register a custom backend factory implementing ``generate(request)``.

    Factory may be a class or zero-argument callable returning a backend object.
    Registration is process-local; applications should register plugins at startup.
    """
    if not isinstance(name, str) or not name.strip() or name.strip() != name:
        raise ValueError("Backend name must be a non-empty trimmed string")
    if not name.replace("_", "").replace("-", "").isalnum():
        raise ValueError("Backend name may contain only letters, numbers, '-' and '_'")
    if not callable(factory):
        raise TypeError("Backend factory must be callable")
    if name in BACKEND_FACTORIES and not replace:
        raise ValueError(f"Backend already registered: {name}")
    BACKEND_FACTORIES[name] = factory

def list_backends():
    return tuple(BACKEND_FACTORIES)

def backend_status():
    return {name: {"registered": True, "mode": "implemented" if name != "magenta" else "interface_only", "dependency_loaded": False} for name in BACKEND_FACTORIES}
