import pytest

from isabella_native_ml.engine import NativeMLEngine
from isabella_native_ml.governance import GATES, evaluate_allow
from isabella_native_ml.memory.bounded import BoundedMemory
from isabella_native_ml.provenance.bookpi import GENESIS_HASH, EvidenceChain

ALL_GRANTED = dict(identity=True, authority=True, policy=True, evidence=True, safety=True)


def test_fail_closed():
    assert not evaluate_allow({}).allowed
    ctx = dict(identity=True, authority=True, policy=True, evidence=True, safety=False)
    assert not evaluate_allow(ctx).allowed


@pytest.mark.parametrize(
    "context, reason",
    [
        (None, "invalid_context"),
        ({}, "missing_gate"),
        ({**ALL_GRANTED, "safety": 1}, "invalid_gate_type"),
        ({**ALL_GRANTED, "authority": False}, "gate_denied:authority"),
    ],
)
def test_gate_denials(context, reason):
    decision = evaluate_allow(context)
    assert decision.allowed is False
    assert decision.reason == reason
    assert decision.policy_version == "crown-v1"


def test_gate_allows_only_when_every_gate_is_boolean_true():
    assert GATES == ("identity", "authority", "policy", "evidence", "safety")
    decision = evaluate_allow(ALL_GRANTED)
    assert decision.allowed is True
    assert decision.reason == "all_gates_passed"


def test_memory_capacity():
    m = BoundedMemory[int](2)
    m.append(10)
    m.append(20)
    m.append(30)
    assert [x.value for x in m.snapshot()] == [20, 30]
    assert [x.sequence for x in m.snapshot()] == [2, 3]
    assert len(m) == 2
    m.clear()
    assert len(m) == 0


def test_memory_rejects_invalid_capacity():
    with pytest.raises(ValueError):
        BoundedMemory[int](0)
    with pytest.raises(ValueError):
        BoundedMemory[int](True)


def test_evidence_chain():
    c = EvidenceChain()
    assert c.head == GENESIS_HASH
    first = c.append("prediction", {"model_id": "demo-v1", "label": 1})
    second = c.append("policy", {"allowed": True})
    assert first.previous_hash == GENESIS_HASH
    assert second.previous_hash == first.entry_hash
    assert c.head == second.entry_hash
    assert c.verify()


def test_evidence_chain_detects_tampering():
    c = EvidenceChain()
    first = c.append("prediction", {"model_id": "demo-v1", "label": 1})
    c.append("policy", {"allowed": True})
    object.__setattr__(first, "payload", {"model_id": "demo-v1", "label": 0})
    assert not c.verify()


def test_evidence_chain_rejects_invalid_events():
    c = EvidenceChain()
    with pytest.raises(ValueError):
        c.append("", {"a": 1})
    with pytest.raises(ValueError):
        c.append("prediction", ["not", "a", "dict"])


def test_logistic_engine():
    X, y = [[0.0], [1.0], [2.0], [3.0]], [0, 0, 1, 1]
    model = NativeMLEngine().fit(X, y, epochs=1000, learning_rate=0.2)
    assert model.predict([[0.0], [3.0]]) == [0, 1]


def test_logistic_engine_is_deterministic():
    X, y = [[0.0, 1.0], [1.5, 0.0], [2.0, 2.0], [3.0, 1.0]], [0, 0, 1, 1]
    first = NativeMLEngine().fit(X, y, epochs=200, learning_rate=0.1)
    second = NativeMLEngine().fit(X, y, epochs=200, learning_rate=0.1)
    assert first == second
    assert 0.0 <= first.predict_proba_one([2.5, 1.5]) <= 1.0


def test_logistic_engine_rejects_invalid_input():
    engine = NativeMLEngine()
    with pytest.raises(ValueError):
        engine.fit([], [])
    with pytest.raises(ValueError):
        engine.fit([[0.0], [1.0]], [0])
    with pytest.raises(ValueError):
        engine.fit([[0.0, 1.0], [1.0]], [0, 1])
    with pytest.raises(ValueError):
        engine.fit([[0.0], [1.0]], [0, 2])
    with pytest.raises(ValueError):
        engine.fit([[0.0]], [0], epochs=0)
    model = engine.fit([[0.0], [1.0]], [0, 1], epochs=10)
    with pytest.raises(ValueError):
        model.predict_proba_one([1.0, 2.0])
