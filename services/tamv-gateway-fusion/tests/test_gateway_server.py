import copy
import io
import json
import urllib.error
import urllib.request
import threading

import pytest

import tamv_gateway_server as srvmod
from tamv_gateway import GatewayError
from tamv_gateway_server import (
    ConfigError,
    build_runtime,
    create_server_from_config,
    lint,
    load_ed25519_public,
    main,
    make_provider_fn,
    validate_config,
)
from tamv_gw1 import Issuer, ModelNotFound


def base_config():
    return {
        "listen": {"host": "127.0.0.1", "port": 8787},
        "allowedHosts": ["127.0.0.1", "localhost"],
        "allowedOrigins": [],
        "failClosedLimits": True,
        "control": {
            "audience": "tamv-gateway-control",
            "runtimeAudience": "tamv-gateway-runtime",
            "tenants": ["tamv"],
            "bootstrapAdmin": "admin:root",
            "trustedIssuers": [{"iss": "tamv-idp", "kid": "k1", "jwk": "<CLAVE>"}],
        },
        "providers": {
            "local": {"type": "openai", "baseUrl": "http://127.0.0.1:11434/v1", "noAuth": True, "tier": "local", "rpm": 600},
            "anthropic": {"type": "anthropic", "baseUrl": "https://api.anthropic.com", "apiKeyEnv": "ANTHROPIC_API_KEY",
                          "tier": "paid_zdr", "rpm": 50},
        },
        "federations": {
            "F4": {"maxDataClass": "internal", "rpm": 40, "maxConcurrent": 8, "timeoutMs": 5000,
                   "chain": [{"provider": "anthropic", "model": "modelo-vigente", "priority": 1},
                             {"provider": "local", "model": "modelo-local", "priority": 2}]},
        },
    }


class FakeResp:
    def __init__(self, payload):
        self._b = json.dumps(payload).encode()

    def read(self, n=-1):
        return self._b

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


class FakeOpener:
    def __init__(self, payload=None, error=None):
        self.payload = payload if payload is not None else {
            "choices": [{"index": 0, "message": {"role": "assistant", "content": "hola-remoto"}, "finish_reason": "stop"}],
            "content": [{"type": "text", "text": "hola-remoto"}],
            "stop_reason": "end_turn",
            "usage": {"prompt_tokens": 3, "completion_tokens": 4, "total_tokens": 7, "input_tokens": 3, "output_tokens": 4},
        }
        self.error = error
        self.calls = []

    def __call__(self, req, timeout=None):
        self.calls.append({"url": req.full_url, "headers": {k.lower(): v for k, v in req.header_items()},
                           "body": json.loads(req.data.decode()), "timeout": timeout})
        if self.error is not None:
            raise self.error
        return FakeResp(self.payload)


def _runtime_with_trusted(opener=None, env=None, clock=None):
    cfg = base_config()
    idp = Issuer("tamv-idp", "k1")
    jwk = {"kty": "OKP", "crv": "Ed25519", "x": __import__("base64").urlsafe_b64encode(
        idp.pub().public_bytes_raw()).decode().rstrip("=")}
    cfg["control"]["trustedIssuers"][0]["jwk"] = json.dumps(jwk)
    rt = build_runtime(cfg, env={"ANTHROPIC_API_KEY": "sk-ant-test-secret"} if env is None else env, opener=opener)
    return rt, idp, cfg


def test_validate_config_rejects_insecure_shapes():
    cfg = base_config()
    validate_config(cfg)
    bad = copy.deepcopy(cfg); bad["listen"]["host"] = "0.0.0.0"
    with pytest.raises(ConfigError, match="PUBLIC_BIND_FORBIDDEN"):
        validate_config(bad)
    assert validate_config({**copy.deepcopy(bad), "allowPublicBind": True})
    bad = copy.deepcopy(cfg); bad["allowedHosts"] = ["*"]
    with pytest.raises(ConfigError, match="WILDCARD_HOST_FORBIDDEN"):
        validate_config(bad)
    bad = copy.deepcopy(cfg); bad["allowedOrigins"] = ["*"]
    with pytest.raises(ConfigError, match="WILDCARD_ORIGIN_FORBIDDEN"):
        validate_config(bad)
    bad = copy.deepcopy(cfg); bad["providers"]["anthropic"]["baseUrl"] = "https://api.anthropic.com/<PROY>"
    with pytest.raises(ConfigError, match="PROVIDER_BASEURL_INVALID"):
        validate_config(bad)
    bad = copy.deepcopy(cfg); bad["federations"]["F4"]["chain"][0]["model"] = "<modelo>"
    with pytest.raises(ConfigError, match="CHAIN_MODEL_INVALID"):
        validate_config(bad)
    bad = copy.deepcopy(cfg); bad["control"]["runtimeAudience"] = bad["control"]["audience"]
    with pytest.raises(ConfigError, match="CONTROL_AUDIENCE_COLLISION"):
        validate_config(bad)
    bad = copy.deepcopy(cfg); bad["providers"]["local"]["tier"] = "magic"
    with pytest.raises(ConfigError, match="PROVIDER_TIER_INVALID"):
        validate_config(bad)


def test_build_runtime_requires_provider_secret_without_leaking_values():
    with pytest.raises(ConfigError, match="MISSING_PROVIDER_SECRET:anthropic"):
        _runtime_with_trusted(env={})
    rt, _, _ = _runtime_with_trusted()
    assert rt["kind"] == "tgw1" and rt["gw"].vault["V_ANTHROPIC"] == "sk-ant-test-secret"
    assert "sk-ant-test-secret" not in json.dumps({k: v for k, v in rt.items() if k != "gw"})


def test_jwk_loader_accepts_jwk_pem_and_rejects_garbage():
    idp = Issuer("tamv-idp", "k1")
    raw = __import__("base64").urlsafe_b64encode(idp.pub().public_bytes_raw()).decode().rstrip("=")
    load_ed25519_public({"kty": "OKP", "crv": "Ed25519", "x": raw})
    load_ed25519_public(raw)
    pem = idp.pub().public_bytes(
        encoding=__import__("cryptography.hazmat.primitives.serialization", fromlist=["Encoding"]).Encoding.PEM,
        format=__import__("cryptography.hazmat.primitives.serialization", fromlist=["PublicFormat"]).PublicFormat.SubjectPublicKeyInfo,
    ).decode()
    load_ed25519_public(pem)
    for bad in ("", "no-es-clave", {"kty": "RSA"}, "-----BEGIN PUBLIC KEY-----\nbad\n-----END PUBLIC KEY-----"):
        with pytest.raises(ConfigError):
            load_ed25519_public(bad)


def test_runtime_chat_selects_provider_by_class_uses_vault_and_enforces_rate_limit():
    opener = FakeOpener()
    rt, idp, _ = _runtime_with_trusted(opener=opener)
    gw = rt["gw"]
    admin = "Bearer " + idp.issue("admin:root", "tamv-gateway-control", 600, gw.clock())
    gw.assign_role(admin, "user:ana", "user", ("gw", "F4"))
    tok = "Bearer " + idp.issue("user:ana", "tamv-gateway-runtime", 600, gw.clock(), scp="Gateway.Data")
    req = {"model": "chat", "messages": [{"role": "user", "content": "hola"}], "max_tokens": 50}
    out = gw.chat(tok, "F4", req)
    assert out["model"] == "chat" and out["choices"][0]["message"]["content"] == "hola-remoto"
    assert len(opener.calls) == 1
    call = opener.calls[0]
    assert call["url"] == "https://api.anthropic.com/v1/messages"
    assert call["headers"]["x-api-key"] == "sk-ant-test-secret" and call["headers"]["anthropic-version"] == "2023-06-01"
    assert call["body"]["model"] == "modelo-vigente" and call["body"]["max_tokens"] == 50
    assert call["body"]["messages"] == [{"role": "user", "content": "hola"}]
    assert out["usage"]["total_tokens"] == 7

    # Cliente sube la clasificacion a restricted: solo local es elegible (egress fail-closed).
    out2 = gw.chat(tok, "F4", {**req, "messages": [{"role": "user", "content": "dato restringido"}]},
                   headers={"x-tamv-data-class": "restricted"})
    assert out2["choices"][0]["message"]["content"] == "hola-remoto"
    call2 = opener.calls[1]
    assert call2["url"] == "http://127.0.0.1:11434/v1/chat/completions"
    assert "authorization" not in call2["headers"] and call2["body"]["model"] == "modelo-local"
    assert gw.audit.verify()


def test_runtime_rate_limit_policy_denies_second_request():
    opener = FakeOpener()
    rt, idp, cfg = _runtime_with_trusted(opener=opener)
    gw = rt["gw"]
    admin = "Bearer " + idp.issue("admin:root", "tamv-gateway-control", 600, gw.clock())
    gw.assign_role(admin, "user:ana", "user", ("gw", "F4"))
    tok = "Bearer " + idp.issue("user:ana", "tamv-gateway-runtime", 600, gw.clock(), scp="Gateway.Data")
    req = {"model": "chat", "messages": [{"role": "user", "content": "hola"}], "max_tokens": 20}
    gw.chat(tok, "F4", req)
    # El limite de la federacion es 40/min; publicamos una politica mas estrecha no; forzamos rpm=1 en una nueva instancia.
    cfg2 = base_config()
    idp2 = Issuer("tamv-idp", "k1")
    import base64
    cfg2["control"]["trustedIssuers"][0]["jwk"] = json.dumps({
        "kty": "OKP", "crv": "Ed25519",
        "x": base64.urlsafe_b64encode(idp2.pub().public_bytes_raw()).decode().rstrip("="),
    })
    cfg2["federations"]["F4"]["rpm"] = 1
    rt2 = build_runtime(cfg2, env={"ANTHROPIC_API_KEY": "sk-ant-test"}, opener=FakeOpener())
    gw2 = rt2["gw"]
    admin2 = "Bearer " + idp2.issue("admin:root", "tamv-gateway-control", 600, gw2.clock())
    gw2.assign_role(admin2, "user:ana", "user", ("gw", "F4"))
    tok2 = "Bearer " + idp2.issue("user:ana", "tamv-gateway-runtime", 600, gw2.clock(), scp="Gateway.Data")
    assert gw2.chat(tok2, "F4", req)["model"] == "chat"
    with pytest.raises(GatewayError) as exc:
        gw2.chat(tok2, "F4", req)
    assert exc.value.status == 429 and exc.value.code == "RATE_LIMITED"


def test_provider_fn_maps_anthropic_and_handles_errors():
    fn = make_provider_fn({"type": "anthropic", "baseUrl": "https://api.anthropic.com", "tier": "paid_zdr"},
                          "claude-x", timeout_ms=1000, opener=FakeOpener({
                              "content": [{"type": "text", "text": "hola "}, {"type": "text", "text": "mundo"}],
                              "stop_reason": "end_turn", "usage": {"input_tokens": 2, "output_tokens": 3}}))
    out = fn({"messages": [{"role": "system", "content": "sys"}, {"role": "user", "content": "hi"}], "max_tokens": 10},
             {"authorization": "Bearer sk-test"})
    assert out["choices"][0]["message"]["content"] == "hola mundo"
    assert out["usage"] == {"prompt_tokens": 2, "completion_tokens": 3, "total_tokens": 5}
    err = urllib.error.HTTPError("https://api.anthropic.com/v1/messages", 404, "nf", {}, io.BytesIO(b""))
    fn404 = make_provider_fn({"type": "anthropic", "baseUrl": "https://api.anthropic.com", "tier": "paid_zdr"},
                             "claude-x", opener=FakeOpener(error=err))
    with pytest.raises(ModelNotFound):
        fn404({"messages": []}, {"authorization": "Bearer sk-test"})
    fn_stream = make_provider_fn({"type": "openai", "baseUrl": "http://127.0.0.1:11434/v1", "noAuth": True, "tier": "local"},
                                 "m", opener=FakeOpener())
    with pytest.raises(GatewayError, match="STREAM_UNSUPPORTED"):
        fn_stream({"stream": True}, {})


def test_lint_detects_placeholder_and_remote_http():
    cfg = base_config()
    cfg["providers"]["anthropic"]["baseUrl"] = "http://api.anthropic.com"
    findings = lint(cfg)
    codes = {f[0] for f in findings}
    assert "REMOTE_PROVIDER_REQUIRES_HTTPS" in codes
    bad = base_config()
    bad["providers"]["anthropic"]["rpm"] = 0
    assert lint(bad)[0][0] == "PROVIDER_RPM_INVALID"
    assert lint(base_config()) == []
    report = srvmod.lint_report(base_config())
    assert report["ok"] is True and report["advisories"][0][0] == "SINGLE_ANTHROPIC_NO_NATIVE_FAILOVER"
    bad = base_config(); bad["allowedHosts"] = ["*"]
    assert lint(bad)[0][0] == "WILDCARD_HOST_FORBIDDEN"


def test_server_from_config_end_to_end_and_cli_lint(tmp_path, capsys):
    cfg = base_config()
    rt, idp, _ = _runtime_with_trusted()  # solo para generar JWK valida
    cfg = rt["config"]
    cfg["listen"]["port"] = 0
    server, rt2 = create_server_from_config(cfg, env={"ANTHROPIC_API_KEY": "sk-ant-test-secret"}, opener=FakeOpener())
    threading.Thread(target=server.serve_forever, daemon=True).start()
    port = server.server_address[1]
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/healthz") as r:
            assert json.loads(r.read())["status"] == "ok"
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/readyz") as r:
            body = json.loads(r.read())
            assert body["status"] == "ready" and body["aliases"] == 3

        gw = rt2["gw"]
        admin = "Bearer " + idp.issue("admin:root", "tamv-gateway-control", 600, gw.clock())
        gw.assign_role(admin, "user:ana", "user", ("gw", "F4"))
        tok = "Bearer " + idp.issue("user:ana", "tamv-gateway-runtime", 600, gw.clock(), scp="Gateway.Data")
        req = urllib.request.Request(
            f"http://127.0.0.1:{port}/federations/F4/models/openai/v1/chat/completions",
            data=json.dumps({"model": "chat", "messages": [{"role": "user", "content": "hola"}], "max_tokens": 10}).encode(),
            headers={"Content-Type": "application/json", "Authorization": tok, "X-Request-Id": "cli-test-1"}, method="POST")
        with urllib.request.urlopen(req) as r:
            body = json.loads(r.read())
            assert body["model"] == "chat" and body["choices"][0]["message"]["content"] == "hola-remoto"
            assert r.headers["X-Request-Id"] == "cli-test-1"
    finally:
        server.shutdown()

    cfg_path = tmp_path / "gw.json"
    cfg_path.write_text(json.dumps(rt["config"]), encoding="utf-8")
    assert main(["--config", str(cfg_path), "--lint"]) == 0
    out = json.loads(capsys.readouterr().out)
    assert out["ok"] is True and out["findings"] == []
    bad = rt["config"]; bad["allowedHosts"] = []
    cfg_path.write_text(json.dumps(bad), encoding="utf-8")
    assert main(["--config", str(cfg_path), "--lint"]) == 1
    assert main(["--config", str(tmp_path / "missing.json")]) == 2
    assert main(["--version"]) == 0


def test_provider_fn_does_not_follow_upstream_404_to_retry_on_other_backend_tested_in_runtime():
    # ruta 404 en el primer backend: TGW1 abre breaker largo y hace failover al siguiente
    class Opener:
        def __init__(self):
            self.n = 0

        def __call__(self, req, timeout=None):
            self.n += 1
            if "api.anthropic.com" in req.full_url:
                raise urllib.error.HTTPError(req.full_url, 404, "nf", {}, io.BytesIO(b""))
            return FakeResp({"choices": [{"index": 0, "message": {"role": "assistant", "content": "local-ok"}}],
                             "usage": {"total_tokens": 3}})

    opener = Opener()
    rt, idp, _ = _runtime_with_trusted(opener=opener)
    gw = rt["gw"]
    admin = "Bearer " + idp.issue("admin:root", "tamv-gateway-control", 600, gw.clock())
    gw.assign_role(admin, "user:ana", "user", ("gw", "F4"))
    tok = "Bearer " + idp.issue("user:ana", "tamv-gateway-runtime", 600, gw.clock(), scp="Gateway.Data")
    out = gw.chat(tok, "F4", {"model": "chat", "messages": [{"role": "user", "content": "x"}], "max_tokens": 10})
    assert out["choices"][0]["message"]["content"] == "local-ok"
    assert any(a[0] == "MODEL_NOT_FOUND" for a in gw.alerts)
    # Segunda llamada no vuelve a intentar el backend con breaker abierto
    out2 = gw.chat(tok, "F4", {"model": "chat", "messages": [{"role": "user", "content": "y"}], "max_tokens": 10})
    assert out2["choices"][0]["message"]["content"] == "local-ok"
    assert opener.n == 3  # 404 anthropic + local + local (anthropic ya no se reintenta)
