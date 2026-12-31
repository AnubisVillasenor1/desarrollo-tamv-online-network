# 08 · Pruebas automatizadas

Resultado de la última ejecución: **66 pruebas aprobadas, 0 fallidas** (`python -m pytest -q`).

| Archivo | Cobertura |
| --- | --- |
| test_canon_merkle.py | Orden y compacidad canónicos, orden UTF-16, rechazo de decimales y claves no textuales; pruebas de inclusión de Merkle para todos los índices de árboles de 1 a 40 hojas; rechazo de hojas, índices, rutas y raíces alteradas; separación de dominios |
| test_core.py | Firma y contenido; metadatos alterados; clave equivocada; determinismo con semilla fija; reglas PNSAO |
| test_service.py | Cadena original-derivado-resumen; linaje transitivo; derivado presentado como primario; contenido no registrado; antecedente inexistente y hash distinto; emisor no registrado, firma falsa y contenido distinto; suplantación; duplicados y fechas; origen en disputa; pruebas, puntos de control y anclaje simulado; alteración privilegiada del log; afirmaciones, línea base conservadora y rechazo de certificación de verdad |
| test_http_e2e.py | Flujo completo por HTTP: emisor, tres registros, verificaciones, linaje, prueba de Merkle, punto de control, integridad; códigos 400, 404 y 422 |
| test_vectors.py | Reproducibilidad de los vectores de prueba |

## Qué no cubren
Concurrencia intensa, rendimiento, bases distintas de SQLite, el adaptador FastAPI, adaptadores reales de BookPI y MSR, interoperabilidad con otros lenguajes, ataques de canal lateral y pruebas de penetración.
