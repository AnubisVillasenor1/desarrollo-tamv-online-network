
"""tamv_gateway_http.py - Frontal HTTP minimo (OpenAI-compatible) sobre TGW. TLS debe terminarse delante (OpenSSL 3.5, X25519MLKEM768)."""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from tamv_gateway import GatewayError
MAX_BODY = 256 * 1024

def make_server(gw, host="127.0.0.1", port=0):
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a): pass
        def _send(self, status, obj, ctype="application/json"):
            b = json.dumps(obj).encode()
            self.send_response(status); self.send_header("Content-Type", ctype); self.send_header("Content-Length", str(len(b)))
            self.send_header("X-Content-Type-Options", "nosniff"); self.end_headers(); self.wfile.write(b)
        def do_GET(self):
            if self.path == "/healthz": return self._send(200, {"status": "ok"})
            self._send(404, {"title": "NOT_FOUND", "status": 404})
        def do_POST(self):
            try:
                n = int(self.headers.get("Content-Length", "0"))
                if n <= 0 or n > MAX_BODY: raise GatewayError(413, "PAYLOAD_TOO_LARGE")
                body = json.loads(self.rfile.read(n))
                parts = self.path.strip("/").split("/")
                auth = self.headers.get("Authorization")
                if len(parts) == 5 and parts[1:] == ["models", "openai", "v1", "chat"] : pass
                if self.path.endswith("/models/openai/v1/chat/completions"):
                    ws = parts[0]
                    out = gw.chat(auth, ws, body, self.headers.get("Idempotency-Key"), self.headers.get("X-Session-Id"))
                    return self._send(200, out)
                if len(parts) == 3 and parts[1:] == ["tools", "call"]:
                    out = gw.call_tool(auth, parts[0], body.get("tool"), body.get("arguments", {}), body.get("approval"))
                    return self._send(200, {"result": out})
                raise GatewayError(404, "NOT_FOUND")
            except GatewayError as e:
                self._send(e.status, e.problem(), "application/problem+json")
            except Exception:
                self._send(500, {"title": "INTERNAL_ERROR", "status": 500})   # sin trazas ni detalles
    return ThreadingHTTPServer((host, port), H)
