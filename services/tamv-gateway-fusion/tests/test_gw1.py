
import json, random, pytest
from tamv_gw1 import *
from tamv_policy import PolicyStore, Engine
from tamv_gateway import GatewayError

class Clk:
    t = 1_800_000_000.0
    def __call__(s): return Clk.t
CLASSIF = {"allow": {"restricted": ["local"], "personal": ["local", "paid_zdr"], "internal": ["local", "paid_zdr", "paid"], "public": ["local", "paid_zdr", "paid", "free"]}}

def mk(fclass=None):
    Clk.t = 1_800_000_000.0; clk = Clk()
    idp = Issuer("tamv-idp", "k1")
    trusted = {"k1": ("tamv-idp", idp.pub())}
    rv, cv = Verifier(trusted, RUNTIME_AUD, ["tamv"]), Verifier(trusted, CONTROL_AUD, ["tamv"])
    roles = RoleStore("admin:root"); keys = ApiKeys(b"p" * 32); store = PolicyStore(b"g" * 32, clk); eng = Engine(store, clk)
    hits = {"local": 0, "free": 0, "paid": 0}; seen = {}
    def be(name, fail=None):
        def f(body, headers):
            hits[name] += 1; seen[name] = (dict(body), dict(headers))
            if fail: raise fail
            return {"choices": [{"message": {"content": "ok-" + name}}], "usage": {"total_tokens": 20}}
        return f
    gw = TGW1(clk, random.Random(1), rv, cv, roles, keys, store, eng, {"V_LOCAL": "", "V_FREE": "sk-free-SECRET", "V_PAID": "sk-paid-SECRET"},
              fclass if fclass is not None else {"F4": "internal", "F1": "restricted", "F7": "public"}, {"chat": 0.01})
    gw.add_alias("F4", "chat", [{"pm": "local/m", "tier": "local", "cred": "V_LOCAL", "priority": 2, "fn": be("local")},
                                {"pm": "gemini/free", "tier": "free", "cred": "V_FREE", "priority": 1, "fn": be("free")},
                                {"pm": "anthropic/p", "tier": "paid", "cred": "V_PAID", "priority": 1, "fn": be("paid")}])
    gw.add_alias("F1", "chat", [{"pm": "gemini/free", "tier": "free", "cred": "V_FREE", "priority": 1, "fn": be("free")},
                                {"pm": "local/m", "tier": "local", "cred": "V_LOCAL", "priority": 2, "fn": be("local")}])
    gw.add_alias("F7", "chat", [{"pm": "gemini/free", "tier": "free", "cred": "V_FREE", "priority": 1, "fn": be("free")}])
    store.publish(dict(id="egress", scope_type="provider_model", scope_id="*", kind="classification", params=CLASSIF), "seed", "seed2")
    T = lambda sub, aud=RUNTIME_AUD, **k: "Bearer " + idp.issue(sub, aud, 600, clk(), **k)
    return dict(gw=gw, idp=idp, clk=clk, hits=hits, seen=seen, roles=roles, keys=keys, T=T, store=store, eng=eng, rv=rv)
REQ = {"model": "chat", "messages": [{"role": "user", "content": "hola"}], "max_tokens": 50}
def code(f):
    try: f(); return None
    except GatewayError as e: return e.code
def grant(S, who, role, scope, by="admin:root"): S["roles"].assign(by, who, role, scope)

def test_mgmt_roles_do_not_invoke_and_runtime_roles_do_not_manage():
    S = mk(); grant(S, "user:ana", "contributor", ("gw",)); grant(S, "user:bo", "user", ("gw",))
    assert not S["roles"].permits("user:ana", "models:invoke", ("gw", "F4", "alias", "chat"))
    assert not S["roles"].permits("user:bo", "config:write", ("gw",))
    assert code(lambda: S["gw"].chat(S["T"]("user:ana", scp="Gateway.Data"), "F4", REQ)) == "FORBIDDEN"

def test_key_without_roles_is_denied_then_scoped_role_works_only_where_granted():
    S = mk(); gw = S["gw"]; adm = S["T"]("admin:root", CONTROL_AUD)
    grant(S, "admin:root", "key_admin", ("gw",), by="admin:root") if False else None
    S["roles"]._add("admin:root", "key_admin", ("gw",), "t")
    tok = "Bearer " + gw.create_key(adm, "app1")
    assert code(lambda: gw.chat(tok, "F4", REQ)) == "FORBIDDEN"
    grant(S, "key:app1", "models_user", ("gw", "F4", "alias", "chat"))
    assert gw.chat(tok, "F4", REQ)["model"] == "chat"
    assert code(lambda: gw.chat(tok, "F7", {**REQ})) == "FORBIDDEN"            # otra federacion

def test_api_key_cannot_use_control_plane_and_audiences_are_not_interchangeable():
    S = mk(); gw = S["gw"]; S["roles"]._add("admin:root", "key_admin", ("gw",), "t")
    key = "Bearer " + gw.create_key(S["T"]("admin:root", CONTROL_AUD), "k")
    assert code(lambda: gw.list_keys(key)) == "UNAUTHENTICATED"
    assert code(lambda: gw.list_keys(S["T"]("admin:root", RUNTIME_AUD))) == "UNAUTHENTICATED"      # token de ejecucion en control
    grant(S, "admin:root", "user", ("gw",), by="x") if False else S["roles"]._add("admin:root", "user", ("gw",), "t")
    assert code(lambda: gw.chat(S["T"]("admin:root", CONTROL_AUD, scp="Gateway.Data"), "F4", REQ)) == "UNAUTHENTICATED"   # token de control en ejecucion

@pytest.mark.parametrize("mut", ["exp", "nbf", "iss", "kid", "alg_none", "alg_hs256", "tamper", "tenant", "garbage"])
def test_token_validation_rejects(mut):
    S = mk(); idp = S["idp"]; now = S["clk"]()
    if mut == "exp": tok = idp.issue("u", RUNTIME_AUD, -100, now - 100)
    elif mut == "nbf": tok = idp.issue("u", RUNTIME_AUD, 600, now + 3600)
    elif mut == "iss": i2 = Issuer("evil", "k1"); tok = i2.issue("u", RUNTIME_AUD, 60, now)
    elif mut == "kid": tok = idp.issue("u", RUNTIME_AUD, 60, now, kid="zzz")
    elif mut == "tenant": tok = idp.issue("u", RUNTIME_AUD, 60, now, tid="otro")
    elif mut == "garbage": tok = "a.b"
    elif mut == "tamper": h, p, s = idp.issue("u", RUNTIME_AUD, 60, now).split("."); tok = h + "." + b64u(json.dumps({**json.loads(unb64u(p)), "sub": "admin"}).encode()) + "." + s
    else:
        h = {"alg": "none" if mut == "alg_none" else "HS256", "kid": "k1"}; tok = b64u(json.dumps(h).encode()) + "." + b64u(json.dumps({"iss": "tamv-idp", "aud": RUNTIME_AUD, "sub": "u", "exp": now + 60, "nbf": now, "tid": "tamv"}).encode()) + ".AAAA"
    with pytest.raises(GatewayError) as e: S["rv"].verify(tok, now)
    assert e.value.status == 401

def test_consent_is_not_authorization():
    S = mk(); gw = S["gw"]
    assert code(lambda: gw.chat(S["T"]("user:c", scp="Gateway.Data"), "F4", REQ)) == "FORBIDDEN"       # consentido, sin rol
    assert code(lambda: gw.chat(S["T"]("user:c"), "F4", REQ)) == "INSUFFICIENT_SCOPE"                  # sin consentimiento
    grant(S, "app:svc", "models_user", ("gw", "F4"))
    assert gw.chat(S["T"]("app:svc", idtyp="app"), "F4", REQ)["model"] == "chat"                       # app-only: solo rol, sin scp

def test_role_assignment_rules_and_history():
    S = mk(); R = S["roles"]; grant(S, "user:c", "contributor", ("gw",))
    assert code(lambda: R.assign("user:c", "user:z", "user", ("gw",))) == "FORBIDDEN"                    # contributor no asigna
    assert code(lambda: R.assign("admin:root", "admin:root", "auditor", ("gw",))) == "SELF_ASSIGN_FORBIDDEN"
    assert code(lambda: R.assign("admin:root", "u", "dios", ("gw",))) == "UNKNOWN_ROLE"
    n = len(R.history); R.revoke("admin:root", "user:c", "contributor", ("gw",)); assert len(R.history) == n + 1 and not R.permits("user:c", "config:read", ("gw",))

def test_scope_inheritance_down_not_sideways():
    S = mk(); grant(S, "u", "models_user", ("gw", "F4"))
    assert S["roles"].permits("u", "models:invoke", ("gw", "F4", "alias", "x")) and not S["roles"].permits("u", "models:invoke", ("gw", "F1", "alias", "x"))

def test_key_rotation_secondary_and_no_secret_retrieval():
    S = mk(); K = S["keys"]; t1 = K.create("a", S["clk"]()); t2 = K.regenerate("a", "secondary"); t3 = K.regenerate("a", "primary")
    assert code(lambda: K.authenticate(t1, 0)) == "UNAUTHENTICATED" and K.authenticate(t2, 0) == "key:a" and K.authenticate(t3, 0) == "key:a"
    assert not any(hasattr(K, n) for n in ("list_secrets", "get_secret")) and all("secret" not in json.dumps(m) for m in K.list_meta())
    assert t3.split(".", 2)[2] not in json.dumps(K.k); K.revoke("a"); assert code(lambda: K.authenticate(t3, 0)) == "UNAUTHENTICATED"

def test_backend_credentials_isolated_from_client():
    S = mk(); grant(S, "user:u", "models_user", ("gw", "F7")); gw = S["gw"]
    body = {**REQ, "api_key": "CLIENT-KEY", "user": "x", "tools": [{"a": 1}]}
    gw.chat(S["T"]("user:u", scp="Gateway.Data"), "F7", body, {"authorization": "Bearer CLIENT", "x-api-key": "CLIENT-KEY"})
    b, h = S["seen"]["free"]
    assert h == {"authorization": "Bearer sk-free-SECRET"} and set(b) <= BODY_ALLOW and "CLIENT-KEY" not in json.dumps([b, h])

def test_secrets_never_in_audit_or_errors():
    S = mk(); grant(S, "user:u", "models_user", ("gw", "F7")); gw = S["gw"]
    gw.chat(S["T"]("user:u", scp="Gateway.Data"), "F7", REQ); code(lambda: gw.chat("Bearer x", "F7", REQ))
    blob = json.dumps(gw.audit.entries) + json.dumps(gw.diag)
    assert "SECRET" not in blob and "hola" not in blob and gw.audit.verify()

def test_restricted_federation_never_reaches_free_backend_even_if_local_is_down():
    S = mk(); gw = S["gw"]; grant(S, "user:u", "models_user", ("gw", "F1")); tok = S["T"]("user:u", scp="Gateway.Data")
    r = gw.chat(tok, "F1", REQ); assert r["choices"][0]["message"]["content"] == "ok-local" and S["hits"]["free"] == 0
    gw.aliases[("F1", "chat")][1]["fn"] = lambda b, h: (_ for _ in ()).throw(RuntimeError("down"))
    assert code(lambda: gw.chat(tok, "F1", REQ)) == "UPSTREAM_UNAVAILABLE" and S["hits"]["free"] == 0   # no hay degradacion a un tercero gratuito
    gw.aliases[("F1", "chat")] = [b for b in gw.aliases[("F1", "chat")] if b["tier"] != "local"]
    assert code(lambda: gw.chat(tok, "F1", REQ)) == "DATA_CLASS_NO_ELIGIBLE_BACKEND"

def test_client_can_raise_but_not_lower_data_class():
    S = mk(); gw = S["gw"]; grant(S, "user:u", "models_user", ("gw", "F4")); tok = S["T"]("user:u", scp="Gateway.Data")
    gw.chat(tok, "F4", REQ, {"x-tamv-data-class": "public"}); assert S["hits"]["free"] == 0             # F4 es 'internal': 'public' no baja la clase
    gw.chat(tok, "F4", REQ, {"x-tamv-data-class": "restricted"}); assert S["hits"]["local"] == 1          # subir -> solo local
    assert code(lambda: gw.chat(tok, "F4", REQ, {"x-tamv-data-class": "x"})) == "INVALID_DATA_CLASS"

def test_undeclared_federation_class_fails_closed():
    S = mk(fclass={}); grant(S, "user:u", "models_user", ("gw", "F4"))
    assert code(lambda: S["gw"].chat(S["T"]("user:u", scp="Gateway.Data"), "F4", REQ)) == "FEDERATION_CLASS_UNDECLARED"

def test_limits_with_reconciliation_and_denial_codes():
    S = mk(); gw = S["gw"]; grant(S, "user:u", "models_user", ("gw", "F4")); tok = S["T"]("user:u", scp="Gateway.Data")
    for ac, ar in (("admin:root", "x"),): pass
    S["store"].publish(dict(id="t", scope_type="gateway", scope_id="*", kind="tokens", params={"limit": 200, "period": "minute", "counter_key": "Identity"}), "a", "b")
    gw.chat(tok, "F4", REQ); gw.chat(tok, "F4", REQ)       # estimado ~63, real 20: se reconcilia
    for _ in range(4): gw.chat(tok, "F4", REQ)
    e = None
    try:
        for _ in range(10): gw.chat(tok, "F4", REQ)
    except GatewayError as x: e = x
    assert e and e.code == "TOKEN_LIMIT" and e.status == 429

def test_policy_publication_two_person_control_plane():
    S = mk(); gw = S["gw"]; grant(S, "user:p", "contributor", ("gw",)); grant(S, "user:q", "policy_approver", ("gw",)); grant(S, "user:p", "policy_approver", ("gw",))
    pol = dict(id="r1", scope_type="gateway", scope_id="*", kind="rate", params={"limit": 5, "period": "minute", "counter_key": "All"})
    P, Q = S["T"]("user:p", CONTROL_AUD), S["T"]("user:q", CONTROL_AUD)
    assert code(lambda: gw.publish_policy(P, P, pol)) == "SELF_APPROVAL_FORBIDDEN"
    assert code(lambda: gw.publish_policy(Q, Q, pol)) == "FORBIDDEN"                               # Q no propone
    gw.publish_policy(P, Q, pol); assert S["store"].active["r1"]["status"] == "active" and S["store"].verify()

def test_diagnostics_only_for_control_plane_with_audit_permission_and_clients_get_no_topology():
    S = mk(); gw = S["gw"]; grant(S, "user:u", "models_user", ("gw", "F4")); grant(S, "user:aud", "auditor", ("gw",))
    for k in ("local", "free", "paid"): pass
    for b in gw.aliases[("F4", "chat")]: b["fn"] = lambda body, h: (_ for _ in ()).throw(RuntimeError("boom"))
    try: gw.chat(S["T"]("user:u", scp="Gateway.Data"), "F4", REQ)
    except GatewayError as e: err = e
    assert err.code == "UPSTREAM_UNAVAILABLE" and "pm" not in json.dumps(err.__dict__, default=str)
    d = gw.diagnostics(S["T"]("user:aud", CONTROL_AUD), err.request_id); assert d and any(t.get("error") for t in d["tried"])
    assert code(lambda: gw.diagnostics(S["T"]("user:u", CONTROL_AUD), err.request_id)) == "FORBIDDEN"

def test_retired_model_404_opens_breaker_long_and_alerts_then_falls_over():
    S = mk(); gw = S["gw"]; grant(S, "user:u", "models_user", ("gw", "F4")); tok = S["T"]("user:u", scp="Gateway.Data")
    gw.aliases[("F4", "chat")][2]["fn"] = lambda b, h: (_ for _ in ()).throw(ModelNotFound())       # 'paid' retirado
    gw.aliases[("F4", "chat")][1]["fn"] = lambda b, h: (_ for _ in ()).throw(ModelNotFound())
    r = gw.chat(tok, "F4", REQ); assert r["choices"][0]["message"]["content"] == "ok-local"
    assert ("MODEL_NOT_FOUND", "anthropic/p") in gw.alerts and gw.breaker["anthropic/p"]["open_until"] - S["clk"]() >= 600
    n = S["hits"]["local"]; gw.chat(tok, "F4", REQ); assert S["hits"]["local"] == n + 1                # no se vuelve a sondear el modelo retirado

def test_tool_invocation_needs_tool_scope_and_post_hook_withholds():
    S = mk(); gw = S["gw"]; grant(S, "user:u", "tools_user", ("gw", "F6", "tool", "read")); tok = S["T"]("user:u", scp="Gateway.Data")
    tools = {"read": lambda a: "ok", "write": lambda a: "x"}
    assert gw.call_tool(tok, "F6", "read", {}, tools) == "ok"
    assert code(lambda: gw.call_tool(tok, "F6", "write", {}, tools)) == "FORBIDDEN"
    S["eng"].pdps["scan"] = lambda c: "deny" if "SECRETO" in c["result"] else "allow"
    S["store"].publish(dict(id="po", scope_type="gateway", scope_id="*", kind="post_pdp", params={"decider": "scan"}), "a", "b")
    tools["read"] = lambda a: "contiene SECRETO"
    assert code(lambda: gw.call_tool(tok, "F6", "read", {}, tools)) == "RESULT_WITHHELD" and gw.audit.entries[-1]["executed"] is True

def test_origin_host_guard_and_safe_default_bind():
    ok = lambda h: guard_origin(h, {"https://app.tamv.mx"}, {"gw.tamv.mx"})
    assert ok({"host": "gw.tamv.mx"}) == 200 and ok({"host": "gw.tamv.mx", "origin": "https://app.tamv.mx"}) == 200
    assert ok({"host": "gw.tamv.mx", "origin": "https://evil.com"}) == 403 and ok({"host": "127.0.0.1:1", "origin": None}) == 403
    assert DEFAULT_BIND == "127.0.0.1"
