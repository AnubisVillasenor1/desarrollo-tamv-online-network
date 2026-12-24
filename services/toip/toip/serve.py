"""Arranque del servicio de referencia: python -m toip.serve

Variables: TOIP_DB (ruta SQLite, por defecto toip.db), TOIP_PORT (8080),
TOIP_LOG_SEED_B64 (semilla Ed25519 de 32 bytes del operador del log; si falta, se genera una efímera)."""
import base64
import os

from .core import Signer
from .http_api import serve
from .service import TOIPService
from .store import Store


def main():
    seed = os.environ.get("TOIP_LOG_SEED_B64")
    signer = Signer.from_seed("toip-log-operator", base64.b64decode(seed)) if seed else None
    svc = TOIPService(Store(os.environ.get("TOIP_DB", "toip.db")), log_signer=signer)
    srv = serve(svc, host=os.environ.get("TOIP_HOST", "127.0.0.1"), port=int(os.environ.get("TOIP_PORT", "8080")))
    print("TOIP escuchando en", srv.server_address)
    srv.serve_forever()


if __name__ == "__main__":
    main()
