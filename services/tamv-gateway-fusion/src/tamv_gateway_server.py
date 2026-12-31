"""tamv_gateway_server.py - Runtime configurable del TAMV Gateway nativo (TGW v1.0).

Modos:
  python tamv_gateway_server.py --config config.json           # sirve el frontal HTTP endurecido
  python tamv_gateway_server.py --config config.json --lint    # valida y lint-ea sin arrancar

El runtime construye TGW1 (JWT EdDSA de control/ejecucion, RBAC por alcance, planos separados,
politicas aditivas firmadas two-person, vault de credenciales, breaker y auditoria encadenada)
a partir de la configuracion, publica las politicas de clasificacion de egreso y de rate limit
por federacion, y nunca imprime secretos ni valores de entorno.
"""
import argparse
import json
import os
import random
import secrets
import signal
import sys
import threading
import time
import urllib.error
import urllib.request
from urllib.parse import urlsplit

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

from tamv_gateway import GatewayError
from tamv_gateway_http import DEFAULT_MAX_CONCURRENT, MAX_BODY, make_server
from tamv_gw1 import ApiKeys, ModelNotFound, RoleStore, TGW1, Verifier
from tamv_policy import Engine, PolicyStore, lint_config

VERSION = "1.1.0"
PROVIDER_TYPES = {"openai", "anthropic"}
TIERS = {"local", "paid_zdr", "paid", "free"}
DATA_CLASSES = {"public", "internal", "personal", "restricted"}
ALLOW_BY_CLASS = {
    "public": ["local", "paid_zdr", "paid", "free"],
    "internal": ["local", "paid_zdr", "paid"],
    "personal": ["local", "paid_zdr"],
    "restricted": ["local"],
}
_LOOPBACK = {"127.0.0.1", "localhost", "::1"}


class ConfigError(ValueError):
    """Error de configuracion con codigo estable, sin secretos."""


def _need(cond, code):
    if not cond:
        raise ConfigError(code)


def _is_loopback(host):
    return str(host).strip().lower() in _LOOPBACK


def _valid_base_url(url):
    if not isinstance(url, str) or not url or "<" in url or ">" in url:
        return False
    try:
        parts = urlsplit(url)
    except Exception:
        return False
    return parts.scheme in ("http", "https") and bool(parts.netloc) and not parts.username and not parts.password


def validate_config(cfg, env=None):
    """Valida esquema y coherencia. Lanza ConfigError con codigo estable."""
    _need(isinstance(cfg, dict), "CONFIG_NOT_OBJECT")
    listen = cfg.get("listen", {})
    _need(isinstance(listen, dict), "LISTEN_INVALID")
    host = listen.get("host", "127.0.0.1")
    port = listen.get("port", 8787)
    _need(isinstance(host, str) and host.strip(), "LISTEN_HOST_INVALID")
    _need(isinstance(port, int) and not isinstance(port, bool) and 0 <= port <= 65535, "LISTEN_PORT_INVALID")
    allow_public = bool(cfg.get("allowPublicBind")) or (env or os.environ).get("TAMV_GATEWAY_ALLOW_PUBLIC_BIND") == "1"
    _need(_is_loopback(host) or allow_public, "PUBLIC_BIND_FORBIDDEN")

    hosts = cfg.get("allowedHosts")
    _need(isinstance(hosts, list) and hosts and all(isinstance(h, str) and h.strip() for h in hosts), "ALLOWED_HOSTS_REQUIRED")
    _need(all(h.strip() != "*" for h in hosts), "WILDCARD_HOST_FORBIDDEN")
    origins = cfg.get("allowedOrigins", [])
    _need(isinstance(origins, list) and all(isinstance(o, str) and o.strip() for o in origins), "ALLOWED_ORIGINS_INVALID")
    _need(all(o.strip() != "*" for o in origins), "WILDCARD_ORIGIN_FORBIDDEN")

    providers = cfg.get("providers")
    _need(isinstance(providers, dict) and providers, "PROVIDERS_REQUIRED")
    for name, p in providers.items():
        _need(isinstance(name, str) and name and isinstance(p, dict), "PROVIDER_INVALID")
        _need(p.get("type") in PROVIDER_TYPES, f"PROVIDER_TYPE_INVALID:{name}")
        _need(_valid_base_url(p.get("baseUrl")), f"PROVIDER_BASEURL_INVALID:{name}")
        _need(p.get("tier") in TIERS, f"PROVIDER_TIER_INVALID:{name}")
        rpm = p.get("rpm")
        _need(isinstance(rpm, int) and not isinstance(rpm, bool) and rpm > 0, f"PROVIDER_RPM_INVALID:{name}")
        if not p.get("noAuth"):
            _need(isinstance(p.get("apiKeyEnv"), str) and p["apiKeyEnv"].strip(), f"PROVIDER_APIKEYENV_REQUIRED:{name}")

    federations = cfg.get("federations")
    _need(isinstance(federations, dict) and federations, "FEDERATIONS_REQUIRED")
    for fid, fed in federations.items():
        _need(isinstance(fid, str) and fid and isinstance(fed, dict), "FEDERATION_INVALID")
        _need(fed.get("maxDataClass") in DATA_CLASSES, f"FEDERATION_CLASS_INVALID:{fid}")
        _need(isinstance(fed.get("rpm"), int) and not isinstance(fed.get("rpm"), bool) and fed["rpm"] > 0, f"FEDERATION_RPM_INVALID:{fid}")
        mc = fed.get("maxConcurrent")
        _need(isinstance(mc, int) and not isinstance(mc, bool) and mc > 0, f"FEDERATION_CONCURRENCY_INVALID:{fid}")
        tm = fed.get("timeoutMs", 120000)
        _need(isinstance(tm, int) and not isinstance(tm, bool) and 50 <= tm <= 600000, f"FEDERATION_TIMEOUT_INVALID:{fid}")
        chain = fed.get("chain")
        _need(isinstance(chain, list) and chain, f"FEDERATION_CHAIN_REQUIRED:{fid}")
        for link in chain:
            _need(isinstance(link, dict), f"CHAIN_LINK_INVALID:{fid}")
            _need(link.get("provider") in providers, f"CHAIN_PROVIDER_UNKNOWN:{fid}:{link.get('provider')}")
            model = link.get("model")
            _need(isinstance(model, str) and model.strip() and "<" not in model and ">" not in model, f"CHAIN_MODEL_INVALID:{fid}")
            if "priority" in link:
                _need(isinstance(link["priority"], int) and not isinstance(link["priority"], bool), f"CHAIN_PRIORITY_INVALID:{fid}")
            if "weight" in link:
                _need(isinstance(link["weight"], (int, float)) and not isinstance(link["weight"], bool) and link["weight"] > 0,
                      f"CHAIN_WEIGHT_INVALID:{fid}")

    control = cfg.get("control", {})
    _need(isinstance(control, dict), "CONTROL_INVALID")
    issuers = control.get("trustedIssuers", [])
    _need(isinstance(issuers, list), "CONTROL_ISSUERS_INVALID")
    for item in issuers:
        _need(isinstance(item, dict) and all(isinstance(item.get(k), str) and item[k].strip() for k in ("iss", "kid", "jwk")),
              "CONTROL_ISSUER_INVALID")
    tenants = control.get("tenants", ["tamv"])
    _need(isinstance(tenants, list) and tenants and all(isinstance(t, str) and t for t in tenants), "CONTROL_TENANTS_INVALID")
    for key in ("audience", "runtimeAudience", "bootstrapAdmin"):
        if key in control:
            _need(isinstance(control[key], str) and control[key].strip(), f"CONTROL_FIELD_INVALID:{key}")
    _need(control.get("audience") != control.get("runtimeAudience") or "runtimeAudience" not in control, "CONTROL_AUDIENCE_COLLISION")
    return cfg


def load_ed25519_public(value):
    """Acepta JWK OKP Ed25519 (dict o JSON), PEM o clave publica cruda base64url (32 bytes)."""
    if isinstance(value, Ed25519PublicKey):
        return value
    if isinstance(value, dict):
        _need(value.get("kty") == "OKP" and value.get("crv") == "Ed25519" and isinstance(value.get("x"), str), "JWK_INVALID")
        x = value["x"]
        try:
            import base64
            raw = base64.urlsafe_b64decode(x + "=" * (-len(x) % 4))
        except Exception:
            raise ConfigError("JWK_INVALID")
        _need(len(raw) == 32, "JWK_INVALID")
        return Ed25519PublicKey.from_public_bytes(raw)
    _need(isinstance(value, str) and value.strip(), "JWK_INVALID")
    text = value.strip()
    if text.startswith("{"):
        try:
            return load_ed25519_public(json.loads(text))
        except ConfigError:
            raise
        except Exception:
            raise ConfigError("JWK_INVALID")
    if text.startswith("-----BEGIN"):
        try:
            pub = serialization.load_pem_public_key(text.encode())
        except Exception:
            raise ConfigError("JWK_INVALID")
        _need(isinstance(pub, Ed25519PublicKey), "JWK_INVALID")
        return pub
    try:
        import base64
        raw = base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))
    except Exception:
        raise ConfigError("JWK_INVALID")
    _need(len(raw) == 32, "JWK_INVALID")
    return Ed25519PublicKey.from_public_bytes(raw)


def _provider_url(base_url, path):
    base = base_url.rstrip("/")
    return base + path


def make_provider_fn(provider, model, timeout_ms=120000, opener=None):
    """Devuelve fn(body, headers) -> dict estilo OpenAI. Solo el vault aporta credenciales."""
    ptype = provider["type"]
    base = provider["baseUrl"]
    no_auth = bool(provider.get("noAuth"))
    timeout = max(0.05, min(float(timeout_ms) / 1000.0, 120.0))
    open_fn = opener or urllib.request.urlopen

    def fn(body, headers=None):
        headers = headers or {}
        if body.get("stream"):
            raise GatewayError(400, "STREAM_UNSUPPORTED")
        cap = headers.get("authorization", "")
        api_key = cap[7:] if cap.startswith("Bearer ") else ""
        if not no_auth and not api_key:
            raise RuntimeError("provider_credential_missing")
        req_headers = {"Content-Type": "application/json", "Accept": "application/json"}
        if ptype == "openai":
            url = _provider_url(base, "/chat/completions" if base.rstrip("/").endswith("/v1") else "/v1/chat/completions")
            upstream = {k: v for k, v in body.items() if k != "stream"}
            upstream["model"] = model
            if not no_auth:
                req_headers["Authorization"] = "Bearer " + api_key
        else:  # anthropic
            url = _provider_url(base, "/messages" if base.rstrip("/").endswith("/v1") else "/v1/messages")
            msgs = body.get("messages") or []
            system_parts = [str(m.get("content", "")) for m in msgs if isinstance(m, dict) and m.get("role") == "system"]
            chat_msgs = [{"role": m.get("role"), "content": m.get("content", "")} for m in msgs
                         if isinstance(m, dict) and m.get("role") in ("user", "assistant")]
            upstream = {"model": model, "messages": chat_msgs,
                        "max_tokens": max(1, min(int(body.get("max_tokens", 256) or 256), 8192))}
            if system_parts:
                upstream["system"] = "\n".join(system_parts)
            for src, dst in (("temperature", "temperature"), ("top_p", "top_p")):
                if src in body and isinstance(body[src], (int, float)) and not isinstance(body[src], bool):
                    upstream[dst] = body[src]
            if isinstance(body.get("stop"), (list, str)):
                upstream["stop_sequences"] = body["stop"] if isinstance(body["stop"], list) else [body["stop"]]
            req_headers["x-api-key"] = api_key
            req_headers["anthropic-version"] = "2023-06-01"

        data = json.dumps(upstream).encode("utf-8")
        req = urllib.request.Request(url, data=data, headers=req_headers, method="POST")
        try:
            with open_fn(req, timeout=timeout) as resp:
                raw = resp.read(2 * 1024 * 1024)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                raise ModelNotFound(model)
            raise RuntimeError(f"upstream_http_{e.code}")
        except GatewayError:
            raise
        except Exception as e:
            raise RuntimeError("upstream_" + type(e).__name__)
        try:
            parsed = json.loads(raw)
        except Exception:
            raise RuntimeError("upstream_invalid_json")
        if not isinstance(parsed, dict):
            raise RuntimeError("upstream_invalid_json")
        if ptype == "openai":
            choices = parsed.get("choices")
            if not isinstance(choices, list) or not choices:
                raise RuntimeError("upstream_empty_choices")
            usage = parsed.get("usage") if isinstance(parsed.get("usage"), dict) else {}
            return {"choices": choices, "usage": usage}
        blocks = parsed.get("content") if isinstance(parsed.get("content"), list) else []
        text = "".join(str(b.get("text", "")) for b in blocks if isinstance(b, dict) and b.get("type") == "text")
        usage_in = parsed.get("usage") if isinstance(parsed.get("usage"), dict) else {}
        inp = int(usage_in.get("input_tokens", 0) or 0)
        out = int(usage_in.get("output_tokens", 0) or 0)
        return {
            "choices": [{"index": 0, "message": {"role": "assistant", "content": text},
                         "finish_reason": parsed.get("stop_reason", "stop")}],
            "usage": {"prompt_tokens": inp, "completion_tokens": out, "total_tokens": inp + out},
        }

    return fn


def build_runtime(cfg, env=None, clock=None, opener=None):
    """Construye TGW1 desde config. Devuelve dict con gw, kind, linter findings y metadatos seguros."""
    env = dict(os.environ if env is None else env)
    validate_config(cfg, env)
    clock = clock or time.time
    ctrl = cfg.get("control", {})
    control_aud = ctrl.get("audience", "tamv-gateway-control")
    runtime_aud = ctrl.get("runtimeAudience", "tamv-gateway-runtime")
    _need(control_aud != runtime_aud, "CONTROL_AUDIENCE_COLLISION")
    tenants = ctrl.get("tenants", ["tamv"])

    trusted = {}
    for item in ctrl.get("trustedIssuers", []):
        pub = load_ed25519_public(item["jwk"])
        trusted[item["kid"]] = (item["iss"], pub)
    rv = Verifier(trusted, runtime_aud, tenants)
    cv = Verifier(trusted, control_aud, tenants)

    roles = RoleStore(ctrl.get("bootstrapAdmin", "admin:root"))
    pepper = env.get("TAMV_GATEWAY_PEPPER")
    keys = ApiKeys(pepper.encode("utf-8") if pepper else secrets.token_bytes(32))
    gov_secret = env.get("TAMV_GATEWAY_GOVERNANCE_SECRET")
    store = PolicyStore(gov_secret.encode("utf-8") if gov_secret else secrets.token_bytes(32), clock)
    engine = Engine(store, clock)

    vault = {}
    cred_names = {}
    for name, provider in cfg["providers"].items():
        cred = "V_" + "".join(ch if ch.isalnum() else "_" for ch in name.upper())
        cred_names[name] = cred
        if provider.get("noAuth"):
            vault[cred] = ""
        else:
            secret = env.get(provider["apiKeyEnv"], "")
            _need(bool(secret.strip()), f"MISSING_PROVIDER_SECRET:{name}")
            vault[cred] = secret.strip()

    # Politicas de bootstrap: clasificacion de egreso + rate limit por federacion (two-person distintos).
    for fid, fed in cfg["federations"].items():
        store.publish({
            "id": f"cfg-{fid}-classification", "scope_type": "federation", "scope_id": fid, "kind": "classification",
            "params": {"allow": {k: list(v) for k, v in ALLOW_BY_CLASS.items()}},
        }, "bootstrap-config", "bootstrap-lint")
        if cfg.get("failClosedLimits", True):
            store.publish({
                "id": f"cfg-{fid}-rate", "scope_type": "federation", "scope_id": fid, "kind": "rate",
                "params": {"limit": fed["rpm"], "period": "minute", "counter_key": "Identity"},
            }, "bootstrap-config", "bootstrap-lint")

    seed = cfg.get("rngSeed")
    rng = random.Random(seed) if seed is not None else random.Random()
    fclass = {fid: fed["maxDataClass"] for fid, fed in cfg["federations"].items()}
    prices = cfg.get("prices") if isinstance(cfg.get("prices"), dict) else {"chat": 0.0}
    gw = TGW1(clock, rng, rv, cv, roles, keys, store, engine, vault, fclass, prices)

    for fid, fed in cfg["federations"].items():
        chain = fed["chain"]
        backends = []
        for idx, link in enumerate(chain):
            pname = link["provider"]
            provider = cfg["providers"][pname]
            fn = make_provider_fn(provider, link["model"], fed.get("timeoutMs", 120000), opener)
            backends.append({
                "pm": f"{pname}/{link['model']}", "tier": provider["tier"], "cred": cred_names[pname],
                "priority": link.get("priority", 1), "weight": link.get("weight", 1), "fn": fn,
            })
        gw.add_alias(fid, "chat", backends)
        # Permitir tambien invocar por nombre exacto de modelo (mismo pool, misma clasificacion).
        for idx, link in enumerate(chain):
            gw.add_alias(fid, link["model"], [backends[idx]])

    return {
        "kind": "tgw1",
        "version": VERSION,
        "gw": gw,
        "config": cfg,
        "providers": sorted(cfg["providers"].keys()),
        "federations": sorted(cfg["federations"].keys()),
        "trustedIssuerKids": sorted(trusted.keys()),
        "policies": len(store.history),
    }


def make_ready_check(gw):
    def check():
        issues = []
        try:
            if not gw.store.verify():
                issues.append("policy_store_integrity")
        except Exception:
            issues.append("policy_store_error")
        try:
            if not gw.audit.verify():
                issues.append("audit_chain_integrity")
        except Exception:
            issues.append("audit_chain_error")
        if not gw.aliases:
            issues.append("no_aliases")
        api_keys = len(getattr(getattr(gw, "keys", None), "k", {}) or {})
        return (not issues), {"issues": issues, "aliases": len(gw.aliases), "api_keys": api_keys}
    return check


ADVISORY_CODES = {"SINGLE_ANTHROPIC_NO_NATIVE_FAILOVER"}


def lint(cfg, retired=()):
    """Valida + lint. Devuelve hallazgos bloqueantes [codigo, objetivo] (vacia = OK)."""
    return lint_report(cfg, retired)["findings"]


def lint_report(cfg, retired=()):
    """Informe de lint: {"ok", "findings" (bloqueantes), "advisories"}."""
    try:
        validate_config(cfg)
    except ConfigError as e:
        msg = str(e)
        code, _, target = msg.partition(":")
        return {"ok": False, "findings": [[code, target or "-"]], "advisories": []}
    provider_tiers = {name: p["tier"] for name, p in cfg["providers"].items()}
    lane_max_class = {fid: fed["maxDataClass"] for fid, fed in cfg["federations"].items()}
    findings = [list(f) for f in lint_config(cfg, provider_tiers, lane_max_class, retired)]
    for name, p in cfg["providers"].items():
        if p["baseUrl"].startswith("http://") and not any(h in p["baseUrl"] for h in ("127.0.0.1", "localhost", "[::1]")):
            findings.append(["REMOTE_PROVIDER_REQUIRES_HTTPS", name])
        if not p.get("rpm") and not p.get("noAuth"):
            findings.append(["NO_PROVIDER_RPM_LIMIT", name])
    for fid, fed in cfg["federations"].items():
        if not cfg.get("failClosedLimits", True):
            findings.append(["FAIL_CLOSED_LIMITS_DISABLED", fid])
        for link in fed["chain"]:
            if link["provider"] not in provider_tiers:
                findings.append(["PROVIDER_UNDECLARED", f"{fid}:{link['provider']}"])
    advisories = [f for f in findings if f[0] in ADVISORY_CODES]
    blocking = [f for f in findings if f[0] not in ADVISORY_CODES]
    return {"ok": not blocking, "findings": blocking, "advisories": advisories}


def load_config(path):
    try:
        with open(path, "r", encoding="utf-8") as fh:
            cfg = json.load(fh)
    except FileNotFoundError:
        raise ConfigError("CONFIG_NOT_FOUND")
    except json.JSONDecodeError:
        raise ConfigError("CONFIG_INVALID_JSON")
    except OSError:
        raise ConfigError("CONFIG_UNREADABLE")
    return cfg


def create_server_from_config(cfg, env=None, clock=None, opener=None):
    runtime = build_runtime(cfg, env=env, clock=clock, opener=opener)
    listen = cfg.get("listen", {})
    server = make_server(
        runtime["gw"],
        host=listen.get("host", "127.0.0.1"),
        port=listen.get("port", 8787),
        allowed_hosts=cfg["allowedHosts"],
        allowed_origins=cfg.get("allowedOrigins", []),
        max_body=int(cfg.get("maxBodyBytes", MAX_BODY)),
        max_concurrent=int(cfg.get("maxConcurrentRequests", DEFAULT_MAX_CONCURRENT)),
        ready_check=make_ready_check(runtime["gw"]),
        metrics_token=(os.environ if env is None else env).get("TAMV_GATEWAY_METRICS_TOKEN") or None,
    )
    return server, runtime


def _log(event, **fields):
    line = {"ts": int(time.time()), "service": "tamv-gateway", "version": VERSION, "event": event}
    line.update(fields)
    sys.stderr.write(json.dumps(line, ensure_ascii=False) + "\n")
    sys.stderr.flush()


def main(argv=None):
    parser = argparse.ArgumentParser(prog="tamv_gateway_server", description="TAMV Gateway nativo (TGW v1.0)")
    parser.add_argument("--config", default=os.environ.get("TAMV_CONFIG", ""), help="ruta al JSON de configuracion")
    parser.add_argument("--host", default=None, help="sobrescribe listen.host")
    parser.add_argument("--port", type=int, default=None, help="sobrescribe listen.port")
    parser.add_argument("--lint", action="store_true", help="valida y lint-ea la configuracion; no arranca")
    parser.add_argument("--version", action="store_true", help="muestra version")
    args = parser.parse_args(argv)
    if args.version:
        print(VERSION)
        return 0
    if not args.config:
        _log("config_missing")
        return 2
    try:
        cfg = load_config(args.config)
    except ConfigError as e:
        _log("config_error", code=str(e))
        return 2

    if args.lint:
        report = lint_report(cfg)
        print(json.dumps(report, ensure_ascii=False))
        return 0 if report["ok"] else 1

    try:
        validate_config(cfg)
        if args.host:
            cfg.setdefault("listen", {})["host"] = args.host
        if args.port:
            cfg.setdefault("listen", {})["port"] = args.port
        report = lint_report(cfg)
        if not report["ok"]:
            _log("lint_failed", findings=report["findings"])
            return 2
        server, runtime = create_server_from_config(cfg)
    except ConfigError as e:
        _log("config_error", code=str(e))
        return 2
    except OSError as e:
        _log("listen_failed", code=type(e).__name__)
        return 2

    def _stop(signum, frame):
        threading.Thread(target=server.shutdown, daemon=True).start()

    for sig in (signal.SIGTERM, signal.SIGINT):
        try:
            signal.signal(sig, _stop)
        except Exception:
            pass

    host, port = server.server_address[0], server.server_address[1]
    _log("listening", host=host, port=port, kind=runtime["kind"], providers=runtime["providers"],
         federations=runtime["federations"], policies=runtime["policies"])
    try:
        server.serve_forever(poll_interval=0.2)
    finally:
        server.server_close()
        _log("stopped")
    return 0


if __name__ == "__main__":
    sys.exit(main())
