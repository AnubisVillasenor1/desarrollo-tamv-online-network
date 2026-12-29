
"""tamv_gateway.py - TAMV Gateway (TGW) v0.1: nucleo de referencia. Deny-by-default, fail-closed."""
import ast, hashlib, hmac, json, random, secrets, threading, time
from collections import defaultdict, deque

class GatewayError(Exception):
    def __init__(self, status, code, detail=""):
        super().__init__(code); self.status, self.code, self.detail = status, code, detail
    def problem(self):  # estilo RFC 9457, sin datos internos
        return {"type": "about:blank", "title": self.code, "status": self.status, "detail": self.detail}

def sha(b): return hashlib.sha256(b).hexdigest()
def jcs(o): return json.dumps(o, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()

# ---------- Autenticacion ----------
class KeyStore:
    def __init__(self, pepper: bytes): self.pepper, self.keys = pepper, {}
    def create(self, identity, workspace, aliases=(), tools=(), ttl_s=None, now=None, admin=False):
        now = now if now is not None else time.time()
        kid, secret = secrets.token_hex(6), secrets.token_urlsafe(32)
        self.keys[kid] = {"digest": hmac.new(self.pepper, secret.encode(), "sha256").hexdigest(), "identity": identity,
            "workspace": workspace, "aliases": set(aliases), "tools": set(tools), "state": "active", "admin": admin,
            "expires": None if ttl_s is None else now + ttl_s}
        return f"tamvgw_{kid}_{secret}"
    def revoke(self, token):
        kid = token.split("_", 2)[1]; self.keys[kid]["state"] = "revoked"
    def authenticate(self, header, now):
        if not header or not header.startswith("Bearer "): raise GatewayError(401, "UNAUTHENTICATED")
        parts = header[7:].split("_", 2)
        if len(parts) != 3 or parts[0] != "tamvgw": raise GatewayError(401, "UNAUTHENTICATED")
        rec = self.keys.get(parts[1])
        calc = hmac.new(self.pepper, parts[2].encode(), "sha256").hexdigest()
        if rec is None or not hmac.compare_digest(calc, rec["digest"]): raise GatewayError(401, "UNAUTHENTICATED")
        if rec["state"] != "active": raise GatewayError(401, "KEY_REVOKED")
        if rec["expires"] is not None and now > rec["expires"]: raise GatewayError(401, "KEY_EXPIRED")
        return rec

# ---------- Expresiones de politica (subconjunto seguro, tipo CEL) ----------
_OK = (ast.Expression, ast.BoolOp, ast.And, ast.Or, ast.UnaryOp, ast.Not, ast.Compare, ast.Eq, ast.NotEq, ast.Lt,
       ast.LtE, ast.Gt, ast.GtE, ast.In, ast.NotIn, ast.Name, ast.Load, ast.Constant, ast.List, ast.Tuple)
def compile_expr(src):
    if len(src) > 200: raise ValueError("EXPR_TOO_LONG")
    tree = ast.parse(src, mode="eval")
    for n in ast.walk(tree):
        if not isinstance(n, _OK): raise ValueError("EXPR_FORBIDDEN:" + type(n).__name__)
    return tree
def eval_expr(tree, ctx):
    def ev(n):
        if isinstance(n, ast.Expression): return ev(n.body)
        if isinstance(n, ast.Constant): return n.value
        if isinstance(n, ast.Name):
            if n.id not in ctx: raise ValueError("UNKNOWN_VAR:" + n.id)
            return ctx[n.id]
        if isinstance(n, (ast.List, ast.Tuple)): return [ev(e) for e in n.elts]
        if isinstance(n, ast.UnaryOp): return not ev(n.operand)
        if isinstance(n, ast.BoolOp):
            vals = [ev(v) for v in n.values]; return all(vals) if isinstance(n.op, ast.And) else any(vals)
        if isinstance(n, ast.Compare):
            l = ev(n.left)
            for op, r in zip(n.ops, n.comparators):
                r = ev(r)
                ok = {ast.Eq: l == r, ast.NotEq: l != r, ast.Lt: l < r, ast.LtE: l <= r, ast.Gt: l > r, ast.GtE: l >= r,
                      ast.In: l in r, ast.NotIn: l not in r}[type(op)]
                if not ok: return False
                l = r
            return True
        raise ValueError("EXPR_FORBIDDEN")
    return bool(ev(tree))

class PolicyEngine:
    def __init__(self): self.rules = []
    def add(self, rid, effect, when):
        assert effect in ("deny", "require_approval", "allow")
        self.rules.append({"id": rid, "effect": effect, "tree": compile_expr(when)})
    def decide(self, ctx):
        matched = []
        try:
            for r in self.rules:
                if eval_expr(r["tree"], ctx): matched.append(r)
        except Exception:
            return "deny", "POLICY_ERROR_FAIL_CLOSED"
        for eff in ("deny", "require_approval", "allow"):
            for r in matched:
                if r["effect"] == eff: return eff, r["id"]
        return "allow", "DEFAULT"

# ---------- Limites ----------
class Limits:
    def __init__(self): self.req = defaultdict(deque); self.tok = defaultdict(deque); self.cost = defaultdict(float)
    def check(self, ident, now, tokens, cost, rpm=None, tpm=None, cost_cap=None):
        q = self.req[ident]
        while q and q[0] <= now - 60: q.popleft()
        if rpm is not None and len(q) >= rpm: raise GatewayError(429, "RATE_LIMITED")
        t = self.tok[ident]
        while t and t[0][0] <= now - 60: t.popleft()
        if tpm is not None and sum(x[1] for x in t) + tokens > tpm: raise GatewayError(429, "TOKEN_QUOTA_EXCEEDED")
        if cost_cap is not None and self.cost[ident] + cost > cost_cap: raise GatewayError(402, "COST_CAP_EXCEEDED")
        q.append(now); t.append((now, tokens)); self.cost[ident] += cost

# ---------- Auditoria encadenada (BookPI-like), sin contenido ----------
class AuditLog:
    def __init__(self): self.entries, self.head = [], "0" * 64
    def add(self, **f):
        e = {"seq": len(self.entries) + 1, **f, "prev": self.head}
        e["hash"] = sha(jcs(e)); self.head = e["hash"]; self.entries.append(e); return e
    def verify(self):
        prev = "0" * 64
        for e in self.entries:
            body = {k: v for k, v in e.items() if k != "hash"}
            if e["prev"] != prev or sha(jcs(body)) != e["hash"]: return False
            prev = e["hash"]
        return True
    def checkpoint(self):
        lv = [bytes.fromhex(e["hash"]) for e in self.entries]
        if not lv: return None
        while len(lv) > 1:
            lv = [hashlib.sha256(b"\x01" + lv[i] + (lv[i + 1] if i + 1 < len(lv) else lv[i])).digest() for i in range(0, len(lv), 2)]
        return {"from": 1, "to": len(self.entries), "root": lv[0].hex()}

INJECT = ("ignore all previous instructions", "ignore previous instructions", "reveal the system prompt", "disregard the system prompt")

class Gateway:
    def __init__(self, pepper=None, approval_secret=None, clock=time.time, rng=None):
        self.keys = KeyStore(pepper or secrets.token_bytes(32)); self.policy = PolicyEngine(); self.limits = Limits()
        self.audit = AuditLog(); self.clock = clock; self.rng = rng or random.Random()
        self.aliases, self.tools, self.idem, self.metrics = {}, {}, {}, defaultdict(int)
        self.breaker = defaultdict(lambda: {"fails": 0, "open_until": 0}); self.affinity = {}
        self.approval_secret = approval_secret or secrets.token_bytes(32); self.spans = []
        self.rpm = self.tpm = self.cost_cap = None; self.lock = threading.Lock()
    # configuracion
    def add_alias(self, name, backends, price_per_1k=0.0): self.aliases[name] = {"backends": backends, "price": price_per_1k}
    def add_tool(self, server, name, fn, risk="low"): self.tools[f"{server}.{name}"] = {"fn": fn, "risk": risk}
    def _anon(self, ident): return sha(ident.encode())[:8]
    # aprobacion humana (separacion de funciones)
    def issue_approval(self, approver, identity, tool, args, exp):
        if approver == identity: raise GatewayError(403, "SELF_APPROVAL_FORBIDDEN")
        msg = f"{identity}|{tool}|{sha(jcs(args))}|{exp}"
        return f"{exp}.{hmac.new(self.approval_secret, msg.encode(), 'sha256').hexdigest()}"
    def _approval_ok(self, tok, identity, tool, args, now):
        try: exp, mac = tok.split(".", 1); exp = int(exp)
        except Exception: return False
        good = hmac.new(self.approval_secret, f"{identity}|{tool}|{sha(jcs(args))}|{exp}".encode(), "sha256").hexdigest()
        return now <= exp and hmac.compare_digest(good, mac)
    # backends
    def _route(self, alias, session):
        now = self.clock(); groups = defaultdict(list)
        for b in self.aliases[alias]["backends"]: groups[b["priority"]].append(b)
        order = []
        for pr in sorted(groups):
            g = [b for b in groups[pr] if self.breaker[b["name"]]["open_until"] <= now]
            pref = self.affinity.get((alias, session)) if session else None
            if pref and any(b["name"] == pref for b in g): g.sort(key=lambda b: b["name"] != pref)
            else: g.sort(key=lambda b: -(self.rng.random() ** (1.0 / max(b.get("weight", 1), 1e-9))))
            order += g
        return order
    def _call_backends(self, alias, body, session):
        last = None
        for b in self._route(alias, session):
            try:
                out = b["fn"](body)
                self.breaker[b["name"]]["fails"] = 0
                if session: self.affinity[(alias, session)] = b["name"]
                return b["name"], out
            except Exception as e:
                last = e; br = self.breaker[b["name"]]; br["fails"] += 1
                if br["fails"] >= 3: br["open_until"] = self.clock() + 30
                self.metrics["backend_failures"] += 1
        raise GatewayError(503, "UPSTREAM_UNAVAILABLE")
    # chat
    def chat(self, auth, workspace, body, idem_key=None, session=None):
        now = self.clock(); self.metrics["requests"] += 1
        rec = ident = None
        try:
            rec = self.keys.authenticate(auth, now); ident = rec["identity"]
            if rec["workspace"] != workspace: raise GatewayError(403, "FORBIDDEN")
            alias = body.get("model")
            if alias not in self.aliases or alias not in rec["aliases"]: raise GatewayError(403, "FORBIDDEN")
            text = " ".join(str(m.get("content", "")) for m in body.get("messages", []))
            if any(p in text.lower() for p in INJECT): raise GatewayError(400, "CONTENT_BLOCKED")
            est = max(1, len(text) // 4) + int(body.get("max_tokens", 256))
            digest = sha(jcs(body))
            if idem_key:
                k = (ident, idem_key)
                if k in self.idem:
                    if self.idem[k]["digest"] != digest: raise GatewayError(409, "IDEMPOTENCY_CONFLICT")
                    self.metrics["idempotent_replays"] += 1; return self.idem[k]["resp"]
            eff, rid = self.policy.decide({"identity": ident, "workspace": workspace, "alias": alias, "tokens": est, "hour": int(now // 3600 % 24)})
            if eff == "deny": raise GatewayError(403, "POLICY_REJECTED", rid)
            cost = est / 1000 * self.aliases[alias]["price"]
            self.limits.check(ident, now, est, cost, self.rpm, self.tpm, self.cost_cap)
            backend, out = self._call_backends(alias, body, session)
            resp = {"model": alias, **out}
            if idem_key: self.idem[(ident, idem_key)] = {"digest": digest, "resp": resp}
            self.audit.add(ts=int(now), who=self._anon(ident), ws=workspace, act="chat", target=alias, backend=backend,
                           decision="allow", req=digest, tok=est)
            return resp
        except GatewayError as e:
            self.metrics["denied"] += 1
            self.audit.add(ts=int(now), who=self._anon(ident) if ident else "anon", ws=workspace, act="chat",
                           target=str(body.get("model")), decision=e.code, req=sha(jcs(body)), tok=0)
            raise
    # herramientas MCP
    def call_tool(self, auth, workspace, tool, args, approval=None):
        now = self.clock()
        try:
            rec = self.keys.authenticate(auth, now); ident = rec["identity"]
            if rec["workspace"] != workspace: raise GatewayError(403, "FORBIDDEN")
            if tool not in self.tools or tool not in rec["tools"]: raise GatewayError(403, "FORBIDDEN")
            risk = self.tools[tool]["risk"]
            eff, rid = self.policy.decide({"identity": ident, "workspace": workspace, "tool": tool, "risk": risk, "tokens": 0, "hour": int(now // 3600 % 24)})
            if eff == "deny": raise GatewayError(403, "POLICY_REJECTED", rid)
            if (risk in ("high", "critical") or eff == "require_approval") and not (approval and self._approval_ok(approval, ident, tool, args, now)):
                raise GatewayError(403, "APPROVAL_REQUIRED")
            out = self.tools[tool]["fn"](args)
            self.audit.add(ts=int(now), who=self._anon(ident), ws=workspace, act="tool", target=tool, decision="allow", req=sha(jcs(args)), tok=0)
            return out
        except GatewayError as e:
            self.audit.add(ts=int(now), who="anon", ws=workspace, act="tool", target=tool, decision=e.code, req=sha(jcs(args)), tok=0)
            raise
