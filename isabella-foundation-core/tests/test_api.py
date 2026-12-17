from __future__ import annotations

import os

import pytest

pytest.importorskip("fastapi")
pytest.importorskip("httpx")
from fastapi.testclient import TestClient

from api.app import app

@pytest.fixture()
def client(monkeypatch):
    monkeypatch.setenv("ISABELLA_FOUNDATION_API_TOKEN", "test-token-" + "x" * 40)
    return TestClient(app)

def auth_header():
    return {"Authorization": "Bearer " + os.environ["ISABELLA_FOUNDATION_API_TOKEN"]}

def test_health_is_liveness_only_and_never_claims_loaded_model(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "alive"
    assert response.json()["model_loaded"] is False

def test_capabilities_requires_service_auth_and_reports_untrained_weights(client):
    assert client.get("/v1/foundation/capabilities").status_code == 401
    response = client.get("/v1/foundation/capabilities", headers=auth_header())
    assert response.status_code == 200
    assert response.json()["production"]["trained_foundation_weights_available"] is False

def test_curation_preview_is_read_only_and_does_not_return_text(client):
    source_text = "A sufficiently long public research paragraph whose rights are documented and which is only used for this test."
    response = client.post("/v1/corpus/curation-preview", headers=auth_header(), json={
        "min_chars": 20,
        "documents": [{
            "doc_id": "doc-test", "text": source_text, "source_uri": "https://example.test/source",
            "license_spdx": "CC-BY-4.0", "federation_scope": "F4",
            "consent_verified": True, "provenance_chain": ["source", "rights-review"],
        }],
    })
    assert response.status_code == 200
    payload = response.json()
    assert payload["writes_performed"] is False
    assert payload["accepted_count"] == 1
    assert payload["accepted"][0]["sha3_512"]
    assert "text" not in payload["accepted"][0]
    assert source_text not in response.text

def test_preview_rejects_unsupported_license(client):
    response = client.post("/v1/corpus/curation-preview", headers=auth_header(), json={
        "min_chars": 20,
        "documents": [{
            "doc_id": "no-rights", "text": "An intentionally long enough corpus item but license is not allowed.",
            "source_uri": "https://example.test/source", "license_spdx": "UNKNOWN",
            "federation_scope": "F1", "consent_verified": True, "provenance_chain": ["source"],
        }],
    })
    assert response.status_code == 200
    payload = response.json()
    assert payload["accepted_count"] == 0
    assert payload["rejected"][0]["code"] == "LICENSE_NOT_ALLOWED"

def test_api_requires_bearer_even_for_valid_preview_payload(client):
    response = client.post("/v1/corpus/curation-preview", json={"documents": []})
    assert response.status_code == 401

def test_wrong_media_type_and_oversized_body_fail_closed(client):
    assert client.post("/v1/corpus/curation-preview", headers={**auth_header(), "Content-Type": "text/plain"}, content="x").status_code == 415
    large = "x" * 1_000_001
    response = client.post("/v1/corpus/curation-preview", headers={**auth_header(), "Content-Type": "application/json"}, content=large)
    assert response.status_code == 413
