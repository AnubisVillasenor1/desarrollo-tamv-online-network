
"""tamv_policy.py - Politicas con alcance jerarquico y efecto aditivo (TGW v0.2-candidato). Fail-closed."""
import hashlib, hmac, json, concurrent.futures as cf
from dataclasses import dataclass

SCOPES = ["gateway", "federation", "lane", "alias", "provider_model", "tool"]      # de amplio a estrecho
KINDS = {"classification", "rate", "tokens", "cost", "pdp", "post_pdp"}
PERIOD = {"minute": 60, "hour": 3600, "day": 86400, "week": 604800, "month": 2592000}
CLASS_RANK = {"public": 0, "internal": 1, "personal": 2, "restricted": 3}
def jcs(o): return json.dumps(o, sort_keys=True, separators=(",", ":")).encode()

@dataclass
class Decision:
    result: str            # allow | deny
    code: str = "OK"
    policy_id: str = ""
    point: str = "pre"     # pre | post | usage
    executed: bool = False # True si el efecto ya ocurrio (post): solo se retiene el resultado

class PolicyStore:
    """Versionado, firmado y append-only. Quien propone no aprueba. Revocar no borra historia."""
    def __init__(self, gov_secret: bytes, clock):
        self.secret, self.clock, self.history, self.active = gov_secret, clock, [], {}
    def _sig(self, rec): return hmac.new(self.secret, jcs({k: rec[k] for k in ("seq", "policy", "proposer", "approver")}), "sha256").hexdigest()
    def _validate(self, p):
        if p.get("scope_type") not in SCOPES or p.get("kind") not in KINDS or "id" not in p or "scope_id" not in p: raise ValueError("POLICY_SCHEMA")
        prm = p.get("params", {})
        if p["kind"] in ("rate", "tokens", "cost"):
            if not isinstance(prm.get("limit"), (int, float)) or prm["limit"] <= 0: raise ValueError("LIMIT_MUST_BE_POSITIVE")     # 0/None no significa "sin limite"
            if prm.get("period") not in PERIOD or prm.get("counter_key") not in ("Identity", "IPAddress", "All"): raise ValueError("POLICY_SCHEMA")
    def publish(self, policy, proposer, approver):
        if proposer == approver: raise PermissionError("SELF_APPROVAL_FORBIDDEN")
        self._validate(policy)
        rec = {"seq": len(self.history) + 1, "policy": dict(policy, status="active"), "proposer": proposer, "approver": approver, "ts": self.clock()}
        rec["sig"] = self._sig(rec); self.history.append(rec); self.active[policy["id"]] = rec["policy"]
    def revoke(self, pid, proposer, approver):
        if proposer == approver: raise PermissionError("SELF_APPROVAL_FORBIDDEN")
        p = dict(self.active[pid], status="revoked")
        rec = {"seq": len(self.history) + 1, "policy": p, "proposer": proposer, "approver": approver, "ts": self.clock()}
        rec["sig"] = self._sig(rec); self.history.append(rec); self.active[pid] = p
    def verify(self): return all(hmac.compare_digest(r["sig"], self._sig(r)) for r in self.history)

class Engine:
    def __init__(self, store, clock, pdps=None, pdp_timeout=0.3):
        self.store, self.clock, self.pdps, self.timeout = store, clock, pdps or {}, pdp_timeout
        self.counters = {}; self.pool = cf.ThreadPoolExecutor(max_workers=4)
    def applicable(self, ctx, kinds=None):
        out = [p for p in self.store.active.values() if p["status"] == "active" and (kinds is None or p["kind"] in kinds)
               and ctx.get(p["scope_type"]) is not None and p["scope_id"] in ("*", ctx[p["scope_type"]])]
        return sorted(out, key=lambda p: (SCOPES.index(p["scope_type"]), p["id"]))
    def _ckey(self, p, ctx):
        who = {"Identity": ctx.get("identity"), "IPAddress": ctx.get("ip"), "All": "*"}[p["params"]["counter_key"]]
        win = int(self.clock() // PERIOD[p["params"]["period"]])
        return (p["id"], who, win)
    def _pdp(self, name, ctx):
        fn = self.pdps.get(name)
        if fn is None: return "deny"
        try: return self.pool.submit(fn, dict(ctx)).result(timeout=self.timeout)
        except Exception: return "deny"
    def pre(self, ctx, est_tokens=0, est_cost=0.0, kinds=None):
        """Efecto aditivo: TODAS las politicas aplicables deben pasar; un alcance estrecho solo anade controles."""
        reserve = []
        for p in self.applicable(ctx, kinds or {"classification", "rate", "tokens", "cost", "pdp"}):
            k, prm = p["kind"], p["params"]
            if k == "classification":
                tier, dc = ctx.get("pm_tier"), ctx.get("data_class")
                if dc not in CLASS_RANK or tier not in prm["allow"].get(dc, []):
                    return Decision("deny", "DATA_CLASS_EGRESS_DENIED", p["id"]), None
            elif k in ("rate", "tokens", "cost"):
                amt = {"rate": 1, "tokens": est_tokens, "cost": est_cost}[k]; key = self._ckey(p, ctx)
                if self.counters.get(key, 0) + amt > prm["limit"]: return Decision("deny", {"rate": "RATE_LIMITED", "tokens": "TOKEN_LIMIT", "cost": "COST_LIMIT"}[k], p["id"]), None
                reserve.append((key, amt, k))
            elif k == "pdp":
                if self._pdp(prm["decider"], ctx) != "allow": return Decision("deny", "PDP_DENY_OR_UNAVAILABLE", p["id"]), None
        for key, amt, _ in reserve: self.counters[key] = self.counters.get(key, 0) + amt
        return Decision("allow"), reserve
    def reconcile(self, reserve, actual_tokens, actual_cost):
        """Punto de uso: sustituye la estimacion por el consumo real."""
        for key, amt, k in reserve or []:
            if k == "tokens": self.counters[key] += actual_tokens - amt
            if k == "cost": self.counters[key] += actual_cost - amt
    def post(self, ctx, result):
        """Despues de ejecutar: puede retener el resultado, NO deshacer el efecto."""
        for p in self.applicable(ctx, {"post_pdp"}):
            if self._pdp(p["params"]["decider"], dict(ctx, result=result)) != "allow":
                return Decision("deny", "RESULT_WITHHELD", p["id"], point="post", executed=True), None
        return Decision("allow", point="post"), result

# ---------- Linter de configuracion (meta-politica): rechaza configuraciones inseguras ----------
def lint_config(cfg, provider_tiers, lane_max_class, retired=()):
    f = []
    for name, p in cfg["providers"].items():
        if "CF_ACCOUNT_ID" in p["baseUrl"] or "<" in p["baseUrl"]: f.append(("PLACEHOLDER_IN_URL", name))
        if not p.get("rpm") and not p.get("noAuth"): f.append(("NO_PROVIDER_RPM_LIMIT", name))
        if name not in provider_tiers: f.append(("PROVIDER_TIER_UNDECLARED", name))
    for fid, fed in cfg["federations"].items():
        if not fed.get("rpm"): f.append(("NO_FEDERATION_RPM", fid))
        if not fed.get("maxConcurrent"): f.append(("NO_FEDERATION_CONCURRENCY", fid))
        cap = lane_max_class.get(fid)
        if cap is None: f.append(("LANE_DATA_CLASS_UNDECLARED", fid))
        types = {}
        for t in fed["chain"]:
            tier = "free" if t["model"].endswith(":free") else provider_tiers.get(t["provider"])
            if t["model"] in retired: f.append(("MODEL_REPORTED_RETIRED", f"{fid}:{t['provider']}/{t['model']}"))
            if cap is not None and tier not in {"public": ["local", "paid_zdr", "paid", "free"], "internal": ["local", "paid_zdr", "paid"],
                    "personal": ["local", "paid_zdr"], "restricted": ["local"]}[cap]:
                f.append(("EGRESS_TIER_VIOLATES_LANE_CLASS", f"{fid}:{t['provider']}/{t['model']}({tier}) > {cap}"))
            types.setdefault(cfg["providers"][t["provider"]]["type"], set()).add(t["provider"])
        if len(types.get("anthropic", set())) == 1 and "anthropic" in types and len(fed["chain"]) > 1 and len(types.get("openai", set())) >= 1:
            f.append(("SINGLE_ANTHROPIC_NO_NATIVE_FAILOVER", fid))
    return f
