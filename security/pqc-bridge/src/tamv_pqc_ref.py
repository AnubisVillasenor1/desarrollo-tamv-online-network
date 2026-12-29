"""Experimental TAMV-PQC-v1 reference. LAB ONLY; not production cryptography.

The OpenSSL CLI backend writes private key material to a temporary filesystem directory.
Use only synthetic test data. Production use is explicitly denied by _assert_lab_mode().
"""
from __future__ import annotations

import base64
import binascii
import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Protocol

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes, serialization as ser
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.asymmetric.x25519 import X25519PrivateKey, X25519PublicKey
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

MAX_PLAINTEXT = 1024 * 1024
MAX_ENVELOPE_BYTES = 2 * 1024 * 1024
FEDERATION_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$")
FIELDS = frozenset({
    "version", "src_fed", "dst_fed", "counter", "kem_alg", "sig_alg",
    "ephemeral_pub_x25519", "kem_ciphertext", "nonce", "ciphertext_aes256gcm",
    "sig_ed25519", "sig_mldsa65",
})

class CounterStore(Protocol):
    def advance(self, src_federation: str, dst_federation: str, counter: int) -> None: ...

def _assert_lab_mode() -> None:
    # Production indicators override the explicit lab/test flag; setting TAMV_PQC_MODE
    # must never be sufficient to enable ephemeral private keys in production.
    if (
        os.environ.get("NODE_ENV", "").strip().lower() == "production"
        or os.environ.get("TAMV_RUNTIME_ENV", "").strip().lower() in {"production", "staging"}
    ):
        raise RuntimeError("PQC_PRODUCTION_BACKEND_UNAVAILABLE")
    mode = os.environ.get("TAMV_PQC_MODE", "lab").strip().lower()
    if mode not in {"lab", "test"}:
        raise RuntimeError("PQC_PRODUCTION_BACKEND_UNAVAILABLE")

def _openssl(*args: str, timeout_seconds: int = 30) -> bytes:
    if not shutil.which("openssl"):
        raise RuntimeError("OPENSSL_NOT_AVAILABLE")
    try:
        result = subprocess.run(
            ["openssl", *args], capture_output=True, timeout=timeout_seconds,
            stdin=subprocess.DEVNULL, check=False,
        )
    except subprocess.TimeoutExpired as exc:
        raise RuntimeError("OPENSSL_OPERATION_TIMEOUT") from exc
    except OSError as exc:
        raise RuntimeError("OPENSSL_EXECUTION_FAILED") from exc
    if result.returncode:
        # Never return stderr: it may contain paths or provider diagnostics.
        raise RuntimeError("OPENSSL_OPERATION_FAILED")
    return result.stdout

def _b(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).decode("ascii").rstrip("=")

def _u(value: str, max_bytes: int = MAX_ENVELOPE_BYTES) -> bytes:
    if not isinstance(value, str) or len(value) > ((max_bytes * 4 // 3) + 8):
        raise ValueError("FAIL_CLOSED:BASE64_FIELD_LIMIT")
    if not re.fullmatch(r"[A-Za-z0-9_-]*", value):
        raise ValueError("FAIL_CLOSED:BASE64_FIELD_INVALID")
    try:
        decoded = base64.b64decode(value + "=" * (-len(value) % 4), altchars=b"-_", validate=True)
    except (ValueError, binascii.Error) as exc:
        raise ValueError("FAIL_CLOSED:BASE64_FIELD_INVALID") from exc
    if len(decoded) > max_bytes:
        raise ValueError("FAIL_CLOSED:BASE64_FIELD_LIMIT")
    return decoded

def canonical_json(value: object) -> bytes:
    """Stable serialization for this constrained envelope; NOT general RFC 8785 JCS."""
    try:
        return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=True, allow_nan=False).encode("ascii")
    except (TypeError, ValueError, UnicodeEncodeError) as exc:
        raise ValueError("CANONICAL_ENCODING_FAILED") from exc

class OSSLKey:
    """Temporary CLI-backed lab key. Call close() to remove all temporary files."""

    def __init__(self, algorithm: str):
        _assert_lab_mode()
        if algorithm not in {"ML-KEM-768", "ML-DSA-65"}:
            raise ValueError("UNSUPPORTED_ALGORITHM")
        self.algorithm = algorithm
        self.temp = tempfile.TemporaryDirectory(prefix="tamv-pqc-lab-")
        self.directory = Path(self.temp.name)
        self.directory.chmod(0o700)
        self.private_path = self.directory / "private.pem"
        self.public_path = self.directory / "public.pem"
        try:
            _openssl("genpkey", "-algorithm", algorithm, "-out", str(self.private_path))
            self.private_path.chmod(0o600)
            _openssl("pkey", "-in", str(self.private_path), "-pubout", "-out", str(self.public_path))
            self.public_path.chmod(0o600)
        except Exception:
            self.close()
            raise

    def close(self) -> None:
        self.temp.cleanup()

    def encap(self) -> tuple[bytes, bytes]:
        if self.algorithm != "ML-KEM-768":
            raise ValueError("KEM_ALGORITHM_REQUIRED")
        ciphertext = self.directory / "kem-ciphertext.bin"
        secret = self.directory / "kem-secret.bin"
        _openssl("pkeyutl", "-encap", "-inkey", str(self.public_path), "-pubin", "-out", str(ciphertext), "-secret", str(secret))
        ciphertext.chmod(0o600)
        secret.chmod(0o600)
        return ciphertext.read_bytes(), secret.read_bytes()

    def decap(self, ciphertext: bytes) -> bytes:
        if self.algorithm != "ML-KEM-768":
            raise ValueError("KEM_ALGORITHM_REQUIRED")
        if not isinstance(ciphertext, bytes) or len(ciphertext) != 1088:
            raise ValueError("FAIL_CLOSED:KEM_CIPHERTEXT_LENGTH")
        cipher_path = self.directory / "kem-ciphertext-input.bin"
        secret_path = self.directory / "kem-secret-output.bin"
        cipher_path.write_bytes(ciphertext)
        cipher_path.chmod(0o600)
        _openssl("pkeyutl", "-decap", "-inkey", str(self.private_path), "-in", str(cipher_path), "-secret", str(secret_path))
        secret_path.chmod(0o600)
        return secret_path.read_bytes()

    def sign(self, message: bytes) -> bytes:
        if self.algorithm != "ML-DSA-65":
            raise ValueError("SIGNING_ALGORITHM_REQUIRED")
        message_path = self.directory / "sign-message.bin"
        signature_path = self.directory / "signature.bin"
        message_path.write_bytes(message)
        message_path.chmod(0o600)
        _openssl("pkeyutl", "-sign", "-inkey", str(self.private_path), "-rawin", "-in", str(message_path), "-out", str(signature_path))
        signature_path.chmod(0o600)
        return signature_path.read_bytes()

    def verify(self, message: bytes, signature: bytes) -> bool:
        if self.algorithm != "ML-DSA-65" or len(signature) != 3309:
            return False
        message_path = self.directory / "verify-message.bin"
        signature_path = self.directory / "verify-signature.bin"
        message_path.write_bytes(message)
        signature_path.write_bytes(signature)
        message_path.chmod(0o600)
        signature_path.chmod(0o600)
        try:
            _openssl("pkeyutl", "-verify", "-pubin", "-inkey", str(self.public_path), "-rawin", "-in", str(message_path), "-sigfile", str(signature_path))
            return True
        except RuntimeError:
            return False

class Federation:
    """Ephemeral lab identity, not a persistent or PKI-authenticated federation identity."""

    def __init__(self, federation_id: str):
        _assert_lab_mode()
        if not isinstance(federation_id, str) or not FEDERATION_ID_RE.fullmatch(federation_id):
            raise ValueError("INVALID_FEDERATION_ID")
        self.fid = federation_id
        self.x = X25519PrivateKey.generate()
        self.ed = Ed25519PrivateKey.generate()
        self.kem: OSSLKey | None = None
        self.dsa: OSSLKey | None = None
        try:
            self.kem = OSSLKey("ML-KEM-768")
            self.dsa = OSSLKey("ML-DSA-65")
        except Exception:
            self.close()
            raise

    def x_pub(self) -> bytes:
        return self.x.public_key().public_bytes(ser.Encoding.Raw, ser.PublicFormat.Raw)

    def close(self) -> None:
        if self.kem is not None:
            self.kem.close()
            self.kem = None
        if self.dsa is not None:
            self.dsa.close()
            self.dsa = None

    def __enter__(self) -> "Federation":
        return self

    def __exit__(self, exc_type, exc, tb) -> None:
        self.close()

def _derive(shared_x25519: bytes, shared_mlkem: bytes, kem_ciphertext: bytes, ephemeral_public: bytes, recipient_public: bytes, src_fed: str, dst_fed: str) -> bytes:
    transcript_hash = hashlib.sha3_256(kem_ciphertext + ephemeral_public + recipient_public).digest()
    info = b"TAMV-PQC-v1|X25519+ML-KEM-768|HKDF-SHA384|" + src_fed.encode("ascii") + b"|" + dst_fed.encode("ascii") + b"|" + transcript_hash
    return HKDF(algorithm=hashes.SHA384(), length=32, salt=None, info=info).derive(shared_x25519 + shared_mlkem)

def seal(sender: Federation, recipient: Federation, plaintext: bytes, counter: int) -> dict:
    _assert_lab_mode()
    if not isinstance(sender, Federation) or not isinstance(recipient, Federation):
        raise ValueError("FEDERATION_OBJECT_REQUIRED")
    if not isinstance(plaintext, bytes) or len(plaintext) > MAX_PLAINTEXT:
        raise ValueError("PLAINTEXT_LIMIT_EXCEEDED")
    if not isinstance(counter, int) or isinstance(counter, bool) or counter < 1:
        raise ValueError("INVALID_COUNTER")
    if sender.dsa is None or recipient.kem is None:
        raise RuntimeError("PQC_LAB_KEYS_CLOSED")
    ephemeral = X25519PrivateKey.generate()
    ephemeral_public = ephemeral.public_key().public_bytes(ser.Encoding.Raw, ser.PublicFormat.Raw)
    recipient_public = recipient.x_pub()
    shared_x = ephemeral.exchange(X25519PublicKey.from_public_bytes(recipient_public))
    kem_ciphertext, shared_mlkem = recipient.kem.encap()
    key = _derive(shared_x, shared_mlkem, kem_ciphertext, ephemeral_public, recipient_public, sender.fid, recipient.fid)
    nonce = os.urandom(12)
    envelope = {
        "version": "TAMV-PQC-v1", "src_fed": sender.fid, "dst_fed": recipient.fid,
        "counter": counter, "kem_alg": "X25519+ML-KEM-768", "sig_alg": "Ed25519+ML-DSA-65",
        "ephemeral_pub_x25519": _b(ephemeral_public), "kem_ciphertext": _b(kem_ciphertext), "nonce": _b(nonce),
    }
    envelope["ciphertext_aes256gcm"] = _b(AESGCM(key).encrypt(nonce, plaintext, canonical_json(envelope)))
    unsigned_body = canonical_json(envelope)
    envelope["sig_ed25519"] = _b(sender.ed.sign(unsigned_body))
    envelope["sig_mldsa65"] = _b(sender.dsa.sign(unsigned_body))
    return envelope

def open_env(sender: Federation, recipient: Federation, envelope: dict, last_counter: int = 0, replay_store: CounterStore | None = None) -> bytes:
    """Without replay_store, last_counter is caller-supplied and not durable."""
    _assert_lab_mode()
    if not isinstance(sender, Federation) or not isinstance(recipient, Federation):
        raise ValueError("FEDERATION_OBJECT_REQUIRED")
    if not isinstance(envelope, dict) or set(envelope) != FIELDS:
        raise ValueError("FAIL_CLOSED:ENVELOPE_SCHEMA")
    if len(canonical_json(envelope)) > MAX_ENVELOPE_BYTES:
        raise ValueError("FAIL_CLOSED:ENVELOPE_SIZE")
    if envelope["version"] != "TAMV-PQC-v1" or envelope["kem_alg"] != "X25519+ML-KEM-768" or envelope["sig_alg"] != "Ed25519+ML-DSA-65":
        raise ValueError("FAIL_CLOSED:ALGORITHM_OR_VERSION")
    if not isinstance(envelope["src_fed"], str) or not FEDERATION_ID_RE.fullmatch(envelope["src_fed"]):
        raise ValueError("FAIL_CLOSED:SOURCE_FEDERATION")
    if not isinstance(envelope["dst_fed"], str) or not FEDERATION_ID_RE.fullmatch(envelope["dst_fed"]):
        raise ValueError("FAIL_CLOSED:DESTINATION_FEDERATION")
    if not isinstance(envelope["counter"], int) or isinstance(envelope["counter"], bool) or envelope["counter"] < 1:
        raise ValueError("FAIL_CLOSED:COUNTER")
    if envelope["src_fed"] != sender.fid or envelope["dst_fed"] != recipient.fid:
        raise ValueError("FAIL_CLOSED:ROUTE")
    if replay_store is None:
        if not isinstance(last_counter, int) or isinstance(last_counter, bool) or envelope["counter"] <= last_counter:
            raise ValueError("FAIL_CLOSED:REPLAY")
    if sender.dsa is None or recipient.kem is None:
        raise RuntimeError("PQC_LAB_KEYS_CLOSED")
    if not isinstance(envelope["sig_ed25519"], str) or len(envelope["sig_ed25519"]) != 86:
        raise ValueError("FAIL_CLOSED:ED25519_LENGTH")
    if not isinstance(envelope["sig_mldsa65"], str) or len(envelope["sig_mldsa65"]) != 4412:
        raise ValueError("FAIL_CLOSED:MLDSA_LENGTH")
    if not isinstance(envelope["ciphertext_aes256gcm"], str) or len(envelope["ciphertext_aes256gcm"]) > (((MAX_PLAINTEXT + 16) * 4 // 3) + 8):
        raise ValueError("FAIL_CLOSED:CIPHERTEXT_LENGTH")
    unsigned = {key: value for key, value in envelope.items() if key not in {"sig_ed25519", "sig_mldsa65"}}
    body = canonical_json(unsigned)
    try:
        ed_signature = _u(envelope["sig_ed25519"], 64)
        if len(ed_signature) != 64:
            raise ValueError("FAIL_CLOSED:ED25519_LENGTH")
        sender.ed.public_key().verify(ed_signature, body)
    except (InvalidSignature, ValueError, TypeError) as exc:
        raise ValueError("FAIL_CLOSED:ED25519") from exc
    try:
        pq_signature = _u(envelope["sig_mldsa65"], 3309)
    except ValueError as exc:
        raise ValueError("FAIL_CLOSED:MLDSA_LENGTH") from exc
    if len(pq_signature) != 3309 or not sender.dsa.verify(body, pq_signature):
        raise ValueError("FAIL_CLOSED:ML-DSA")
    ephemeral_public = _u(envelope["ephemeral_pub_x25519"], 32)
    kem_ciphertext = _u(envelope["kem_ciphertext"], 1088)
    nonce = _u(envelope["nonce"], 12)
    ciphertext = _u(envelope["ciphertext_aes256gcm"], MAX_PLAINTEXT + 16)
    if len(ephemeral_public) != 32 or len(kem_ciphertext) != 1088 or len(nonce) != 12:
        raise ValueError("FAIL_CLOSED:FIELD_LENGTH")
    if len(ciphertext) < 16:
        raise ValueError("FAIL_CLOSED:CIPHERTEXT_LENGTH")
    try:
        shared_x = recipient.x.exchange(X25519PublicKey.from_public_bytes(ephemeral_public))
        shared_mlkem = recipient.kem.decap(kem_ciphertext)
        recipient_public = recipient.x_pub()
        key = _derive(shared_x, shared_mlkem, kem_ciphertext, ephemeral_public, recipient_public, sender.fid, recipient.fid)
        aad = canonical_json({key: value for key, value in unsigned.items() if key != "ciphertext_aes256gcm"})
        plaintext = AESGCM(key).decrypt(nonce, ciphertext, aad)
    except Exception as exc:
        raise ValueError("FAIL_CLOSED:AEAD_OR_KEM") from exc
    if replay_store is not None:
        replay_store.advance(sender.fid, recipient.fid, envelope["counter"])
    return plaintext
