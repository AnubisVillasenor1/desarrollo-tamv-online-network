"""Safe local launcher for the bridge API; parses KEY=VALUE, never evaluates shell."""
from __future__ import annotations
import os, re, stat, sys
from pathlib import Path

_KEY = re.compile(r"^[A-Z][A-Z0-9_]{0,127}$")

def load_local_env(path: Path) -> int:
    if path.is_symlink():
        raise PermissionError("LOCAL_ENV_FILE_SYMLINK")
    if not path.exists():
        return 0
    if not path.is_file():
        raise ValueError("LOCAL_ENV_FILE_NOT_REGULAR")
    if os.name != "nt":
        mode = stat.S_IMODE(path.stat(follow_symlinks=False).st_mode)
        if mode & 0o077:
            raise PermissionError("LOCAL_ENV_FILE_PERMISSIONS_REQUIRE_0600")
    loaded = 0
    for line_number, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if "=" not in line:
            raise ValueError(f"LOCAL_ENV_FILE_INVALID_LINE:{line_number}")
        key, value = line.split("=", 1)
        key, value = key.strip(), value.strip()
        if not _KEY.fullmatch(key) or "\x00" in value:
            raise ValueError(f"LOCAL_ENV_FILE_INVALID_LINE:{line_number}")
        if len(value) >= 2 and value[0] == value[-1] and value[0] in {"'", '"'}:
            value = value[1:-1]
        if key not in os.environ:
            os.environ[key] = value
            loaded += 1
    return loaded

def main() -> int:
    project_dir = Path(__file__).resolve().parents[1]
    try:
        loaded = load_local_env(project_dir / ".env")
    except (OSError, UnicodeDecodeError, ValueError) as exc:
        print(f"TAMV PQC API launcher denied: {exc}", file=sys.stderr)
        return 2
    enabled = os.environ.get("TAMV_PQC_API_ENABLED", "false").strip().lower() == "true"
    print(f"TAMV PQC API launcher: env_entries_loaded={loaded}; api_enabled={enabled}")
    import uvicorn
    uvicorn.run(
        "api:app",
        app_dir=str(project_dir / "src"),
        host="127.0.0.1",
        port=8765,
        reload=False,
        access_log=False,
        proxy_headers=False,
        forwarded_allow_ips="",
    )
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
