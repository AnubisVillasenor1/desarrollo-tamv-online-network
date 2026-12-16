from __future__ import annotations

from dataclasses import dataclass, field
from decimal import Decimal, InvalidOperation
from enum import Enum
import math
from typing import Any, Mapping, Optional, Protocol, Sequence

class InterfaceType(str, Enum):
    SPARQL = "sparql"
    BR_TPF = "brtpf"
    TPF = "tpf"

class QuerySemantics(str, Enum):
    BAG = "bag"
    SET = "set"

@dataclass(frozen=True)
class TriplePattern:
    subject: str
    predicate: str
    object: str

    def __post_init__(self) -> None:
        if not all(isinstance(term, str) and term.strip() for term in (self.subject, self.predicate, self.object)):
            raise ValueError("triple-pattern terms must be non-empty strings")
        if self.predicate.startswith("?"):
            raise ValueError("variable predicates are not supported by source-selection metadata")

@dataclass(frozen=True)
class FragmentSpec:
    fragment_id: str
    source_id: str
    predicates: frozenset[str]
    divergence_by_predicate: Mapping[str, int] = field(default_factory=dict)
    default_divergence: int = 0
    equivalence_group: Optional[str] = None
    expected_digest_sha3_512: Optional[str] = None
    observed_digest_sha3_512: Optional[str] = None

    def __post_init__(self) -> None:
        if not self.fragment_id or not self.source_id:
            raise ValueError("fragment_id and source_id are required")
        if self.default_divergence < 0 or any(not isinstance(v, int) or isinstance(v, bool) or v < 0 for v in self.divergence_by_predicate.values()):
            raise ValueError("divergence values must be non-negative integers")
        for digest in (self.expected_digest_sha3_512, self.observed_digest_sha3_512):
            if digest is not None and (not isinstance(digest, str) or len(digest) != 128 or any(ch not in "0123456789abcdef" for ch in digest)):
                raise ValueError("fragment digest must be lowercase SHA3-512 hexadecimal")

    def covers(self, predicate: str) -> bool:
        return predicate in self.predicates or "*" in self.predicates

    def divergence(self, predicate: str) -> int:
        return self.divergence_by_predicate.get(predicate, self.divergence_by_predicate.get("*", self.default_divergence))

    @property
    def digest_verified(self) -> bool:
        return bool(self.expected_digest_sha3_512 and self.observed_digest_sha3_512 and self.expected_digest_sha3_512 == self.observed_digest_sha3_512)

    @property
    def digest_stale(self) -> bool:
        return bool(self.expected_digest_sha3_512 and self.observed_digest_sha3_512 and self.expected_digest_sha3_512 != self.observed_digest_sha3_512)

@dataclass(frozen=True)
class FederationMember:
    member_id: str
    interface: InterfaceType
    fragments: tuple[FragmentSpec, ...]
    endpoint_uri: Optional[str] = None
    latency_ms: float = 50.0
    load_factor: float = 1.0
    is_public: bool = False
    online: bool = True

    def __post_init__(self) -> None:
        if not self.member_id:
            raise ValueError("member_id is required")
        if not math.isfinite(self.latency_ms) or self.latency_ms < 0:
            raise ValueError("latency_ms must be finite and non-negative")
        if not math.isfinite(self.load_factor) or self.load_factor < 0:
            raise ValueError("load_factor must be finite and non-negative")

    def supports_bgp(self) -> bool:
        return self.interface is InterfaceType.SPARQL

    def supports_triple_access(self) -> bool:
        return self.interface in (InterfaceType.SPARQL, InterfaceType.BR_TPF, InterfaceType.TPF)

    def supports_bindings_pushdown(self) -> bool:
        return self.interface in (InterfaceType.SPARQL, InterfaceType.BR_TPF)

_UNBOUND = object()

def _variable_name(value: Any) -> str:
    if not isinstance(value, str) or not value.startswith("?") or len(value) < 2:
        raise ValueError("bound/not_bound expects a variable like '?name'")
    return value[1:]

def _resolve_operand(value: Any, binding: Mapping[str, Any]) -> Any:
    if isinstance(value, str) and value.startswith("?"):
        return binding.get(value[1:], _UNBOUND)
    return value

def _comparable(left: Any, right: Any) -> tuple[Any, Any]:
    try:
        return Decimal(str(left)), Decimal(str(right))
    except (InvalidOperation, ValueError):
        return str(left), str(right)

@dataclass(frozen=True)
class FilterExpression:
    """Typed filter AST; source expressions are never passed to eval()."""
    op: str
    left: Any = None
    right: Any = None

    def evaluate(self, binding: Mapping[str, Any]) -> bool:
        if self.op == "and":
            if not isinstance(self.left, FilterExpression) or not isinstance(self.right, FilterExpression):
                raise ValueError("and requires nested filter expressions")
            return self.left.evaluate(binding) and self.right.evaluate(binding)
        if self.op == "or":
            if not isinstance(self.left, FilterExpression) or not isinstance(self.right, FilterExpression):
                raise ValueError("or requires nested filter expressions")
            return self.left.evaluate(binding) or self.right.evaluate(binding)
        if self.op == "not":
            if not isinstance(self.left, FilterExpression):
                raise ValueError("not requires a nested filter expression")
            return not self.left.evaluate(binding)
        if self.op == "bound":
            return _variable_name(self.left) in binding
        if self.op == "not_bound":
            return _variable_name(self.left) not in binding
        left = _resolve_operand(self.left, binding)
        right = _resolve_operand(self.right, binding)
        if left is _UNBOUND or right is _UNBOUND:
            return False
        if self.op == "eq":
            return left == right
        if self.op == "ne":
            return left != right
        if self.op in {"lt", "le", "gt", "ge"}:
            left_value, right_value = _comparable(left, right)
            if self.op == "lt":
                return left_value < right_value
            if self.op == "le":
                return left_value <= right_value
            if self.op == "gt":
                return left_value > right_value
            return left_value >= right_value
        raise ValueError("unsupported filter operator: " + self.op)

@dataclass(frozen=True)
class PlanNode:
    op: str
    member: Optional[FederationMember] = None
    patterns: tuple[TriplePattern, ...] = ()
    children: tuple["PlanNode", ...] = ()
    max_divergence: Optional[int] = None
    semantics: QuerySemantics = QuerySemantics.BAG
    filter_expression: Optional[FilterExpression] = None

    def sa_cost(self) -> int:
        own = 1 if self.op in {"req", "tpAdd", "bgpAdd"} else 0
        return own + sum(child.sa_cost() for child in self.children)

    def estimated_cost(self, divergence_penalty: float = 5.0) -> float:
        own = 0.0
        if self.op in {"req", "tpAdd", "bgpAdd"} and self.member is not None:
            divergences = [
                fragment.divergence(pattern.predicate)
                for pattern in self.patterns for fragment in self.member.fragments
                if fragment.covers(pattern.predicate)
            ]
            own = self.member.latency_ms * max(1.0, self.member.load_factor)
            own += divergence_penalty * max(divergences, default=0)
            if self.op in {"tpAdd", "bgpAdd"}:
                own *= 0.75
        return own + sum(child.estimated_cost(divergence_penalty) for child in self.children)

    def pretty(self) -> str:
        member_id = self.member.member_id if self.member else "-"
        patterns = ", ".join(f"({p.subject} {p.predicate} {p.object})" for p in self.patterns)
        children = ", ".join(child.pretty() for child in self.children)
        suffix = f" max_divergence<={self.max_divergence}" if self.max_divergence is not None else ""
        return f"{self.op}[{self.semantics.value}]({member_id}; {patterns}; {children}){suffix}"

def _eligible_fragments(member: FederationMember, pattern: TriplePattern, max_divergence: Optional[int], require_verified_digest: bool) -> list[FragmentSpec]:
    if not member.online:
        return []
    eligible = []
    for fragment in member.fragments:
        if not fragment.covers(pattern.predicate):
            continue
        if max_divergence is not None and fragment.divergence(pattern.predicate) > max_divergence:
            continue
        if fragment.digest_stale:
            continue
        if require_verified_digest and not fragment.digest_verified:
            continue
        eligible.append(fragment)
    return eligible

def select_sources_with_divergence(
    patterns: Sequence[TriplePattern], members: Sequence[FederationMember], max_divergence: int, *,
    prefer_non_public: bool = True, require_verified_digest: bool = True,
) -> dict[TriplePattern, list[FederationMember]]:
    """Select online sources by predicate coverage, divergence, digest and cost.

    A private replica displaces a public source only for the same declared
    equivalence group. The declaration is an operator assertion, not proof that
    the datasets are semantically identical; production must validate the group.
    """
    if not isinstance(max_divergence, int) or isinstance(max_divergence, bool) or max_divergence < 0:
        raise ValueError("max_divergence must be a non-negative integer")
    selection: dict[TriplePattern, list[FederationMember]] = {}
    for pattern in patterns:
        ranked: list[tuple[float, FederationMember, FragmentSpec]] = []
        for member in members:
            for fragment in _eligible_fragments(member, pattern, max_divergence, require_verified_digest):
                score = member.latency_ms * max(1.0, member.load_factor) + fragment.divergence(pattern.predicate) * 5.0
                ranked.append((score, member, fragment))
        private_groups = {
            fragment.equivalence_group
            for _, member, fragment in ranked
            if not member.is_public and fragment.equivalence_group
        }
        if prefer_non_public and private_groups:
            ranked = [
                row for row in ranked
                if not row[1].is_public or not row[2].equivalence_group or row[2].equivalence_group not in private_groups
            ]
        ranked.sort(key=lambda item: (item[0], item[1].member_id, item[2].fragment_id))
        seen: set[str] = set()
        selection[pattern] = []
        for _, member, _ in ranked:
            if member.member_id not in seen:
                seen.add(member.member_id)
                selection[pattern].append(member)
    return selection

def validate_plan(node: PlanNode) -> tuple[bool, list[str]]:
    errors: list[str] = []
    if node.max_divergence is not None and (not isinstance(node.max_divergence, int) or isinstance(node.max_divergence, bool) or node.max_divergence < 0):
        errors.append("max_divergence must be a non-negative integer")
    if node.op == "req":
        if node.member is None or not node.patterns or node.children:
            errors.append("req requires a member, patterns, and no children")
        elif not node.member.supports_triple_access():
            errors.append("member interface does not support triple access")
        elif len(node.patterns) > 1 and not node.member.supports_bgp():
            errors.append("multi-pattern req requires a SPARQL BGP interface")
    elif node.op == "tpAdd":
        if node.member is None or len(node.patterns) != 1 or len(node.children) != 1:
            errors.append("tpAdd requires a member, one pattern and one child")
        elif not node.member.supports_bindings_pushdown():
            errors.append("tpAdd requires SPARQL or brTPF bindings pushdown")
    elif node.op == "bgpAdd":
        if node.member is None or not node.patterns or len(node.children) != 1:
            errors.append("bgpAdd requires a member, patterns and one child")
        elif not node.member.supports_bgp():
            errors.append("bgpAdd requires a SPARQL BGP interface")
    elif node.op == "join":
        if len(node.children) != 2:
            errors.append("join requires exactly two children")
    elif node.op == "union":
        if len(node.children) < 2:
            errors.append("union requires at least two children")
    elif node.op == "left_join":
        if len(node.children) != 2:
            errors.append("left_join requires exactly two children")
    elif node.op == "filter":
        if len(node.children) != 1 or node.filter_expression is None:
            errors.append("filter requires one child and a typed filter_expression")
    else:
        errors.append("unknown query operator: " + node.op)

    if node.member is not None and node.op in {"req", "tpAdd", "bgpAdd"}:
        for pattern in node.patterns:
            candidates = _eligible_fragments(node.member, pattern, node.max_divergence, True)
            if not candidates:
                errors.append(f"no digest-verified, non-stale fragment within divergence bound for {pattern.predicate} on {node.member.member_id}")
    for child in node.children:
        child_ok, child_errors = validate_plan(child)
        if not child_ok:
            errors.extend(child_errors)
    return not errors, errors

def rewrite_plan(node: PlanNode) -> PlanNode:
    """Apply optimizer rewrites only when SET semantics are explicit."""
    children = tuple(rewrite_plan(child) for child in node.children)
    current = PlanNode(
        op=node.op, member=node.member, patterns=node.patterns, children=children,
        max_divergence=node.max_divergence, semantics=node.semantics,
        filter_expression=node.filter_expression,
    )
    if current.semantics is not QuerySemantics.SET or current.op != "join" or len(current.children) != 2:
        return current
    left, right = current.children
    if left.semantics is not QuerySemantics.SET or right.semantics is not QuerySemantics.SET:
        return current
    if (
        left.op == right.op == "req" and left.member is not None and right.member is not None
        and left.member.member_id == right.member.member_id and left.member.supports_bgp()
    ):
        bounds = [bound for bound in (left.max_divergence, right.max_divergence) if bound is not None]
        return PlanNode(
            op="req", member=left.member, patterns=tuple(dict.fromkeys(left.patterns + right.patterns)),
            max_divergence=min(bounds) if bounds else None, semantics=QuerySemantics.SET,
        )
    for request, child in ((left, right), (right, left)):
        if request.op == "req" and len(request.patterns) == 1 and request.member is not None and request.member.supports_bindings_pushdown():
            return PlanNode(
                op="tpAdd", member=request.member, patterns=request.patterns, children=(child,),
                max_divergence=request.max_divergence, semantics=QuerySemantics.SET,
            )
    return current

class QueryAdapter(Protocol):
    def select(self, member: FederationMember, patterns: Sequence[TriplePattern], bindings: Optional[Mapping[str, Any]] = None) -> Sequence[Mapping[str, Any]]:
        """Execute patterns using a concrete, configured endpoint adapter."""
        ...

def _merge_bindings(left: Mapping[str, Any], right: Mapping[str, Any]) -> Optional[dict[str, Any]]:
    merged = dict(left)
    for key, value in right.items():
        if key in merged and merged[key] != value:
            return None
        merged[key] = value
    return merged

def _deduplicate_rows(rows: Sequence[Mapping[str, Any]]) -> list[dict[str, Any]]:
    result: list[dict[str, Any]] = []
    seen: set[tuple[tuple[str, str], ...]] = set()
    for row in rows:
        key = tuple(sorted((str(k), repr(v)) for k, v in row.items()))
        if key not in seen:
            seen.add(key)
            result.append(dict(row))
    return result

def execute_plan(node: PlanNode, adapters: Mapping[str, QueryAdapter], initial_bindings: Optional[Mapping[str, Any]] = None) -> list[dict[str, Any]]:
    """Execute a validated plan through explicitly registered adapters; no endpoint is implicit."""
    valid, errors = validate_plan(node)
    if not valid:
        raise ValueError("invalid or stale plan: " + "; ".join(errors))
    initial = dict(initial_bindings or {})
    if node.op == "req":
        member = node.member
        adapter = adapters.get(member.member_id) if member else None
        if adapter is None or member is None:
            raise RuntimeError("no query adapter registered for req member")
        return [dict(row) for row in adapter.select(member, node.patterns, initial)]
    if node.op in {"tpAdd", "bgpAdd"}:
        member = node.member
        adapter = adapters.get(member.member_id) if member else None
        if adapter is None or member is None:
            raise RuntimeError("no query adapter registered for add operator member")
        result: list[dict[str, Any]] = []
        for binding in execute_plan(node.children[0], adapters, initial):
            for remote in adapter.select(member, node.patterns, binding):
                merged = _merge_bindings(binding, remote)
                if merged is not None:
                    result.append(merged)
        return result
    if node.op == "join":
        left_rows = execute_plan(node.children[0], adapters, initial)
        right_rows = execute_plan(node.children[1], adapters, initial)
        return [merged for left in left_rows for right in right_rows if (merged := _merge_bindings(left, right)) is not None]
    if node.op == "union":
        rows: list[dict[str, Any]] = []
        for child in node.children:
            rows.extend(execute_plan(child, adapters, initial))
        return rows if node.semantics is QuerySemantics.BAG else _deduplicate_rows(rows)
    if node.op == "left_join":
        left_rows = execute_plan(node.children[0], adapters, initial)
        right_rows = execute_plan(node.children[1], adapters)
        result: list[dict[str, Any]] = []
        for left in left_rows:
            matches = []
            for right in right_rows:
                merged = _merge_bindings(left, right)
                if merged is not None and (node.filter_expression is None or node.filter_expression.evaluate(merged)):
                    matches.append(merged)
            result.extend(matches or [dict(left)])
        return result
    if node.op == "filter":
        assert node.filter_expression is not None
        return [row for row in execute_plan(node.children[0], adapters, initial) if node.filter_expression.evaluate(row)]
    raise ValueError("unhandled operator: " + node.op)
