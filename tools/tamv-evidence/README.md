# TAMV: instrumental de evidencia local (referencia independiente)

No es código extraído del repositorio TAMV ni sustituye BookPI, CROWN o el runtime Isabella.

## Uso

```bash
python -m unittest -v test_tamv_evidence.py
python tamv_evidence.py manifest .
python tamv_evidence.py record eventos.jsonl "evento de prueba"
python tamv_evidence.py verify eventos.jsonl
python tamv_evidence.py gate
```

La cadena SHA-256 detecta alteraciones respecto de su contenido previo, pero un administrador con acceso de escritura puede reescribirla por completo. No hay autenticación, firma digital, timestamp confiable, anclaje externo ni protección contra rollback. No usar para decisiones de seguridad productivas.

## Integración en el repositorio (2026-12-27)

Unificado desde el ZIP «Código Python y pruebas automatizadas» en `tools/tamv-evidence/`. Es
instrumental Python independiente y aislado: no sustituye `lib/isabella/haal/`, `lib/msr/` ni las
compuertas BookPI del repositorio, y ninguna ruta de Next.js lo ejecuta. Verificado con
`python3 -m unittest -v test_tamv_evidence.py` (4 tests verdes). Ver
`docs/architecture/unificacion-paquetes-2026-12-27.md`.
