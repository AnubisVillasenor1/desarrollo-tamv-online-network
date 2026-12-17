from __future__ import annotations

import math
from typing import Any, Mapping

try:
    import torch
except ImportError:
    torch = None

from training.align_crown_dpo import crown_training_admission, sequence_log_probabilities

def grouped_advantages(rewards, group_size: int, eps: float = 1e-6):
    """Normalize externally scored rewards independently for each prompt group."""
    if torch is None:
        raise RuntimeError("GRPO requires PyTorch.")
    if rewards.ndim != 1 or group_size < 2 or rewards.numel() == 0 or rewards.numel() % group_size:
        raise ValueError("rewards must be a non-empty 1-D tensor divisible by group_size >= 2")
    if not torch.isfinite(rewards).all().item():
        raise ValueError("reward scores must be finite")
    grouped = rewards.reshape(-1, group_size)
    mean = grouped.mean(dim=1, keepdim=True)
    std = grouped.std(dim=1, unbiased=False, keepdim=True)
    return ((grouped - mean) / (std + eps)).reshape(-1)

def grpo_clipped_loss(new_logps, old_logps, reference_logps, rewards, *, group_size: int, clip_epsilon: float = 0.2, beta: float = 0.04):
    """Group Relative Policy Optimization surrogate with ratio clipping and reference KL penalty.

    Reward scores must come from configured external/domain verifiers. This module
    does not invent factual or ethical scores, nor verify who supplied them.
    """
    if torch is None:
        raise RuntimeError("GRPO requires PyTorch.")
    tensors = (new_logps, old_logps, reference_logps, rewards)
    if any(not isinstance(value, torch.Tensor) or value.ndim != 1 for value in tensors):
        raise TypeError("new/old/reference logps and rewards must be 1-D torch tensors")
    if any(value.shape != new_logps.shape for value in tensors):
        raise ValueError("all GRPO vectors must have the same shape")
    if any(not torch.isfinite(value).all().item() for value in tensors):
        raise ValueError("GRPO vectors must contain only finite values")
    if not 0.0 < clip_epsilon < 1.0 or beta < 0.0 or not math.isfinite(beta):
        raise ValueError("clip_epsilon must be in (0,1); beta must be finite and non-negative")
    advantages = grouped_advantages(rewards, group_size).detach()
    log_ratio = (new_logps - old_logps).clamp(min=-20.0, max=20.0)
    ratio = log_ratio.exp()
    clipped_ratio = ratio.clamp(1.0 - clip_epsilon, 1.0 + clip_epsilon)
    policy_loss = -torch.minimum(ratio * advantages, clipped_ratio * advantages).mean()
    ref_delta = (reference_logps - new_logps).clamp(min=-20.0, max=20.0)
    approx_kl = (ref_delta.exp() - ref_delta - 1.0).clamp(min=0.0)
    loss = policy_loss + beta * approx_kl.mean()
    return loss, {
        "policy_loss": float(policy_loss.detach().cpu()),
        "approx_kl": float(approx_kl.detach().mean().cpu()),
        "reward_mean": float(rewards.detach().mean().cpu()),
        "advantage_std": float(advantages.detach().std(unbiased=False).cpu()),
    }

def grpo_step(
    policy_model, optimizer, sequences, attention_mask, response_mask, old_logps, rewards,
    *, admission: Mapping[str, Any], group_size: int, reference_model=None,
    clip_epsilon: float = 0.2, beta: float = 0.04, max_grad_norm: float = 1.0,
) -> dict[str, float]:
    """Update policy from sampled groups and external reward scores after CROWN admission."""
    if torch is None:
        raise RuntimeError("GRPO training requires PyTorch.")
    admitted, missing = crown_training_admission(admission)
    if not admitted:
        raise PermissionError("CROWN_TRAINING_BLOCKED:" + ",".join(missing))
    if reference_model is None:
        raise ValueError("GRPO requires an explicit reference model")
    if max_grad_norm <= 0 or not math.isfinite(max_grad_norm):
        raise ValueError("max_grad_norm must be finite and positive")
    policy_model.train()
    new_logps = sequence_log_probabilities(policy_model, sequences, attention_mask, response_mask)
    reference_model.eval()
    with torch.no_grad():
        reference_logps = sequence_log_probabilities(reference_model, sequences, attention_mask, response_mask)
    loss, stats = grpo_clipped_loss(
        new_logps, old_logps.to(new_logps.device), reference_logps, rewards.to(new_logps.device),
        group_size=group_size, clip_epsilon=clip_epsilon, beta=beta,
    )
    if not torch.isfinite(loss).item():
        raise FloatingPointError("non-finite GRPO loss; optimizer step aborted")
    optimizer.zero_grad(set_to_none=True)
    loss.backward()
    grad_norm = torch.nn.utils.clip_grad_norm_(policy_model.parameters(), max_grad_norm, error_if_nonfinite=True)
    optimizer.step()
    stats["loss"] = float(loss.detach().cpu())
    stats["gradient_norm_preclip"] = float(grad_norm.detach().cpu() if isinstance(grad_norm, torch.Tensor) else grad_norm)
    return stats
