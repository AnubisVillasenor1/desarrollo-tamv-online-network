# Isabella Native ML — núcleo de referencia ejecutable

Implementación de la Fase A de [TAMV-ISABELLA-NATIVE-ML-MASTER-v1.0](../docs/specs/TAMV-ISABELLA-NATIVE-ML-MASTER-v1.0.md): el núcleo mínimo de referencia descrito en la sección 5 de la especificación maestra, como paquete Python aislado y sin dependencias externas.

## Alcance y estado

| Pieza | Estado |
|---|---|
| Compuerta CROWN fail-closed (`governance.py`) | IMPLEMENTED / TESTED |
| Memoria acotada de la capa inmediata (`memory/bounded.py`) | IMPLEMENTED / TESTED |
| Cadena de evidencia local SHA3-512 (`provenance/bookpi.py`) | IMPLEMENTED / TESTED |
| Regresión logística binaria determinista (`engine.py`) | IMPLEMENTED / TESTED |
| TPG, BookPI persistente, API HTTP, registro y MLOps | SPECIFIED fuera de este paquete |

Contrato de honestidad: SPECIFIED ≠ IMPLEMENTED ≠ TESTED ≠ DEPLOYED ≠ PRODUCTION. Este paquete es una base comprobable, no el catálogo completo de algoritmos, no un ledger distribuido y no evidencia de despliegue.

## Ejecutar

```
cd isabella-native-ml
python -m venv .venv
source .venv/bin/activate
python -m pip install -e ".[test]"
pytest
```

Desde la raíz del repositorio también funciona `python -m pytest isabella-native-ml -q` (el `pyproject.toml` del paquete añade `src` al `pythonpath` de pytest).

## Qué hace cada módulo

- `isabella_native_ml.governance.evaluate_allow(context)` — deniega por defecto. Exige los cinco gates `identity`, `authority`, `policy`, `evidence`, `safety`, cada uno booleano `True`. Campo ausente, tipo incorrecto o valor falso devuelve `Decision(allowed=False, reason=..., policy_version="crown-v1")`. Son los mismos cinco factores constitucionales que aplica `lib/isabella/svp-gate.ts`.
- `isabella_native_ml.memory.bounded.BoundedMemory` — almacén con capacidad fija y número de secuencia monótono para la capa de memoria inmediata. No sustituye las seis capas con TTL/ACL/borrado de la especificación (§10).
- `isabella_native_ml.provenance.bookpi.EvidenceChain` — cadena de eventos con JSON canónico y SHA3-512. Vive en RAM, sin firmas ni anclaje externo; una hash-chain por sí sola no prueba autoría (§5.4).
- `isabella_native_ml.engine.NativeMLEngine` — regresión logística binaria por descenso de gradiente batch, sin aleatoriedad, con validación de entrada (`fit`/`predict_proba_one`).

## Relación con artefactos existentes

No duplica contratos ya presentes en el repositorio:

- CROWN en TypeScript: `lib/isabella/svp-gate.ts` (mismos factores); pruebas `tests/isabella-native-ml.test.mjs`.
- Motor nativo en TypeScript: `lib/isabella/native-ml.ts`, `docs/architecture/isabella-native-ml-runtime.md`, `migrations/0014_isabella_native_ml_registry.sql`.
- Manifiesto TPG y su validación semántica: `isabella-foundation-core/canon/dataset-manifest.schema.json` y `validate_manifest_contract` / `verify_manifest_signature` en `isabella-foundation-core/canon/tpg_bookpi_ingestor.py`.

## Pendiente (Fases B–F)

Adaptadores REST/MCP/proveedores, conexión a la CROWN y al BookPI persistentes, registro firmado de modelos, evaluación/drift, API de contrato y nodo edge Zephyr. Ninguno se declara implementado aquí.
