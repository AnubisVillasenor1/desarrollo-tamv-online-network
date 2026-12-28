# TAMV / Isabella — byte-level inference: evidence, licensing and deployment limits

**Review date:** 2026-12-27  
**Status:** research prototype; not approved for production  
**Scope:** `allenai/Bolmo-1B`, the local vLLM adapter and the manifest-verification path in Isabella.

## Executive finding

Byte-level language models are a real research direction, not a guarantee of cheaper inference on every machine. BLT reports competitive results under its tested compute-controlled settings. Bolmo converts existing subword models to byte-level models and reports competitive inference speeds under selected token-compression settings. Neither result proves that this TAMV wrapper is faster, cheaper or usable on any particular low-memory device.

The repository currently contains a guarded integration contract, not a verified model deployment. CI tests can validate manifest integrity and policy wiring without downloading the multi-gigabyte weights or performing real inference. No benchmark or successful target-hardware inference is claimed here.

## Model and license review

The selected model is [`allenai/Bolmo-1B` on Hugging Face](https://huggingface.co/allenai/Bolmo-1B). The model card identifies its license as **Apache-2.0** and states that the model is intended for research and educational use in accordance with Ai2's [Responsible Use Guidelines](https://allenai.org/responsible-use). The card links the technical report [Bolmo: Byteifying the Next Generation of Language Models](https://arxiv.org/abs/2512.15586).

Important distinctions:

- Apache-2.0 does not eliminate the need to comply with the model card's Responsible Use Guidelines or to review the licenses of separately used datasets, dependencies and artifacts.
- The model card's Transformers examples explicitly use `trust_remote_code=True`. The same card provides a vLLM example that does not include that flag. TAMV therefore disables remote model code by default; any opt-in must be explicit and bound to the exact manifest digest.
- The model repository includes Python model/configuration/tokenizer files as well as safetensors weights. Those files must be included in the pinned snapshot manifest. Do not commit the weights into this application repository.
- The model card's current file listing shows two safetensors shards, approximately 5 GB and 877 MB as displayed by the hosting UI. A parameter-count calculation is only a theoretical lower bound, not a memory budget for the actual artifact.

**License status:** the model card declares Apache-2.0; the full dependency, dataset, model-revision and redistribution audit is still required before redistribution or commercial deployment.

## Research evidence

### 1. Byte Latent Transformer (BLT)

Pagnoni et al., *Byte Latent Transformer: Patches Scale Better Than Tokens*, arXiv:2412.09871 (2024): [paper](https://arxiv.org/abs/2412.09871), [DOI](https://doi.org/10.48550/arXiv.2412.09871).

BLT replaces a fixed subword vocabulary with dynamically sized byte patches. Its reported results support further evaluation of byte-level architectures; they do not establish that every byte-level implementation is faster or cheaper than a subword model on modest hardware.

### 2. Bolmo

Minixhofer et al., *Bolmo: Byteifying the Next Generation of Language Models*, arXiv:2512.15586 (2025): [paper](https://arxiv.org/abs/2512.15586), [model card](https://huggingface.co/allenai/Bolmo-1B).

The authors describe byteifying existing models and report competitive inference speed under selected compression settings. These are research results for the published models and configurations; they are not measurements of TAMV's adapter, API, hardware, latency, energy use or cost.

## Weight-storage arithmetic — not a deployment estimate

For one billion parameters, the idealized parameter-storage floor is:

| Representation | Arithmetic | Decimal storage | Binary storage |
|---|---:|---:|---:|
| FP32 | (10^9 	imes 4) bytes | 4.0 GB | 3.73 GiB |
| FP16 / BF16 | (10^9 	imes 2) bytes | 2.0 GB | 1.86 GiB |
| INT8 | (10^9 	imes 1) byte | 1.0 GB | 0.93 GiB |
| INT4 | (10^9 	imes 0.5) byte | 0.5 GB | 0.47 GiB |

These values exclude quantization scales, tensor padding, runtime allocations, activations, KV cache, context length, batching, framework overhead and the actual model files. The current Bolmo-1B artifact listing is larger than the simple FP32 parameter floor, so capacity planning must use the pinned snapshot's real byte count plus measured runtime overhead.

## TAMV implementation contract

The current code is deliberately fail-closed:

- Model ID and revision are recorded in the manifest; the operator must configure the exact manifest SHA-256 pin.
- Verification rejects symlinks, writable model trees, unsupported file types, missing or extra files, changed file identity and hash mismatches.
- File hashing uses an opened descriptor and checks identity and metadata before and after reading, rather than trusting a path check followed by a separate path-based stream.
- The API only accepts a loopback vLLM endpoint. Remote inference hosts are not enabled by this route.
- The API requires a non-placeholder service token, an explicitly configured tenant, the manifest pin and `ISABELLA_BYTE_RUNTIME_POLICY_ACK=I_APPROVE_LOCAL_BYTE_INFERENCE`.
- CROWN V2 evaluates the identity, authority, policy, evidence, safety and validity factors. Evidence and the decision are recorded in HAAL/PostgreSQL before inference is allowed.
- `trust_remote_code` is disabled by default. Enabling it requires `ISABELLA_BYTE_RUNTIME_TRUST_REMOTE_CODE=true` and `ISABELLA_BYTE_RUNTIME_TRUST_REMOTE_CODE_ACK` equal to the exact manifest SHA-256.
- The endpoint reports `productionApproved: false`. The route does not yet have direct BookPI/TOIP receipt integration.

## Required validation before any production claim

1. Pin and review a specific upstream model revision and its full license/source metadata.
2. Generate the manifest, make the snapshot immutable, then verify the exact file set and SHA-256 digests.
3. Run the isolated snapshot unit tests, root CI, service typecheck, full Isabella suite, CodeQL and secret scanning.
4. Run a real inference smoke test on the intended CPU/GPU, record peak RAM/VRAM, latency, throughput, energy/cost if measured, context settings and model revision.
5. Test API-token rejection, CROWN deny paths, HAAL unavailability, manifest mismatch, remote-host rejection and audit-write failure.
6. Perform an independent security review. Do not expose this endpoint publicly or mark it production-ready before those gates pass.

## References

1. Pagnoni, A. et al. (2024). *Byte Latent Transformer: Patches Scale Better Than Tokens*. arXiv:2412.09871. https://doi.org/10.48550/arXiv.2412.09871
2. Minixhofer, B. et al. (2025). *Bolmo: Byteifying the Next Generation of Language Models*. arXiv:2512.15586. https://doi.org/10.48550/arXiv.2512.15586
3. Allen Institute for AI. *allenai/Bolmo-1B model card*. https://huggingface.co/allenai/Bolmo-1B
4. Allen Institute for AI. *Responsible Use Guidelines*. https://allenai.org/responsible-use
