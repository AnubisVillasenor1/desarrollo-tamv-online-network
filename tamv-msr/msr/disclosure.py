"""Divulgación selectiva con compromisos salados (0.3.0).

NO es conocimiento cero: quien recibe una divulgación ve los campos que le abres y nada
de los demás, pero los campos abiertos se ven completos. Sirve para publicar solo una raíz
en el ledger y demostrar después, campo a campo, qué contenía el registro."""
import os

from . import merkle
from .codec import H, Rejected, canonical, hobj

SCALARS = (str, int, bool)


def _leaf(name: str, salt: str, value) -> str:
    return hobj("disclosure/leaf", [name, salt, value])


def commit_fields(values: dict) -> tuple[str, dict]:
    """Devuelve (raíz pública, sales secretas). Guarda las sales: sin ellas no se abre nada."""
    if not values or len(values) > 256:
        raise Rejected("BAD_SCHEMA", "1 a 256 campos")
    for name, value in values.items():
        if not isinstance(name, str) or not isinstance(value, SCALARS):
            raise Rejected("BAD_SCHEMA", "campos escalares (texto, entero o booleano)")
    salts = {name: os.urandom(16).hex() for name in values}
    names = sorted(values)
    root = merkle.root([_leaf(n, salts[n], values[n]) for n in names], "disclosure")
    return H(b"disclosure/root\x00", canonical([len(names), root])), salts


def _tree(values: dict, salts: dict):
    names = sorted(values)
    leaves = [_leaf(n, salts[n], values[n]) for n in names]
    return names, leaves


def disclose(values: dict, salts: dict, reveal: list[str]) -> dict:
    names, leaves = _tree(values, salts)
    shown = []
    for name in reveal:
        if name not in values:
            raise Rejected("UNKNOWN_FIELD", name[:60])
        i = names.index(name)
        shown.append({"name": name, "value": values[name], "salt": salts[name],
                      "path": merkle.proof(leaves, i), "leaf": leaves[i]})
    return {"count": len(names), "fields": shown,
            "tree_root": merkle.root(leaves, "disclosure")}


def verify_disclosure(commitment: str, disclosure: dict) -> dict:
    """Comprueba cada campo abierto contra la raíz publicada. Devuelve {campo: valor}."""
    try:
        tree_root = disclosure["tree_root"]
        if H(b"disclosure/root\x00", canonical([disclosure["count"], tree_root])) != commitment:
            raise Rejected("DISCLOSURE_INVALID", "raíz distinta de la publicada")
        out = {}
        for f in disclosure["fields"]:
            leaf = _leaf(f["name"], f["salt"], f["value"])
            if leaf != f["leaf"] or merkle.climb(leaf, f["path"]) != tree_root:
                raise Rejected("DISCLOSURE_INVALID", f"campo {str(f['name'])[:60]}")
            out[f["name"]] = f["value"]
        return out
    except (KeyError, TypeError, ValueError):
        raise Rejected("DISCLOSURE_INVALID", "forma")
