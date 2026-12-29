from datetime import datetime, timezone

import pytest

from canon.native_ml_governance import (
    GENESIS_SHA3_512, GovernanceDenied, HashChain, authorize_operation,
    canonical_json, require_training_consent, sha3_512_hex,
)


def make_manifest():
    return {"dataset_id": "dataset-1", "territory_id": "F4",
            "content_digest": {"algorithm": "sha-256", "value": "a" * 64},
            "consent": {"status": "verified", "purpose": "model_training", "consent_ref": "consent-1",
                        "verified_by": "reviewer-1", "evidence_digest": "b" * 64,
                        "expires_at": "2099-01-01T00:00:00Z", "revoked_at": None}}


def test_gate_fails_closed_until_all_controls_pass():
    denied = authorize_operation(operation="predict", subject_id="model-1", policy_id="CROWN-v1",
                                 identity_verified=True, policy_allows=True, evidence_verified=False, safety_passed=True)
    assert not denied.allowed and denied.reason == "DENY:evidence"
    allowed = authorize_operation(operation="predict", subject_id="model-1", policy_id="CROWN-v1",
                                  identity_verified=True, policy_allows=True, evidence_verified=True, safety_passed=True)
    assert allowed.allowed and allowed.reason == "ALLOW_ALL_GATES_PASSED"


def test_consent_must_match_exact_dataset_scope_purpose_and_digest():
    require_training_consent(make_manifest(), expected_dataset_id="dataset-1", expected_territory="F4",
                             expected_purpose="model_training", expected_digest="a" * 64,
                             now=datetime(2026, 1, 1, tzinfo=timezone.utc))
    with pytest.raises(GovernanceDenied, match="DATASET_DIGEST_MISMATCH"):
        require_training_consent(make_manifest(), expected_dataset_id="dataset-1", expected_territory="F4",
                                 expected_purpose="model_training", expected_digest="c" * 64)


@pytest.mark.parametrize("change,code", [({"status": "unknown"}, "TRAINING_CONSENT_NOT_VERIFIED"),
                                         ({"revoked_at": "2026-01-01T00:00:00Z"}, "CONSENT_REVOKED"),
                                         ({"expires_at": "2020-01-01T00:00:00Z"}, "CONSENT_EXPIRED")])
def test_consent_rejects_unknown_revoked_and_expired(change, code):
    item = make_manifest()
    item["consent"].update(change)
    with pytest.raises(GovernanceDenied, match=code):
        require_training_consent(item, expected_dataset_id="dataset-1", expected_territory="F4",
                                 expected_purpose="model_training", expected_digest="a" * 64,
                                 now=datetime(2026, 1, 1, tzinfo=timezone.utc))


def test_hash_chain_detects_mutation_and_reordering():
    chain = HashChain()
    first = chain.append({"action": "model.evaluate", "model_id": "m-1"})
    second = chain.append({"action": "model.approve", "model_id": "m-1"})
    assert len(first["event_hash"]) == 128
    assert HashChain.verify([first, second])
    assert not HashChain.verify([first, {**second, "event": {"action": "model.promote"}}])
    assert not HashChain.verify([second, first])
    assert HashChain.verify([], previous_hash=GENESIS_SHA3_512)


def test_canonicalization_is_stable_and_rejects_nan():
    assert canonical_json({"b": 2, "a": 1}) == b'{"a":1,"b":2}'
    with pytest.raises(ValueError):
        canonical_json({"x": float("nan")})
    assert sha3_512_hex("TAMV") == sha3_512_hex("TAMV")
