from __future__ import annotations

import math
from typing import Any, Mapping

try:
    import torch
    import torch.nn.functional as F
except ImportError:
    torch = None
    F = None

REQUIRED_ADMISSION_FLAGS = (
    "identity_verified", "authority_verified", "license_verified", "consent_verified",
    "provenance_verified", "safety_passed", "external_oracle_passed", "objective_improved",
)

def crown_training_admission(admission: Mapping[str, Any]) -> tuple[bool, tuple[str, ...]]:
    """Admission contract. A caller-supplied boolean is not independent verification."""
    missing = tuple(flag for flag in REQUIRED_ADMISSION_FLAGS if admission.get(flag) is not True)
    return not missing, missing

def dpo_pairwise_loss(policy_chosen_logps, policy_rejected_logps, reference_chosen_logps, reference_rejected_logps, beta: float = 0.1):
    """Canonical pairwise DPO objective using policy and frozen-reference sequence log-probabilities."""
    if torch is None or F is None:
        raise RuntimeError("DPO loss requires the train extra (PyTorch).")
    if beta <= 0 or not math.isfinite(beta):
        raise ValueError("beta must be finite and positive")
    tensors = (policy_chosen_logps, policy_rejected_logps, reference_chosen_logps, reference_rejected_logps)
    if any(not isinstance(item, torch.Tensor) for item in tensors):
        raise TypeError("all log-probability inputs must be torch tensors")
    shape = policy_chosen_logps.shape
    if len(shape) != 1 or any(item.shape != shape for item in tensors):
        raise ValueError("each log-probability tensor must have the same [batch] shape")
    if any(not torch.isfinite(item).all().item() for item in tensors):
        raise ValueError("log-probabilities must be finite")
    relative = (policy_chosen_logps - policy_rejected_logps) - (reference_chosen_logps - reference_rejected_logps)
    return -F.logsigmoid(beta * relative).mean(), relative.detach()

def _extract_logits(model_output):
    if isinstance(model_output, torch.Tensor):
        return model_output
    if isinstance(model_output, (tuple, list)) and model_output and isinstance(model_output[0], torch.Tensor):
        return model_output[0]
    if hasattr(model_output, "logits"):
        return model_output.logits
    raise TypeError("model must return logits or a tuple whose first element is logits")

def sequence_log_probabilities(model, input_ids, attention_mask, response_mask):
    """Sum token log-probability over response tokens only, excluding padding and prompt tokens."""
    if torch is None or F is None:
        raise RuntimeError("sequence_log_probabilities requires PyTorch.")
    if input_ids.ndim != 2 or attention_mask.shape != input_ids.shape or response_mask.shape != input_ids.shape:
        raise ValueError("input_ids, attention_mask and response_mask must share [batch, sequence] shape")
    if input_ids.shape[1] < 2:
        raise ValueError("sequences need at least two token positions")
    logits = _extract_logits(model(input_ids))
    if logits.shape[:2] != input_ids.shape:
        raise ValueError("model logits sequence dimensions do not match input IDs")
    if input_ids.min().item() < 0 or input_ids.max().item() >= logits.shape[-1]:
        raise ValueError("input token IDs exceed model vocabulary")
    token_logps = F.log_softmax(logits[:, :-1, :].float(), dim=-1).gather(-1, input_ids[:, 1:].unsqueeze(-1)).squeeze(-1)
    valid = attention_mask[:, 1:].bool() & response_mask[:, 1:].bool()
    if torch.any(valid.sum(dim=-1) == 0):
        raise ValueError("each preference sequence must contain at least one unmasked response token")
    return (token_logps * valid).sum(dim=-1)

def dpo_step(
    policy_model, reference_model, optimizer,
    chosen_input_ids, chosen_attention_mask, chosen_response_mask,
    rejected_input_ids, rejected_attention_mask, rejected_response_mask,
    *, admission: Mapping[str, Any], beta: float = 0.1, max_grad_norm: float = 1.0,
) -> dict[str, float]:
    """Run one DPO step after CROWN admission; caller must supply an evidence-backed admission envelope."""
    if torch is None:
        raise RuntimeError("DPO training requires PyTorch.")
    admitted, missing = crown_training_admission(admission)
    if not admitted:
        raise PermissionError("CROWN_TRAINING_BLOCKED:" + ",".join(missing))
    if max_grad_norm <= 0 or not math.isfinite(max_grad_norm):
        raise ValueError("max_grad_norm must be finite and positive")
    policy_model.train()
    chosen_policy = sequence_log_probabilities(policy_model, chosen_input_ids, chosen_attention_mask, chosen_response_mask)
    rejected_policy = sequence_log_probabilities(policy_model, rejected_input_ids, rejected_attention_mask, rejected_response_mask)
    reference_model.eval()
    with torch.no_grad():
        chosen_reference = sequence_log_probabilities(reference_model, chosen_input_ids, chosen_attention_mask, chosen_response_mask)
        rejected_reference = sequence_log_probabilities(reference_model, rejected_input_ids, rejected_attention_mask, rejected_response_mask)
    loss, margins = dpo_pairwise_loss(chosen_policy, rejected_policy, chosen_reference, rejected_reference, beta)
    if not torch.isfinite(loss).item():
        raise FloatingPointError("non-finite DPO loss; optimizer step aborted")
    optimizer.zero_grad(set_to_none=True)
    loss.backward()
    grad_norm = torch.nn.utils.clip_grad_norm_(policy_model.parameters(), max_grad_norm, error_if_nonfinite=True)
    optimizer.step()
    norm_value = float(grad_norm.detach().cpu()) if isinstance(grad_norm, torch.Tensor) else float(grad_norm)
    return {
        "loss": float(loss.detach().cpu()), "mean_margin": float(margins.mean().cpu()),
        "mean_chosen_logp": float(chosen_policy.detach().mean().cpu()),
        "mean_rejected_logp": float(rejected_policy.detach().mean().cpu()),
        "gradient_norm_preclip": norm_value,
    }
