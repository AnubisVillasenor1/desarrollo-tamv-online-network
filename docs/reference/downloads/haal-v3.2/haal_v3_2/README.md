# Isabella HAAL V3.2 — núcleo funcional verificable

Este paquete implementa un núcleo de admisión, política firmada con HMAC, enrutamiento CPU determinista, decisiones choice/noul/score, cuotas, contrapresión y diario encadenado de evidencias. **No es un motor LLM ni un sandbox del sistema operativo**. No simula inferencia visual ni se atribuye capacidades GPU inexistentes.

## Requisitos
Node.js >=20. Sin dependencias npm externas. No se modifica el repositorio del usuario.

## Pruebas
`npm test`

## Servidor local
En PowerShell: `$env:HAAL_POLICY_KEY = 'clave-larga-de-prueba-no-usar-en-produccion-123456'` y después `npm start`.

El servidor se limita a 127.0.0.1:8787. La autoridad de política debe ejecutarse en un proceso de confianza separado; el endpoint no emite tokens. Para integrar con F1 se sustituye la autoridad de prueba por verificación de firmas de F1, con separación de claves.

## Estructura de la integración objetivo
- `src/core.mjs`: contratos, 14 polos, comprobación de tokens, selección CPU y decisión determinista.
- `src/server.mjs`: API local, sin endpoint para generar permisos.
- `tests/core.test.mjs`: pruebas negativas y de funcionamiento.

## Límites de seguridad
- HMAC es una demostración local de autenticidad, no reemplaza SPIFFE, mTLS, KMS ni la separación de autoridades.
- El timeout con Promise.race no interrumpe cómputo bloqueante ni sustituye aislamiento por proceso. El motor de inferencia real deberá ejecutarse en worker aislado con cancelación de OS.
- El journal encadenado es verificable en memoria, pero no es inmutable ni persistente. Conectar `native/msr-journal` tras auditoría.
- `detect()` informa sólo CPU; no inventa GPU, drivers ni backends disponibles.
- La validación del manifiesto no carga modelos: los adaptadores GGUF/ONNX quedan pendientes de implementar y probar.
- Las rutas citadas del repositorio TAMV son referencias de integración, no archivos inspeccionados.
