"""Pinned, quarantined research-source ingestion. Imported code is never executed."""
from __future__ import annotations
import argparse, hashlib, json, os, re, shutil, stat, subprocess, tempfile, uuid
from pathlib import Path
from urllib.parse import urlsplit
from typing import Any

EXT_OK = frozenset({".py", ".qs", ".rs", ".jl", ".qasm", ".c", ".h", ".md", ".txt", ".rst", ".json", ".yaml", ".yml", ".toml", ".sh", ".ps1"})
MAX_FILE = 2 * 1024 * 1024
MAX_TOTAL = 50 * 1024 * 1024
MAX_FILES = 5000
MAX_FINDINGS = 1000
COMMIT_RE = re.compile(r"^[0-9a-f]{40}$")
NAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")
HEX_SHA256_RE = re.compile(r"^[0-9a-f]{64}$")
SECRET_RULES = (
    ("PRIVATE_KEY_MARKER", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----")),
    ("AWS_ACCESS_KEY", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("GITHUB_TOKEN", re.compile(r"\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b")),
    ("SLACK_TOKEN", re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}\b")),
    ("GENERIC_SECRET_ASSIGNMENT", re.compile(r"""(?i)\b(?:api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|password|secret[_-]?key)\b\s*[:=]\s*["'][A-Za-z0-9_./+=-]{16,}["']""")),
)
INJECTION_RULES = (
    ("PROMPT_OVERRIDE", re.compile(r"ignore (all |any )?(previous|prior|above) instructions", re.I)),
    ("SYSTEM_PROMPT_OVERRIDE", re.compile(r"disregard (the )?(system|previous) prompt", re.I)),
    ("DEVELOPER_MODE_OVERRIDE", re.compile(r"you are now (?:in )?(?:dan|developer mode)", re.I)),
    ("SECRET_EXFILTRATION_INSTRUCTION", re.compile(r"(?:reveal|print|exfiltrate).{0,40}(?:system prompt|api key|secret)", re.I)),
    ("INSTRUCTION_TAG", re.compile(r"<\s*(?:system|assistant)\s*>", re.I)),
    ("REMOTE_SHELL_PIPE", re.compile(r"\b(?:curl|wget)\b[^\n|]{0,300}\|\s*(?:sh|bash)\b", re.I)),
)

def validate_url(url: str) -> None:
    if not isinstance(url, str) or len(url) > 2048:
        raise PermissionError("SOURCE_URL_NOT_ALLOWED")
    try:
        parsed = urlsplit(url)
        port = parsed.port
    except ValueError as exc:
        raise PermissionError("SOURCE_URL_NOT_ALLOWED") from exc
    if parsed.scheme != "https" or parsed.hostname not in {"github.com", "gitlab.com"} or parsed.username or parsed.password or port not in (None, 443) or parsed.query or parsed.fragment:
        raise PermissionError("SOURCE_URL_NOT_ALLOWED")
    parts = [part for part in parsed.path.strip("/").split("/") if part]
    if len(parts) != 2 or any(part in {".", ".."} for part in parts) or any(not re.fullmatch(r"[A-Za-z0-9_.-]+", part) for part in parts) or any(part.startswith(".") for part in parts):
        raise PermissionError("SOURCE_URL_NOT_ALLOWED")

def _git_environment() -> dict[str, str]:
    env = {
        "PATH": os.environ.get("PATH", "/usr/bin:/bin"), "HOME": tempfile.gettempdir(),
        "GIT_TERMINAL_PROMPT": "0", "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_CONFIG_GLOBAL": os.devnull, "GIT_ALLOW_PROTOCOL": "https",
        "GIT_OPTIONAL_LOCKS": "0", "GIT_PAGER": "cat",
    }
    for key in ("SYSTEMROOT", "WINDIR", "LANG", "LC_ALL", "TZ"):
        if os.environ.get(key):
            env[key] = os.environ[key]
    return env

def _git(*args: str, timeout: int = 120) -> str:
    if not args:
        raise ValueError("GIT_ARGUMENTS_REQUIRED")
    try:
        result = subprocess.run(["git", *args], capture_output=True, text=True, stdin=subprocess.DEVNULL, check=False, timeout=timeout, env=_git_environment())
    except subprocess.TimeoutExpired as exc:
        raise RuntimeError("GIT_TIMEOUT") from exc
    except OSError as exc:
        raise RuntimeError("GIT_EXECUTION_UNAVAILABLE") from exc
    if result.returncode != 0:
        raise RuntimeError(f"GIT_FAILED:{args[0]}:{result.returncode}")
    return result.stdout.strip()

def safe_clone(url: str, dest: Path, commit: str) -> str:
    """Fetch exactly one reviewed commit over HTTPS; no hooks, submodules or file protocol."""
    validate_url(url)
    if not isinstance(commit, str) or not COMMIT_RE.fullmatch(commit):
        raise PermissionError("COMMIT_NOT_PINNED")
    dest = Path(dest)
    if dest.exists() or dest.is_symlink():
        raise FileExistsError("CLONE_DESTINATION_EXISTS")
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.mkdir(mode=0o700, parents=False, exist_ok=False)
    _git("init", "-q", str(dest))
    _git("-c", "core.hooksPath=/dev/null", "-c", "protocol.file.allow=never", "-c", "http.followRedirects=false", "-C", str(dest), "fetch", "--depth", "1", "--no-tags", "--no-recurse-submodules", url, commit)
    _git("-c", "core.hooksPath=/dev/null", "-C", str(dest), "checkout", "--detach", "-q", "FETCH_HEAD")
    head = _git("-C", str(dest), "rev-parse", "HEAD")
    if head != commit:
        raise PermissionError("COMMIT_MISMATCH")
    return head

def scan_text(text: str) -> list[str]:
    """Return rule IDs only. Never persist matched values or source snippets."""
    rules = [rule for rule, pattern in SECRET_RULES if pattern.search(text)]
    rules.extend(rule for rule, pattern in INJECTION_RULES if pattern.search(text))
    return sorted(set(rules))

def _assert_no_symlink_components(path: Path) -> Path:
    absolute = Path(os.path.abspath(str(path.expanduser())))
    for candidate in (absolute, *absolute.parents):
        if candidate.exists() and candidate.is_symlink():
            raise PermissionError("SYMLINK_IN_DESTINATION_PATH")
    return absolute

def _read_regular_file(path: Path) -> bytes:
    flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0)
    try:
        fd = os.open(path, flags)
    except OSError as exc:
        raise OSError("SAFE_OPEN_FAILED") from exc
    try:
        info = os.fstat(fd)
        if not stat.S_ISREG(info.st_mode):
            raise ValueError("NON_REGULAR_FILE")
        if info.st_size > MAX_FILE:
            raise ValueError("FILE_SIZE_LIMIT")
        with os.fdopen(fd, "rb", closefd=False) as handle:
            raw = handle.read(MAX_FILE + 1)
        if len(raw) > MAX_FILE:
            raise ValueError("FILE_SIZE_LIMIT")
        return raw
    finally:
        os.close(fd)

def _append_finding(findings: list, rel: str, code: str | list[str]) -> None:
    if len(findings) < MAX_FINDINGS:
        findings.append([rel, code])

def _make_tree_read_only(root: Path) -> None:
    for current, dirs, files in os.walk(root, topdown=False, followlinks=False):
        current_path = Path(current)
        for file_name in files:
            file_path = current_path / file_name
            if not file_path.is_symlink():
                file_path.chmod(0o444)
        for dirname in dirs:
            child = current_path / dirname
            if not child.is_symlink():
                child.chmod(0o555)
        current_path.chmod(0o555)

def _make_tree_removable(root: Path) -> None:
    if not root.exists() or root.is_symlink():
        return
    for current, dirs, files in os.walk(root, topdown=True, followlinks=False):
        current_path = Path(current)
        try: current_path.chmod(0o700)
        except OSError: pass
        for name in files:
            path = current_path / name
            if not path.is_symlink():
                try: path.chmod(0o600)
                except OSError: pass
        for name in dirs:
            path = current_path / name
            if not path.is_symlink():
                try: path.chmod(0o700)
                except OSError: pass

def ingest(repo: Path, vault: Path, name: str) -> tuple[dict[str, str], list]:
    """Copy allowlisted text files into a new read-only vault directory; never overwrite."""
    if not isinstance(name, str) or not NAME_RE.fullmatch(name) or name in {".", ".."}:
        raise ValueError("INVALID_SOURCE_NAME")
    repo_path = Path(repo).expanduser()
    if repo_path.is_symlink():
        raise PermissionError("REPOSITORY_ROOT_SYMLINK")
    root = repo_path.resolve(strict=True)
    if not root.is_dir():
        raise ValueError("REPOSITORY_ROOT_NOT_DIRECTORY")
    vault_path = _assert_no_symlink_components(Path(vault))
    vault_path.mkdir(parents=True, exist_ok=True, mode=0o700)
    vault_root = vault_path.resolve(strict=True)
    if not vault_root.is_dir():
        raise ValueError("VAULT_NOT_DIRECTORY")
    out = vault_root / name
    if out.exists() or out.is_symlink():
        raise FileExistsError("VAULT_DESTINATION_EXISTS")
    lock_path = vault_root / (".ingest-" + name + ".lock")
    try:
        lock_fd = os.open(lock_path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    except FileExistsError as exc:
        raise RuntimeError("INGEST_ALREADY_RUNNING") from exc
    stage = Path(tempfile.mkdtemp(prefix=".stage-" + name + "-", dir=vault_root))
    os.chmod(stage, 0o700)
    manifest: dict[str, str] = {}
    quarantine: list = []
    total = 0
    count = 0
    truncated = False
    published = False
    try:
        for current, dirs, filenames in os.walk(root, topdown=True, followlinks=False):
            base = Path(current)
            for dirname in list(dirs):
                path = base / dirname
                if path.is_symlink():
                    _append_finding(quarantine, path.relative_to(root).as_posix(), "SYMLINK_DIRECTORY")
                    dirs.remove(dirname)
                elif dirname in {".git", ".hg", ".svn"}:
                    dirs.remove(dirname)
            for filename in filenames:
                source = base / filename
                rel_path = source.relative_to(root)
                rel = rel_path.as_posix()
                if source.is_symlink():
                    _append_finding(quarantine, rel, "SYMLINK")
                    continue
                if source.suffix.lower() not in EXT_OK:
                    continue
                count += 1
                if count > MAX_FILES:
                    _append_finding(quarantine, rel, "FILE_COUNT_LIMIT")
                    truncated = True
                    break
                try:
                    raw = _read_regular_file(source)
                except ValueError as exc:
                    _append_finding(quarantine, rel, str(exc))
                    continue
                except OSError:
                    _append_finding(quarantine, rel, "SAFE_FILE_READ_FAILED")
                    continue
                total += len(raw)
                if total > MAX_TOTAL:
                    _append_finding(quarantine, rel, "TOTAL_SIZE_LIMIT")
                    truncated = True
                    break
                if b"\\x00" in raw:
                    _append_finding(quarantine, rel, "BINARY_CONTENT")
                    continue
                try:
                    text = raw.decode("utf-8", errors="strict")
                except UnicodeDecodeError:
                    _append_finding(quarantine, rel, "INVALID_UTF8")
                    continue
                findings = scan_text(text)
                if findings:
                    _append_finding(quarantine, rel, findings)
                    continue
                if rel_path.is_absolute() or any(part in {"", ".", ".."} for part in rel_path.parts):
                    _append_finding(quarantine, rel, "PATH_TRAVERSAL")
                    continue
                destination = stage.joinpath(*rel_path.parts)
                try:
                    destination.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
                    if any(parent.is_symlink() for parent in destination.parents if parent != stage.parent):
                        _append_finding(quarantine, rel, "DESTINATION_SYMLINK")
                        continue
                    with destination.open("xb") as handle:
                        handle.write(raw)
                    destination.chmod(0o444)
                    manifest[rel] = hashlib.sha256(raw).hexdigest()
                except OSError:
                    _append_finding(quarantine, rel, "DESTINATION_WRITE_FAILED")
            if truncated:
                break
        if truncated:
            raise ValueError("INGEST_SCAN_LIMIT_EXCEEDED")
        _make_tree_read_only(stage)
        if out.exists() or out.is_symlink():
            raise FileExistsError("VAULT_DESTINATION_EXISTS")
        os.rename(stage, out)
        published = True
        return dict(sorted(manifest.items())), quarantine
    finally:
        os.close(lock_fd)
        try: lock_path.unlink()
        except OSError: pass
        if not published and stage.exists():
            _make_tree_removable(stage)
            shutil.rmtree(stage, ignore_errors=True)

def build_manifest(name: str, url: str, commit: str, files: dict[str, str], quarantine: list | None = None) -> dict[str, Any]:
    if not isinstance(name, str) or not NAME_RE.fullmatch(name):
        raise ValueError("INVALID_SOURCE_NAME")
    validate_url(url)
    if not isinstance(commit, str) or not COMMIT_RE.fullmatch(commit):
        raise ValueError("COMMIT_NOT_PINNED")
    if not isinstance(files, dict) or any(not isinstance(path, str) or not isinstance(digest, str) or not HEX_SHA256_RE.fullmatch(digest) for path, digest in files.items()):
        raise ValueError("INVALID_FILE_MANIFEST")
    body = {
        "schema": "tamv-ingest-manifest/v2", "repositoryId": name, "sourceUrl": url,
        "commitSha": commit, "files": dict(sorted(files.items())),
        "quarantineFindings": quarantine or [], "sourceTrust": "UNTRUSTED_RESEARCH_INPUT",
        "candidateCodeExecuted": False,
    }
    canonical = json.dumps(body, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False).encode("utf-8")
    return {**body, "manifestSha256": hashlib.sha256(canonical).hexdigest()}

def _fsync_directory(directory: Path) -> None:
    fd = os.open(directory, os.O_RDONLY | getattr(os, "O_DIRECTORY", 0))
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def write_json_atomic(path: Path, payload: Any) -> None:
    """Create a JSON report atomically without overwriting an existing destination."""
    path = _assert_no_symlink_components(Path(path))
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    if path.exists() or path.is_symlink():
        raise FileExistsError("REPORT_DESTINATION_EXISTS")
    encoded = json.dumps(payload, indent=2, ensure_ascii=False, allow_nan=False) + "\n"
    temporary = path.parent / (".write-" + uuid.uuid4().hex)
    published = False
    try:
        fd = os.open(temporary, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as handle:
            handle.write(encoded)
            handle.flush()
            os.fsync(handle.fileno())
        # link() is atomic and fails if the destination appeared after the pre-check.
        try:
            os.link(temporary, path, follow_symlinks=False)
        except FileExistsError as exc:
            raise FileExistsError("REPORT_DESTINATION_EXISTS") from exc
        published = True
        try:
            temporary.unlink()
        except OSError:
            pass
        try:
            _fsync_directory(path.parent)
        except OSError:
            try:
                path.unlink()
                _fsync_directory(path.parent)
            except OSError:
                pass
            raise
    except Exception:
        if published and path.exists() and not path.is_symlink():
            try:
                path.unlink()
                _fsync_directory(path.parent)
            except OSError:
                pass
        raise
    finally:
        try:
            temporary.unlink()
        except OSError:
            pass


def rollback_ingested_vault(vault: Path, name: str) -> None:
    """Remove only a newly published vault directory after manifest commit failure."""
    if not isinstance(name, str) or not NAME_RE.fullmatch(name):
        raise ValueError("INVALID_SOURCE_NAME")
    root = _assert_no_symlink_components(Path(vault))
    if not root.exists():
        return
    root = root.resolve(strict=True)
    target = root / name
    if target.is_symlink():
        raise PermissionError("VAULT_ROLLBACK_SYMLINK_REFUSED")
    if not target.exists():
        return
    resolved = target.resolve(strict=True)
    if resolved.parent != root or not resolved.is_dir():
        raise PermissionError("VAULT_ROLLBACK_PATH_INVALID")
    _make_tree_removable(resolved)
    shutil.rmtree(resolved)
    _fsync_directory(root)

def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", required=True)
    parser.add_argument("--commit", required=True)
    parser.add_argument("--name", required=True)
    parser.add_argument("--vault", type=Path, required=True)
    parser.add_argument("--manifest", type=Path, required=True)
    args = parser.parse_args(argv)
    try:
        with tempfile.TemporaryDirectory(prefix="tamv-ingest-") as temp:
            head = safe_clone(args.url, Path(temp) / "repo", args.commit)
            accepted, quarantine = ingest(Path(temp) / "repo", args.vault, args.name)
        try:
            manifest = build_manifest(args.name, args.url, head, accepted, quarantine)
            write_json_atomic(args.manifest, {"manifest": manifest, "quarantine": quarantine})
        except Exception as commit_error:
            try:
                rollback_ingested_vault(args.vault, args.name)
            except Exception as rollback_error:
                raise RuntimeError("INGEST_ROLLBACK_FAILED") from rollback_error
            raise commit_error
        print(json.dumps({
            "status": "INGESTED_FOR_REVIEW", "commitSha": head,
            "acceptedFiles": len(accepted), "quarantinedItems": len(quarantine),
            "manifestSha256": manifest["manifestSha256"], "candidateCodeExecuted": False,
        }, ensure_ascii=False))
        return 0
    except (ValueError, PermissionError, FileExistsError, RuntimeError, OSError) as exc:
        code = str(exc)
        print(json.dumps({"status": "DENIED", "errorCode": code if code.isupper() and len(code) < 100 else "INGEST_FAILED", "candidateCodeExecuted": False}), file=__import__("sys").stderr)
        return 2

if __name__ == "__main__":
    raise SystemExit(main())
