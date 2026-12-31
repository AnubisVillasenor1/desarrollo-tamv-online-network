import http.client
import json
import threading
import time
import urllib.error
import urllib.request

import pytest

from tamv_gateway import Gateway, GatewayError
from tamv_gateway_http import make_server


def _gw(slow=False):
    gw = Gateway(pepper=b"p" * 32, approval_secret=b"a" * 32)

    def fn(body):
        if slow:
            time.sleep(0.35)
        return {"choices": [{"message": {"content": "ok"}}], "usage": {"total_tokens": 5}}

    gw.add_alias("isabella-pqc", [{"name": "A", "fn": fn, "priority": 1, "weight": 1}], price_per_1k=0.01)
    tok = gw.keys.create("agent:isabella", "f4", aliases=["isabella-pqc"], tools=[], admin=False)
    return gw, "Bearer " + tok


REQ = {"model": "isabella-pqc", "messages": [{"role": "user", "content": "hola"}], "max_tokens": 16}


def _start(gw, **kw):
    srv = make_server(gw, **kw)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, srv.server_address[1]


def _call(port, method, path, body=None, headers=None, raw=None):
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    try:
        hdrs = dict(headers or {})
        data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
        if data is not None and "Content-Type" not in hdrs:
            hdrs["Content-Type"] = "application/json"
        conn.request(method, path, body=data, headers=hdrs)
        resp = conn.getresponse()
        payload = resp.read()
        ctype = resp.getheader("Content-Type", "")
        parsed = json.loads(payload) if payload and "json" in ctype else payload.decode()
        return resp.status, parsed, {k.lower(): v for k, v in resp.getheaders()}
    finally:
        conn.close()


def test_health_ready_metrics_and_security_headers():
    gw, auth = _gw()
    srv, port = _start(gw)
    try:
        s, body, h = _call(port, "GET", "/healthz")
        assert s == 200 and body["status"] == "ok" and body["service"] == "tamv-gateway"
        assert h["x-content-type-options"] == "nosniff" and h["cache-control"] == "no-store"
        assert "x-request-id" in h and "python" not in h.get("server", "").lower()
        s, body, h = _call(port, "GET", "/readyz")
        assert s == 200 and body["status"] == "ready"
        s, body, h = _call(port, "POST", "/f4/models/openai/v1/chat/completions", REQ, {"Authorization": auth})
        assert s == 200 and body["model"] == "isabella-pqc"
        s, text, h = _call(port, "GET", "/metrics")
        assert s == 200 and "text/plain" in h["content-type"]
        assert 'tamv_gateway_requests_total{method="POST",status="200"} 1' in text
        assert "tamv_gateway_audit_entries 1" in text and "tamv_gateway_audit_chain_verified 1" in text
        assert "tamv_gateway_inflight_requests 0" in text
    finally:
        srv.shutdown()


def test_request_id_echo_and_sanitization():
    gw, auth = _gw()
    srv, port = _start(gw)
    try:
        s, body, h = _call(port, "POST", "/f4/models/openai/v1/chat/completions", REQ, {"Authorization": auth, "X-Request-Id": "req-abc_123"})
        assert s == 200 and h["x-request-id"] == "req-abc_123"
        s, body, h = _call(port, "POST", "/f4/models/openai/v1/chat/completions", REQ, {"Authorization": auth, "X-Request-Id": "bad id!"})
        assert s == 200 and h["x-request-id"].startswith("gw-") and len(h["x-request-id"]) == 19
        s, body, h = _call(port, "POST", "/f4/models/openai/v1/chat/completions", {"model": "nope"}, {"Authorization": auth, "X-Request-Id": "trace-9"})
        assert s == 403 and body["title"] == "FORBIDDEN" and body["request_id"] == "trace-9" and h["x-request-id"] == "trace-9"
    finally:
        srv.shutdown()


def test_host_and_origin_guard():
    gw, auth = _gw()
    srv, port = _start(gw, allowed_hosts=["gateway.test", "127.0.0.1"], allowed_origins=["https://app.tamv.example"])
    try:
        s, body, _ = _call(port, "GET", "/healthz")
        assert s == 200  # Host 127.0.0.1:port coincide por hostname
        s, body, _ = _call(port, "GET", "/healthz", headers={"Host": "evil.example"})
        assert s == 403 and body["title"] == "HOST_NOT_ALLOWED"
        s, body, _ = _call(port, "GET", "/readyz", headers={"Origin": "https://evil.example"})
        assert s == 403 and body["title"] == "ORIGIN_NOT_ALLOWED"
        s, body, _ = _call(port, "GET", "/readyz", headers={"Origin": "https://app.tamv.example"})
        assert s == 200
        # El guard tambien protege /metrics
        s, body, _ = _call(port, "GET", "/metrics", headers={"Host": "evil.example"})
        assert s == 403
    finally:
        srv.shutdown()


def test_content_type_body_limit_and_json_errors():
    gw, auth = _gw()
    srv, port = _start(gw, max_body=1024)
    try:
        s, body, _ = _call(port, "POST", "/f4/models/openai/v1/chat/completions", raw=b"{}", headers={"Authorization": auth, "Content-Type": "text/plain"})
        assert s == 415 and body["title"] == "UNSUPPORTED_MEDIA_TYPE"
        s, body, _ = _call(port, "POST", "/f4/models/openai/v1/chat/completions", raw=b"x" * 2048, headers={"Authorization": auth})
        assert s == 413 and body["title"] == "PAYLOAD_TOO_LARGE"
        s, body, _ = _call(port, "POST", "/f4/models/openai/v1/chat/completions", raw=b"{bad", headers={"Authorization": auth})
        assert s == 400 and body["title"] == "INVALID_JSON"
        s, body, _ = _call(port, "POST", "/f4/models/openai/v1/chat/completions", raw=b"[]", headers={"Authorization": auth})
        assert s == 400 and body["title"] == "INVALID_JSON"
        # Sin Content-Length -> 411 (request manual)
        conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
        conn.putrequest("POST", "/f4/models/openai/v1/chat/completions")
        conn.putheader("Content-Type", "application/json")
        conn.putheader("Authorization", auth)
        conn.endheaders()
        r = conn.getresponse()
        assert r.status == 411 and json.loads(r.read())["title"] == "LENGTH_REQUIRED"
        conn.close()
    finally:
        srv.shutdown()


def test_not_found_and_method_not_allowed():
    gw, _ = _gw()
    srv, port = _start(gw)
    try:
        s, body, _ = _call(port, "GET", "/nope")
        assert s == 404 and body["title"] == "NOT_FOUND"
        s, body, _ = _call(port, "GET", "/../healthz")
        assert s == 404
        s, body, h = _call(port, "DELETE", "/healthz")
        assert s == 405 and body["title"] == "METHOD_NOT_ALLOWED" and "GET" in h["allow"]
        s, body, _ = _call(port, "POST", "/f4/tools/call", {"tool": "x", "arguments": {}})
        assert s == 401 and body["title"] == "UNAUTHENTICATED"
        s, body, _ = _call(port, "POST", "/f4/tools/call", {"tool": "x", "arguments": []}, {"Authorization": "Bearer z"})
        assert s == 400 and body["title"] == "INVALID_REQUEST"
    finally:
        srv.shutdown()


def test_ready_check_failure_returns_503():
    gw, _ = _gw()
    srv, port = _start(gw, ready_check=lambda: (False, {"issues": ["audit_chain_integrity"]}))
    try:
        s, body, _ = _call(port, "GET", "/readyz")
        assert s == 503 and body["status"] == "not_ready" and "audit_chain_integrity" in body["issues"]
    finally:
        srv.shutdown()


def test_metrics_token_and_overload_limits():
    gw, auth = _gw(slow=True)
    srv, port = _start(gw, metrics_token="metrics-secret", max_concurrent=1)
    try:
        s, body, _ = _call(port, "GET", "/metrics")
        assert s == 401 and body["title"] == "UNAUTHENTICATED"
        s, text, _ = _call(port, "GET", "/metrics", headers={"Authorization": "Bearer metrics-secret"})
        assert s == 200 and "tamv_gateway_uptime_seconds" in text

        results = []

        def first():
            results.append(_call(port, "POST", "/f4/models/openai/v1/chat/completions", REQ, {"Authorization": auth})[0])

        t = threading.Thread(target=first)
        t.start()
        time.sleep(0.08)
        s2, body2, h2 = _call(port, "POST", "/f4/models/openai/v1/chat/completions", REQ, {"Authorization": auth})
        t.join()
        assert s2 == 503 and body2["title"] == "OVERLOADED" and h2.get("retry-after") == "1"
        assert results == [200]
        s, text, _ = _call(port, "GET", "/metrics", headers={"Authorization": "Bearer metrics-secret"})
        assert "tamv_gateway_inflight_requests 0" in text
    finally:
        srv.shutdown()


def test_tgw1_over_http_federated_route_and_header_forwarding():
    from tamv_gw1 import TGW1, Issuer, Verifier, RoleStore, ApiKeys
    from tamv_policy import PolicyStore, Engine
    import random

    class Clk:
        t = 1_800_000_000.0

        def __call__(self):
            return Clk.t

    clk = Clk()
    idp = Issuer("tamv-idp", "k1")
    trusted = {"k1": ("tamv-idp", idp.pub())}
    rv, cv = Verifier(trusted, "tamv-gateway-runtime", ["tamv"]), Verifier(trusted, "tamv-gateway-control", ["tamv"])
    roles, keys = RoleStore("admin:root"), ApiKeys(b"p" * 32)
    store = PolicyStore(b"g" * 32, clk)
    eng = Engine(store, clk)
    seen = {}

    def be(body, headers):
        seen["body"] = body
        seen["headers"] = headers
        return {"choices": [{"message": {"content": "ok"}}], "usage": {"total_tokens": 7}}

    gw = TGW1(clk, random.Random(1), rv, cv, roles, keys, store, eng, {"V_LOCAL": ""}, {"F4": "internal"}, {"chat": 0.01})
    gw.add_alias("F4", "chat", [{"pm": "local/m", "tier": "local", "cred": "V_LOCAL", "priority": 1, "fn": be}])
    store.publish(dict(id="egress", scope_type="provider_model", scope_id="*", kind="classification",
                       params={"allow": {"internal": ["local"]}}), "seed", "seed2")
    admin = "Bearer " + idp.issue("admin:root", "tamv-gateway-control", 600, clk())
    gw.assign_role(admin, "user:ana", "user", ("gw", "F4"))
    tok = "Bearer " + idp.issue("user:ana", "tamv-gateway-runtime", 600, clk(), scp="Gateway.Data")
    srv, port = _start(gw, allowed_hosts=["127.0.0.1"])
    try:
        s, body, h = _call(port, "POST", "/federations/F4/models/openai/v1/chat/completions", {**REQ, "model": "chat"},
                           {"Authorization": tok, "X-Tamv-Data-Class": "internal", "X-Forwarded-For": "203.0.113.9",
                            "X-Request-Id": "gw-req-1"})
        assert s == 200 and body["choices"][0]["message"]["content"] == "ok"
        assert body["usage"]["total_tokens"] == 7
        assert seen["body"]["model"] == "chat" and "messages" in seen["body"]
        assert seen["headers"] == {"authorization": "Bearer "}  # credencial solo del vault
        s, body, h = _call(port, "POST", "/F4/models/openai/v1/chat/completions", {**REQ, "model": "nope"}, {"Authorization": tok})
        assert s == 403 and body["title"] == "FORBIDDEN" and isinstance(body.get("gateway_audit_seq"), int)
        s, body, _ = _call(port, "POST", "/F4/tools/call", {"tool": "x", "arguments": {}}, {"Authorization": tok})
        assert s == 403 and body["title"] == "FORBIDDEN"
        assert gw.audit.verify()
    finally:
        srv.shutdown()
