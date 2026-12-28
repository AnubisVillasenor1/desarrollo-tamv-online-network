"""Crea un GGUF diminuto con pesos ALEATORIOS. Solo prueba la tubería: no sabe nada."""
import sys
import numpy as np
import gguf

def byte_chars():
    keep = list(range(33, 127)) + list(range(161, 173)) + list(range(174, 256))
    chars, extra = {}, 0
    for b in range(256):
        if b in keep:
            chars[b] = chr(b)
        else:
            chars[b] = chr(256 + extra)
            extra += 1
    return [chars[b] for b in range(256)]

special = ["<|endoftext|>", "<|im_start|>", "<|im_end|>"]
tokens = byte_chars() + special
V, E, H, FF, C = len(tokens), 64, 4, 128, 4096
rng = np.random.default_rng(7)
def t(*shape): return (rng.standard_normal(shape) * 0.05).astype(np.float32)

w = gguf.GGUFWriter(sys.argv[1], "llama")
w.add_context_length(C); w.add_embedding_length(E); w.add_block_count(1)
w.add_feed_forward_length(FF); w.add_head_count(H); w.add_head_count_kv(H)
w.add_layer_norm_rms_eps(1e-5); w.add_rope_dimension_count(E // H); w.add_vocab_size(V)
w.add_tokenizer_model("gpt2"); w.add_tokenizer_pre("default")
w.add_token_list(tokens); w.add_token_merges(["a b"])
w.add_token_types([1] * 256 + [3] * len(special))
w.add_bos_token_id(256); w.add_eos_token_id(258); w.add_add_bos_token(False)
w.add_chat_template("{% for m in messages %}<|im_start|>{{ m['role'] }}\n{{ m['content'] }}<|im_end|>\n{% endfor %}{% if add_generation_prompt %}<|im_start|>assistant\n{% endif %}")
w.add_tensor("token_embd.weight", t(V, E))
w.add_tensor("output_norm.weight", np.ones(E, np.float32))
w.add_tensor("output.weight", t(V, E))
p = "blk.0."
w.add_tensor(p + "attn_norm.weight", np.ones(E, np.float32))
for n in ("attn_q", "attn_k", "attn_v", "attn_output"):
    w.add_tensor(p + n + ".weight", t(E, E))
w.add_tensor(p + "ffn_norm.weight", np.ones(E, np.float32))
w.add_tensor(p + "ffn_gate.weight", t(FF, E))
w.add_tensor(p + "ffn_up.weight", t(FF, E))
w.add_tensor(p + "ffn_down.weight", t(E, FF))
w.write_header_to_file(); w.write_kv_data_to_file(); w.write_tensors_to_file(); w.close()
