import argparse
from .core import SonicEngine, GenerationRequest, list_backends

def main():
    parser = argparse.ArgumentParser(description="TAMV Sonic Engine")
    parser.add_argument("prompt")
    parser.add_argument("--backend", choices=list_backends(), default="transformers")
    parser.add_argument("--model", default="")
    parser.add_argument("--duration", type=float, default=8)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--steps", type=int, default=50)
    parser.add_argument("--device", default="auto")
    parser.add_argument("--output-dir", default="outputs")
    parser.add_argument("--filename", default="generated.wav")
    args = parser.parse_args()
    req = GenerationRequest(prompt=args.prompt, duration=args.duration, backend=args.backend, model=args.model, seed=args.seed, steps=args.steps, device=args.device)
    result = SonicEngine(args.output_dir).generate(req, args.filename)
    print(result.audio_path)
    print(result.metadata_path)

if __name__ == "__main__":
    main()
