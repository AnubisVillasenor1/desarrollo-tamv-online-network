"""Local operational API for the PQC research bridge.

This API ingests only explicitly allowlisted, pinned repositories and scans proposal
artifacts. It does not encrypt production traffic, provision keys, or expose crypto ops.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import re
import threading
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Any

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from preflight import check as check_preflight
from proposal_scan import scan_payload_files
from tamv_bridge import _read_regular_file, build_manifest, ingest, rollback_ingested_vault, safe_clone, write_json_atomic, validate_url

app = FastAPI(title="TAMV PQC Bridge API", version="1.0.0", docs_url=None, redoc_url=None, openapi_url=None)
_lock = threading.Lock()
_rate: dict[str, list[float]] = {}
_TOKEN_PLACEHOLDER_RE = re.compile(r"^(?:replace[-_ ]with|your[-_ ]|change[-_ ]me|changeme|example|placeholder|<[^>]+>)", re.IGNORECASE)

def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()

def _bool_env(name: str, default: bool = False) -> bool:
    value = os.environ.get(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}

def _base_dir() -> Path:
    return Path(__file__).resolve().parents[1]

def _safe_path_env(name: str, default: str) -> Path:
    path = Path(os.environ.get(name, default)).expanduser()
    absolute = Path(os.path.abspath(str(path)))
    for candidate in (absolute, *absolute.parents):
        if candidate.exists() and candidate.is_symlink():
            raise HTTPException(status_code=503, detail={"code": "UNSAFE_PATH"})
    return absolute

def _require_research_mode() -> None:
    mode = os.environ.get("TAMV_PQC_MODE", "").strip().lower()
    runtime_mode = os.environ.get("TAMV_RUNTIME_ENV", "").strip().lower()
    node_env = os.environ.get("NODE_ENV", "").strip().lower()
    if not mode:
        mode = "lab" if runtime_mode in {"development", "test"} and node_env in {"development", "test"} else "production"
    if mode not in {"lab", "test"} or runtime_mode not in {"development", "test"} or node_env not in {"development", "test"}:
        raise HTTPException(status_code=503, detail={"code": "PQC_RESEARCH_ONLY_MODE_REQUIRED"})

def _api_enabled() -> bool:
    return _bool_env("TAMV_PQC_API_ENABLED", False)

def _token() -> str:
    return os.environ.get("TAMV_PQC_API_TOKEN", "").strip()

def _token_is_configured(token: str) -> bool:
    return len(token) >= 32 and _TOKEN_PLACEHOLDER_RE.match(token) is None and not token.isspace()

def _authorize(authorization: str | None = Header(default=None)) -> str:
    if not _api_enabled():
        raise HTTPException(status_code=503, detail={"code": "PQC_API_DISABLED"})
    expected = _token()
    if not _token_is_configured(expected):
        raise HTTPException(status_code=503, detail={"code": "PQC_API_TOKEN_NOT_CONFIGURED"})
    if not isinstance(authorization, str) or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail={"code": "AUTHENTICATION_REQUIRED"})
    provided = authorization[7:].strip()
    if not hmac.compare_digest(provided.encode(), expected.encode()):
        raise HTTPException(status_code=401, detail={"code": "AUTHENTICATION_REQUIRED"})
    return hashlib.sha256(provided.encode()).hexdigest()[:12]

def _rate_limit(key: str, limit: int = 30, window: float = 60.0) -> None:
    now = time.monotonic()
    with _lock:
        active = [stamp for stamp in _rate.get(key, []) if now - stamp < window]
        if len(active) >= limit:
            _rate[key] = active
            raise HTTPException(status_code=429, detail={"code": "RATE_LIMITED"})
        active.append(now)
        _rate[key] = active

def _audit(event: dict[str, Any]) -> None:
    path = _safe_path_env("TAMV_PQC_AUDIT_FILE", str(_base_dir() / "var" / "audit" / "events.jsonl"))
    absolute = Path(os.path.abspath(str(path)))
    for candidate in (absolute, *absolute.parents):
        if candidate.exists() and candidate.is_symlink():
            raise OSError("AUDIT_PATH_SYMLINK")
    path = absolute
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    record = {
        "schema": "tamv.pqc.audit-event.v1",
        "eventId": str(uuid.uuid4()),
        "at": _utc(),
        **event,
    }
    raw = (json.dumps(record, sort_keys=True, separators=(",", ":"), ensure_ascii=False) + "\n").encode()
    fd = os.open(path, os.O_CREAT | os.O_APPEND | os.O_WRONLY | getattr(os, "O_NOFOLLOW", 0), 0o600)
    try:
        offset = 0
        while offset < len(raw):
            written = os.write(fd, raw[offset:])
            if written <= 0:
                raise OSError("AUDIT_WRITE_FAILED")
            offset += written
        os.fsync(fd)
    finally:
        os.close(fd)

def _read_allowlist() -> dict[str, dict[str, str]]:
    raw = os.environ.get("TAMV_PQC_REPOSITORIES_FILE", str(_base_dir() / "config" / "repositories.json"))
    path = Path(raw).expanduser()
    if path.is_symlink() or not path.is_file():
        raise HTTPException(status_code=503, detail={"code": "REPOSITORY_ALLOWLIST_UNAVAILABLE"})
    try:
        raw = _read_regular_file(path)
        if len(raw) > 1_000_000:
            raise ValueError("REPOSITORY_ALLOWLIST_SIZE_LIMIT")
        document = json.loads(raw.decode("utf-8", errors="strict"))
    except (OSError, ValueError, RecursionError) as exc:
        raise HTTPException(status_code=503, detail={"code": "REPOSITORY_ALLOWLIST_INVALID"}) from exc
    rows = document.get("repositories") if isinstance(document, dict) else None
    if not isinstance(document, dict) or document.get("schema") != "tamv.pqc.repositories.v1" or not isinstance(rows, list):
        raise HTTPException(status_code=503, detail={"code": "REPOSITORY_ALLOWLIST_INVALID"})
    result: dict[str, dict[str, str]] = {}
    for row in rows:
        if not isinstance(row, dict):
            raise HTTPException(status_code=503, detail={"code": "REPOSITORY_ALLOWLIST_INVALID"})
        repo_id, url, commit = row.get("id"), row.get("url"), row.get("commit")
        if not isinstance(repo_id, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,63}", repo_id) or repo_id in result:
            raise HTTPException(status_code=503, detail={"code": "REPOSITORY_ALLOWLIST_INVALID"})
        try:
            validate_url(url)
        except (PermissionError, TypeError):
            raise HTTPException(status_code=503, detail={"code": "REPOSITORY_ALLOWLIST_INVALID"})
        if not isinstance(commit, str) or not re.fullmatch(r"[0-9a-f]{40}", commit):
            raise HTTPException(status_code=503, detail={"code": "REPOSITORY_ALLOWLIST_COMMIT_NOT_PINNED"})
        result[repo_id] = {"id": repo_id, "url": url, "commit": commit}
    return result

def _ensure_enabled_or_raise() -> None:
    if not _api_enabled():
        raise HTTPException(status_code=503, detail={"code": "PQC_API_DISABLED"})
    if not _token_is_configured(_token()):
        raise HTTPException(status_code=503, detail={"code": "PQC_API_TOKEN_NOT_CONFIGURED"})

@app.middleware("http")
async def request_limits(request: Request, call_next):
    length = request.headers.get("content-length")
    if length:
        try:
            if int(length) > 5 * 1024 * 1024:
                return JSONResponse(status_code=413, content={"ok": False, "error": "REQUEST_TOO_LARGE"})
        except ValueError:
            return JSONResponse(status_code=400, content={"ok": False, "error": "INVALID_CONTENT_LENGTH"})
    return await call_next(request)

@app.get("/healthz")
def healthz():
    return {"ok": True, "service": "tamv-pqc-bridge", "mode": os.environ.get("TAMV_PQC_MODE", "production")}

@app.get("/readyz")
def readyz():
    try:
        _ensure_enabled_or_raise()
        allowlist = _read_allowlist()
        return {"ok": True, "ready": True, "apiEnabled": True, "allowlistedRepositories": len(allowlist), "productionReady": False}
    except HTTPException as exc:
        return JSONResponse(status_code=exc.status_code, content={"ok": False, "ready": False, "error": exc.detail})

@app.get("/v1/status")
def status(_principal: str = Depends(_authorize)):
    _rate_limit(f"{_principal}:status")
    preflight = check_preflight(os.environ.get("TAMV_PQC_MODE", "production"))
    try:
        allowlist_count = len(_read_allowlist())
        allowlist_ok = True
    except HTTPException:
        allowlist_count, allowlist_ok = 0, False
    try:
        vault = _safe_path_env("TAMV_PQC_VAULT_DIR", str(_base_dir() / "var" / "vault"))
        manifests = _safe_path_env("TAMV_PQC_MANIFEST_DIR", str(_base_dir() / "var" / "manifests"))
        storage_ok = vault.is_dir() and manifests.is_dir()
    except HTTPException:
        storage_ok = False
    return {
        "ok": True,
        "schema": "tamv.pqc.bridge-status.v1",
        "apiEnabled": True,
        "mode": os.environ.get("TAMV_PQC_MODE", "lab"),
        "openssl": preflight["openssl"],
        "allowlist": {"available": allowlist_ok, "pinnedRepositories": allowlist_count},
        "storage": {"directoriesReady": storage_ok},
        "productionReady": False,
        "productionOperationsEnabled": False,
        "knownBlockers": [
            "CLI_TEMPORARY_KEY_MATERIAL",
            "NO_MANAGED_FEDERATION_KEY_REGISTRY_OR_REVOCATION",
            "LOCAL_SQLITE_REPLAY_STORE_NOT_DISTRIBUTED",
            "NO_INDEPENDENT_CRYPTOGRAPHIC_REVIEW",
            "NO_PRODUCTION_TLS_OR_F1_F7_WIRING",
        ],
    }

class IngestRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    repo_id: str = Field(min_length=1, max_length=64, pattern=r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")
    expected_commit: str | None = Field(default=None, min_length=40, max_length=40, pattern=r"^[0-9a-f]{40}$")

class ProposalFile(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=128)
    content: str = Field(max_length=512 * 1024)

class ProposalScanRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    files: list[ProposalFile] = Field(min_length=1, max_length=100)

def _trusted_proposal_domains() -> set[str]:
    raw = os.environ.get("TAMV_PQC_PROPOSAL_ALLOWED_DOMAINS", "")
    domains: set[str] = set()
    for entry in raw.split(","):
        host = entry.strip().lower().rstrip(".")
        if not host:
            continue
        if len(host) > 253 or not re.fullmatch(r"(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?))*", host):
            raise HTTPException(status_code=503, detail={"code": "PROPOSAL_DOMAIN_ALLOWLIST_INVALID"})
        domains.add(host)
    return domains

@app.post("/v1/ingest")
def ingest_allowlisted(request: IngestRequest, principal: str = Depends(_authorize)):
    _require_research_mode()
    _rate_limit(f"{principal}:ingest", limit=5, window=60)
    rows = _read_allowlist()
    source = rows.get(request.repo_id)
    if source is None:
        _audit({"operation": "ingest", "decision": "DENY", "reason": "SOURCE_NOT_ALLOWLISTED", "repoId": request.repo_id})
        raise HTTPException(status_code=403, detail={"code": "SOURCE_NOT_ALLOWLISTED"})
    if request.expected_commit is not None and request.expected_commit != source["commit"]:
        _audit({"operation": "ingest", "decision": "DENY", "reason": "EXPECTED_COMMIT_MISMATCH", "repoId": request.repo_id})
        raise HTTPException(status_code=409, detail={"code": "EXPECTED_COMMIT_MISMATCH"})
    _audit({"operation": "ingest", "decision": "STARTED", "repoId": request.repo_id, "commitSha": source["commit"], "principalFingerprint": principal})
    vault = _safe_path_env("TAMV_PQC_VAULT_DIR", str(_base_dir() / "var" / "vault"))
    manifests_dir = _safe_path_env("TAMV_PQC_MANIFEST_DIR", str(_base_dir() / "var" / "manifests"))
    vault.mkdir(parents=True, exist_ok=True, mode=0o700)
    manifests_dir.mkdir(parents=True, exist_ok=True, mode=0o700)
    dirname = f"{request.repo_id}-{source['commit'][:12]}"
    manifest_path = manifests_dir / f"{dirname}.json"
    if manifest_path.exists() or manifest_path.is_symlink():
        raise HTTPException(status_code=409, detail={"code": "SOURCE_COMMIT_ALREADY_INGESTED"})
    try:
        with TemporaryDirectory(prefix="tamv-pqc-api-") as temporary:
            clone_path = Path(temporary) / "source"
            head = safe_clone(source["url"], clone_path, source["commit"])
            accepted_files, quarantine = ingest(clone_path, vault, dirname)
        try:
            manifest = build_manifest(request.repo_id, source["url"], head, accepted_files, quarantine)
            write_json_atomic(manifest_path, {"manifest": manifest})
        except Exception as commit_error:
            try:
                rollback_ingested_vault(vault, dirname)
            except Exception as rollback_error:
                raise RuntimeError("INGEST_ROLLBACK_FAILED") from rollback_error
            raise
        _audit({
            "operation": "ingest", "decision": "INGESTED_FOR_REVIEW", "repoId": request.repo_id,
            "commitSha": head, "manifestSha256": manifest["manifestSha256"],
            "acceptedFiles": len(accepted_files), "quarantinedItems": len(quarantine),
        })
        return {
            "ok": True, "status": "INGESTED_FOR_REVIEW", "repoId": request.repo_id,
            "commitSha": head, "acceptedFiles": len(accepted_files),
            "quarantinedItems": len(quarantine), "manifestSha256": manifest["manifestSha256"],
            "vaultPath": dirname, "candidateCodeExecuted": False, "productionReady": False,
        }
    except FileExistsError as exc:
        raise HTTPException(status_code=409, detail={"code": "SOURCE_COMMIT_ALREADY_INGESTED"}) from exc
    except Exception as exc:
        _audit({"operation": "ingest", "decision": "ERROR", "repoId": request.repo_id, "commitSha": source["commit"], "errorCode": type(exc).__name__})
        raise HTTPException(status_code=503, detail={"code": "INGEST_FAILED", "requestId": str(uuid.uuid4())}) from exc

@app.post("/v1/proposals/scan")
def scan_proposals(request: ProposalScanRequest, principal: str = Depends(_authorize)):
    _require_research_mode()
    _rate_limit(f"{principal}:proposal_scan", limit=30, window=60)
    report = scan_payload_files(
        [{"name": item.name, "content": item.content} for item in request.files],
        _trusted_proposal_domains(),
    )
    _audit({
        "operation": "proposal_scan", "decision": report["status"],
        "fileCount": report.get("summary", {}).get("filesScanned", 0),
        "inventorySha256": report.get("summary", {}).get("inventorySha256"),
        "maximumRisk": report.get("summary", {}).get("maximumRisk"),
    })
    return {"ok": report["status"] != "BLOCKED", **report}

@app.get("/v1/production-readiness")
def production_readiness(_principal: str = Depends(_authorize)):
    _rate_limit(f"{_principal}:production_readiness")
    return {
        "ok": True, "status": "DENY",
        "productionReady": False, "productionOperationsEnabled": False,
        "blockers": [
            "NATIVE_OR_HSM_CRYPTO_BACKEND_NOT_IMPLEMENTED",
            "KEY_REGISTRY_ROTATION_AND_REVOCATION_NOT_IMPLEMENTED",
            "DISTRIBUTED_ATOMIC_ANTI_REPLAY_NOT_IMPLEMENTED",
            "CANONICAL_INTEROPERABILITY_VECTORS_NOT_REVIEWED",
            "ACVP_FUZZING_AND_INDEPENDENT_CRYPTO_REVIEW_NOT_COMPLETE",
            "NO_PRODUCTION_FEDERATION_INTEGRATION",
        ],
    }
