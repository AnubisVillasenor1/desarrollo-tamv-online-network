import argparse, json, sys
from .core import SonicEngine, GenerationRequest, list_backends
from .backends import backend_status

def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    # Preserve v0.1 syntax: `tamv-sonic "prompt" --backend ...`.
    if argv and argv[0] not in {"generate", "backends", "-h", "--help"}:
        argv.insert(0, "generate")
    parser = argparse.ArgumentParser(description="TAMV Sonic Engine")
    sub = parser.add_subparsers(dest="command")
    gen = sub.add_parser("generate", help="Generate music and export WAV")
    gen.add_argument("prompt")
    gen.add_argument("--backend", choices=list_backends(), default="transformers")
    gen.add_argument("--model", default="")
    gen.add_argument("--duration", type=float, default=8)
    gen.add_argument("--seed", type=int, default=42)
    gen.add_argument("--steps", type=int, default=50)
    gen.add_argument("--guidance-scale", type=float, default=7.0)
    gen.add_argument("--device", default="auto")
    gen.add_argument("--output-dir", default="outputs")
    gen.add_argument("--filename", default="generated.wav")
    sub.add_parser("backends", help="List registered adapters")
    args = parser.parse_args(argv)
    if args.command == "backends":
        print(json.dumps(backend_status(), indent=2)); return
    if args.command is None:
        parser.print_help(); return
    req = GenerationRequest(prompt=args.prompt, duration=args.duration, backend=args.backend, model=args.model, seed=args.seed, steps=args.steps, guidance_scale=args.guidance_scale, device=args.device)
    result = SonicEngine(args.output_dir).generate(req, args.filename)
    print(json.dumps(result.__dict__, indent=2))

if __name__ == "__main__": main()
