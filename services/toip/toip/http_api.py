"""API HTTP de referencia con la biblioteca estándar (sin dependencias externas).

Rutas (JSON):
  GET  /v1/health
  POST /v1/issuers                {issuer_id, public_key}
  POST /v1/records                {record, content_b64?}
  GET  /v1/records/{id}
  GET  /v1/records/{id}/proof
  GET  /v1/lineage/{id}
  POST /v1/verify                 {content_b64 | content, claimed_classification?}
  GET  /v1/log/checkpoint[?anchor=1]
  GET  /v1/log/integrity
No incluye autenticación: acreditar emisores y operar el log exige controles adicionales.
"""
import base64
import json
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

from .core import TOIPError
from .service import TOIPService

MAX_BODY = 5 * 1024 * 1024


def make_handler(svc: TOIPService):
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def _send(self, code, obj):
            body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def _body(self):
            n = int(self.headers.get("Content-Length") or 0)
            if n > MAX_BODY:
                raise TOIPError("Cuerpo demasiado grande")
            return json.loads(self.rfile.read(n) or b"{}")

        def _route(self, method):
            u = urlparse(self.path)
            path, q = u.path.rstrip("/"), parse_qs(u.query)
            try:
                if method == "GET":
                    if path == "/v1/health":
                        return 200, {"status": "ok", "entries": svc.store.size()}
                    m = re.fullmatch(r"/v1/records/([^/]+)", path)
                    if m:
                        r = svc.get(m.group(1))
                        return (200, r) if r else (404, {"error": "no encontrado"})
                    m = re.fullmatch(r"/v1/records/([^/]+)/proof", path)
                    if m:
                        r = svc.proof(m.group(1))
                        return (200, r) if r else (404, {"error": "no encontrado"})
                    m = re.fullmatch(r"/v1/lineage/([^/]+)", path)
                    if m:
                        r = svc.lineage(m.group(1))
                        return (404 if r["status"] == "NOT_FOUND" else 200), r
                    if path == "/v1/log/checkpoint":
                        return 200, svc.checkpoint(anchor=q.get("anchor", ["0"])[0] == "1")
                    if path == "/v1/log/integrity":
                        return 200, svc.integrity()
                elif method == "POST":
                    b = self._body()
                    if path == "/v1/issuers":
                        return 201, {"key_id": svc.register_issuer(b["issuer_id"], b["public_key"])}
                    if path == "/v1/records":
                        content = base64.b64decode(b["content_b64"], validate=True) if b.get("content_b64") else None
                        return 201, svc.submit(b["record"], content)
                    if path == "/v1/verify":
                        if "content_b64" in b:
                            content = base64.b64decode(b["content_b64"], validate=True)
                        else:
                            content = b["content"].encode("utf-8")
                        return 200, svc.verify_content(content, b.get("claimed_classification"))
                return 404, {"error": "ruta desconocida"}
            except TOIPError as e:
                return 422, {"error": str(e)}
            except (KeyError, TypeError, ValueError) as e:
                return 400, {"error": f"solicitud inválida: {e.__class__.__name__}"}

        def do_GET(self):
            self._send(*self._route("GET"))

        def do_POST(self):
            self._send(*self._route("POST"))

    return H


def serve(svc: TOIPService, host="127.0.0.1", port=8080) -> ThreadingHTTPServer:
    return ThreadingHTTPServer((host, port), make_handler(svc))
