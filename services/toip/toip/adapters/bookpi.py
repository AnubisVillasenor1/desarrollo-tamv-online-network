"""Adaptador PROPUESTO hacia BookPI. No se verificó la API real de BookPI en el repositorio."""
from typing import Any, Dict, List, Protocol


class BookPIAdapter(Protocol):
    def record_event(self, event: Dict[str, Any]) -> None: ...


class NullBookPI:
    def record_event(self, event: Dict[str, Any]) -> None:
        return None


class InMemoryBookPI:
    """Doble de prueba: guarda los eventos que se enviarían a BookPI."""
    def __init__(self):
        self.events: List[Dict[str, Any]] = []

    def record_event(self, event: Dict[str, Any]) -> None:
        self.events.append(event)
