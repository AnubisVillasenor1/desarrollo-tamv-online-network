"""Isabella ML service surface (stdlib only, fail-closed).

State: ``draft`` / awaiting model. This module is the HTTP surface where a
model will be served; it is NOT a trained model and performs no inference.
Until a real model loader is implemented and a model is loaded, ``/predict``
fails closed with HTTP 503 instead of simulating a prediction.

Run from ``services/isabella/ml-service/``:

    python3 -m app.main            # 127.0.0.1:8765 by default
    HOST=0.0.0.0 PORT=9000 python3 -m app.main
"""

from __future__ import annotations

import argparse
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any
from urllib.parse import urlsplit

SERVICE_NAME = "isabella-ml-service"
SERVICE_VERSION = "0.1.0"
# Declared honestly: no loader exists yet, so no model can be loaded.
MODEL_LOADED = False
MAX_BODY_BYTES = 1_048_576


def model_configured() -> bool:
    """True when an operator pointed the service at a model path.

    Configuration alone never enables inference: without a loader the
    service stays fail-closed and ``/status`` says so explicitly.
    """
    return bool(os.environ.get("ISABELLA_ML_MODEL_PATH", "").strip())


def status_payload() -> dict[str, Any]:
    return {
        "service": SERVICE_NAME,
        "version": SERVICE_VERSION,
        "state": "awaiting_model",
        "model_loaded": MODEL_LOADED,
        "model_configured": model_configured(),
        "capabilities": {
            "health": True,
            "status": True,
            "inference": False,
            "predict": False,
        },
        "endpoints": ["GET /healthz", "GET /status", "POST /predict"],
        "note": (
            "Service surface pending a model. No inference is performed "
            "without a loaded model; /predict fails closed with 503."
        ),
    }


class Handler(BaseHTTPRequestHandler):
    server_version = f"{SERVICE_NAME}/{SERVICE_VERSION}"
    sys_version = ""

    # -- helpers ---------------------------------------------------------
    def _send_json(self, status: int, payload: dict[str, Any]) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _path(self) -> str:
        return urlsplit(self.path).path.rstrip("/") or "/"

    def _drain_body(self) -> None:
        """Consume a bounded request body so the connection stays sane."""
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        remaining = min(max(length, 0), MAX_BODY_BYTES)
        while remaining > 0:
            chunk = self.rfile.read(min(remaining, 65_536))
            if not chunk:
                break
            remaining -= len(chunk)

    # -- routes ----------------------------------------------------------
    def do_GET(self) -> None:
        path = self._path()
        if path == "/healthz":
            self._send_json(200, {
                "status": "ok",
                "service": SERVICE_NAME,
                "model_loaded": MODEL_LOADED,
            })
        elif path == "/status":
            self._send_json(200, status_payload())
        else:
            self._send_json(404, {"error": "not_found", "path": path})

    def do_HEAD(self) -> None:
        if self._path() == "/healthz":
            self._send_json(200, {"status": "ok"})
        else:
            self._send_json(404, {"error": "not_found"})

    def do_POST(self) -> None:
        path = self._path()
        self._drain_body()
        if path == "/predict":
            # Fail-closed: never fabricate a prediction without a model.
            self._send_json(503, {
                "error": "model_not_loaded",
                "service": SERVICE_NAME,
                "model_loaded": MODEL_LOADED,
                "model_configured": model_configured(),
                "note": "Inference is unavailable until a model is loaded.",
            })
        else:
            self._send_json(404, {"error": "not_found", "path": path})

    def _method_not_allowed(self) -> None:
        self._drain_body()
        self._send_json(405, {"error": "method_not_allowed", "method": self.command})

    do_PUT = _method_not_allowed
    do_PATCH = _method_not_allowed
    do_DELETE = _method_not_allowed

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        # Keep stdout clean; operators can front this with a real logger.
        pass


def create_server(host: str, port: int) -> ThreadingHTTPServer:
    return ThreadingHTTPServer((host, port), Handler)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default=os.environ.get("HOST", "127.0.0.1"))
    parser.add_argument(
        "--port", type=int, default=int(os.environ.get("PORT", "8765"))
    )
    args = parser.parse_args(argv)
    server = create_server(args.host, args.port)
    print(
        f"{SERVICE_NAME} {SERVICE_VERSION} listening on "
        f"http://{args.host}:{args.port} (state=awaiting_model, "
        f"model_loaded={MODEL_LOADED})",
        flush=True,
    )
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
