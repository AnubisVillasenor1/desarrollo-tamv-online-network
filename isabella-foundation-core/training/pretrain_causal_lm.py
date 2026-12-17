from __future__ import annotations

import argparse
from dataclasses import asdict
import hashlib
import json
from pathlib import Path
import random
import sys
from typing import Iterator, Sequence

try:
    import torch
except ImportError as exc:
    raise ImportError("Causal pretraining requires PyTorch. Install the train extra.") from exc

from model.architecture import IsabellaConfig, IsabellaMoEFoundation
from canon.tpg_bookpi_ingestor import normalize_text, sha3_512_hex

def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()

def iter_token_windows(paths: Sequence[Path], tokenizer, block_size: int) -> Iterator[list[int]]:
    if block_size < 2:
        raise ValueError("block_size must be at least 2")
    eos_id = tokenizer.token_to_id("<|eos|>")
    if eos_id is None:
        raise ValueError("tokenizer has no <|eos|> special token")
    buffer: list[int] = []
    for path in paths:
        with path.open("r", encoding="utf-8") as handle:
            for line_number, line in enumerate(handle, start=1):
                if not line.strip():
                    continue
                item = json.loads(line)
                if not isinstance(item, dict) or not isinstance(item.get("text"), str):
                    raise ValueError(f"{path}:{line_number}: expected JSON object with text")
                text = normalize_text(item["text"])
                if sha3_512_hex(text) != item.get("sha3_512"):
                    raise ValueError(f"{path}:{line_number}: text digest does not match curated record")
                buffer.extend(tokenizer.encode(text).ids)
                buffer.append(eos_id)
                while len(buffer) >= block_size + 1:
                    yield buffer[:block_size + 1]
                    buffer = buffer[block_size:]
    if len(buffer) >= 2:
        yield buffer

def save_checkpoint(path: Path, model, optimizer, config: IsabellaConfig, step: int, epoch: int, seed: int, tokenizer_sha256: str) -> str:
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "schema": "tamv-isabella-causal-lm-checkpoint/v1",
        "status": "trained_checkpoint_requires_evaluation",
        "model_config": asdict(config),
        "model_state_dict": model.state_dict(),
        "optimizer_state_dict": optimizer.state_dict(),
        "step": step, "epoch": epoch, "seed": seed,
        "tokenizer_sha256": tokenizer_sha256,
        "torch_version": torch.__version__,
    }
    temporary = path.with_suffix(path.suffix + ".tmp")
    torch.save(payload, temporary)
    temporary.replace(path)
    digest = sha256_file(path)
    summary = {
        "schema": payload["schema"], "status": payload["status"], "step": step, "epoch": epoch,
        "seed": seed, "model_config": asdict(config), "tokenizer_sha256": tokenizer_sha256,
        "checkpoint_sha256": digest, "torch_version": torch.__version__,
    }
    path.with_suffix(path.suffix + ".manifest.json").write_text(json.dumps(summary, sort_keys=True, indent=2) + "\n", encoding="utf-8")
    return digest

def pretrain(
    config_path: Path, tokenizer_path: Path, corpus_paths: Sequence[Path], output_path: Path, *,
    epochs: int = 1, block_size: int = 256, learning_rate: float = 3e-4, seed: int = 17,
    max_steps: int | None = None, save_every: int = 250, precision: str = "fp32", device_name: str = "auto",
) -> dict[str, int | str | float]:
    if epochs < 1 or not (learning_rate > 0 and learning_rate < float("inf")):
        raise ValueError("epochs and learning_rate must be finite and positive")
    if save_every < 1 or (max_steps is not None and max_steps < 1):
        raise ValueError("save_every and max_steps must be positive")
    if precision not in {"fp32", "bf16"}:
        raise ValueError("precision must be fp32 or bf16; FP8 requires a separately validated backend")
    random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)
    device = torch.device("cuda" if device_name == "auto" and torch.cuda.is_available() else ("cpu" if device_name == "auto" else device_name))
    if precision == "bf16" and (device.type != "cuda" or not torch.cuda.is_bf16_supported()):
        raise ValueError("bf16 requires a CUDA device supporting bfloat16")
    try:
        from tokenizers import Tokenizer
    except ImportError as exc:
        raise RuntimeError("Hugging Face tokenizers is required. Install the train extra.") from exc

    config = IsabellaConfig(**json.loads(config_path.read_text(encoding="utf-8")))
    tokenizer = Tokenizer.from_file(str(tokenizer_path))
    if tokenizer.get_vocab_size() != config.vocab_size:
        raise ValueError(f"model vocab_size {config.vocab_size} != tokenizer vocab size {tokenizer.get_vocab_size()}")
    tokenizer_digest = sha256_file(tokenizer_path)
    model = IsabellaMoEFoundation(config).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=learning_rate)
    steps = 0
    windows = 0
    last_loss = float("nan")
    epoch_done = 0
    for epoch in range(1, epochs + 1):
        epoch_done = epoch
        for window in iter_token_windows(corpus_paths, tokenizer, block_size):
            batch = torch.tensor([window], dtype=torch.long, device=device)
            inputs, labels = batch[:, :-1], batch[:, 1:]
            optimizer.zero_grad(set_to_none=True)
            with torch.autocast(device_type=device.type, dtype=torch.bfloat16, enabled=precision == "bf16"):
                logits, _, _ = model(inputs)
                loss = torch.nn.functional.cross_entropy(logits.reshape(-1, config.vocab_size).float(), labels.reshape(-1))
            if not torch.isfinite(loss).item():
                raise FloatingPointError("non-finite loss; optimizer step aborted")
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0, error_if_nonfinite=True)
            optimizer.step()
            steps += 1
            windows += 1
            last_loss = float(loss.detach().cpu())
            if steps % save_every == 0:
                save_checkpoint(output_path, model, optimizer, config, steps, epoch, seed, tokenizer_digest)
            if max_steps is not None and steps >= max_steps:
                break
        if max_steps is not None and steps >= max_steps:
            break
    if steps == 0:
        raise ValueError("corpus produced no next-token training windows")
    checkpoint_sha = save_checkpoint(output_path, model, optimizer, config, steps, epoch_done, seed, tokenizer_digest)
    return {
        "steps": steps, "epochs_completed": epoch_done, "windows_seen": windows,
        "last_loss": last_loss, "checkpoint_path": str(output_path),
        "checkpoint_sha256": checkpoint_sha, "tokenizer_sha256": tokenizer_digest,
        "device": str(device), "precision": precision,
        "status": "trained_checkpoint_requires_evaluation",
    }

def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Pretrain Isabella-MoE-Ω from scratch on curated JSONL records.")
    parser.add_argument("--config", required=True, type=Path)
    parser.add_argument("--tokenizer", required=True, type=Path)
    parser.add_argument("--inputs", nargs="+", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path, help="Checkpoint path on private storage")
    parser.add_argument("--epochs", type=int, default=1)
    parser.add_argument("--block-size", type=int, default=256)
    parser.add_argument("--learning-rate", type=float, default=3e-4)
    parser.add_argument("--seed", type=int, default=17)
    parser.add_argument("--max-steps", type=int)
    parser.add_argument("--save-every", type=int, default=250)
    parser.add_argument("--precision", choices=("fp32", "bf16"), default="fp32")
    parser.add_argument("--device", default="auto")
    args = parser.parse_args(argv)
    try:
        result = pretrain(
            args.config, args.tokenizer, args.inputs, args.output, epochs=args.epochs,
            block_size=args.block_size, learning_rate=args.learning_rate, seed=args.seed,
            max_steps=args.max_steps, save_every=args.save_every, precision=args.precision,
            device_name=args.device,
        )
    except (OSError, ValueError, RuntimeError, FloatingPointError, json.JSONDecodeError) as exc:
        print("Pretraining blocked: " + str(exc), file=sys.stderr)
        return 2
    print(json.dumps(result, sort_keys=True))
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
