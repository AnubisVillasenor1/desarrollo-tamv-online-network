from __future__ import annotations

from federation.divfedqpl import (
    FilterExpression, FederationMember, FragmentSpec, InterfaceType, PlanNode,
    QuerySemantics, TriplePattern, execute_plan, rewrite_plan, select_sources_with_divergence, validate_plan,
)

DIGEST_A = "a" * 128
DIGEST_B = "b" * 128

def member(name, interface=InterfaceType.SPARQL, *, predicates=frozenset({"ex:name"}), divergence=None, public=False, group="shared-data", expected=DIGEST_A, observed=DIGEST_A):
    fragment = FragmentSpec(
        fragment_id=name + "-fragment", source_id=group, predicates=predicates,
        divergence_by_predicate=divergence or {}, default_divergence=0,
        equivalence_group=group, expected_digest_sha3_512=expected, observed_digest_sha3_512=observed,
    )
    return FederationMember(name, interface, (fragment,), latency_ms=10.0, is_public=public)

class StubAdapter:
    def __init__(self, rows):
        self.rows = rows
        self.calls = []
    def select(self, member, patterns, bindings=None):
        binding = dict(bindings or {})
        self.calls.append((member.member_id, tuple(patterns), binding))
        return [
            row for row in self.rows.get(member.member_id, [])
            if all(key not in binding or binding[key] == value for key, value in row.items())
        ]

def test_divergence_by_predicate_and_digest_staleness_filter_sources():
    p_name = TriplePattern("?x", "ex:name", "?name")
    p_knows = TriplePattern("?x", "ex:knows", "?y")
    fresh = member("fresh", predicates=frozenset({"ex:name", "ex:knows"}), divergence={"ex:name": 0, "ex:knows": 2})
    stale = member("stale", predicates=frozenset({"ex:name"}), expected=DIGEST_A, observed=DIGEST_B)
    selected = select_sources_with_divergence([p_name, p_knows], [fresh, stale], max_divergence=1)
    assert [item.member_id for item in selected[p_name]] == ["fresh"]
    assert selected[p_knows] == []

def test_private_replica_only_replaces_public_source_in_same_declared_group():
    p = TriplePattern("?x", "ex:name", "?name")
    public = member("public", public=True, group="same-snapshot")
    replica = member("private", group="same-snapshot")
    unrelated = member("private-unrelated", group="different-snapshot")
    selected = select_sources_with_divergence([p], [public, replica, unrelated], max_divergence=0)
    assert "public" not in {item.member_id for item in selected[p]}
    assert {item.member_id for item in selected[p]} == {"private", "private-unrelated"}

def test_plan_rewrites_only_under_explicit_set_semantics():
    source = member("sparql", predicates=frozenset({"ex:name", "ex:knows"}))
    p1, p2 = TriplePattern("?s", "ex:name", "?n"), TriplePattern("?s", "ex:knows", "?o")
    bag = PlanNode("join", children=(
        PlanNode("req", member=source, patterns=(p1,)),
        PlanNode("req", member=source, patterns=(p2,)),
    ), semantics=QuerySemantics.BAG)
    assert rewrite_plan(bag).op == "join"
    set_plan = PlanNode("join", children=(
        PlanNode("req", member=source, patterns=(p1,), semantics=QuerySemantics.SET),
        PlanNode("req", member=source, patterns=(p2,), semantics=QuerySemantics.SET),
    ), semantics=QuerySemantics.SET)
    rewritten = rewrite_plan(set_plan)
    assert rewritten.op == "req" and len(rewritten.patterns) == 2
    assert validate_plan(rewritten)[0]

def test_tpf_rejects_multi_pattern_request():
    tpf = member("tpf", InterfaceType.TPF, predicates=frozenset({"ex:name", "ex:knows"}))
    plan = PlanNode("req", member=tpf, patterns=(
        TriplePattern("?s", "ex:name", "?n"), TriplePattern("?s", "ex:knows", "?o"),
    ))
    valid, errors = validate_plan(plan)
    assert not valid and any("multi-pattern req" in error for error in errors)

def test_bag_execution_preserves_duplicate_union_and_left_join_unmatched_rows():
    source = member("sparql")
    p = TriplePattern("?x", "ex:name", "?name")
    request = PlanNode("req", member=source, patterns=(p,))
    adapter = StubAdapter({"sparql": [{"x": "1", "name": "A"}, {"x": "1", "name": "A"}]})
    assert execute_plan(request, {"sparql": adapter}) == [{"x": "1", "name": "A"}, {"x": "1", "name": "A"}]
    union = PlanNode("union", children=(request, request), semantics=QuerySemantics.BAG)
    assert len(execute_plan(union, {"sparql": adapter})) == 4
    optional = PlanNode("left_join", children=(request, request), filter_expression=FilterExpression("eq", "?name", "missing"))
    assert execute_plan(optional, {"sparql": adapter}) == [{"x": "1", "name": "A"}, {"x": "1", "name": "A"}]

def test_filter_ast_never_evaluates_untrusted_source_code():
    assert FilterExpression("gt", "?n", 4).evaluate({"n": "5"})
    assert not FilterExpression("eq", "?missing", "x").evaluate({})
    assert FilterExpression("bound", "?x").evaluate({"x": "present"})
    try:
        FilterExpression("__import__", "__import__('os').system('false')", None).evaluate({})
    except ValueError as exc:
        assert "unsupported filter operator" in str(exc)
    else:
        raise AssertionError("unrecognized filter operator must fail closed")
