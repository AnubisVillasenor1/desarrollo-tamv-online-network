from __future__ import annotations

import pytest

torch = pytest.importorskip("torch")

from model.architecture import IsabellaConfig, IsabellaMoEFoundation

def small_config():
    return IsabellaConfig(
        vocab_size=64, d_model=32, n_heads=4, n_kv_heads=2, n_layers=1,
        intermediate_size=64, moe_intermediate_size=32, max_seq_len=16, dropout=0.0,
    )

def test_moe_forward_has_expected_logits_and_routing_counts():
    model = IsabellaMoEFoundation(small_config()).eval()
    ids = torch.tensor([[1, 2, 3, 4]])
    with torch.no_grad():
        logits, caches, counts = model(ids)
    assert tuple(logits.shape) == (1, 4, 64)
    assert len(caches) == 1
    assert tuple(caches[0][0].shape) == (1, 2, 4, 8)
    assert int(counts.sum().item()) == 4 * model.cfg.top_k_experts

def test_cached_next_token_logits_match_full_causal_pass():
    torch.manual_seed(7)
    model = IsabellaMoEFoundation(small_config()).eval()
    ids = torch.tensor([[1, 2, 3, 4]])
    with torch.no_grad():
        full_logits, _, _ = model(ids)
        _, cache, _ = model(ids[:, :3])
        next_logits, _, _ = model(ids[:, 3:], pos_offset=3, kv_caches=cache)
    torch.testing.assert_close(next_logits[:, -1, :], full_logits[:, -1, :], rtol=2e-4, atol=2e-5)

def test_model_rejects_invalid_sequence_and_tina_type():
    model = IsabellaMoEFoundation(small_config()).eval()
    with pytest.raises(ValueError, match="max_seq_len"):
        model(torch.ones((1, 17), dtype=torch.long))
    with pytest.raises(ValueError, match="TINA type IDs"):
        model(torch.ones((1, 2), dtype=torch.long), tina_type_ids=torch.full((1, 2), 4))

def test_model_receives_gradients():
    model = IsabellaMoEFoundation(small_config()).train()
    ids, labels = torch.randint(0, 64, (2, 5)), torch.randint(0, 64, (2, 5))
    logits, _, _ = model(ids)
    loss = torch.nn.functional.cross_entropy(logits.reshape(-1, 64), labels.reshape(-1))
    loss.backward()
    assert any(p.grad is not None and p.grad.abs().sum().item() > 0 for p in model.parameters())
