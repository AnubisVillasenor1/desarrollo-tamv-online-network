"""Native LATIDO-G Engine API v1.1.

Requests are signed by client-held Ed25519 keys. Validator private keys never
enter this service. Block proposals are committed only after the configured
federated quorum verifies. The append-only JSONL ledger and its anchor are
verified before the API becomes ready.
"""
from __future__ import annotations

import base64
import binascii
import fcntl
import hashlib
import json
import os
import re
import secrets
import threading
import time
from pathlib import Path
from urllib.parse import urlsplit

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

from latido_g.federations import CANONICAL_FEDERATION_IDS, validate_canonical_roster
from latido_g.ledger import Block, Chain, GENESIS, federated_quorum
from latido_g.timeup import FileSink, TimeUpConnector

API_VERSION = "1.1"
API_VERSION_FULL = "1.1.0"
REQUEST_DOMAIN = b"TAMV:LATIDO-G:ENGINE-REQUEST:v1.1\n"
LEDGER_SCHEMA = "LATIDO-G-APPEND-ONLY-LEDGER-V1"
ANCHOR_SCHEMA = "LATIDO-G-LEDGER-ANCHOR-V1"
MAX_REQUEST_BYTES = 65_536
MAX_BLOCK_ITEMS = 128
MAX_BLOCK_ITEM_CHARS = 4_096
MAX_CLOCK_SKEW_SECONDS = 60
MAX_BLOCK_AGE_MS = 5 * 60 * 1_000
NONCE_PATTERN = re.compile(r"^[A-Za-z0-9_-]{16,128}$")
HEX_64 = re.compile(r"^[0-9a-f]{64}$")
HEX_128 = re.compile(r"^[0-9a-f]{128}$")
KEY_ID_PATTERN = re.compile(r"^[A-Za-z0-9._:-]{1,128}$")
API_ROLES = {"reader", "node", "operator"}
UNPREFIXED_PATHS = {"/challenge", "/version", "/health", "/events", "/blocks"}


def canonical_json(value: object) -> str:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=True)


def request_signing_bytes(method: str, path: str, timestamp: str, nonce: str, body_hash: str, key_id: str, server_epoch: str) -> bytes:
    fields = [server_epoch, key_id, method.upper(), path, timestamp, nonce, body_hash]
    return REQUEST_DOMAIN + ("\n".join(fields)).encode("utf-8")


def _block_record(block: Block) -> dict:
    return {
        "schema": LEDGER_SCHEMA,
        "index": block.index,
        "timestamp_ms": block.timestamp_ms,
        "prev_hash": block.prev_hash,
        "payload": block.payload,
        "state": block.state,
        "merkle_root": block.merkle_root,
        "md_a": block.md_a,
        "md_b": block.md_b,
        "hybrid_hash": block.hybrid_hash,
        "signatures": block.signatures,
    }


def _deserialize_block(value: object) -> Block:
    if not isinstance(value, dict) or value.get("schema") != LEDGER_SCHEMA:
        raise ValueError("LEDGER_RECORD_SCHEMA_INVALID")
    index = value.get("index")
    timestamp_ms = value.get("timestamp_ms")
    prev_hash = value.get("prev_hash")
    payload = value.get("payload")
    state = value.get("state")
    signatures = value.get("signatures")
    if type(index) is not int or index < 0 or type(timestamp_ms) is not int or timestamp_ms < 1:
        raise ValueError("LEDGER_RECORD_POSITION_INVALID")
    if not isinstance(prev_hash, str) or not HEX_64.fullmatch(prev_hash):
        raise ValueError("LEDGER_RECORD_PREV_HASH_INVALID")
    for items in (payload, state):
        if not isinstance(items, list) or len(items) > MAX_BLOCK_ITEMS:
            raise ValueError("LEDGER_RECORD_ITEMS_INVALID")
        if not all(isinstance(item, str) and 0 < len(item) <= MAX_BLOCK_ITEM_CHARS for item in items):
            raise ValueError("LEDGER_RECORD_ITEM_INVALID")
    if not isinstance(signatures, dict) or not signatures:
        raise ValueError("LEDGER_RECORD_SIGNATURES_INVALID")
    for public_key, signature in signatures.items():
        if not isinstance(public_key, str) or not HEX_64.fullmatch(public_key):
            raise ValueError("LEDGER_RECORD_PUBLIC_KEY_INVALID")
        if not isinstance(signature, str) or not HEX_128.fullmatch(signature):
            raise ValueError("LEDGER_RECORD_SIGNATURE_INVALID")

    block = Block(index, timestamp_ms, prev_hash, list(payload), list(state))
    block.signatures = dict(signatures)
    block.compute()
    for field in ("merkle_root", "md_a", "md_b", "hybrid_hash"):
        if value.get(field) != getattr(block, field):
            raise ValueError("LEDGER_RECORD_HASH_MISMATCH")
    return block


def _load_timeup(env: dict[str, str], ledger_path: Path) -> TimeUpConnector | None:
    raw = env.get("LATIDO_G_TIMEUP_PRIVATE_KEY_PEM")
    key_file = env.get("LATIDO_G_TIMEUP_PRIVATE_KEY_FILE")
    try:
        if key_file:
            pem = Path(key_file).read_bytes()
        elif raw:
            pem = raw.replace("\\n", "\n").encode("utf-8")
        else:
            return None
        key = serialization.load_pem_private_key(pem, password=None)
        if not isinstance(key, Ed25519PrivateKey):
            raise ValueError("TIMEUP_KEY_MUST_BE_ED25519")
        sink_path = Path(env.get("LATIDO_G_TIMEUP_SINK_PATH", str(ledger_path.with_name("timeup-events.jsonl"))))
        outbox_path = Path(env.get("LATIDO_G_TIMEUP_OUTBOX_PATH", str(ledger_path.with_name("timeup-outbox.jsonl"))))
        sink_path.parent.mkdir(parents=True, exist_ok=True)
        outbox_path.parent.mkdir(parents=True, exist_ok=True)
        return TimeUpConnector(key, [FileSink(str(sink_path))], str(outbox_path), min_interval_ms=60_000)
    except Exception as exc:
        raise ValueError("TIMEUP_SIGNER_CONFIGURATION_INVALID") from exc


class EngineAPI:
    def __init__(self, *, ledger_path: Path, keys: list[dict] | None = None,
                 federation_config: dict | None = None, timeup: TimeUpConnector | None = None):
        self.ledger_path = ledger_path
        self.boot_epoch = secrets.token_urlsafe(24)
        self.anchor_path = Path(os.environ.get("LATIDO_G_LEDGER_ANCHOR_PATH", str(ledger_path) + ".anchor.json"))
        self.lock = threading.RLock()
        self.nonce_lock = threading.Lock()
        self.seen_nonces: dict[tuple[str, str], int] = {}
        self.next_nonce_prune = 0
        self.timeup = timeup
        self.failed = False
        self.keys_by_id: dict[str, dict] = {}
        self.keys_by_public: dict[str, dict] = {}
        self.configured = bool(keys and federation_config)
        self.chain: Chain | None = None
        self.federation_config = federation_config or {}
        self.validators_by_federation: dict[str, set[str]] = {}

        if not self.configured:
            if self.ledger_path.exists() and self.ledger_path.stat().st_size:
                raise RuntimeError("LATIDO-G ledger exists but trusted validator configuration is missing")
            return

        assert keys is not None and federation_config is not None
        try:
            defined = validate_canonical_roster(federation_config.get("defined"))
        except ValueError as exc:
            raise ValueError("FEDERATION_CONFIGURATION_INVALID") from exc
        per_fed = federation_config.get("per_federation_threshold")
        min_fed = federation_config.get("min_federations")
        require_all_populated = federation_config.get("require_all_defined_populated", True)
        if (type(per_fed) is not int or per_fed < 1
                or type(min_fed) is not int or min_fed < 1 or min_fed > len(defined)
                or type(require_all_populated) is not bool):
            raise ValueError("FEDERATION_CONFIGURATION_INVALID")

        for key in keys:
            key_id = key["key_id"]
            public_hex = key["public_key"]
            if key_id in self.keys_by_id or public_hex in self.keys_by_public:
                raise ValueError("API_KEY_DUPLICATE")
            self.keys_by_id[key_id] = key
            self.keys_by_public[public_hex] = key

        validators_by_federation: dict[str, set[str]] = {name: set() for name in defined}
        for key in keys:
            if key["role"] == "node" and key["status"] == "active":
                federation = key.get("federation")
                if federation not in validators_by_federation:
                    raise ValueError("VALIDATOR_FEDERATION_UNDEFINED")
                validators_by_federation[federation].add(key["public_key"])
        empty_federations = [name for name, members in validators_by_federation.items() if len(members) < per_fed]
        if require_all_populated and empty_federations:
            raise ValueError("FEDERATION_WITHOUT_VALIDATORS:" + ",".join(empty_federations))
        eligible_federations = sum(1 for members in validators_by_federation.values() if len(members) >= per_fed)
        if eligible_federations < min_fed:
            raise ValueError("FEDERATED_QUORUM_CANNOT_BE_MET")
        self.validators_by_federation = validators_by_federation
        validators = {key for members in validators_by_federation.values() for key in members}
        quorum = federated_quorum(validators_by_federation, per_fed, min_fed)
        self.chain = Chain(validators, quorum)
        self._load_ledger()

    @classmethod
    def from_env(cls) -> "EngineAPI":
        env = dict(os.environ)
        ledger_path = Path(env.get("LATIDO_G_LEDGER_PATH", "./data/latido-g/ledger.jsonl"))
        raw_keys = env.get("LATIDO_G_API_KEYS_JSON")
        if not raw_keys:
            return cls(ledger_path=ledger_path)
        try:
            parsed_keys = json.loads(raw_keys)
            if not isinstance(parsed_keys, dict) or not isinstance(parsed_keys.get("keys"), list):
                raise ValueError("API_KEYS_SCHEMA_INVALID")
            keys = parsed_keys["keys"]
            if not 3 <= len(keys) <= 128:
                raise ValueError("API_KEYS_COUNT_INVALID")
            seen_ids: set[str] = set()
            seen_public: set[str] = set()
            normalized: list[dict] = []
            for key in keys:
                if not isinstance(key, dict):
                    raise ValueError("API_KEY_INVALID")
                key_id, public_key, role = key.get("key_id"), key.get("public_key"), key.get("role")
                status = key.get("status", "active")
                if (not isinstance(key_id, str) or not KEY_ID_PATTERN.fullmatch(key_id)
                        or not isinstance(public_key, str) or not HEX_64.fullmatch(public_key)
                        or role not in API_ROLES
                        or status not in {"active", "revoked", "expired", "pending"}):
                    raise ValueError("API_KEY_INVALID")
                if key_id in seen_ids or public_key in seen_public:
                    raise ValueError("API_KEY_DUPLICATE")
                seen_ids.add(key_id)
                seen_public.add(public_key)
                Ed25519PublicKey.from_public_bytes(bytes.fromhex(public_key))
                item = {"key_id": key_id, "public_key": public_key, "role": role, "status": status}
                if role == "node":
                    federation = key.get("federation")
                    if not isinstance(federation, str) or not federation:
                        raise ValueError("VALIDATOR_FEDERATION_REQUIRED")
                    item["federation"] = federation
                normalized.append(item)

            roles = {key["role"] for key in normalized if key["status"] == "active"}
            if not {"reader", "node", "operator"}.issubset(roles):
                raise ValueError("API_READER_NODE_OPERATOR_KEYS_REQUIRED")

            raw_federations = env.get("LATIDO_G_FEDERATIONS_JSON")
            if raw_federations:
                federation_config = json.loads(raw_federations)
            else:
                config_path = Path(__file__).resolve().parents[2] / "config" / "federations.json"
                federation_config = json.loads(config_path.read_text(encoding="utf-8"))
            if not isinstance(federation_config, dict):
                raise ValueError("FEDERATION_CONFIGURATION_INVALID")
            timeup = _load_timeup(env, ledger_path)
            return cls(ledger_path=ledger_path, keys=normalized, federation_config=federation_config, timeup=timeup)
        except Exception as exc:
            raise RuntimeError("LATIDO-G v1.1 configuration is invalid; refusing to start") from exc

    @property
    def ready(self) -> bool:
        return self.configured and self.chain is not None and self.timeup is not None and not self.failed

    def _head(self) -> str:
        assert self.chain is not None
        return self.chain.blocks[-1].hybrid_hash if self.chain.blocks else GENESIS

    def _write_anchor(self) -> None:
        anchor = {"schema": ANCHOR_SCHEMA, "count": len(self.chain.blocks), "head": self._head()}
        self.anchor_path.parent.mkdir(parents=True, exist_ok=True)
        temp_path = Path(str(self.anchor_path) + ".tmp")
        with open(temp_path, "w", encoding="utf-8") as handle:
            handle.write(canonical_json(anchor) + "\n")
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temp_path, self.anchor_path)
        try:
            directory_fd = os.open(str(self.anchor_path.parent), os.O_RDONLY)
            try:
                os.fsync(directory_fd)
            finally:
                os.close(directory_fd)
        except OSError:
            pass

    def _load_ledger(self) -> None:
        assert self.chain is not None
        self.ledger_path.parent.mkdir(parents=True, exist_ok=True)
        if not self.ledger_path.exists():
            self.ledger_path.touch()
        try:
            with open(self.ledger_path, "r", encoding="utf-8") as handle:
                for line in handle:
                    if not line.strip():
                        raise ValueError("LEDGER_BLANK_LINE")
                    record = json.loads(line)
                    block = _deserialize_block(record)
                    if block.index != len(self.chain.blocks):
                        raise ValueError("LEDGER_INDEX_GAP")
                    expected_prev = self.chain.blocks[-1].hybrid_hash if self.chain.blocks else GENESIS
                    if block.prev_hash != expected_prev:
                        raise ValueError("LEDGER_CHAIN_BREAK")
                    self.chain.blocks.append(block)
            if not self.chain.verify():
                raise ValueError("LEDGER_SIGNATURE_OR_HASH_INVALID")
        except Exception as exc:
            raise RuntimeError("LATIDO-G append-only ledger integrity verification failed") from exc

        if self.anchor_path.exists():
            try:
                anchor = json.loads(self.anchor_path.read_text(encoding="utf-8"))
            except Exception as exc:
                raise RuntimeError("LATIDO-G ledger anchor is unreadable") from exc
            if (not isinstance(anchor, dict) or anchor.get("schema") != ANCHOR_SCHEMA
                    or anchor.get("count") != len(self.chain.blocks) or anchor.get("head") != self._head()):
                raise RuntimeError("LATIDO-G ledger anchor mismatch; refusing to start")
        elif self.chain.blocks:
            raise RuntimeError("LATIDO-G ledger anchor is missing; refusing to start")
        else:
            self._write_anchor()

    def _alert(self, reason: str, request_id: str = "latido-g-api") -> None:
        if self.timeup is None:
            return
        try:
            _signed, state = self.timeup.emit(
                request_id, reason, {"component": "engine-api-v1.1"}, severity="CRITICAL"
            )
            if state == "QUEUED":
                self.timeup.flush()
        except Exception as err:
            # Best-effort alert path: never break primary request flow, but keep a local trace.
            print(f"latido-g alert emit failed: {err.__class__.__name__}", flush=True)

    def _authenticate(self, method: str, raw_path: str, headers, body: bytes) -> tuple[dict | None, tuple[int, dict] | None]:
        if not self.ready:
            code = "TIMEUP_SIGNER_NOT_CONFIGURED" if self.configured and self.timeup is None else "LATIDO_G_API_NOT_CONFIGURED"
            return None, (503, {"success": False, "error": code})
        server_epoch = headers.get("X-TAMV-Server-Epoch")
        key_id = headers.get("X-TAMV-Key-ID")
        timestamp_text = headers.get("X-TAMV-Timestamp")
        nonce = headers.get("X-TAMV-Nonce")
        body_hash = headers.get("X-TAMV-Body-SHA256")
        signature_text = headers.get("X-TAMV-Signature")
        if (not isinstance(server_epoch, str) or not isinstance(key_id, str)
                or not isinstance(timestamp_text, str) or not isinstance(nonce, str)
                or not isinstance(body_hash, str) or not isinstance(signature_text, str)):
            self._alert("VERIFY_FAIL")
            return None, (401, {"success": False, "error": "AUTH_HEADERS_MISSING"})
        if not secrets.compare_digest(server_epoch, self.boot_epoch):
            self._alert("VERIFY_FAIL")
            return None, (401, {"success": False, "error": "SERVER_EPOCH_MISMATCH"})
        key = self.keys_by_id.get(key_id)
        if key is None or key["status"] != "active":
            self._alert("VERIFY_FAIL")
            return None, (401, {"success": False, "error": "AUTH_KEY_NOT_ACTIVE"})
        try:
            timestamp = int(timestamp_text)
        except ValueError:
            self._alert("VERIFY_FAIL")
            return None, (401, {"success": False, "error": "TIMESTAMP_INVALID"})
        now = int(time.time())
        if abs(now - timestamp) > MAX_CLOCK_SKEW_SECONDS:
            self._alert("VERIFY_FAIL")
            return None, (401, {"success": False, "error": "TIMESTAMP_OUT_OF_WINDOW"})
        if not NONCE_PATTERN.fullmatch(nonce):
            self._alert("VERIFY_FAIL")
            return None, (401, {"success": False, "error": "NONCE_INVALID"})
        actual_hash = hashlib.sha256(body).hexdigest()
        if not HEX_64.fullmatch(body_hash) or not hmac_compare(actual_hash, body_hash):
            self._alert("VERIFY_FAIL")
            return None, (401, {"success": False, "error": "BODY_HASH_MISMATCH"})
        try:
            signature = base64.urlsafe_b64decode(signature_text + "=" * (-len(signature_text) % 4))
            message = request_signing_bytes(method, raw_path, timestamp_text, nonce, body_hash, key_id, server_epoch)
            Ed25519PublicKey.from_public_bytes(bytes.fromhex(key["public_key"])).verify(signature, message)
        except Exception:
            self._alert("VERIFY_FAIL")
            return None, (401, {"success": False, "error": "SIGNATURE_INVALID"})

        nonce_key = (key_id, nonce)
        replay_detected = False
        capacity_exceeded = False
        with self.nonce_lock:
            if now >= self.next_nonce_prune:
                cutoff = now - MAX_CLOCK_SKEW_SECONDS * 2
                self.seen_nonces = {item: ts for item, ts in self.seen_nonces.items() if ts >= cutoff}
                self.next_nonce_prune = now + 15
            if nonce_key in self.seen_nonces:
                replay_detected = True
            elif len(self.seen_nonces) >= 100_000:
                capacity_exceeded = True
            else:
                self.seen_nonces[nonce_key] = now
        if replay_detected:
            self._alert("VERIFY_FAIL")
            return None, (401, {"success": False, "error": "REPLAY_DETECTED"})
        if capacity_exceeded:
            return None, (503, {"success": False, "error": "NONCE_CAPACITY_EXCEEDED"})
        return key, None

    def _response(self, status: int, payload: object, *, content_type: str = "application/json; charset=utf-8",
                  extra_headers: dict | None = None, raw: bool = False):
        body = payload if raw else (canonical_json(payload) + "\n").encode("utf-8")
        headers = {"Content-Type": content_type, "Cache-Control": "no-store, max-age=0",
                   "X-Content-Type-Options": "nosniff"}
        if extra_headers:
            headers.update(extra_headers)
        return status, headers, body

    def _commit_block(self, body: object):
        if not isinstance(body, dict):
            return self._response(422, {"success": False, "error": "INVALID_BLOCK"})
        index, timestamp_ms, prev_hash = body.get("index"), body.get("timestamp_ms"), body.get("prev_hash")
        payload, state, signatures = body.get("payload"), body.get("state"), body.get("signatures")
        if type(index) is not int or type(timestamp_ms) is not int or timestamp_ms < 1:
            return self._response(422, {"success": False, "error": "BLOCK_POSITION_INVALID"})
        if not isinstance(prev_hash, str) or not HEX_64.fullmatch(prev_hash):
            return self._response(422, {"success": False, "error": "BLOCK_PREV_HASH_INVALID"})
        for items in (payload, state):
            if not isinstance(items, list) or len(items) > MAX_BLOCK_ITEMS:
                return self._response(422, {"success": False, "error": "BLOCK_ITEMS_INVALID"})
            if not all(isinstance(item, str) and 0 < len(item) <= MAX_BLOCK_ITEM_CHARS for item in items):
                return self._response(422, {"success": False, "error": "BLOCK_ITEM_INVALID"})
        if not isinstance(signatures, dict) or not signatures or len(signatures) > len(self.chain.validators):
            return self._response(422, {"success": False, "error": "BLOCK_SIGNATURES_INVALID"})
        if any(not isinstance(pk, str) or not HEX_64.fullmatch(pk) or not isinstance(sig, str) or not HEX_128.fullmatch(sig)
               for pk, sig in signatures.items()):
            return self._response(422, {"success": False, "error": "BLOCK_SIGNATURES_INVALID"})

        now_ms = int(time.time() * 1000)
        if timestamp_ms > now_ms + 60_000 or now_ms - timestamp_ms > MAX_BLOCK_AGE_MS:
            return self._response(422, {"success": False, "error": "BLOCK_TIMESTAMP_OUT_OF_WINDOW"})
        with self.lock:
            expected_index = len(self.chain.blocks)
            expected_prev = self._head()
            if index != expected_index or prev_hash != expected_prev:
                return self._response(409, {"success": False, "error": "BLOCK_CONFLICT",
                                            "expected_index": expected_index, "expected_prev_hash": expected_prev})
            block = Block(index, timestamp_ms, prev_hash, list(payload), list(state))
            block.compute()
            for field in ("merkle_root", "md_a", "md_b", "hybrid_hash"):
                supplied = body.get(field)
                if not isinstance(supplied, str) or supplied != getattr(block, field):
                    return self._response(422, {"success": False, "error": "BLOCK_HASH_MISMATCH", "field": field})
            if not set(signatures).issubset(self.chain.validators):
                return self._response(422, {"success": False, "error": "UNTRUSTED_VALIDATOR"})
            block.signatures = dict(signatures)
            valid_signers = self.chain.valid_signers(block)
            if not self.chain.quorum(valid_signers):
                self._alert("QUORUM_FAIL", f"quorum-{index}")
                return self._response(409, {"success": False, "error": "QUORUM_FAIL",
                                            "valid_signatures": len(valid_signers)})
            try:
                self.ledger_path.parent.mkdir(parents=True, exist_ok=True)
                line = (canonical_json(_block_record(block)) + "\n").encode("utf-8")
                with open(self.ledger_path, "ab") as handle:
                    fcntl.flock(handle.fileno(), fcntl.LOCK_EX)
                    handle.write(line)
                    handle.flush()
                    os.fsync(handle.fileno())
                    fcntl.flock(handle.fileno(), fcntl.LOCK_UN)
                self.chain.blocks.append(block)
                self._write_anchor()
            except Exception:
                self.failed = True
                return self._response(503, {"success": False, "error": "LEDGER_COMMIT_FAILED"})
            signer_keys = [self.keys_by_public[pk] for pk in sorted(valid_signers) if pk in self.keys_by_public]
            return self._response(201, {
                "success": True,
                "data": {
                    "index": block.index,
                    "hash": block.hybrid_hash,
                    "prev_hash": block.prev_hash,
                    "signer_key_ids": [key["key_id"] for key in signer_keys],
                    "federations_attested": sorted({key.get("federation") for key in signer_keys if key.get("federation")}),
                    "quorum": {"per_federation_threshold": self.federation_config["per_federation_threshold"],
                               "min_federations": self.federation_config["min_federations"]},
                },
            })

    def handle(self, method: str, raw_path: str, headers, body: bytes):
        path = urlsplit(raw_path).path
        deprecated = False
        if path.startswith("/v1.1/"):
            api_path = path[len("/v1.1"):]
        elif path in UNPREFIXED_PATHS or re.fullmatch(r"/blocks/[0-9]+/attestations", path):
            # Las rutas heredadas sin prefijo se resuelven antes que la comprobación
            # de versión: "/version" empieza por "/v" pero no es una versión inválida.
            api_path = path
            deprecated = True
        elif path.startswith("/v") and path != "/v1/toy/run":
            version_match = re.match(r"^/v([0-9]+(?:\.[0-9]+)?)(?:/|$)", path)
            if version_match:
                return self._response(400, {"success": False, "error": "API_VERSION_UNSUPPORTED",
                                            "supported": ["1.1"]})
            return None
        else:
            return None

        if "?" in raw_path or "#" in raw_path:
            return self._response(400, {"success": False, "error": "QUERY_NOT_SUPPORTED"})
        if method == "GET":
            known = api_path in {"/challenge", "/version", "/health", "/events"} or re.fullmatch(r"/blocks/[0-9]+/attestations", api_path)
        elif method == "POST":
            known = api_path == "/blocks"
        else:
            known = False
        if not known:
            return self._response(404, {"success": False, "error": "NOT_FOUND"})
        if method == "GET" and api_path == "/challenge":
            return self._response(200, {"success": True, "data": {
                "server_epoch": self.boot_epoch,
                "issued_at": int(time.time()),
                "timestamp_window_seconds": MAX_CLOCK_SKEW_SECONDS,
                "nonce_min_length": 16,
                "signature_scheme": "Ed25519",
            }}, extra_headers={"Deprecation": "true"} if deprecated else None)
        if not self.configured or self.chain is None:
            return self._response(503, {"success": False, "error": "LATIDO_G_API_NOT_CONFIGURED"})
        if self.timeup is None:
            return self._response(503, {"success": False, "error": "TIMEUP_SIGNER_NOT_CONFIGURED"})
        if self.failed:
            return self._response(503, {"success": False, "error": "LEDGER_UNAVAILABLE"})

        key, auth_error = self._authenticate(method, raw_path, headers, body)
        if auth_error:
            status, payload = auth_error
            return self._response(status, payload)
        required_roles = {"reader", "node", "operator"} if method == "GET" else {"operator"}
        if key["role"] not in required_roles:
            self._alert("GATE_DENIED", f"role-denied-{key['key_id']}")
            return self._response(403, {"success": False, "error": "ROLE_FORBIDDEN"})

        extra = {"Deprecation": "true"} if deprecated else None
        if method == "GET" and api_path == "/version":
            return self._response(200, {"success": True, "data": {
                "api_version": API_VERSION_FULL, "supported_api_versions": ["1.1"],
                "legacy_unprefixed": True, "signature_scheme": "Ed25519", "server_epoch": self.boot_epoch,
            }}, extra_headers=extra)
        if method == "GET" and api_path == "/health":
            return self._response(200, {"success": True, "data": {
                "status": "ok", "api_version": API_VERSION_FULL,
                "ledger_blocks": len(self.chain.blocks), "ledger_head": self._head(),
                "ledger_integrity": "verified", "timeup_signer": "configured",
                "auto_deploy": False,
                "federations": {
                    "canonical": list(CANONICAL_FEDERATION_IDS),
                    "populated": sorted(
                        name for name, members in self.validators_by_federation.items() if members
                    ),
                    "defined_count": len(self.validators_by_federation),
                    "populated_count": sum(1 for members in self.validators_by_federation.values() if members),
                    "per_federation_threshold": self.federation_config["per_federation_threshold"],
                    "min_federations": self.federation_config["min_federations"],
                },
            }}, extra_headers=extra)
        if method == "GET" and api_path == "/events":
            lines = []
            for block in self.chain.blocks:
                signer_keys = [self.keys_by_public[pk] for pk in sorted(block.signatures) if pk in self.keys_by_public]
                lines.append(canonical_json({
                    "type": "block.committed", "index": block.index, "hash": block.hybrid_hash,
                    "prev_hash": block.prev_hash, "timestamp_ms": block.timestamp_ms,
                    "signer_key_ids": [key["key_id"] for key in signer_keys],
                }))
            data = ("\n".join(lines) + ("\n" if lines else "")).encode("utf-8")
            return self._response(200, data, content_type="application/jsonl; charset=utf-8", extra_headers=extra, raw=True)
        if method == "GET" and api_path.startswith("/blocks/") and api_path.endswith("/attestations"):
            index = int(api_path.split("/")[2])
            if index >= len(self.chain.blocks):
                return self._response(404, {"success": False, "error": "BLOCK_NOT_FOUND"}, extra_headers=extra)
            block = self.chain.blocks[index]
            attestations = []
            for public_key, signature in sorted(block.signatures.items()):
                key = self.keys_by_public.get(public_key)
                attestations.append({
                    "key_id": key["key_id"] if key else None,
                    "federation": key.get("federation") if key else None,
                    "public_key": public_key,
                    "scheme": "Ed25519",
                    "signature": signature,
                })
            return self._response(200, {"success": True, "data": {
                "index": index, "hash": block.hybrid_hash, "attestations": attestations,
            }}, extra_headers=extra)
        if method == "POST" and api_path == "/blocks":
            if (headers.get("Content-Type") or "").split(";", 1)[0].strip().lower() != "application/json":
                return self._response(415, {"success": False, "error": "UNSUPPORTED_MEDIA_TYPE"}, extra_headers=extra)
            if len(body) > MAX_REQUEST_BYTES:
                return self._response(413, {"success": False, "error": "REQUEST_TOO_LARGE"}, extra_headers=extra)
            try:
                parsed = json.loads(body.decode("utf-8"))
            except (ValueError, UnicodeDecodeError):
                return self._response(400, {"success": False, "error": "INVALID_JSON"}, extra_headers=extra)
            result = self._commit_block(parsed)
            if extra:
                result[1].update(extra)
            return result
        return self._response(404, {"success": False, "error": "NOT_FOUND"}, extra_headers=extra)


def hmac_compare(left: str, right: str) -> bool:
    import hmac
    return hmac.compare_digest(left, right)
