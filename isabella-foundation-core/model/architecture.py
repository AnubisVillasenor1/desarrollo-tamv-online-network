from __future__ import annotations

from dataclasses import dataclass
from typing import Optional, Sequence

try:
    import torch
    from torch import Tensor, nn
    import torch.nn.functional as F
except ImportError as exc:
    raise ImportError("IsabellaMoEFoundation requires PyTorch. Install the train extra.") from exc

TINA_TYPES = {
    "T1_CRITICAL_SYSTEMIC": 0,
    "T2_EPISTEMIC": 1,
    "T3_RELATIONAL": 2,
    "T4_TRANSACTIONAL": 3,
}
EXPERT_NAMES = (
    "F1_IDENTITY_CRYPTO", "F2_CODE_REASONING", "F3_GOVERNANCE_LAW",
    "F4_OPEN_SCIENCE", "F5_SOVEREIGN_ECONOMY", "F6_XR_MULTISENSORY",
    "F7_EDGE_RESILIENCE",
)

@dataclass(frozen=True)
class IsabellaConfig:
    vocab_size: int = 32768
    d_model: int = 512
    n_heads: int = 8
    n_kv_heads: int = 2
    n_layers: int = 6
    intermediate_size: int = 1408
    moe_intermediate_size: int = 704
    num_routed_experts: int = 7
    top_k_experts: int = 2
    max_seq_len: int = 4096
    rope_theta: float = 10000.0
    dropout: float = 0.0
    load_balance_step: float = 1e-3
    rhnd_max_temperature_delta: float = 0.35

    def __post_init__(self) -> None:
        if self.vocab_size < 32 or self.d_model < 8:
            raise ValueError("vocab_size and d_model are too small")
        if self.n_heads < 1 or self.n_kv_heads < 1 or self.d_model % self.n_heads:
            raise ValueError("d_model must be divisible by n_heads")
        head_dim = self.d_model // self.n_heads
        if head_dim % 2:
            raise ValueError("RoPE requires an even attention head dimension")
        if self.n_heads % self.n_kv_heads:
            raise ValueError("n_heads must be divisible by n_kv_heads")
        if self.n_layers < 1 or self.num_routed_experts < 2:
            raise ValueError("at least one layer and two routed experts are required")
        if not 1 <= self.top_k_experts <= self.num_routed_experts:
            raise ValueError("top_k_experts must be within the routed expert count")
        if self.max_seq_len < 1 or self.rope_theta <= 0 or not 0 <= self.dropout < 1:
            raise ValueError("invalid sequence length, RoPE theta or dropout")
        if self.load_balance_step < 0 or self.rhnd_max_temperature_delta < 0:
            raise ValueError("gate and balance coefficients cannot be negative")

class RMSNorm(nn.Module):
    def __init__(self, dim: int, eps: float = 1e-6) -> None:
        super().__init__()
        self.eps = eps
        self.weight = nn.Parameter(torch.ones(dim))

    def forward(self, x: Tensor) -> Tensor:
        variance = x.float().pow(2).mean(dim=-1, keepdim=True)
        return x * torch.rsqrt(variance + self.eps).to(dtype=x.dtype) * self.weight

def precompute_rope_freqs(dim: int, max_len: int, theta: float, device: torch.device, dtype: torch.dtype) -> tuple[Tensor, Tensor]:
    if dim % 2:
        raise ValueError("RoPE dimension must be even")
    inv_freq = 1.0 / (theta ** (torch.arange(0, dim, 2, device=device, dtype=torch.float32) / dim))
    positions = torch.arange(max_len, device=device, dtype=torch.float32)
    freqs = torch.outer(positions, inv_freq)
    embedding = torch.cat((freqs, freqs), dim=-1)
    return embedding.cos().to(dtype=dtype), embedding.sin().to(dtype=dtype)

def rotate_half(x: Tensor) -> Tensor:
    first, second = x.chunk(2, dim=-1)
    return torch.cat((-second, first), dim=-1)

def apply_rope(q: Tensor, k: Tensor, cos: Tensor, sin: Tensor, pos_offset: int = 0) -> tuple[Tensor, Tensor]:
    seq_len = q.shape[-2]
    cos_part = cos[pos_offset:pos_offset + seq_len].unsqueeze(0).unsqueeze(0)
    sin_part = sin[pos_offset:pos_offset + seq_len].unsqueeze(0).unsqueeze(0)
    if cos_part.shape[-2] != seq_len:
        raise ValueError("RoPE position exceeds configured max_seq_len")
    return q * cos_part + rotate_half(q) * sin_part, k * cos_part + rotate_half(k) * sin_part

class GroupedQueryAttention(nn.Module):
    def __init__(self, cfg: IsabellaConfig) -> None:
        super().__init__()
        self.n_heads = cfg.n_heads
        self.n_kv_heads = cfg.n_kv_heads
        self.n_rep = cfg.n_heads // cfg.n_kv_heads
        self.head_dim = cfg.d_model // cfg.n_heads
        self.dropout = cfg.dropout
        self.q_proj = nn.Linear(cfg.d_model, cfg.n_heads * self.head_dim, bias=False)
        self.k_proj = nn.Linear(cfg.d_model, cfg.n_kv_heads * self.head_dim, bias=False)
        self.v_proj = nn.Linear(cfg.d_model, cfg.n_kv_heads * self.head_dim, bias=False)
        self.o_proj = nn.Linear(cfg.n_heads * self.head_dim, cfg.d_model, bias=False)

    def forward(
        self, x: Tensor, cos: Tensor, sin: Tensor, pos_offset: int = 0,
        kv_cache: Optional[tuple[Tensor, Tensor]] = None,
    ) -> tuple[Tensor, tuple[Tensor, Tensor]]:
        batch, seq_len, _ = x.shape
        q = self.q_proj(x).view(batch, seq_len, self.n_heads, self.head_dim).transpose(1, 2)
        k = self.k_proj(x).view(batch, seq_len, self.n_kv_heads, self.head_dim).transpose(1, 2)
        v = self.v_proj(x).view(batch, seq_len, self.n_kv_heads, self.head_dim).transpose(1, 2)
        q, k = apply_rope(q, k, cos, sin, pos_offset)
        if kv_cache is not None:
            previous_k, previous_v = kv_cache
            if previous_k.shape[2] != pos_offset or previous_v.shape[2] != pos_offset:
                raise ValueError("pos_offset must equal the KV cache length")
            if previous_k.shape[:2] != k.shape[:2] or previous_v.shape[:2] != v.shape[:2]:
                raise ValueError("KV cache batch and head dimensions must match")
            k = torch.cat((previous_k, k), dim=2)
            v = torch.cat((previous_v, v), dim=2)
        elif pos_offset != 0:
            raise ValueError("non-zero pos_offset requires a KV cache")
        present = (k, v)
        if self.n_rep > 1:
            k = k.repeat_interleave(self.n_rep, dim=1)
            v = v.repeat_interleave(self.n_rep, dim=1)
        # Explicit position mask is required for cached multi-token decoding.
        query_positions = torch.arange(pos_offset, pos_offset + seq_len, device=x.device)
        key_positions = torch.arange(k.shape[2], device=x.device)
        allowed = key_positions.unsqueeze(0) <= query_positions.unsqueeze(1)
        out = F.scaled_dot_product_attention(
            q, k, v, attn_mask=allowed,
            dropout_p=self.dropout if self.training else 0.0,
            is_causal=False,
        )
        out = out.transpose(1, 2).contiguous().view(batch, seq_len, -1)
        return self.o_proj(out), present

class SwiGLUExpert(nn.Module):
    def __init__(self, d_model: int, hidden_dim: int) -> None:
        super().__init__()
        self.w_gate = nn.Linear(d_model, hidden_dim, bias=False)
        self.w_up = nn.Linear(d_model, hidden_dim, bias=False)
        self.w_down = nn.Linear(hidden_dim, d_model, bias=False)

    def forward(self, x: Tensor) -> Tensor:
        return self.w_down(F.silu(self.w_gate(x)) * self.w_up(x))

class HeptafederatedMoE(nn.Module):
    """Top-k over F1–F7 plus one always-active shared linguistic/cultural expert."""
    def __init__(self, cfg: IsabellaConfig) -> None:
        super().__init__()
        self.num_experts = cfg.num_routed_experts
        self.top_k = cfg.top_k_experts
        self.load_balance_step = cfg.load_balance_step
        self.router = nn.Linear(cfg.d_model, self.num_experts, bias=False)
        self.tina_router_bias = nn.Embedding(4, self.num_experts)
        self.register_buffer("expert_bias", torch.zeros(self.num_experts))
        self.routed_experts = nn.ModuleList(
            [SwiGLUExpert(cfg.d_model, cfg.moe_intermediate_size) for _ in range(self.num_experts)]
        )
        self.shared_expert = SwiGLUExpert(cfg.d_model, cfg.intermediate_size)

    def forward(self, x: Tensor, tina_type_ids: Optional[Tensor] = None) -> tuple[Tensor, Tensor]:
        batch, seq_len, width = x.shape
        flat = x.reshape(-1, width)
        if tina_type_ids is None:
            tina = torch.zeros(batch * seq_len, dtype=torch.long, device=x.device)
        else:
            if tina_type_ids.shape != (batch, seq_len):
                raise ValueError("tina_type_ids must have shape [batch, sequence]")
            tina = tina_type_ids.reshape(-1).to(device=x.device, dtype=torch.long)
            if torch.any((tina < 0) | (tina > 3)):
                raise ValueError("TINA type IDs must be in [0, 3]")
        route_logits = self.router(flat) + self.tina_router_bias(tina) + self.expert_bias
        top_values, top_indices = torch.topk(route_logits, k=self.top_k, dim=-1)
        weights = F.softmax(top_values.float(), dim=-1).to(dtype=flat.dtype)
        routed = torch.zeros_like(flat)
        for slot in range(self.top_k):
            selected = top_indices[:, slot]
            selected_weights = weights[:, slot]
            for expert_id, expert in enumerate(self.routed_experts):
                indices = torch.nonzero(selected == expert_id, as_tuple=False).flatten()
                if indices.numel() == 0:
                    continue
                outputs = expert(flat.index_select(0, indices)) * selected_weights.index_select(0, indices).unsqueeze(-1)
                routed = routed.index_add(0, indices, outputs)
        counts = torch.bincount(top_indices.reshape(-1), minlength=self.num_experts).to(device=x.device, dtype=torch.float32)
        # Aux-loss-free load balancing; this state is training-only and local to this model instance.
        if self.training and self.load_balance_step:
            with torch.no_grad():
                desired = counts.sum() / self.num_experts
                self.expert_bias.add_(self.load_balance_step * torch.sign(desired - counts))
                self.expert_bias.sub_(self.expert_bias.mean())
        return (routed + self.shared_expert(flat)).reshape(batch, seq_len, width), counts

class RHNDNeuroFuzzyGate(nn.Module):
    """Learned caution scalar for logit calibration; not an authorization control."""
    def __init__(self, d_model: int) -> None:
        super().__init__()
        self.proj = nn.Linear(d_model, 1)

    def forward(self, hidden_last: Tensor) -> Tensor:
        return torch.sigmoid(self.proj(hidden_last))

class IsabellaBlock(nn.Module):
    def __init__(self, cfg: IsabellaConfig) -> None:
        super().__init__()
        self.attn_norm = RMSNorm(cfg.d_model)
        self.attn = GroupedQueryAttention(cfg)
        self.ffn_norm = RMSNorm(cfg.d_model)
        self.moe = HeptafederatedMoE(cfg)

    def forward(self, x: Tensor, cos: Tensor, sin: Tensor, pos_offset: int, kv_cache: Optional[tuple[Tensor, Tensor]], tina_type_ids: Optional[Tensor]) -> tuple[Tensor, tuple[Tensor, Tensor], Tensor]:
        attn_out, present = self.attn(self.attn_norm(x), cos, sin, pos_offset, kv_cache)
        x = x + attn_out
        ffn_out, counts = self.moe(self.ffn_norm(x), tina_type_ids)
        return x + ffn_out, present, counts

class IsabellaMoEFoundation(nn.Module):
    """Research architecture; initialization alone is not a useful language model."""
    def __init__(self, cfg: IsabellaConfig) -> None:
        super().__init__()
        self.cfg = cfg
        self.tok_emb = nn.Embedding(cfg.vocab_size, cfg.d_model)
        self.layers = nn.ModuleList([IsabellaBlock(cfg) for _ in range(cfg.n_layers)])
        self.final_norm = RMSNorm(cfg.d_model)
        self.rhnd_gate = RHNDNeuroFuzzyGate(cfg.d_model)
        self.lm_head = nn.Linear(cfg.d_model, cfg.vocab_size, bias=False)
        self.lm_head.weight = self.tok_emb.weight
        self.register_buffer("_rope_cos", torch.empty(0), persistent=False)
        self.register_buffer("_rope_sin", torch.empty(0), persistent=False)

    def _rope(self, device: torch.device, dtype: torch.dtype) -> tuple[Tensor, Tensor]:
        if self._rope_cos.device != device or self._rope_cos.dtype != dtype or self._rope_cos.shape[0] < self.cfg.max_seq_len:
            cos, sin = precompute_rope_freqs(self.cfg.d_model // self.cfg.n_heads, self.cfg.max_seq_len, self.cfg.rope_theta, device, dtype)
            self._rope_cos, self._rope_sin = cos, sin
        return self._rope_cos, self._rope_sin

    def forward(
        self, input_ids: Tensor, pos_offset: int = 0,
        kv_caches: Optional[Sequence[Optional[tuple[Tensor, Tensor]]]] = None,
        tina_type_ids: Optional[Tensor] = None,
    ) -> tuple[Tensor, list[tuple[Tensor, Tensor]], Tensor]:
        if input_ids.ndim != 2 or input_ids.dtype not in (torch.int32, torch.int64):
            raise ValueError("input_ids must be an integer tensor with shape [batch, sequence]")
        batch, seq_len = input_ids.shape
        if seq_len < 1 or pos_offset + seq_len > self.cfg.max_seq_len:
            raise ValueError("sequence length is empty or exceeds max_seq_len")
        if torch.any(input_ids < 0) or torch.any(input_ids >= self.cfg.vocab_size):
            raise ValueError("input token ID is outside vocab_size")
        if kv_caches is not None and len(kv_caches) != self.cfg.n_layers:
            raise ValueError("kv_caches length must equal n_layers")
        cos, sin = self._rope(input_ids.device, self.tok_emb.weight.dtype)
        x = self.tok_emb(input_ids)
        next_caches: list[tuple[Tensor, Tensor]] = []
        counts_total = torch.zeros(self.cfg.num_routed_experts, device=input_ids.device, dtype=torch.float32)
        for index, layer in enumerate(self.layers):
            cache = kv_caches[index] if kv_caches is not None else None
            x, present, counts = layer(x, cos, sin, pos_offset, cache, tina_type_ids)
            next_caches.append(present)
            counts_total = counts_total + counts
        hidden = self.final_norm(x)
        caution = self.rhnd_gate(hidden[:, -1, :]).unsqueeze(-1)
        temperature = 1.0 + self.cfg.rhnd_max_temperature_delta * caution
        logits = self.lm_head(hidden) / temperature
        return logits, next_caches, counts_total

def parameter_report(config: IsabellaConfig) -> dict[str, int | str]:
    model = IsabellaMoEFoundation(config)
    return {
        "parameters_total": sum(parameter.numel() for parameter in model.parameters()),
        "precision_note": "parameter count only; excludes optimizer state, gradients, activations and KV cache",
    }
