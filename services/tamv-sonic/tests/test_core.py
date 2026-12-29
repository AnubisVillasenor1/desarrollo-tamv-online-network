import json
import numpy as np
import pytest
from tamv_sonic import SonicEngine, GenerationRequest, list_backends

def test_backends():
    assert len(list_backends()) == 5

def test_validation():
    with pytest.raises(ValueError):
        GenerationRequest(prompt="").validate()
    with pytest.raises(ValueError):
        GenerationRequest(prompt="x", duration=-1).validate()

def test_export(tmp_path):
    req = GenerationRequest(prompt="test", duration=0.1)
    result = SonicEngine(tmp_path).save_audio(np.zeros(3200, dtype=np.float32), 32000, req)
    assert result.samples == 3200
    assert json.loads((tmp_path / "generated.json").read_text())["sha256"] == result.sha256

def test_magenta_explicit(tmp_path):
    with pytest.raises(NotImplementedError):
        SonicEngine(tmp_path).generate(GenerationRequest(prompt="test", backend="magenta"))
