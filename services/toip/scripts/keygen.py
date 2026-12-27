"""Genera una clave Ed25519 de emisor. Guarda la semilla en un gestor de secretos, no en el repositorio."""
import base64, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from toip.core import Signer

seed = os.urandom(32)
s = Signer.from_seed(sys.argv[1] if len(sys.argv) > 1 else "emisor", seed)
print("seed_b64   :", base64.b64encode(seed).decode(), "  # SECRETO")
print("public_b64 :", s.public_b64)
print("key_id     :", s.key_id)
