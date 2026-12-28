
import time, pytest
from tamv_policy import PolicyStore, Engine, lint_config, Decision

class Clk:
    t = 1_800_000_000.0
    def __call__(s): return Clk.t

def mk(pdps=None, timeout=0.3):
    clk = Clk(); Clk.t = 1_800_000_000.0
    st = PolicyStore(b"g" * 32, clk); return st, Engine(st, clk, pdps, timeout), clk

CLASSIF = {"allow": {"restricted": ["local"], "personal": ["local", "paid_zdr"], "internal": ["local", "paid_zdr", "paid"], "public": ["local", "paid_zdr", "paid", "free"]}}
def pol(**k):
    d = dict(id="p", scope_type="gateway", scope_id="*", kind="rate", params={"limit": 2, "period": "minute", "counter_key": "Identity"}); d.update(k); return d
CTX = dict(identity="u1", ip="1.1.1.1", gateway="g", federation="F4", lane="docs", alias="a", provider_model="gemini/g25", pm_tier="free", data_class="internal")

def test_two_person_rule_and_history_is_append_only():
    st, _, _ = mk()
    with pytest.raises(PermissionError): st.publish(pol(), "edwin", "edwin")
    st.publish(pol(), "edwin", "auditor"); st.revoke("p", "edwin", "auditor")
    assert len(st.history) == 2 and st.history[0]["policy"]["status"] == "active" and st.active["p"]["status"] == "revoked"
    assert st.verify(); st.history[0]["policy"]["scope_id"] = "otro"; assert not st.verify()

@pytest.mark.parametrize("bad", [0, -1, None, "10"])
def test_limit_zero_or_missing_is_rejected_not_unlimited(bad):
    st, _, _ = mk()
    with pytest.raises(ValueError): st.publish(pol(params={"limit": bad, "period": "minute", "counter_key": "Identity"}), "a", "b")

def test_additive_narrower_scope_cannot_relax_broader():
    st, eng, _ = mk()
    st.publish(pol(id="g1", kind="classification", params=CLASSIF), "a", "b")
    st.publish(dict(id="x", scope_type="alias", scope_id="a", kind="pdp", params={"decider": "ok"}), "a", "b")
    eng.pdps["ok"] = lambda c: "allow"
    d, _ = eng.pre(CTX); assert d.code == "DATA_CLASS_EGRESS_DENIED" and d.policy_id == "g1"       # el 'allow' del alias no levanta el deny del gateway

def test_class_matrix_fail_closed_on_unknown():
    st, eng, _ = mk(); st.publish(pol(id="c", kind="classification", scope_type="provider_model", scope_id="*", params=CLASSIF), "a", "b")
    assert eng.pre(dict(CTX, data_class="public"))[0].result == "allow"
    assert eng.pre(dict(CTX, data_class="restricted", pm_tier="paid_zdr"))[0].result == "deny"
    assert eng.pre(dict(CTX, data_class="restricted", pm_tier="local"))[0].result == "allow"
    assert eng.pre(dict(CTX, data_class="secreto"))[0].result == "deny"
    assert eng.pre(dict(CTX, pm_tier=None))[0].result == "deny"

def test_direct_call_bypassing_alias_still_hits_provider_model_policy():
    st, eng, _ = mk(); st.publish(pol(id="c", kind="classification", scope_type="provider_model", scope_id="*", params=CLASSIF), "a", "b")
    direct = {k: v for k, v in CTX.items() if k not in ("alias", "lane")}
    assert eng.pre(dict(direct, data_class="personal"))[0].code == "DATA_CLASS_EGRESS_DENIED"

def test_rate_limit_per_identity_window_and_all_counter():
    st, eng, clk = mk(); st.publish(pol(), "a", "b")
    assert eng.pre(CTX)[0].result == "allow" and eng.pre(CTX)[0].result == "allow"
    assert eng.pre(CTX)[0].code == "RATE_LIMITED"
    assert eng.pre(dict(CTX, identity="u2"))[0].result == "allow"                      # otra identidad
    Clk.t += 61; assert eng.pre(CTX)[0].result == "allow"                              # ventana nueva

def test_denied_request_consumes_no_quota():
    st, eng, _ = mk()
    st.publish(pol(id="r", params={"limit": 1, "period": "minute", "counter_key": "Identity"}), "a", "b")
    st.publish(pol(id="c", kind="classification", scope_type="provider_model", scope_id="*", params=CLASSIF), "a", "b")
    assert eng.pre(dict(CTX, data_class="restricted"))[0].code == "DATA_CLASS_EGRESS_DENIED"
    assert eng.pre(dict(CTX, data_class="public"))[0].result == "allow"                # el rate no se gasto en el rechazo

def test_usage_reconciliation_estimate_vs_actual():
    st, eng, _ = mk(); st.publish(pol(id="t", kind="tokens", params={"limit": 1000, "period": "minute", "counter_key": "Identity"}), "a", "b")
    d, r = eng.pre(CTX, est_tokens=900); assert d.result == "allow"
    eng.reconcile(r, actual_tokens=100, actual_cost=0)                                  # se devuelve la sobreestimacion
    assert eng.pre(CTX, est_tokens=800)[0].result == "allow"
    d, r = eng.pre(dict(CTX, identity="u9"), est_tokens=100); eng.reconcile(r, actual_tokens=990, actual_cost=0)
    assert eng.pre(dict(CTX, identity="u9"), est_tokens=100)[0].code == "TOKEN_LIMIT"   # consumo real > estimado

def test_cost_limit_by_all():
    st, eng, _ = mk(); st.publish(pol(id="c", kind="cost", params={"limit": 1.0, "period": "day", "counter_key": "All"}), "a", "b")
    assert eng.pre(CTX, est_cost=0.6)[0].result == "allow"
    assert eng.pre(dict(CTX, identity="otro"), est_cost=0.6)[0].code == "COST_LIMIT"

def test_pdp_fail_closed_on_error_timeout_unknown_and_deny():
    def boom(c): raise RuntimeError("x")
    def slow(c): time.sleep(1); return "allow"
    st, eng, _ = mk({"boom": boom, "slow": slow, "no": lambda c: "deny", "yes": lambda c: "allow"}, timeout=0.1)
    for name, exp in (("boom", "deny"), ("slow", "deny"), ("missing", "deny"), ("no", "deny"), ("yes", "allow")):
        eng.store.active.clear(); st.publish(pol(id="d", kind="pdp", params={"decider": name}), "a", "b")
        assert eng.pre(CTX)[0].result == exp, name

def test_post_hook_withholds_but_cannot_undo():
    st, eng, _ = mk({"scan": lambda c: "deny" if "SECRETO" in c["result"] else "allow"})
    st.publish(pol(id="po", kind="post_pdp", params={"decider": "scan"}), "a", "b")
    d, out = eng.post(CTX, "todo bien"); assert d.result == "allow" and out == "todo bien"
    d, out = eng.post(CTX, "contiene SECRETO"); assert d.result == "deny" and out is None and d.executed and d.point == "post"

CFG = {"providers": {
  "groq": {"type": "openai", "baseUrl": "https://api.groq.com/openai/v1", "rpm": 30},
  "gemini": {"type": "openai", "baseUrl": "https://generativelanguage.googleapis.com/v1beta/openai", "rpm": 15},
  "openrouter": {"type": "openai", "baseUrl": "https://openrouter.ai/api/v1", "rpm": 20},
  "cloudflare": {"type": "openai", "baseUrl": "https://api.cloudflare.com/client/v4/accounts/CF_ACCOUNT_ID/ai/v1"},
  "anthropic": {"type": "anthropic", "baseUrl": "https://api.anthropic.com"},
  "local": {"type": "openai", "baseUrl": "http://127.0.0.1:11434/v1", "noAuth": True}},
 "federations": {
  "fed1": {"rpm": 300, "maxConcurrent": 64, "chain": [{"provider": "groq", "model": "llama-3.3-70b-versatile"}, {"provider": "gemini", "model": "gemini-2.0-flash"}, {"provider": "local", "model": "llama3.2"}]},
  "fed3": {"rpm": 60, "maxConcurrent": 16, "chain": [{"provider": "anthropic", "model": "claude-sonnet-4-5"}, {"provider": "gemini", "model": "gemini-2.5-pro"}, {"provider": "openrouter", "model": "deepseek/deepseek-r1:free"}]},
  "fed4": {"rpm": 40, "maxConcurrent": 8, "chain": [{"provider": "gemini", "model": "gemini-2.5-pro"}, {"provider": "anthropic", "model": "claude-sonnet-4-5"}]},
  "fed7": {"rpm": 60, "maxConcurrent": 8, "chain": [{"provider": "openrouter", "model": "meta-llama/llama-3.3-70b-instruct:free"}, {"provider": "local", "model": "llama3.2"}]}}}
TIERS = {"gemini": "free", "groq": "paid", "anthropic": "paid_zdr", "local": "local", "cloudflare": "paid"}   # SUPUESTOS de la prueba; el operador debe declararlos
LANES = {"fed1": "personal", "fed3": "internal", "fed4": "internal", "fed7": "public"}

def codes(f): return {c for c, _ in f}
def test_linter_flags_the_issues_found_in_messages_2_to_4():
    f = lint_config(CFG, TIERS, LANES, retired={"gemini-2.0-flash", "llama-3.3-70b-versatile"})
    c = codes(f)
    assert {"PLACEHOLDER_IN_URL", "NO_PROVIDER_RPM_LIMIT", "PROVIDER_TIER_UNDECLARED", "MODEL_REPORTED_RETIRED",
            "EGRESS_TIER_VIOLATES_LANE_CLASS", "SINGLE_ANTHROPIC_NO_NATIVE_FAILOVER"} <= c
    assert ("PLACEHOLDER_IN_URL", "cloudflare") in f and ("PROVIDER_TIER_UNDECLARED", "openrouter") in f
    viol = [d for k, d in f if k == "EGRESS_TIER_VIOLATES_LANE_CLASS"]
    assert any(d.startswith("fed4:gemini") for d in viol) and any(d.startswith("fed1:gemini") for d in viol)
    assert not any(d.startswith("fed7:") for d in viol)                      # lo gratuito en un carril 'public' es aceptable

def test_linter_clean_config_passes():
    cfg = {"providers": {"local": {"type": "openai", "baseUrl": "http://127.0.0.1:11434/v1", "noAuth": True}},
           "federations": {"fed1": {"rpm": 10, "maxConcurrent": 2, "chain": [{"provider": "local", "model": "m"}]}}}
    assert lint_config(cfg, {"local": "local"}, {"fed1": "restricted"}) == []
