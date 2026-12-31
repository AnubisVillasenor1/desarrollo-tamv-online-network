import pytest
from toip import merkle
from toip.canon import canonical_bytes


def test_canon_sorted_compact_unicode():
    assert canonical_bytes({"b": 1, "a": [True, None, "ñ"]}) == '{"a":[true,null,"ñ"],"b":1}'.encode()


def test_canon_orders_keys_by_utf16():
    assert canonical_bytes({"\U0001F600": 1, "\uFB33": 2}).decode().index("\uFB33") > canonical_bytes({"\U0001F600": 1, "\uFB33": 2}).decode().index("\U0001F600")


def test_canon_rejects_float_and_nonstring_keys():
    with pytest.raises(TypeError):
        canonical_bytes({"x": 1.5})
    with pytest.raises(TypeError):
        canonical_bytes({1: "x"})


def test_canon_key_order_independent():
    assert canonical_bytes({"a": 1, "b": 2}) == canonical_bytes({"b": 2, "a": 1})


@pytest.mark.parametrize("n", range(1, 41))
def test_merkle_inclusion_all_indices(n):
    leaves = [merkle.leaf_hash(bytes([i])) for i in range(n)]
    r = merkle.root(leaves)
    for i in range(n):
        path = merkle.inclusion_path(i, leaves)
        assert merkle.verify_inclusion(leaves[i], i, n, path, r)


def test_merkle_rejects_tampering():
    leaves = [merkle.leaf_hash(bytes([i])) for i in range(9)]
    r = merkle.root(leaves)
    path = merkle.inclusion_path(4, leaves)
    assert not merkle.verify_inclusion(merkle.leaf_hash(b"x"), 4, 9, path, r)
    assert not merkle.verify_inclusion(leaves[4], 5, 9, path, r)
    assert not merkle.verify_inclusion(leaves[4], 4, 9, path[:-1], r)
    assert not merkle.verify_inclusion(leaves[4], 4, 9, path, merkle.sha256(b"otro"))


def test_merkle_domain_separation():
    a, b = merkle.leaf_hash(b"a"), merkle.leaf_hash(b"b")
    assert merkle.node_hash(a, b) != merkle.leaf_hash(a + b)
