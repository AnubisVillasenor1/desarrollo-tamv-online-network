"""JSON canónico estricto y hashing SHA3."""
import hashlib
import json

MAX_INT = 2**53 - 1


class Rejected(Exception):
    """Operación rechazada (fail-closed). `code` es estable y legible por máquina."""

    def __init__(self, code: str, detail: str = ""):
        super().__init__(f"{code}: {detail}" if detail else code)
        self.code, self.detail = code, detail


def _check(value, depth=0):
    if depth > 12:
        raise Rejected("BAD_JSON", "anidamiento excesivo")
    if value is None or isinstance(value, bool):
        return
    if isinstance(value, int):
        if abs(value) > MAX_INT:
            raise Rejected("BAD_JSON", "entero fuera de rango")
    elif isinstance(value, str):
        try:
            value.encode("utf-8")
        except UnicodeError:
            raise Rejected("BAD_JSON", "cadena no UTF-8")
    elif isinstance(value, list):
        for item in value:
            _check(item, depth + 1)
    elif isinstance(value, dict):
        for key, item in value.items():
            if not isinstance(key, str):
                raise Rejected("BAD_JSON", "clave no textual")
            _check(key, depth + 1)
            _check(item, depth + 1)
    else:
        raise Rejected("BAD_JSON", f"tipo no permitido: {type(value).__name__}")


def canonical(value) -> bytes:
    _check(value)
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()


def _no_dupes(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise Rejected("BAD_JSON", "claves duplicadas")
    return result


def _no_float(_):
    raise Rejected("BAD_JSON", "no se admiten decimales: solo enteros (importes en unidades menores)")


def loads(data):
    try:
        value = json.loads(data, object_pairs_hook=_no_dupes, parse_float=_no_float,
                           parse_constant=_no_float)
    except (ValueError, RecursionError):
        raise Rejected("BAD_JSON", "JSON inválido")
    _check(value)
    return value


def H(*parts: bytes) -> str:
    digest = hashlib.sha3_256()
    for part in parts:
        digest.update(part)
    return digest.hexdigest()


def hobj(domain: str, value) -> str:
    return H(domain.encode(), b"\x00", canonical(value))
