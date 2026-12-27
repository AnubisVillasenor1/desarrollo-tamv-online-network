"""Serialización canónica (subconjunto compatible con RFC 8785 JCS).

Soporta objetos, listas, cadenas, enteros, booleanos y null. Prohíbe números
de coma flotante para evitar ambigüedad. Las claves se ordenan por unidades
de código UTF-16, como exige RFC 8785. No es una implementación certificada
de JCS: las cadenas se serializan con json.dumps(ensure_ascii=False).
"""
import json
from typing import Any


def _ser(o: Any) -> str:
    if o is None:
        return "null"
    if o is True:
        return "true"
    if o is False:
        return "false"
    if isinstance(o, int):
        return str(o)
    if isinstance(o, float):
        raise TypeError("TOIP prohibe números de coma flotante en datos canónicos")
    if isinstance(o, str):
        return json.dumps(o, ensure_ascii=False)
    if isinstance(o, (list, tuple)):
        return "[" + ",".join(_ser(x) for x in o) + "]"
    if isinstance(o, dict):
        for k in o:
            if not isinstance(k, str):
                raise TypeError("Las claves deben ser cadenas")
        keys = sorted(o, key=lambda k: k.encode("utf-16-be"))
        return "{" + ",".join(json.dumps(k, ensure_ascii=False) + ":" + _ser(o[k]) for k in keys) + "}"
    raise TypeError(f"Tipo no serializable: {type(o).__name__}")


def canonical_bytes(obj: Any) -> bytes:
    return _ser(obj).encode("utf-8")
