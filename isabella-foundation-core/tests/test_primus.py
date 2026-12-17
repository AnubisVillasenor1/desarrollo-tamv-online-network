import pytest

from governance.primus import ActionGuard, GovernanceDenied, MonotonicEpochFence, regime_crossover_gamma, safe_kill_threshold

def test_safe_kill_threshold_returns_feasible_value_or_fails_closed():
    theta = safe_kill_threshold(epsilon=0.02, lam=0.5, delta=0.9)
    assert 0 <= theta < 1 / (1 - 0.5)
    with pytest.raises(ValueError, match="infeasible"):
        safe_kill_threshold(epsilon=0.99, lam=0.9, delta=1e-9)

@pytest.mark.parametrize("args", [
    (-1.0, 0.5, 0.5), (0.1, 1.0, 0.5), (0.1, 0.5, 0.0), (float("nan"), 0.5, 0.5),
])
def test_safe_kill_rejects_invalid_parameters(args):
    with pytest.raises(ValueError):
        safe_kill_threshold(*args)

def test_regime_crossover_validates_domains():
    assert regime_crossover_gamma(3, 0.002, 0.25, 1.5) > 0
    with pytest.raises(ValueError):
        regime_crossover_gamma(0, 0.002, 0.25, 1.5)
    with pytest.raises(ValueError):
        regime_crossover_gamma(3, 0.002, 0.0, 1.5)

def test_epoch_fence_is_monotonic_and_detects_cas_conflicts():
    fence = MonotonicEpochFence()
    assert fence.check(0)
    assert fence.advance(expected_current=0, new_epoch=2) == 2
    with pytest.raises(GovernanceDenied, match="STALE_OR_UNFENCED_EPOCH"):
        fence.check(1)
    with pytest.raises(GovernanceDenied, match="EPOCH_CAS_CONFLICT"):
        fence.advance(expected_current=0, new_epoch=3)
    with pytest.raises(GovernanceDenied, match="EPOCH_MUST_INCREASE"):
        fence.advance(expected_current=2, new_epoch=2)

def test_action_guard_requires_every_gate_and_blocks_replay():
    guard = ActionGuard()
    evidence = "a" * 128
    decision = guard.authorize(
        principal_id="agent:test", identity_verified=True, authority_verified=True,
        intent_bound=True, policy_compliant=True, evidence_digest=evidence,
        safety_passed=True, epoch=0, nonce="nonce-001",
    )
    assert decision[0] is True and len(decision[1]) == 128
    assert guard.authorize(
        principal_id="agent:test", identity_verified=True, authority_verified=True,
        intent_bound=True, policy_compliant=True, evidence_digest=evidence,
        safety_passed=True, epoch=0, nonce="nonce-001",
    ) == (False, "NONCE_REPLAY")
    assert guard.authorize(
        principal_id="agent:test", identity_verified=True, authority_verified=False,
        intent_bound=True, policy_compliant=True, evidence_digest=evidence,
        safety_passed=True, epoch=0, nonce="nonce-002",
    ) == (False, "AUTHORITY_UNVERIFIED")
