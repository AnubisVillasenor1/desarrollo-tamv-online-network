import hashlib, json
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from cryptography.hazmat.primitives import serialization
from cryptography.exceptions import InvalidSignature


class Ed25519Signer:
    def __init__(self, private_bytes=None):
        self.key = Ed25519PrivateKey.from_private_bytes(private_bytes) if private_bytes else Ed25519PrivateKey.generate()

    def public_hex(self):
        return self.key.public_key().public_bytes(
            serialization.Encoding.Raw, serialization.PublicFormat.Raw
        ).hex()

    def sign(self, data):
        return self.key.sign(data).hex()

    @staticmethod
    def verify(public_hex, data, signature_hex):
        try:
            Ed25519PublicKey.from_public_bytes(bytes.fromhex(public_hex)).verify(
                bytes.fromhex(signature_hex), data
            )
            return True
        except (InvalidSignature, ValueError):
            return False


def stable_operation_id(tenant_id, workflow_id, step_id, payload, actor_did):
    body = json.dumps(
        {"tenant_id": tenant_id, "workflow_id": workflow_id, "step_id": step_id,
         "payload": payload, "actor_did": actor_did},
        sort_keys=True, separators=(",", ":"), allow_nan=False,
    ).encode()
    return hashlib.sha3_512(body).hexdigest()
