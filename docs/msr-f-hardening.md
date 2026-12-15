# MSR-F v2 hardening: persistence, edge WAL, governance and crypto agility

## Migration history

The requested names `0029` and `0030` are already assigned to PAT map-corpus binding and community membership. Do not overwrite deployed migration history. MSR-F v2 starts in `0032_msr_federated_quorum.sql`; these changes use additive migrations `0035` and `0036`.

## Atomic vote lock and certificates

- `msr_v2_votes` already has a PostgreSQL primary key on `(federation_id, epoch, parent_hash, slot, validator_id)`. Concurrent conflicting votes by one validator for the same slot conflict at the database boundary.
- A uniqueness constraint is not signature verification. The application must verify Ed25519 signatures against the validator key registered for the sealed epoch.
- The original certificate primary key restricted both `strong_k1` and `eventual_kn` to one certificate per parent/slot, and `slot = 0` checks prohibited normal slots. Migration 0036 changes certificate identity to `cert_sha256` and applies partial uniqueness only to `strong_k1` per parent/slot.
- Vote and certificate/receipt-edge persistence must be transactional. A conflicting vote must be denied, not retried with a different child.

## Anti-rollback and N5

Migration 0035 adds a monotonic per-validator HWM head. PostgreSQL rejects decreases in `(epoch,height)`, conflicting state at equal height, and deletion. Signature verification and quorum/majority validation must happen before updating it. A local row is not an external rollback anchor: a restored database can restore that row too. Production anti-rollback requires authenticated peer attestations or a separately protected monotonic store. A stale node must enter N5 and fail closed.

## Edge WAL

The C implementation uses a fixed 156-byte wire record with explicit little-endian integer serialization, CRC-32/IEEE over bytes 0–151, and SHA-256 chaining. It loops over partial reads/writes, uses `pread` for recovery, enforces nondecreasing epoch/slot, and calls `fsync` before success. A torn final record is truncated; corruption in a complete record locks N5. This is a POSIX host implementation; MCU/flash deployments must validate platform flush semantics, flash atomicity/wear, secure-element APIs and power-loss behavior. Callers must not sign or transmit unless append returns zero.

## SVP, HAIG and ML utilities

`lib/tamv/unified-core.ts` provides deterministic SVP factors, HAIG validation, monotonic HLC, explicit JEPA activation masks, vector validation, and signature-frame policy. Static source inspection must use the repository's TypeScript AST auditor; regex scanning is not an AST and cannot prove runtime safety. A caller-supplied JEPA mask replaces hidden `Math.random()` in loss evaluation. The utility does not implement model training or prove performance gains. Mean cosine similarity is not orthogonal Procrustes; true Procrustes requires validated numerical SVD/eigendecomposition.

## Quantum and post-quantum claims

No evidence is supplied for a 13-machine entangled attack, “cloned priming”, one-WPA private-key recovery, 21-second Shor execution, or the quoted QEC latency/threshold values. These are not treated as established engineering facts. Shor threatens ECC on sufficiently large fault-tolerant quantum computers, but practical capability and resource estimates must be sourced and dated. ML-DSA signatures exceed a 64-byte frame; fragmentation or a separate federation certificate channel is required. Do not claim quantum hardware, surface-code QEC, DQLR, or third-generation quantum repeaters are deployed in TAMV.

## Verification status

This commit creates source and migration artifacts through GitHub. It does not run PostgreSQL migrations, compile C, run ASan/UBSan, run TypeScript tests, or prove deployment. Before production: (1) apply 0035/0036 to disposable PostgreSQL after 0032/0033 and test rollback; (2) run concurrent duplicate-vote and competing-certificate tests; (3) compile C with strict warnings, ASan and UBSan and test torn writes, CRC corruption, broken chains and power loss; (4) verify HWM signatures and peer quorum and N5 after stale restore; (5) run typecheck, unit tests and E2E. ML-DSA, F1–F7 production federation, BookPI anchoring and production N5 remain unverified until integration evidence exists.
