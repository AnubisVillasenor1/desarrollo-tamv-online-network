import json
import numpy as np
import pytest
from tamv_sonic import SonicEngine, GenerationRequest, list_backends, compose_segments, apply_fades, GenerationLedger

def test_backends_registered():
    assert set(list_backends()) == {"transformers", "diffusers", "audiocraft", "stabletools", "magenta"}

def test_validation():
    for req in [GenerationRequest(prompt=""), GenerationRequest(prompt="x", duration=-1), GenerationRequest(prompt="x", steps=0), GenerationRequest(prompt="x", guidance_scale=99)]:
        with pytest.raises(ValueError): req.validate()

def test_export_and_governance(tmp_path):
    req = GenerationRequest(prompt="test", duration=0.1)
    result = SonicEngine(tmp_path).save_audio(np.zeros(3200, dtype=np.float32), 32000, req)
    meta = json.loads((tmp_path / "generated.json").read_text())
    assert result.samples == 3200 and meta["audio_sha256"] == result.sha256
    assert meta["ledger_event_hash"] and GenerationLedger(tmp_path / "generation-ledger.jsonl").verify()

def test_path_traversal_rejected(tmp_path):
    with pytest.raises(ValueError): SonicEngine(tmp_path).save_audio(np.zeros(100), 8000, GenerationRequest(prompt="test", duration=0.01), "../escape.wav")

def test_compose_crossfade_and_fades():
    a = np.ones(100, dtype=np.float32) * 0.5
    b = np.ones(100, dtype=np.float32) * -0.5
    out = compose_segments([(a, 100), (b, 100)], crossfade=0.2)
    assert out.shape == (180, 1)
    faded = apply_fades(out, 100, fade_in=0.1, fade_out=0.1)
    assert faded[0, 0] == 0 and faded[-1, 0] == 0

def test_composer_requires_matching_sample_rates():
    with pytest.raises(ValueError): compose_segments([(np.zeros(20), 100), (np.zeros(20), 200)])

def test_magenta_explicitly_unavailable(tmp_path):
    with pytest.raises(NotImplementedError): SonicEngine(tmp_path).generate(GenerationRequest(prompt="test", backend="magenta"))

def test_ledger_detects_tampering(tmp_path):
    p = tmp_path / "ledger.jsonl"; ledger = GenerationLedger(p)
    ledger.append({"song": "one"}); ledger.append({"song": "two"})
    assert ledger.verify()
    p.write_text(p.read_text().replace('"song":"one"', '"song":"evil"'))
    assert not ledger.verify()


def test_custom_backend_registration():
    from tamv_sonic import register_backend, AudioBuffer
    class FakeBackend:
        def generate(self, request):
            return AudioBuffer(np.zeros(800, dtype=np.float32), 8000, "fake-model", "test-backend")
    register_backend("test-backend", FakeBackend)
    result = SonicEngine("unused").generate(GenerationRequest(prompt="test", backend="test-backend", duration=0.1))
    assert result.backend == "test-backend"

def test_duplicate_backend_rejected():
    from tamv_sonic import register_backend
    with pytest.raises(ValueError): register_backend("transformers", lambda: None)

def test_cli_legacy_prompt_syntax_is_accepted():
    from tamv_sonic.cli import main
    # Invalid duration is rejected before any model import; proves legacy args parse.
    with pytest.raises(ValueError): main(["legacy syntax prompt", "--duration", "0"])
