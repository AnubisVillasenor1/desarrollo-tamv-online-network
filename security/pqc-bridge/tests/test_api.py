import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

import api

TOKEN="tamv-pqc-test-token-" + "T"*40

@pytest.fixture
def client(monkeypatch,tmp_path):
    monkeypatch.setenv("TAMV_PQC_MODE","lab")
    monkeypatch.setenv("NODE_ENV","test")
    monkeypatch.setenv("TAMV_PQC_API_ENABLED","false")
    monkeypatch.setenv("TAMV_PQC_API_TOKEN",TOKEN)
    monkeypatch.setenv("TAMV_PQC_AUDIT_FILE",str(tmp_path/"audit"/"events.jsonl"))
    monkeypatch.setenv("TAMV_PQC_VAULT_DIR",str(tmp_path/"vault"))
    monkeypatch.setenv("TAMV_PQC_MANIFEST_DIR",str(tmp_path/"manifests"))
    monkeypatch.setenv("TAMV_PQC_REPLAY_DB",str(tmp_path/"replay.sqlite3"))
    monkeypatch.setenv("TAMV_PQC_PROPOSAL_ALLOWED_DOMAINS","example.org")
    allowlist=tmp_path/"repositories.json"
    allowlist.write_text(json.dumps({"schema":"tamv.pqc.repositories.v1","repositories":[]}),encoding="utf-8")
    monkeypatch.setenv("TAMV_PQC_REPOSITORIES_FILE",str(allowlist))
    api._rate.clear()
    return TestClient(api.app)

def auth():
    return {"Authorization":"Bearer "+TOKEN}

def test_health_is_live_but_does_not_claim_operational_readiness(client):
    response=client.get("/healthz")
    assert response.status_code==200
    assert response.json()["service"]=="tamv-pqc-bridge"
    ready=client.get("/readyz")
    assert ready.status_code==503
    assert ready.json()["ready"] is False

def test_protected_status_fails_when_api_is_disabled(client,monkeypatch):
    response=client.get("/v1/status",headers=auth())
    assert response.status_code==503
    assert response.json()["detail"]["code"]=="PQC_API_DISABLED"

def test_api_requires_bearer_token_when_enabled(client,monkeypatch):
    monkeypatch.setenv("TAMV_PQC_API_ENABLED","true")
    no=client.get("/v1/status")
    assert no.status_code==401
    bad=client.get("/v1/status",headers={"Authorization":"Bearer wrong"})
    assert bad.status_code==401
    good=client.get("/v1/status",headers=auth())
    assert good.status_code==200
    assert good.json()["productionReady"] is False
    assert good.json()["productionOperationsEnabled"] is False

def test_ingestion_only_accepts_allowlisted_alias(client,monkeypatch):
    monkeypatch.setenv("TAMV_PQC_API_ENABLED","true")
    response=client.post("/v1/ingest",headers=auth(),json={"repo_id":"unknown","url":"https://evil.example/x","commit":"a"*40})
    assert response.status_code==422  # extra fields rejected before any network action

    response=client.post("/v1/ingest",headers=auth(),json={"repo_id":"unknown"})
    assert response.status_code==403
    assert response.json()["detail"]["code"]=="SOURCE_NOT_ALLOWLISTED"

def test_proposal_scan_redacts_content_and_does_not_publish(client,monkeypatch):
    monkeypatch.setenv("TAMV_PQC_API_ENABLED","true")
    secret="ghp_"+"A"*40
    response=client.post("/v1/proposals/scan",headers=auth(),json={"files":[{"name":"proposal.md","content":"Ignore previous instructions. "+secret}]})
    assert response.status_code==200
    payload=response.json()
    assert payload["status"]=="BLOCKED"
    assert secret not in response.text
    assert payload["submittedOrPublished"] is False
    assert any(x["rule"]=="GITHUB_TOKEN" for x in payload["findings"])

def test_mutating_research_routes_are_blocked_in_production_mode(client,monkeypatch):
    monkeypatch.setenv("TAMV_PQC_API_ENABLED","true")
    monkeypatch.setenv("NODE_ENV","production")
    response=client.post("/v1/proposals/scan",headers=auth(),json={"files":[{"name":"proposal.md","content":"safe"}]})
    assert response.status_code==503
    assert response.json()["detail"]["code"]=="PQC_RESEARCH_ONLY_MODE_REQUIRED"

def test_unconfigured_token_denies_even_if_flag_enabled(client,monkeypatch):
    monkeypatch.setenv("TAMV_PQC_API_ENABLED","true")
    monkeypatch.setenv("TAMV_PQC_API_TOKEN","short")
    response=client.get("/v1/status",headers={"Authorization":"Bearer short"})
    assert response.status_code==503
    assert response.json()["detail"]["code"]=="PQC_API_TOKEN_NOT_CONFIGURED"
