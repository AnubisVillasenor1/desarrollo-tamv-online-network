"""Superficie HTTP interna de LATIDO-G (sidecar de Isabella).

Diseño deliberadamente acotado:
- Solo expone operaciones de lectura y simulación de tarea de referencia.
- NO expone promoción, firma de cadena ni envío de alertas: esas requieren llaves
  de firmantes y permanecen en proceso, bajo control del operador.
- Fail-closed: sin LATIDO_G_TOKEN de al menos 32 caracteres, las rutas protegidas
  responden 503; con token incorrecto responden 401.

Uso: PYTHONPATH=src python -m latido_g.http_api
Variables: LATIDO_G_TOKEN (obligatoria para rutas protegidas), LATIDO_G_HOST (0.0.0.0),
LATIDO_G_PORT (8080).
"""
from __future__ import annotations

import hashlib
import hmac
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

from latido_g.engine_api import EngineAPI, MAX_REQUEST_BYTES as ENGINE_MAX_REQUEST_BYTES

import numpy as np

from latido_g import toy
from latido_g.zo_c8 import C8Adapter, zo_step

VERSION = "1.0.0"
MIN_TOKEN_LENGTH = 32
MAX_BODY_BYTES = 4096
MAX_STEPS = 500
MAX_SEED = 2**31 - 1
NO_STORE = {"Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff"}


def _authorized(header: str | None, token: str | None) -> str:
    """Devuelve 'ok', 'not_configured' o 'unauthorized' (comparación en tiempo constante)."""
    if not token or len(token) < MIN_TOKEN_LENGTH:
        return "not_configured"
    if not header or not header.startswith("Bearer "):
        return "unauthorized"
    supplied = header[len("Bearer "):].encode("utf-8")
    expected = token.encode("utf-8")
    return "ok" if hmac.compare_digest(supplied, expected) else "unauthorized"


def run_toy(steps: int, seed: int) -> dict:
    """Ejecuta MeZO sobre la tarea de referencia y verifica replay determinista."""
    th0, loss, _val, _canary = toy.make(0)

    def one_run() -> tuple[float, float, str]:
        ad = C8Adapter(th0, 0.01)
        initial = float(loss(ad.effective()))
        for s in range(steps):
            zo_step(ad, loss, s, seed, 1e-2, 0.02, 0.0005)
        final = float(loss(ad.effective()))
        digest = hashlib.sha256(np.ascontiguousarray(ad.effective()).tobytes()).hexdigest()
        return initial, final, digest

    initial, final, digest_a = one_run()
    _, _, digest_b = one_run()
    return {
        "task": "toy-mlp-reference",
        "steps": steps,
        "seed": seed,
        "loss_initial": initial,
        "loss_final": final,
        "state_sha256": digest_a,
        "replay_exact": digest_a == digest_b,
        "auto_deploy": False,
    }


class Handler(BaseHTTPRequestHandler):
    server_version = f"latido-g/{VERSION}"
    sys_version = ""

    def log_message(self, fmt, *args):  # sin registrar cuerpos ni cabeceras de autorización
        return

    def _send(self, status: int, body: dict) -> None:
        payload = json.dumps(body, sort_keys=True).encode("utf-8")
        self._send_raw(status, {"Content-Type": "application/json; charset=utf-8", **NO_STORE}, payload)

    def _send_raw(self, status: int, headers: dict, payload: bytes) -> None:
        self.send_response(status)
        self.send_header("Content-Length", str(len(payload)))
        for key, value in headers.items():
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(payload)

    def _dispatch_engine(self, method: str) -> bool:
        path = urlsplit(self.path).path
        is_versioned = path.startswith("/v1.1/") or (path.startswith("/v") and path != "/v1/toy/run")
        is_unprefixed = path in {"/version", "/health", "/events", "/blocks"} or (
            path.startswith("/blocks/") and path.endswith("/attestations")
        )
        if not is_versioned and not is_unprefixed:
            return False

        body = b""
        if method == "POST":
            try:
                length = int(self.headers.get("Content-Length") or 0)
            except ValueError:
                self._send(400, {"success": False, "error": "INVALID_LENGTH"})
                return True
            if length < 0 or length > ENGINE_MAX_REQUEST_BYTES:
                self._send(413, {"success": False, "error": "REQUEST_TOO_LARGE"})
                return True
            body = self.rfile.read(length)

        result = self.server.engine_api.handle(method, self.path, self.headers, body)
        if result is None:
            return False
        status, headers, payload = result
        self._send_raw(status, headers, payload)
        return True

    def do_GET(self) -> None:
        if self.path == "/healthz":
            engine = self.server.engine_api
            self._send(200, {
                "status": "ok",
                "module": "latido-g",
                "version": VERSION,
                "engine_api_version": "1.1.0",
                "engine_api_ready": engine.ready,
                "auto_deploy": False,
                "promotion_over_http": "disabled",
                "federations": {
                    "defined": len(engine.federation_config.get("defined", [])),
                    "populated": len(engine.validators_by_federation),
                },
            })
            return
        if self._dispatch_engine("GET"):
            return
        self._send(404, {"success": False, "error": "NOT_FOUND"})

    def do_POST(self) -> None:
        if self.path != "/v1/toy/run":
            if self._dispatch_engine("POST"):
                return
            self._send(404, {"success": False, "error": "NOT_FOUND"})
            return

        auth = _authorized(self.headers.get("Authorization"), os.environ.get("LATIDO_G_TOKEN"))
        if auth == "not_configured":
            self._send(503, {"success": False, "error": "LATIDO_G_NOT_CONFIGURED"})
            return
        if auth == "unauthorized":
            self._send(401, {"success": False, "error": "UNAUTHORIZED"})
            return

        if (self.headers.get("Content-Type") or "").split(";", 1)[0].strip().lower() != "application/json":
            self._send(415, {"success": False, "error": "UNSUPPORTED_MEDIA_TYPE"})
            return
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            self._send(400, {"success": False, "error": "INVALID_LENGTH"})
            return
        if length < 0 or length > MAX_BODY_BYTES:
            self._send(413, {"success": False, "error": "REQUEST_TOO_LARGE"})
            return
        try:
            body = json.loads(self.rfile.read(length) or b"{}")
        except (ValueError, UnicodeDecodeError):
            self._send(400, {"success": False, "error": "INVALID_JSON"})
            return
        if not isinstance(body, dict):
            self._send(422, {"success": False, "error": "INVALID_BODY"})
            return

        steps = body.get("steps", 200)
        seed = body.get("seed", 7)
        if type(steps) is not int or not 1 <= steps <= MAX_STEPS:
            self._send(422, {"success": False, "error": "INVALID_STEPS", "detail": f"1..{MAX_STEPS}"})
            return
        if type(seed) is not int or not 0 <= seed <= MAX_SEED:
            self._send(422, {"success": False, "error": "INVALID_SEED"})
            return

        self._send(200, {"success": True, "data": run_toy(steps, seed)})


def make_server(host: str | None = None, port: int | None = None) -> ThreadingHTTPServer:
    bind_host = host or os.environ.get("LATIDO_G_HOST", "127.0.0.1")
    bind_port = port if port is not None else int(os.environ.get("LATIDO_G_PORT", "8080"))
    server = ThreadingHTTPServer((bind_host, bind_port), Handler)
    server.daemon_threads = True
    server.engine_api = EngineAPI.from_env()
    return server


if __name__ == "__main__":
    make_server().serve_forever()
