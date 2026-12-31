"""tamv_gateway_http.py - Frontal HTTP endurecido (OpenAI-compatible) sobre TGW v0.1 y TGW v1.0.

TLS debe terminarse delante (OpenSSL 3.5, X25519MLKEM768). Este frontal:
- aplica guard de Host/Origin (cuando se configura), sin CORS por defecto;
- exige JSON con Content-Length y limite de cuerpo;
- limita concurrencia y responde 503 OVERLOADED en vez de encolar sin cota;
- anade X-Request-Id correlacionable y cabeceras de seguridad;
- expone /healthz, /readyz y /metrics (Prometheus) con el mismo guard;
- nunca devuelve trazas ni detalles internos en errores.
"""
import hmac
import json
import re
import secrets
import threading
import time
from collections import defaultdict
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

from tamv_gateway import GatewayError

MAX_BODY = 256 * 1024
DEFAULT_MAX_CONCURRENT = 64
SERVICE_NAME = "tamv-gateway"
SERVICE_VERSION = "1.1.0"
_REQUEST_ID_RE = re.compile(r"^[A-Za-z0-9._-]{1,64}$")
_WORKSPACE_RE = re.compile(r"^[A-Za-z0-9_-]{1,32}$")
_SECURITY_HEADERS = (
    ("X-Content-Type-Options", "nosniff"),
    ("X-Frame-Options", "DENY"),
    ("Referrer-Policy", "no-referrer"),
    ("Cache-Control", "no-store"),
    ("Cross-Origin-Resource-Policy", "same-origin"),
)


class Metrics:
    """Contadores agregados, sin identidades ni contenido."""

    def __init__(self, prefix="tamv_gateway"):
        self.prefix = prefix
        self.lock = threading.Lock()
        self.started = time.monotonic()
        self.inflight = 0
        self.counters = defaultdict(int)
        self.audit_verified = 0

    def begin(self):
        with self.lock:
            self.inflight += 1

    def end(self, method, status):
        with self.lock:
            self.inflight = max(0, self.inflight - 1)
            self.counters[(method, int(status))] += 1

    def render(self, gw, active_delta=0):
        with self.lock:
            counters = sorted(self.counters.items())
            inflight = max(0, self.inflight + int(active_delta))
            uptime = max(0.0, time.monotonic() - self.started)
        lines = []
        p = self.prefix
        lines.append(f"# HELP {p}_requests_total Peticiones HTTP atendidas.")
        lines.append(f"# TYPE {p}_requests_total counter")
        for (method, status), value in counters:
            lines.append(f'{p}_requests_total{{method="{method}",status="{status}"}} {value}')
        lines.append(f"# HELP {p}_inflight_requests Peticiones en curso.")
        lines.append(f"# TYPE {p}_inflight_requests gauge")
        lines.append(f"{p}_inflight_requests {inflight}")
        lines.append(f"# HELP {p}_uptime_seconds Segundos desde el arranque.")
        lines.append(f"# TYPE {p}_uptime_seconds gauge")
        lines.append(f"{p}_uptime_seconds {uptime:.3f}")
        audit = getattr(gw, "audit", None)
        if audit is not None:
            entries = len(getattr(audit, "entries", []))
            verified = 1 if audit.verify() else 0
            lines.append(f"# HELP {p}_audit_entries Entradas en la cadena de auditoria.")
            lines.append(f"# TYPE {p}_audit_entries gauge")
            lines.append(f"{p}_audit_entries {entries}")
            lines.append(f"# HELP {p}_audit_chain_verified Integridad de la cadena (1=ok).")
            lines.append(f"# TYPE {p}_audit_chain_verified gauge")
            lines.append(f"{p}_audit_chain_verified {verified}")
        metrics = getattr(gw, "metrics", None)
        if isinstance(metrics, dict):
            for key, value in sorted(metrics.items()):
                if isinstance(value, (int, float)) and re.match(r"^[a-z][a-z0-9_]{0,40}$", str(key)):
                    lines.append(f"# TYPE {p}_core_{key} gauge")
                    lines.append(f"{p}_core_{key} {value}")
        return "\n".join(lines) + "\n"


def _is_tgw1(gw):
    return all(hasattr(gw, attr) for attr in ("roles", "engine", "vault", "fclass"))


def _default_ready_check(gw):
    def check():
        issues = []
        aliases = getattr(gw, "aliases", None)
        if not aliases:
            issues.append("no_aliases")
        store = getattr(gw, "store", None)
        if store is not None and hasattr(store, "verify"):
            try:
                if not store.verify():
                    issues.append("policy_store_integrity")
            except Exception:
                issues.append("policy_store_error")
        audit = getattr(gw, "audit", None)
        if audit is not None and hasattr(audit, "verify"):
            try:
                if not audit.verify():
                    issues.append("audit_chain_integrity")
            except Exception:
                issues.append("audit_chain_error")
        return (not issues), {"issues": issues}
    return check


def _enc_metric_text(obj):
    return json.dumps(obj, separators=(",", ":"), ensure_ascii=False).encode()


def make_server(gw, host="127.0.0.1", port=0, *, allowed_hosts=None, allowed_origins=None,
                max_body=MAX_BODY, max_concurrent=DEFAULT_MAX_CONCURRENT, ready_check=None,
                metrics_token=None, tools=None, metrics_prefix="tamv_gateway"):
    """Crea el servidor HTTP. `allowed_hosts`/`allowed_origins` None desactiva el guard (solo para tests locales);
    en produccion pasar listas explicitas (p.ej. allowed_hosts=["gw.tamv.example"], allowed_origins=[])."""
    if allowed_hosts is not None:
        allowed_hosts = {str(h).strip().lower() for h in allowed_hosts}
    if allowed_origins is not None:
        allowed_origins = {str(o).strip().lower().rstrip("/") for o in allowed_origins if str(o).strip()}
    if not isinstance(max_body, int) or max_body <= 0:
        raise ValueError("max_body must be a positive integer")
    if not isinstance(max_concurrent, int) or max_concurrent <= 0:
        raise ValueError("max_concurrent must be a positive integer")
    if ready_check is None:
        ready_check = _default_ready_check(gw)
    tools = dict(tools or {})
    semaphore = threading.BoundedSemaphore(max_concurrent)
    metrics = Metrics(prefix=metrics_prefix)

    class H(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"
        server_version = SERVICE_NAME
        sys_version = ""

        def log_message(self, *args):
            return

        def version_string(self):
            return SERVICE_NAME

        # ---------- helpers ----------
        def _request_id(self):
            rid = (self.headers.get("X-Request-Id") or "").strip()
            if rid and _REQUEST_ID_RE.match(rid):
                return rid
            return "gw-" + secrets.token_hex(8)

        def _problem(self, status, title, detail="", rid=None, extra=None):
            body = {"type": "about:blank", "title": title, "status": status, "detail": detail}
            if rid:
                body["request_id"] = rid
            if extra:
                body.update(extra)
            return body

        def _send(self, status, obj=None, ctype="application/json", rid=None, extra_headers=None, raw=None):
            if raw is not None:
                payload = raw
            elif obj is None:
                payload = b""
            else:
                payload = json.dumps(obj, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
            self.send_response_only(status)
            self.send_header("Date", self.date_time_string())
            self.send_header("Connection", "close")
            self.close_connection = True
            if ctype and (obj is not None or raw is not None):
                self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(payload)))
            for name, value in _SECURITY_HEADERS:
                self.send_header(name, value)
            if rid:
                self.send_header("X-Request-Id", rid)
            for name, value in (extra_headers or {}).items():
                self.send_header(name, value)
            self.end_headers()
            if payload and self.command != "HEAD":
                self.wfile.write(payload)
            metrics.end(self.command, status)

        def _guard(self, rid):
            if allowed_hosts is not None:
                host_header = (self.headers.get("Host") or "").strip().lower()
                hostname = host_header
                if host_header.startswith("["):
                    hostname = host_header.split("]", 1)[0] + "]"
                elif ":" in host_header:
                    hostname = host_header.split(":", 1)[0]
                if not host_header or (host_header not in allowed_hosts and hostname not in allowed_hosts):
                    self._send(403, self._problem(403, "HOST_NOT_ALLOWED", "", rid), "application/problem+json", rid)
                    return False
            if allowed_origins is not None:
                origin = (self.headers.get("Origin") or "").strip().lower().rstrip("/")
                if origin and origin not in allowed_origins:
                    self._send(403, self._problem(403, "ORIGIN_NOT_ALLOWED", "", rid), "application/problem+json", rid)
                    return False
            return True

        def _ready(self):
            try:
                res = ready_check()
            except Exception:
                return False, {"issues": ["ready_check_error"]}
            if isinstance(res, tuple) and len(res) == 2:
                ok, info = res
                return bool(ok), info if isinstance(info, dict) else {}
            if isinstance(res, dict):
                ok = bool(res.get("ready", res.get("ok", False)))
                return ok, {k: v for k, v in res.items() if k not in ("ready", "ok")}
            return bool(res), {}

        # ---------- metodos ----------
        def do_GET(self):
            rid = self._request_id()
            metrics.begin()
            if not self._guard(rid):
                return
            try:
                path = urlsplit(self.path).path
            except Exception:
                return self._send(400, self._problem(400, "BAD_REQUEST", "", rid), "application/problem+json", rid)
            if len(path) > 512:
                return self._send(414, self._problem(414, "URI_TOO_LONG", "", rid), "application/problem+json", rid)
            if path == "/healthz":
                return self._send(200, {"status": "ok", "service": SERVICE_NAME, "version": SERVICE_VERSION}, rid=rid)
            if path == "/readyz":
                ok, info = self._ready()
                if ok:
                    return self._send(200, {"status": "ready", "service": SERVICE_NAME, **info}, rid=rid)
                return self._send(503, {"status": "not_ready", "service": SERVICE_NAME, **info}, rid=rid)
            if path == "/metrics":
                if metrics_token:
                    auth = self.headers.get("Authorization") or ""
                    supplied = auth[7:] if auth.startswith("Bearer ") else ""
                    if not hmac.compare_digest(supplied.encode(), str(metrics_token).encode()):
                        return self._send(401, self._problem(401, "UNAUTHENTICATED", "", rid), "application/problem+json", rid)
                text = metrics.render(gw, active_delta=-1).encode("utf-8")
                return self._send(200, raw=text, ctype="text/plain; version=0.0.4; charset=utf-8", rid=rid)
            return self._send(404, self._problem(404, "NOT_FOUND", "", rid), "application/problem+json", rid)

        def _method_not_allowed(self):
            rid = self._request_id()
            metrics.begin()
            if not self._guard(rid):
                return
            return self._send(405, self._problem(405, "METHOD_NOT_ALLOWED", "", rid), "application/problem+json", rid,
                              extra_headers={"Allow": "GET, POST"})

        do_PUT = do_DELETE = do_PATCH = do_OPTIONS = _method_not_allowed

        def _read_json(self, rid):
            ctype = (self.headers.get("Content-Type") or "").split(";", 1)[0].strip().lower()
            if ctype != "application/json":
                self._send(415, self._problem(415, "UNSUPPORTED_MEDIA_TYPE", "", rid), "application/problem+json", rid)
                return None
            if self.headers.get("Transfer-Encoding"):
                self._send(411, self._problem(411, "LENGTH_REQUIRED", "", rid), "application/problem+json", rid)
                return None
            raw_len = self.headers.get("Content-Length")
            try:
                n = int(raw_len)
            except (TypeError, ValueError):
                self._send(411, self._problem(411, "LENGTH_REQUIRED", "", rid), "application/problem+json", rid)
                return None
            if n <= 0:
                self._send(400, self._problem(400, "EMPTY_BODY", "", rid), "application/problem+json", rid)
                return None
            if n > max_body:
                self._send(413, self._problem(413, "PAYLOAD_TOO_LARGE", "", rid), "application/problem+json", rid)
                return None
            data = self.rfile.read(n)
            if len(data) != n:
                self._send(400, self._problem(400, "INCOMPLETE_BODY", "", rid), "application/problem+json", rid)
                return None
            try:
                body = json.loads(data)
            except Exception:
                self._send(400, self._problem(400, "INVALID_JSON", "", rid), "application/problem+json", rid)
                return None
            if not isinstance(body, dict):
                self._send(400, self._problem(400, "INVALID_JSON", "", rid), "application/problem+json", rid)
                return None
            return body

        @staticmethod
        def _parse_route(path):
            if not path.startswith("/"):
                return None
            parts = path.strip("/").split("/")
            if parts and parts[0] == "federations":
                parts = parts[1:]
            if len(parts) == 6 and parts[1:5] == ["models", "openai", "v1", "chat"] and parts[5] == "completions":
                ws = parts[0]
                return ("chat", ws) if _WORKSPACE_RE.match(ws) else None
            if len(parts) == 3 and parts[1:] == ["tools", "call"]:
                ws = parts[0]
                return ("tool", ws) if _WORKSPACE_RE.match(ws) else None
            return None

        def do_POST(self):
            rid = self._request_id()
            metrics.begin()
            if not self._guard(rid):
                return
            if not semaphore.acquire(blocking=False):
                return self._send(503, self._problem(503, "OVERLOADED", "capacidad temporal agotada", rid),
                                  "application/problem+json", rid, extra_headers={"Retry-After": "1"})
            try:
                try:
                    path = urlsplit(self.path).path
                except Exception:
                    return self._send(400, self._problem(400, "BAD_REQUEST", "", rid), "application/problem+json", rid)
                if len(path) > 512:
                    return self._send(414, self._problem(414, "URI_TOO_LONG", "", rid), "application/problem+json", rid)
                route = self._parse_route(path)
                if route is None:
                    return self._send(404, self._problem(404, "NOT_FOUND", "", rid), "application/problem+json", rid)
                body = self._read_json(rid)
                if body is None:
                    return
                kind, ws = route
                auth = self.headers.get("Authorization")
                try:
                    if kind == "chat":
                        if _is_tgw1(gw):
                            req_headers = {
                                "x-request-id": rid,
                                "x-forwarded-for": (self.headers.get("X-Forwarded-For") or "").split(",", 1)[0].strip()
                                or (self.client_address[0] if self.client_address else None),
                            }
                            data_class = (self.headers.get("X-Tamv-Data-Class") or "").strip()
                            if data_class:
                                req_headers["x-tamv-data-class"] = data_class
                            out = gw.chat(auth, ws, body, req_headers)
                        else:
                            out = gw.chat(auth, ws, body, self.headers.get("Idempotency-Key"), self.headers.get("X-Session-Id"))
                        return self._send(200, out, rid=rid)
                    # herramienta
                    tool = body.get("tool")
                    args = body.get("arguments", {})
                    if not isinstance(tool, str) or not isinstance(args, dict):
                        raise GatewayError(400, "INVALID_REQUEST")
                    if _is_tgw1(gw):
                        if tool not in tools:
                            raise GatewayError(403, "FORBIDDEN")
                        out = gw.call_tool(auth, ws, tool, args, tools)
                    else:
                        out = gw.call_tool(auth, ws, tool, args, body.get("approval"))
                    return self._send(200, {"result": out}, rid=rid)
                except GatewayError as e:
                    extra = {}
                    req_id = getattr(e, "request_id", None)
                    if isinstance(req_id, int):
                        extra["gateway_audit_seq"] = req_id
                    self._send(e.status, self._problem(e.status, e.code, e.detail, rid, extra or None),
                               "application/problem+json", rid)
                except Exception:
                    # Sin trazas ni detalles internos.
                    self._send(500, self._problem(500, "INTERNAL_ERROR", "", rid), "application/problem+json", rid)
            finally:
                semaphore.release()

    server = ThreadingHTTPServer((host, port), H)
    server.daemon_threads = True
    server.gw = gw
    server.metrics = metrics
    server.tools = tools
    server.allowed_hosts = allowed_hosts
    server.allowed_origins = allowed_origins
    return server
