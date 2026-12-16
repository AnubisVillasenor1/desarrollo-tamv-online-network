from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import sys
from typing import Iterator, Sequence

from canon.tpg_bookpi_ingestor import normalize_text, sha3_512_hex

SPECIAL_TOKENS = [
    "<|pad|>", "<|unk|>", "<|bos|>", "<|eos|>", "<|sys|>", "<|user|>", "<|assistant|>",
    "<|tina:T1|>", "<|tina:T2|>", "<|tina:T3|>", "<|tina:T4|>",
    "<|fed:F1|>", "<|fed:F2|>", "<|fed:F3|>", "<|fed:F4|>", "<|fed:F5|>", "<|fed:F6|>", "<|fed:F7|>", "<|fed:SHARED|>",
    "<|evidence_required|>", "<|abstain_no_evidence|>", "<|crown_allow|>", "<|crown_deny|>",
]

def iter_curated_texts(paths: Sequence[Path]) -> Iterator[tuple[str, str]]:
    total = 0
    for path in paths:
        with path.open("r", encoding="utf-8") as handle:
            for line_number, line in enumerate(handle, start=1):
                if not line.strip():
                    continue
                item = json.loads(line)
                if not isinstance(item, dict) or not isinstance(item.get("text"), str):
                    raise ValueError(f"{path}:{line_number}: expected JSON object with text")
                text = normalize_text(item["text"])
                digest = item.get("sha3_512")
                if not text or not isinstance(digest, str) or sha3_512_hex(text) != digest:
                    raise ValueError(f"{path}:{line_number}: normalized text SHA3-512 mismatch")
                total += 1
                yield text, digest
    if total == 0:
        raise ValueError("no curated text records were found")

def train_bpe_tokenizer(inputs: Sequence[Path], output_dir: Path, vocab_size: int = 65_536, min_frequency: int = 2) -> Path:
    if vocab_size < len(SPECIAL_TOKENS) + 256:
        raise ValueError(f"vocab_size must be at least {len(SPECIAL_TOKENS) + 256} for special tokens and byte coverage")
    if min_frequency < 1:
        raise ValueError("min_frequency must be positive")
    try:
        from tokenizers import Tokenizer
        from tokenizers.decoders import ByteLevel as ByteLevelDecoder
        from tokenizers.models import BPE
        from tokenizers.pre_tokenizers import ByteLevel
        from tokenizers.trainers import BpeTrainer
    except ImportError as exc:
        raise RuntimeError("Hugging Face tokenizers is required. Install the train extra; no word-list fallback is created.") from exc

    record_digests: list[str] = []
    def corpus() -> Iterator[str]:
        for text, digest in iter_curated_texts(inputs):
            record_digests.append(digest)
            yield text

    output_dir.mkdir(parents=True, exist_ok=True)
    tokenizer = Tokenizer(BPE(unk_token="<|unk|>"))
    tokenizer.pre_tokenizer = ByteLevel(add_prefix_space=False)
    tokenizer.decoder = ByteLevelDecoder()
    trainer = BpeTrainer(
        vocab_size=vocab_size, min_frequency=min_frequency,
        special_tokens=SPECIAL_TOKENS, initial_alphabet=ByteLevel.alphabet(),
    )
    tokenizer.train_from_iterator(corpus(), trainer=trainer)
    tokenizer_path = output_dir / "tokenizer.json"
    tokenizer.save(str(tokenizer_path))
    actual_vocab_size = tokenizer.get_vocab_size()
    template = {
        "vocab_size": actual_vocab_size, "d_model": 256, "n_heads": 4, "n_kv_heads": 2,
        "n_layers": 4, "intermediate_size": 512, "moe_intermediate_size": 256,
        "num_routed_experts": 7, "top_k_experts": 2, "max_seq_len": 2048,
        "rope_theta": 10000.0, "dropout": 0.0, "load_balance_step": 0.001,
        "rhnd_max_temperature_delta": 0.35,
    }
    tokenizer_sha = hashlib.sha256(tokenizer_path.read_bytes()).hexdigest()
    manifest = {
        "schema": "tamv-isabella-tokenizer/v1",
        "tokenizer_type": "byte-level-bpe",
        "vocab_size_actual": actual_vocab_size,
        "vocab_size_requested": vocab_size,
        "special_tokens": SPECIAL_TOKENS,
        "records_seen": len(record_digests),
        "corpus_digest_sha3_512": hashlib.sha3_512("".join(sorted(record_digests)).encode("ascii")).hexdigest(),
        "tokenizer_sha256": tokenizer_sha,
        "status": "trained_artifact_not_quality_certified",
    }
    (output_dir / "tokenizer-manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, sort_keys=True, indent=2) + "\n", encoding="utf-8")
    (output_dir / "model-config-template.json").write_text(json.dumps(template, ensure_ascii=False, sort_keys=True, indent=2) + "\n", encoding="utf-8")
    return tokenizer_path

def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Train an Isabella Byte-Level BPE tokenizer from curated TPG JSONL records.")
    parser.add_argument("--inputs", nargs="+", required=True, type=Path)
    parser.add_argument("--out", type=Path, default=Path("./artifacts/tokenizer"))
    parser.add_argument("--vocab-size", type=int, default=65_536)
    parser.add_argument("--min-frequency", type=int, default=2)
    args = parser.parse_args(argv)
    try:
        saved = train_bpe_tokenizer(args.inputs, args.out, args.vocab_size, args.min_frequency)
    except (OSError, ValueError, RuntimeError, json.JSONDecodeError) as exc:
        print("Tokenizer training blocked: " + str(exc), file=sys.stderr)
        return 2
    print(str(saved))
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
