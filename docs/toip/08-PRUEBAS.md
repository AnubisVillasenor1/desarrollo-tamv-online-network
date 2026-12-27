# 08 · Pruebas automatizadas

Resultado de la última ejecución: **66 pruebas aprobadas, 0 fallidas** (`python -m pytest -q`).

| Archivo | Cobertura |
| --- | --- |
| test_canon_merkle.py | Orden y compacidad canónicos, orden UTF-16, rechazo de decimales y claves no textuales; pruebas de inclusión de Merkle para todos los índices de árboles de 1 a 40 hojas; rechazo de hojas, índices, rutas y raíces alteradas; separación de dominios |
| test_core.py | Firma y contenido; metadatos alterados; clave equivocada; determinismo con semilla fija; reglas PNSAO |
| test_service.py | Cadena original-derivado-resumen; linaje transitivo; derivado presentado como primario; contenido no registrado; antecedente inexistente y hash distinto; emisor no registrado, firma falsa y contenido distinto; suplantación; duplicados y fechas; origen en disputa; pruebas, puntos de control y anclaje simulado; alteración privilegiada del log; afirmaciones, línea base conservadora y rechazo de certificación de verdad |
| test_http_e2e.py | Flujo completo por HTTP: emisor, tres registros, verificaciones, linaje, prueba de Merkle, punto de control, integridad; códigos 400, 404 y 422 |
| test_vectors.py | Reproducibilidad de los vectores de prueba |

## Pruebas del port TypeScript (Node)

```
node --experimental-strip-types --test tests/toip-core.test.mjs tests/toip-http-contract.test.mjs
```

| Archivo | Cobertura |
| --- | --- |
| tests/toip-core.test.mjs | Vectores 0.2 en el port TS (canónico, hash, firma, key_id); rechazo de payload alterado; pruebas de Merkle en todos los índices de árboles de 1 a 16 hojas; estados VERIFIED_PRIMARY, VERIFIED_DERIVED, AUTHORITY_CLAIM_REJECTED, PROVENANCE_UNACCREDITED, CONTESTED_ORIGIN y LINEAGE_VALID; reglas de admisión (duplicado, derivado anterior, contenido distinto, emisor no registrado); prueba de inclusión, punto de control firmado, integridad, conjunto de afirmaciones y evaluación de línea base |
| tests/toip-http-contract.test.mjs | `parseVerifyPayload`, `parseRecordPayload`, límites de tamaño, códigos de error HTTP (413/422/503/500 sin filtrar internos), cabeceras `no-store` y `nosniff`, `resolveToipOperatorSigner` (cierre en producción, efímero en desarrollo), autorización de las rutas de escritura y límite de tasa de las de lectura, documentación OpenAPI, página `/toip` y enlaces en sitemap y navegación, migración append-only |

La página `/toip` se verificó además en navegador: verificación de un texto no registrado, punto de control firmado, integridad del log y estado del servicio.

## Qué no cubren
Concurrencia intensa, rendimiento, bases distintas de SQLite, el adaptador FastAPI, adaptadores reales de BookPI y MSR, interoperabilidad con otros lenguajes, ataques de canal lateral y pruebas de penetración.
