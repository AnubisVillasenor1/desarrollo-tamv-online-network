from __future__ import annotations

import pytest

torch = pytest.importorskip("torch")

from training.align_crown_dpo import REQUIRED_ADMISSION_FLAGS, crown_training_admission, dpo_pairwise_loss
from training.align_crown_grpo import grouped_advantages, grpo_clipped_loss

def test_dpo_prefers_positive_chosen_margin_and_has_gradients():
    policy_chosen = torch.tensor([-1.0, -0.8], requires_grad=True)
    policy_rejected = torch.tensor([-1.5, -1.3], requires_grad=True)
    reference_chosen = torch.tensor([-1.0, -1.0])
    reference_rejected = torch.tensor([-1.0, -1.0])
    loss, margins = dpo_pairwise_loss(policy_chosen, policy_rejected, reference_chosen, reference_rejected)
    assert torch.all(margins > 0)
    loss.backward()
    assert policy_chosen.grad is not None and torch.isfinite(policy_chosen.grad).all()

def test_grpo_advantages_are_normalized_per_prompt_group():
    rewards = torch.tensor([1.0, 2.0, 3.0, 2.0, 2.0, 2.0])
    advantages = grouped_advantages(rewards, group_size=3)
    assert torch.allclose(advantages[:3].mean(), torch.tensor(0.0), atol=1e-6)
    assert torch.allclose(advantages[3:].mean(), torch.tensor(0.0), atol=1e-6)
    assert torch.isfinite(advantages).all()

def test_grpo_clipping_and_kl_return_finite_objective():
    new = torch.tensor([-1.0, -0.8, -1.2, -1.4], requires_grad=True)
    old = torch.tensor([-1.1, -0.9, -1.1, -1.2])
    reference = torch.tensor([-1.0, -1.0, -1.0, -1.0])
    rewards = torch.tensor([1.0, 2.0, 2.5, 0.5])
    loss, metrics = grpo_clipped_loss(new, old, reference, rewards, group_size=2)
    assert torch.isfinite(loss)
    assert metrics["approx_kl"] >= 0
    loss.backward()
    assert new.grad is not None and torch.isfinite(new.grad).all()

def test_admission_requires_exact_boolean_true():
    approved = {flag: True for flag in REQUIRED_ADMISSION_FLAGS}
    assert crown_training_admission(approved) == (True, ())
    approved["authority_verified"] = "true"
    allowed, missing = crown_training_admission(approved)
    assert not allowed and missing == ("authority_verified",)
