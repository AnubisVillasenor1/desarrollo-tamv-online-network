# ISABELLA TERMINUS V6 — Evolución de Gobernanza TAMV (Informe ONU)

Implementación de los 10 ítems priorizados del informe ONU "Governing AI for Humanity" dentro de Isabella Terminus V6, bajo branding TAMV Online Network.

## Estado honesto
- health_readiness: failed (no desplegable)
- production_safe: false
- Auditoría externa: no iniciada
- Autor único: sí

## Los 10 ítems implementados (referencia local)
1. Registro de incidentes + risk pulse (BookPI)
2. Supervisión humana fail-closed (CROWN)
3. Registro de estándares (TINA + FGAIS)
4. Marco de datos: procedencia, consentimiento, diversidad
5. CROWN como oficina interna (coordina, no ejecuta)
6. Capacidad y documentación en español + sandbox
7. Auditoría externa + informe anual (pendiente externo)
8. Interoperabilidad y reporte de incidentes
9. Alineación ALC: español, ODS, casos locales
10. Participación en foros y redes externas

## API
Ver `api/main.py` — FastAPI con endpoints para cada ítem.

## Tests
`python -m unittest discover -s tests -t . -v`

## Declaración
TAMV Online Network es el titular. Implementación local de referencia; no producción.
