from __future__ import annotations

import json
from pathlib import Path
from typing import Any

try:
    import torch
except ImportError as exc:
    raise ImportError("Local Isabella inference requires PyTorch. Install the train extra.") from exc

from model.architecture import IsabellaConfig, IsabellaMoEFoundation
from training.pretrain_causal_lm import sha256_file

class IsabellaLocalRuntime:
    """Greedy research inference, not vLLM serving or a production authorization gate."""
    def __init__(self, model, tokenizer, device: torch.device, eos_id: int):
        self.model = model
        self.tokenizer = tokenizer
        self.device = device
        self.eos_id = eos_id

    @classmethod
    def load(cls, config_path: Path, checkpoint_path: Path, tokenizer_path: Path, device: str = "cpu") -> "IsabellaLocalRuntime":
        try:
            from tokenizers import Tokenizer
        except ImportError as exc:
            raise RuntimeError("Hugging Face tokenizers is required. Install the train extra.") from exc
        target = torch.device(device)
        raw_config = json.loads(config_path.read_text(encoding="utf-8"))
        config = IsabellaConfig(**raw_config)
        tokenizer = Tokenizer.from_file(str(tokenizer_path))
        payload = torch.load(checkpoint_path, map_location=target, weights_only=True)
        if not isinstance(payload, dict) or payload.get("schema") != "tamv-isabella-causal-lm-checkpoint/v1":
            raise ValueError("checkpoint schema is not recognized")
        if payload.get("model_config") != config.__dict__ and payload.get("model_config") != {
            field: getattr(config, field) for field in config.__dataclass_fields__
        }:
            raise ValueError("checkpoint configuration does not match supplied configuration")
        if payload.get("tokenizer_sha256") != sha256_file(tokenizer_path):
            raise ValueError("tokenizer digest differs from the trained checkpoint")
        if tokenizer.get_vocab_size() != config.vocab_size:
            raise ValueError("model and tokenizer vocabulary sizes differ")
        model = IsabellaMoEFoundation(config).to(target)
        model.load_state_dict(payload["model_state_dict"], strict=True)
        model.eval()
        eos_id = tokenizer.token_to_id("<|eos|>")
        if eos_id is None:
            raise ValueError("tokenizer has no <|eos|> token")
        return cls(model, tokenizer, target, eos_id)

    @torch.inference_mode()
    def generate(self, prompt: str, max_new_tokens: int = 128, tina_type_id: int = 1) -> dict[str, Any]:
        if not isinstance(prompt, str) or not prompt.strip():
            raise ValueError("prompt must be a non-empty string")
        if not 0 <= tina_type_id <= 3:
            raise ValueError("tina_type_id must be in [0, 3]")
        if max_new_tokens < 1:
            raise ValueError("max_new_tokens must be positive")
        prompt_ids = self.tokenizer.encode(prompt).ids
        if not prompt_ids:
            raise ValueError("tokenizer produced an empty prompt")
        max_new_tokens = min(max_new_tokens, self.model.cfg.max_seq_len - len(prompt_ids))
        if max_new_tokens < 1:
            raise ValueError("prompt leaves no context budget for generation")
        input_ids = torch.tensor([prompt_ids], dtype=torch.long, device=self.device)
        tina = torch.full_like(input_ids, tina_type_id)
        logits, caches, _ = self.model(input_ids, tina_type_ids=tina)
        generated: list[int] = []
        for index in range(max_new_tokens):
            token_id = int(torch.argmax(logits[0, -1, :]).item())
            if token_id == self.eos_id:
                break
            generated.append(token_id)
            if index + 1 == max_new_tokens:
                break
            next_token = torch.tensor([[token_id]], dtype=torch.long, device=self.device)
            next_tina = torch.full_like(next_token, tina_type_id)
            logits, caches, _ = self.model(
                next_token,
                pos_offset=len(prompt_ids) + index,
                kv_caches=caches,
                tina_type_ids=next_tina,
            )
        return {
            "text": self.tokenizer.decode(generated),
            "generated_token_count": len(generated),
            "status": "research_inference_requires_quality_evaluation",
        }
