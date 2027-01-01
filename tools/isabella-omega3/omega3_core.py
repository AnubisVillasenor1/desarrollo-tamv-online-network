"""Isabella Omega-3: núcleo de decisión de referencia; no apto para producción.

Separa riesgo de acción (R0-R4) y estado de evidencia (E0-E3).
Fail-closed para acciones fuera del catálogo y evidencia desconocida.
Los aprobadores llegan ya autenticados: este módulo NO verifica identidades,
firmas, permisos externos, persistencia durable ni anclaje externo de la bitácora.
"""
from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from typing import FrozenSet

# El catálogo lo define la gobernanza, nunca el modelo.
CATALOGO = {
    "responder": 0,
    "redactar_borrador": 1,
    "publicar": 2,
    "mover_dinero": 3,
    "borrar_datos": 4,
}
EVIDENCIA = ("E0", "E1", "E2", "E3")
HUMANOS_REQUERIDOS = {0: 0, 1: 0, 2: 0, 3: 1, 4: 2}
GENESIS = "0" * 128


@dataclass(frozen=True)
class Solicitud:
    solicitante: str
    accion: str
    evidencia: str
    aprobadores: FrozenSet[str] = frozenset()


@dataclass(frozen=True)
class Decision:
    resultado: str  # permitir | revisar | denegar
    via: str  # rapida | profunda | ninguna
    motivo: str


def decidir(s: Solicitud, autorizados: FrozenSet[str]) -> Decision:
    """Decide una solicitud; no ejecuta la acción solicitada."""
    if not isinstance(s.solicitante, str) or not s.solicitante.strip():
        return Decision("denegar", "ninguna", "solicitante ausente")
    if s.accion not in CATALOGO:
        return Decision("denegar", "ninguna", "accion fuera del catalogo")
    if s.evidencia not in EVIDENCIA:
        return Decision("denegar", "ninguna", "estado de evidencia desconocido")

    riesgo = CATALOGO[s.accion]
    dudosa = s.evidencia in ("E2", "E3")
    if riesgo >= 2 and s.evidencia == "E3":
        return Decision("denegar", "ninguna", "fuentes en conflicto para una accion con efecto")
    if riesgo >= 3 and dudosa:
        return Decision("denegar", "ninguna", "evidencia insuficiente para alto impacto")

    # Nunca contar al solicitante ni identidades que no estén en la allowlist.
    validos = (s.aprobadores & autorizados) - {s.solicitante}
    faltan = HUMANOS_REQUERIDOS[riesgo] - len(validos)
    via = "profunda" if dudosa or riesgo >= 2 else "rapida"
    if faltan > 0:
        return Decision("revisar", via, f"faltan {faltan} aprobacion(es) humana(s)")
    return Decision("permitir", via, f"R{riesgo}/{s.evidencia}")


def _huella(previo: str, evento: dict) -> str:
    cuerpo = json.dumps(
        evento, sort_keys=True, ensure_ascii=False, separators=(",", ":")
    )
    return hashlib.sha3_512((previo + cuerpo).encode("utf-8")).hexdigest()


class Bitacora:
    """Cadena de hashes de referencia. No es almacenamiento inmutable.

    La cabeza debe anclarse fuera de este proceso para detectar reescrituras
    completas; use identificadores opacos, nunca datos personales.
    """

    def __init__(self) -> None:
        self.bloques: list[tuple[dict, str]] = []

    @property
    def cabeza(self) -> str:
        return self.bloques[-1][1] if self.bloques else GENESIS

    def anotar(self, s: Solicitud, d: Decision) -> str:
        evento = {
            "quien": s.solicitante,
            "accion": s.accion,
            "evidencia": s.evidencia,
            "aprobadores": sorted(s.aprobadores),
            "resultado": d.resultado,
            "motivo": d.motivo,
        }
        self.bloques.append((evento, _huella(self.cabeza, evento)))
        return self.cabeza

    def verificar(self, cabeza_anclada: str | None = None) -> bool:
        previo = GENESIS
        for evento, huella in self.bloques:
            if _huella(previo, evento) != huella:
                return False
            previo = huella
        return cabeza_anclada is None or cabeza_anclada == previo
