# ISABELLA TERMINUS V6 — Evolución de Gobernanza TAMV

Implementación de los 10 ítems del informe ONU dentro de Isabella, bajo TAMV Online Network.

## Ejecutar pruebas
python -m unittest discover -s tests -t . -v

## Componentes
- tamv_gov/incidents.py — incidentes + risk pulse
- tamv_gov/crown.py — CROWN fail-closed
- tamv_gov/standards.py — registro de estándares
- tamv_gov/data.py — procedencia + diversidad
- tamv_gov/capacity.py — español + ALC
- tamv_gov/audit.py — informe de auditoría
- tamv_gov/interop.py — exportación interoperable
- tamv_gov/forum.py — foros y redes
- api/main.py — FastAPI
- docs/GOVERNANCE_EVOLUTION.md — documento canónico
