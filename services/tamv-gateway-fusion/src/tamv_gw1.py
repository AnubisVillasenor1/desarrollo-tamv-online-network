
"""tamv_gw1.py - TAMV Gateway v1.0 (referencia): tres planos (control / ejecucion / backend), RBAC, politicas aditivas,
clasificacion de datos en el egreso, auditoria encadenada. Deny-by-default, fail-closed."""
import base64, hashlib, hmac, json, secrets
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.exceptions import InvalidSignature
from tamv_gateway import GatewayError, AuditLog, sha, jcs, INJECT
from tamv_policy import CLASS_RANK

RUNTIME_AUD, CONTROL_AUD = "tamv-gateway-runtime", "tamv-gateway-control"
def b64u(b): return base64.urlsafe_b64encode(b).decode().rstrip("=")
def unb64u(s): return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))

# ---------- Tokens (EdDSA fijado; sin 'none' ni confusion de algoritmo) ----------
class Issuer:
    def __init__(self, iss, kid): self.iss, self.kid, self.priv = iss, kid, Ed25519PrivateKey.generate()
    def pub(self): return self.priv.public_key()
    def issue(self, sub, aud, ttl, now, scp=None, tid="tamv", idtyp="user", kid=None):
        h = {"alg": "EdDSA", "kid": kid or self.kid, "typ": "JWT"}
        p = {"iss": self.iss, "sub": sub, "aud": aud, "iat": now, "nbf": now, "exp": now + ttl, "tid": tid, "scp": scp, "idtyp": idtyp}
        si = b64u(jcs(h)) + "." + b64u(jcs(p))
        return si + "." + b64u(self.priv.sign(si.encode()))

class Verifier:
    def __init__(self, trusted, audience, tenants, leeway=30): self.trusted, self.aud, self.tenants, self.leeway = trusted, audience, set(tenants), leeway
    def verify(self, token, now):
        def bad(r): e = GatewayError(401, "UNAUTHENTICATED"); e.reason = r; return e
        try:
            h64, p64, s64 = token.split("."); h, p = json.loads(unb64u(h64)), json.loads(unb64u(p64))
        except Exception: raise bad("MALFORMED")
        if h.get("alg") != "EdDSA": raise bad("ALG_NOT_ALLOWED")
        t = self.trusted.get(h.get("kid"))
        if not t: raise bad("UNKNOWN_KID")
        iss, pub = t
        try: pub.verify(unb64u(s64), (h64 + "." + p64).encode())
        except (InvalidSignature, Exception): raise bad("BAD_SIGNATURE")
        if p.get("iss") != iss: raise bad("ISS")
        if p.get("aud") != self.aud: raise bad("AUD")
        if p.get("tid") not in self.tenants: raise bad("TENANT")
        if now > p["exp"] + self.leeway or now < p["nbf"] - self.leeway: raise bad("TIME")
        return p

# ---------- RBAC con alcance (plano de control y de ejecucion separados por permisos) ----------
MGMT_ROLES = {"developer": {"config:read"}, "contributor": {"config:read", "config:write", "policy:propose"},
              "policy_approver": {"policy:approve"}, "key_admin": {"keys:read", "keys:write", "keys:delete"},
              "rbac_admin": {"roles:assign"}, "auditor": {"audit:read"}}
RUNTIME_ROLES = {"models_user": {"models:invoke"}, "tools_user": {"tools:invoke"}, "user": {"models:invoke", "tools:invoke"}}
ALL_ROLES = {**MGMT_ROLES, **RUNTIME_ROLES}

class RoleStore:
    def __init__(self, bootstrap_admin):
        self.history, self.active = [], set(); self._add(bootstrap_admin, "rbac_admin", ("gw",), "bootstrap")
    def _add(self, p, role, scope, by): self.active.add((p, role, tuple(scope))); self.history.append(("assign", p, role, tuple(scope), by))
    def permits(self, principal, perm, scope):
        scope = tuple(scope)
        return any(p == principal and perm in ALL_ROLES[r] and scope[:len(s)] == s for p, r, s in self.active)
    def assign(self, by, principal, role, scope):
        if role not in ALL_ROLES: raise GatewayError(400, "UNKNOWN_ROLE")
        if by == principal: raise GatewayError(403, "SELF_ASSIGN_FORBIDDEN")
        if not self.permits(by, "roles:assign", scope): raise GatewayError(403, "FORBIDDEN")
        self._add(principal, role, scope, by)
    def revoke(self, by, principal, role, scope):
        if not self.permits(by, "roles:assign", scope): raise GatewayError(403, "FORBIDDEN")
        self.active.discard((principal, role, tuple(scope))); self.history.append(("revoke", principal, role, tuple(scope), by))

# ---------- Llaves de API: doble secreto, nunca recuperables ----------
class ApiKeys:
    def __init__(self, pepper): self.pepper, self.k = pepper, {}
    def _d(self, s): return hmac.new(self.pepper, s.encode(), "sha256").hexdigest()
    def create(self, name, now, ttl=None):
        sec = secrets.token_urlsafe(32); self.k[name] = {"primary": self._d(sec), "secondary": None, "state": "active", "exp": None if ttl is None else now + ttl}
        return f"tamvgw.{name}.{sec}"
    def regenerate(self, name, which):
        sec = secrets.token_urlsafe(32); self.k[name][which] = self._d(sec); return f"tamvgw.{name}.{sec}"
    def revoke(self, name): self.k[name]["state"] = "revoked"
    def authenticate(self, token, now):
        parts = token.split(".", 2); rec = self.k.get(parts[1]) if len(parts) == 3 and parts[0] == "tamvgw" else None
        if rec is None: raise GatewayError(401, "UNAUTHENTICATED")
        d = self._d(parts[2]); ok = any(x and hmac.compare_digest(d, x) for x in (rec["primary"], rec["secondary"]))
        if not ok or rec["state"] != "active" or (rec["exp"] is not None and now > rec["exp"]): raise GatewayError(401, "UNAUTHENTICATED")
        return "key:" + parts[1]
    def list_meta(self): return [{"name": n, "state": r["state"], "has_secondary": r["secondary"] is not None} for n, r in self.k.items()]

# ---------- Plano de backend: credenciales solo en la boveda del gateway ----------
BODY_ALLOW = {"model", "messages", "max_tokens", "temperature", "top_p", "stop", "stream"}
class ModelNotFound(Exception): pass

def guard_origin(headers, allowed_origins, allowed_hosts):
    """MCP/HTTP: Origin presente e invalido -> 403; Host fuera de la lista -> 403."""
    if headers.get("host") not in allowed_hosts: return 403
    o = headers.get("origin")
    if o is not None and o not in allowed_origins: return 403
    return 200
DEFAULT_BIND = "127.0.0.1"

class TGW1:
    def __init__(self, clock, rng, runtime_v, control_v, roles, keys, store, engine, vault, federation_class, alias_price=None):
        self.clock, self.rng, self.rv, self.cv, self.roles, self.keys = clock, rng, runtime_v, control_v, roles, keys
        self.store, self.engine, self.vault, self.fclass = store, engine, vault, federation_class
        self.aliases, self.audit, self.diag, self.alerts = {}, AuditLog(), {}, []
        self.breaker, self.price = {}, alias_price or {}
    def add_alias(self, ws, name, backends): self.aliases[(ws, name)] = backends
    # --- identidad ---
    def _runtime(self, auth, now):
        if not auth or not auth.startswith("Bearer "): raise GatewayError(401, "UNAUTHENTICATED")
        tok = auth[7:]
        if tok.startswith("tamvgw."): return self.keys.authenticate(tok, now)
        p = self.rv.verify(tok, now)
        if p.get("idtyp") == "user" and "Gateway.Data" not in (p.get("scp") or ""): raise GatewayError(403, "INSUFFICIENT_SCOPE")  # consentimiento != autorizacion
        return p["sub"]
    def _control(self, auth, now):
        if not auth or not auth.startswith("Bearer ") or auth[7:].startswith("tamvgw."): raise GatewayError(401, "UNAUTHENTICATED")   # una llave de ejecucion no administra
        return self.cv.verify(auth[7:], now)["sub"]
    # --- plano de control ---
    def assign_role(self, auth, principal, role, scope): self.roles.assign(self._control(auth, self.clock()), principal, role, scope)
    def create_key(self, auth, name):
        who = self._control(auth, self.clock())
        if not self.roles.permits(who, "keys:write", ("gw",)): raise GatewayError(403, "FORBIDDEN")
        return self.keys.create(name, self.clock())
    def list_keys(self, auth):
        who = self._control(auth, self.clock())
        if not self.roles.permits(who, "keys:read", ("gw",)): raise GatewayError(403, "FORBIDDEN")
        return self.keys.list_meta()
    def regenerate_key(self, auth, name, which):
        who = self._control(auth, self.clock())
        if not self.roles.permits(who, "keys:write", ("gw",)): raise GatewayError(403, "FORBIDDEN")
        return self.keys.regenerate(name, which)
    def publish_policy(self, auth_proposer, auth_approver, policy):
        a, b = self._control(auth_proposer, self.clock()), self._control(auth_approver, self.clock())
        scope = ("gw",)
        if not self.roles.permits(a, "policy:propose", scope) or not self.roles.permits(b, "policy:approve", scope): raise GatewayError(403, "FORBIDDEN")
        try: self.store.publish(policy, a, b)
        except PermissionError: raise GatewayError(403, "SELF_APPROVAL_FORBIDDEN")
    def diagnostics(self, auth, rid):
        who = self._control(auth, self.clock())
        if not self.roles.permits(who, "audit:read", ("gw",)): raise GatewayError(403, "FORBIDDEN")
        return self.diag.get(rid)
    # --- plano de ejecucion ---
    def _log(self, now, who, ws, act, target, code, req, tok=0, **x):
        e = self.audit.add(ts=int(now), who=sha(who.encode())[:8] if who else "anon", ws=ws, act=act, target=target, decision=code, req=req, tok=tok, **x)
        return e["seq"]
    def chat(self, auth, ws, body, headers=None):
        headers = headers or {}; now = self.clock(); who = None; rdigest = sha(jcs(body)); tried = []
        try:
            who = self._runtime(auth, now); alias = body.get("model")
            if (ws, alias) not in self.aliases or not self.roles.permits(who, "models:invoke", ("gw", ws, "alias", alias)): raise GatewayError(403, "FORBIDDEN")
            text = " ".join(str(m.get("content", "")) for m in body.get("messages", []))
            if any(p in text.lower() for p in INJECT): raise GatewayError(400, "CONTENT_BLOCKED")
            base = self.fclass.get(ws)
            if base is None: raise GatewayError(403, "FEDERATION_CLASS_UNDECLARED")
            req_c = headers.get("x-tamv-data-class", base)
            if req_c not in CLASS_RANK: raise GatewayError(400, "INVALID_DATA_CLASS")
            dc = max(base, req_c, key=lambda c: CLASS_RANK[c])                         # el cliente solo puede subir la clasificacion
            est = max(1, len(text) // 4) + int(body.get("max_tokens", 256)); cost = est / 1000 * self.price.get(alias, 0.0)
            base_ctx = dict(gateway="gw", federation=ws, alias=alias, identity=who, ip=headers.get("x-forwarded-for"), data_class=dc)
            elig = []
            for b in self.aliases[(ws, alias)]:
                d, _ = self.engine.pre(dict(base_ctx, provider_model=b["pm"], pm_tier=b["tier"]), kinds={"classification"})
                if d.result == "allow": elig.append(b)
                else: tried.append({"pm": b["pm"], "skipped": d.code})
            if not elig: raise GatewayError(403, "DATA_CLASS_NO_ELIGIBLE_BACKEND")
            d, reserve = self.engine.pre(base_ctx, est, cost, kinds={"rate", "tokens", "cost", "pdp"})
            if d.result == "deny": raise GatewayError(429 if d.code in ("RATE_LIMITED", "TOKEN_LIMIT", "COST_LIMIT") else 403, d.code, d.policy_id)
            up_body = {k: v for k, v in body.items() if k in BODY_ALLOW}
            for b in sorted(elig, key=lambda b: (b.get("priority", 1), -self.rng.random() ** (1.0 / max(b.get("weight", 1), 1e-9)))):
                br = self.breaker.setdefault(b["pm"], {"fails": 0, "open_until": 0})
                if br["open_until"] > now: tried.append({"pm": b["pm"], "skipped": "BREAKER_OPEN"}); continue
                try:
                    out = b["fn"](up_body, {"authorization": "Bearer " + self.vault[b["cred"]]})     # nunca se reenvia nada del cliente
                    br["fails"] = 0; used = out.get("usage", {}).get("total_tokens", est)
                    self.engine.reconcile(reserve, used, used / 1000 * self.price.get(alias, 0.0))
                    seq = self._log(now, who, ws, "chat", alias, "allow", rdigest, used, backend=b["pm"], tier=b["tier"], dc=dc)
                    self.diag[seq] = {"tried": tried + [{"pm": b["pm"], "ok": True}]}
                    return {"model": alias, **{k: v for k, v in out.items() if k != "usage"}, "usage": out.get("usage")}
                except ModelNotFound:
                    br["open_until"] = now + 600; self.alerts.append(("MODEL_NOT_FOUND", b["pm"])); tried.append({"pm": b["pm"], "error": "model_not_found"})
                except Exception as e:
                    br["fails"] += 1; tried.append({"pm": b["pm"], "error": type(e).__name__})
                    if br["fails"] >= 3: br["open_until"] = now + 30
            self.engine.reconcile(reserve, 0, 0)
            raise GatewayError(503, "UPSTREAM_UNAVAILABLE")
        except GatewayError as e:
            seq = self._log(now, who, ws, "chat", str(body.get("model")), e.code, rdigest); self.diag[seq] = {"tried": tried}
            e.request_id = seq; raise
    def call_tool(self, auth, ws, tool, args, tools, approval_ok=None):
        now = self.clock(); who = None
        try:
            who = self._runtime(auth, now)
            if tool not in tools or not self.roles.permits(who, "tools:invoke", ("gw", ws, "tool", tool)): raise GatewayError(403, "FORBIDDEN")
            d, _ = self.engine.pre(dict(gateway="gw", federation=ws, tool=tool, identity=who), kinds={"rate", "pdp"})
            if d.result == "deny": raise GatewayError(403, d.code, d.policy_id)
            out = tools[tool](args); dd, out2 = self.engine.post(dict(gateway="gw", federation=ws, tool=tool), out)
            if dd.result == "deny": self._log(now, who, ws, "tool", tool, dd.code, sha(jcs(args)), executed=True); raise GatewayError(403, "RESULT_WITHHELD")
            self._log(now, who, ws, "tool", tool, "allow", sha(jcs(args))); return out2
        except GatewayError as e:
            if e.code != "RESULT_WITHHELD": self._log(now, who, ws, "tool", tool, e.code, sha(jcs(args)))
            raise
