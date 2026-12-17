from __future__ import annotations

import hmac
import json
import math
import os
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse

from canon.tpg_bookpi_ingestor import RawDocument, curate_documents
from federation.divfedqpl import (
    FederationMember, FragmentSpec, InterfaceType, TriplePattern,
    select_sources_with_divergence,
)

MAX_BODY_BYTES = 1_000_000
MAX_DOCUMENTS = 40
MAX_DOCUMENT_CHARS = 20_000
API_TOKEN_ENV = "ISABELLA_FOUNDATION_API_TOKEN"

app = FastAPI(
    title="TAMV Isabella Foundation Core API",
    version="0.1.0",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)

def _no_store(payload: dict[str, Any], status_code: int = 200) -> JSONResponse:
    return JSONResponse(payload, status_code=status_code, headers={
        "Cache-Control": "no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
    })

def _expected_token() -> str:
    value = os.environ.get(API_TOKEN_ENV, "")
    return value if len(value) >= 32 else ""

async def _authorized(request: Request) -> None:
    expected = _expected_token()
    if not expected:
        raise HTTPException(status_code=503, detail="FOUNDATION_API_NOT_CONFIGURED")
    authorization = request.headers.get("authorization", "")
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="UNAUTHORIZED")
    supplied = authorization[len("Bearer "):]
    if not supplied or not hmac.compare_digest(supplied, expected):
        raise HTTPException(status_code=401, detail="UNAUTHORIZED")

async def _json_body(request: Request) -> Any:
    media_type = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
    if media_type != "application/json":
        raise HTTPException(status_code=415, detail="UNSUPPORTED_MEDIA_TYPE")
    content_length = request.headers.get("content-length")
    if content_length:
        try:
            if int(content_length) < 0:
                raise HTTPException(status_code=400, detail="INVALID_CONTENT_LENGTH")
            if int(content_length) > MAX_BODY_BYTES:
                raise HTTPException(status_code=413, detail="REQUEST_TOO_LARGE")
        except ValueError:
            raise HTTPException(status_code=400, detail="INVALID_CONTENT_LENGTH")
    body = await request.body()
    if len(body) > MAX_BODY_BYTES:
        raise HTTPException(status_code=413, detail="REQUEST_TOO_LARGE")
    try:
        return json.loads(body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        raise HTTPException(status_code=400, detail="INVALID_JSON")

@app.exception_handler(HTTPException)
async def http_error_handler(_request: Request, exc: HTTPException):
    return _no_store({"ok": False, "error": exc.detail}, exc.status_code)

@app.get("/health", include_in_schema=False)
async def health():
    # Liveness only. Does not claim that weights, training or remote services are ready.
    return _no_store({"service": "tamv-isabella-foundation-core", "status": "alive", "model_loaded": False})

@app.get("/v1/foundation/capabilities")
async def capabilities(request: Request):
    await _authorized(request)
    return _no_store({
        "service": "tamv-isabella-foundation-core",
        "contract_version": "0.1.0",
        "components": {
            "tpg_curation": "implemented",
            "sha3_512_merkle_manifest": "implemented",
            "ed25519_signing": "implemented_requires_private_key_and_cryptography",
            "divergence_aware_source_selection": "implemented",
            "pytorch_moe_architecture": "implemented_requires_train_extra",
            "bpe_tokenizer_training": "implemented_requires_train_extra",
            "causal_pretraining": "implemented_requires_curated_corpus_and_compute",
            "dpo_alignment": "implemented_requires_reference_model_and_reviewed_pairs",
            "grpo_alignment": "implemented_requires_reference_model_and_external_reward_verifiers",
        },
        "production": {
            "trained_foundation_weights_available": False,
            "external_identity_provider_verified": False,
            "durable_bookpi_anchor_configured": False,
            "remote_federation_endpoints_configured": False,
        },
    })

@app.post("/v1/corpus/curation-preview")
async def curation_preview(request: Request):
    await _authorized(request)
    body = await _json_body(request)
    if not isinstance(body, dict) or set(body) - {"documents", "min_chars", "max_chars"}:
        raise HTTPException(status_code=422, detail="REQUEST_SCHEMA_INVALID")
    docs_data = body.get("documents")
    if not isinstance(docs_data, list) or not 1 <= len(docs_data) <= MAX_DOCUMENTS:
        raise HTTPException(status_code=422, detail="DOCUMENT_COUNT_INVALID")
    min_chars = body.get("min_chars", 80)
    max_chars = body.get("max_chars", MAX_DOCUMENT_CHARS)
    if any(isinstance(value, bool) or not isinstance(value, int) for value in (min_chars, max_chars)):
        raise HTTPException(status_code=422, detail="LENGTH_BOUNDS_INVALID")
    if min_chars < 1 or max_chars < min_chars or max_chars > MAX_DOCUMENT_CHARS:
        raise HTTPException(status_code=422, detail="LENGTH_BOUNDS_INVALID")
    documents: list[RawDocument] = []
    for index, item in enumerate(docs_data):
        if not isinstance(item, dict) or not isinstance(item.get("text"), str) or len(item["text"]) > MAX_DOCUMENT_CHARS:
            raise HTTPException(status_code=422, detail=f"DOCUMENT_{index}_INVALID")
        try:
            documents.append(RawDocument.from_mapping(item))
        except (TypeError, ValueError):
            raise HTTPException(status_code=422, detail=f"DOCUMENT_{index}_CONTRACT_INVALID")
    records, rejected = curate_documents(documents, min_chars=min_chars, max_chars=max_chars)
    # Read-only preview; never returns source text or writes a dataset.
    return _no_store({
        "ok": True,
        "mode": "non_persistent_preview",
        "accepted": [
            {"record_id": row.record_id, "doc_id": row.doc_id, "source_uri": row.source_uri,
             "license_spdx": row.license_spdx, "federation_scope": row.federation_scope,
             "sha3_512": row.sha3_512, "char_len": row.char_len, "approx_tokens": row.approx_tokens}
            for row in records
        ],
        "rejected": rejected,
        "accepted_count": len(records),
        "rejected_count": len(rejected),
        "writes_performed": False,
        "rights_warning": "Consent and license fields are input assertions; the preview does not independently verify legal rights.",
    })

@app.post("/v1/federation/source-selection")
async def source_selection(request: Request):
    await _authorized(request)
    body = await _json_body(request)
    if not isinstance(body, dict) or set(body) - {"patterns", "members", "max_divergence", "prefer_non_public"}:
        raise HTTPException(status_code=422, detail="REQUEST_SCHEMA_INVALID")
    patterns_data, members_data = body.get("patterns"), body.get("members")
    max_div = body.get("max_divergence")
    prefer_private = body.get("prefer_non_public", True)
    if not isinstance(prefer_private, bool):
        raise HTTPException(status_code=422, detail="PREFER_NON_PUBLIC_INVALID")
    if not isinstance(patterns_data, list) or not 1 <= len(patterns_data) <= 100:
        raise HTTPException(status_code=422, detail="PATTERNS_INVALID")
    if not isinstance(members_data, list) or not 1 <= len(members_data) <= 100:
        raise HTTPException(status_code=422, detail="MEMBERS_INVALID")
    if isinstance(max_div, bool) or not isinstance(max_div, int) or max_div < 0:
        raise HTTPException(status_code=422, detail="MAX_DIVERGENCE_INVALID")
    try:
        patterns = []
        for row in patterns_data:
            if not isinstance(row, dict) or set(row) != {"subject", "predicate", "object"}:
                raise ValueError("triple pattern schema invalid")
            patterns.append(TriplePattern(row["subject"], row["predicate"], row["object"]))
        members = []
        for row in members_data:
            if not isinstance(row, dict):
                raise ValueError("member object invalid")
            interface = InterfaceType(row["interface"])
            fragments_input = row["fragments"]
            if not isinstance(fragments_input, list) or not 1 <= len(fragments_input) <= 100:
                raise ValueError("member fragments invalid")
            fragments = []
            for fragment in fragments_input:
                divergence_map = fragment.get("divergence_by_predicate", {})
                if not isinstance(divergence_map, dict):
                    raise ValueError("divergence map invalid")
                if any(not isinstance(v, int) or isinstance(v, bool) or v < 0 for v in divergence_map.values()):
                    raise ValueError("divergence values must be non-negative integers")
                default_divergence = fragment.get("default_divergence", 0)
                predicates = fragment.get("predicates")
                if isinstance(default_divergence, bool) or not isinstance(default_divergence, int) or default_divergence < 0:
                    raise ValueError("default divergence invalid")
                if not isinstance(predicates, list) or not predicates or any(not isinstance(p, str) or not p for p in predicates):
                    raise ValueError("fragment predicates invalid")
                fragments.append(FragmentSpec(
                    fragment_id=fragment["fragment_id"],
                    source_id=fragment["source_id"],
                    predicates=frozenset(predicates),
                    divergence_by_predicate=divergence_map,
                    default_divergence=default_divergence,
                    equivalence_group=fragment.get("equivalence_group"),
                    expected_digest_sha3_512=fragment.get("expected_digest_sha3_512"),
                    observed_digest_sha3_512=fragment.get("observed_digest_sha3_512"),
                ))
            latency = row.get("latency_ms", 50.0)
            load = row.get("load_factor", 1.0)
            if isinstance(latency, bool) or not isinstance(latency, (int, float)) or not math.isfinite(latency):
                raise ValueError("latency_ms invalid")
            if isinstance(load, bool) or not isinstance(load, (int, float)) or not math.isfinite(load):
                raise ValueError("load_factor invalid")
            if not isinstance(row.get("is_public", False), bool) or not isinstance(row.get("online", True), bool):
                raise ValueError("member flags must be boolean")
            members.append(FederationMember(
                member_id=row["member_id"], interface=interface, fragments=tuple(fragments),
                endpoint_uri=None, latency_ms=float(latency), load_factor=float(load),
                is_public=row.get("is_public", False), online=row.get("online", True),
            ))
        selected = select_sources_with_divergence(patterns, members, max_div, prefer_non_public=prefer_private)
    except (KeyError, TypeError, ValueError, OverflowError):
        raise HTTPException(status_code=422, detail="FEDERATION_CONTRACT_INVALID")
    return _no_store({
        "ok": True,
        "mode": "planning_only_no_remote_query_executed",
        "selection": [
            {"pattern": {"subject": p.subject, "predicate": p.predicate, "object": p.object},
             "members": [m.member_id for m in selected[p]]}
            for p in patterns
        ],
        "source_count": len(members),
        "selected_accesses": sum(len(selected[p]) for p in patterns),
    })
