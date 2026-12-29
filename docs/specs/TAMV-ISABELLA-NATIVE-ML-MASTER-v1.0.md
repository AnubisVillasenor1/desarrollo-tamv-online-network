# TAMV Online Network · Instrumento Fundacional y Técnico

Especificación maestra operativa de Isabella Native ML, gobernanza heptafederada, BookPI/TPG y API unificada

- **Identificador:** TAMV-ISABELLA-NATIVE-ML-MASTER-v1.0
- **Emisión:** diciembre de 2026
- **Nodo Cero:** Real del Monte (Mineral del Monte), Hidalgo, México
- **Estado:** especificación consolidada con núcleo de referencia ejecutable; no equivale a despliegue en producción.

> **Regla de honestidad técnica:** SPECIFIED ≠ IMPLEMENTED ≠ TESTED ≠ DEPLOYED ≠ PRODUCTION. Ninguna sección de este documento prueba que el código esté integrado en un repositorio o desplegado.

## Nota de archivo en el repositorio

Este documento se incorpora como especificación versionada. La copia recibida llegó con cuatro constantes enmascaradas (`ALLOW`, `GATES`, `T`, `GENESIS_HASH`) y tres palabras sueltas enmascaradas en el texto; se reconstruyeron a partir del propio texto y de las pruebas que lo acompañan, y se alinearon con los factores constitucionales ya usados en el repositorio (`lib/isabella/svp-gate.ts`: IDENTITY, AUTHORITY, POLICY, EVIDENCE, SAFETY). Las reconstrucciones son:

- `GATES = ("identity", "authority", "policy", "evidence", "safety")` (coincide con `ctx` del ejemplo de prueba).
- `ALLOW = IDENTITY × AUTHORITY × POLICY × EVIDENCE × SAFETY` (los cinco gates booleanos y verdaderos).
- `T = TypeVar("T")`.
- `GENESIS_HASH = "0" * 128` (128 hex, igual que los digests SHA3-512).

Artefactos existentes con los que se reconcilia, para no duplicar compuertas ni contratos:

| Sección | Artefacto ya presente en el repositorio |
|---|---|
| §5 núcleo ejecutable | `isabella-native-ml/` (paquete Python aislado, `src/isabella_native_ml/`, `tests/test_core.py`) |
| §5.2 compuerta CROWN | `lib/isabella/svp-gate.ts` (mismos cinco factores); `isabella_native_ml.governance.evaluate_allow` es el reflejo fail-closed en Python |
| §6 manifiesto TPG | `isabella-foundation-core/canon/dataset-manifest.schema.json` y `isabella-foundation-core/canon/tpg_bookpi_ingestor.py` (`validate_manifest_contract`, `verify_manifest_signature`) |
| §4 motor nativo en TypeScript | `lib/isabella/native-ml.ts`, `docs/architecture/isabella-native-ml-runtime.md`, `migrations/0014_isabella_native_ml_registry.sql` |
| §10 memoria acotada | `isabella_native_ml.memory.bounded.BoundedMemory` |

Estado tras esta incorporación: §5 (núcleo de referencia) queda **TESTED** en su alcance acotado (14 pruebas en `isabella-native-ml/tests`); el resto del catálogo permanece **SPECIFIED** o con el estado propio de cada módulo existente. Nada aquí se declara **DEPLOYED** ni **PRODUCTION**.

---

## 0. Alcance, fuentes y límites

Esta versión consolida el texto aportado en esta conversación, el archivo de biblioteca `machinelearning-isabella.docx` y referencias disponibles en `README_TAMV_ONLINE_NETWORK_INSTITUCIONAL_FINAL.md`. Los materiales consultados cubren Native ML Engine, fallback determinista, fit/predict/explain/monitor, ML clásico, explicabilidad, drift, FGAIS, CROWN, AEGIS, BookPI, TPG, gobernanza heptafederada y Zephyr RTOS.

Límite importante: no se encontró una conexión de Google Drive disponible en esta sesión. No se puede afirmar que se hayan revisado todas las carpetas de `ecastillotrejo1983@gmail.com`. Esta consolidación usa los documentos disponibles en la biblioteca y el texto adjunto. Para cubrir Drive exhaustivamente, debe conectarse esa fuente o exportarse/subirse el resto de los archivos.

Este documento incluye: arquitectura objetivo; catálogo de 20 subsistemas; contrato Native ML; código mínimo de referencia; esquema TPG reforzado; BookPI; API; memoria; Zero Trust; criptografía; Zephyr/edge; MLOps; pruebas; CI; riesgos y hoja de ruta.

## 1. Constitución técnica de TAMV e Isabella

TAMV Online Network se plantea como infraestructura digital soberana, ciencia abierta y gobernanza tecnológica, con Nodo Cero en Real del Monte, Hidalgo. Los principios institucionales deben traducirse a contratos, código, pruebas y evidencia, no quedarse en declaraciones.

### 1.1 Invariantes

- **Fail-closed:** si identidad, autoridad, política, evidencia o seguridad no pueden verificarse, se deniega o degrada la operación.
- **Separación de estados:** capacidad no implica autoridad; autoridad no implica ejecución; ejecución no implica evidencia; evidencia no implica aprendizaje; aprendizaje no implica promoción a producción.
- **Procedencia:** cada dataset, modelo, decisión y artefacto relevante tiene ID, versión, digest, origen, licencia y política aplicable.
- **Privacidad:** minimizar datos; no registrar secretos ni cadenas privadas de pensamiento. La auditoría registra fuentes, versiones, reglas aplicadas, herramientas, decisión y justificación resumida.
- **Supervisión humana proporcional al riesgo:** acciones financieras, irreversibles, legales, de identidad o de seguridad exigen aprobación explícita.
- **Reproducibilidad:** fijar código, dependencias, semillas, datos y configuración cuando se requiera repetir un experimento.
- **Degradación honesta:** un motor nativo acotado no debe fingir equivalencia con un LLM generativo ni con un proveedor no disponible.
- **Soberanía verificable:** documentar dependencias, rutas de salida, formatos exportables y pruebas de recuperación. No afirmar independencia total mientras haya dependencias críticas no reemplazables.

### 1.2 Compuerta constitucional

```
ALLOW = IDENTITY × AUTHORITY × POLICY × EVIDENCE × SAFETY
```

Todos los gates deben existir, ser booleanos y ser verdaderos. Un campo ausente jamás equivale a autorización.

## 2. Arquitectura objetivo

### 2.1 Capas

- **Transporte:** REST/OpenAPI, WebSocket, MCP, gRPC y eventos; GraphQL, MQTT y AMQP cuando exista necesidad concreta.
- **CROWN Gateway:** autenticación, autorización, evaluación de políticas, presupuestos y decisión de permitir/denegar.
- **AEGIS:** análisis de entradas, contexto recuperado, argumentos de herramientas, fuentes y salidas; aislamiento de plugins y defensa contra inyección indirecta.
- **Meta-orquestador:** selección de agentes/proveedores, presupuesto, prioridades, cancelación y coordinación federada.
- **Native ML Engine:** ML clásico determinista, preprocesamiento, clasificación, regresión, anomalías, explicabilidad y fallback local.
- **IQS-MLE/HDC-VSA:** línea experimental separada del núcleo estable; requiere benchmarks y evidencia antes de promoverla.
- **Memoria multidimensional:** inmediata, contextual, semántica, episódica, institucional y estratégica, cada una con retención, permisos y purga.
- **BookPI/Provenance:** eventos append-only, hashes, firmas, recibos y exportación de paquetes de auditoría.
- **Model Registry/MLOps:** manifiestos, evaluación, artefactos firmados, canary/shadow, rollback y promoción aprobada.
- **Persistencia/infraestructura:** PostgreSQL, almacenamiento de objetos, colas duraderas y nodos edge desacoplados por interfaces.

### 2.2 Registro canónico de federaciones

Los materiales contienen dos taxonomías diferentes para F1–F7. No se deben mezclar con los mismos IDs. Para interoperar con el mapa técnico previo, se recomienda congelar esta asignación:

| ID | Dominio canónico | Responsabilidad |
|---|---|---|
| F1 | Identidad y acceso | DID/SSI/VC, usuarios, agentes, procesos, herramientas y datos |
| F2 | Política y gobernanza | CROWN, delegaciones, aprobaciones y cumplimiento |
| F3 | Cómputo y seguridad | ejecución aislada, AEGIS, OPSEC y límites |
| F4 | Conocimiento y memoria | RAG, memoria, corpus y fuentes |
| F5 | Isabella/cognición | Native ML, planificación, agentes y evaluación |
| F6 | Economía y red | cuotas, recursos, mensajería y liquidación |
| F7 | Aplicaciones y evidencia | aplicaciones, plugins, BookPI y publicación de recibos |

La vista alternativa —Cognitiva, Gobierno, Seguridad, Memoria, Operacional, Infraestructural y Estratégica— se conserva como clasificación funcional, no como segundo significado de los IDs. Cambiar el mapa canónico exige migración versionada y pruebas de compatibilidad.

### 2.3 Meta-orquestador heptafederado

Debe resolver identidad y riesgo, consultar capacidades reales, asignar presupuestos, seleccionar proveedor o motor nativo, ejecutar en sandbox, cancelar/degradar/escalar, registrar decisión y resultado y nunca autoaprobar cambios de política, claves raíz o promoción a producción. El consenso federado requiere modelo de amenaza, quórum, identidad de validadores, protección Sybil, manejo de particiones, replay protection y semántica de finalización.

## 3. Catálogo de los 20 subsistemas

| Nº | Subsistema | Contrato mínimo / criterio de aceptación |
|---|---|---|
| 1 | Meta-orquestador heptafederado | Plan, capacidades, presupuesto y cancelación; no invoca herramientas sin permiso. |
| 2 | Gobernanza constitucional | Política versionada; ausencia o error = denegación. |
| 3 | Identidad universal | DID/VC, audiencia, expiración y revocación; credencial inválida rechazada. |
| 4 | Zero Trust | Verificación por solicitud; sin confianza implícita por IP/red. |
| 5 | Criptografía y claves | Rotación, vault y revocación; secretos fuera de logs. |
| 6 | Observabilidad | Logs, métricas, traces y correlation ID con redacción. |
| 7 | Auditoría cognitiva | Reconstrucción por fuentes, reglas, modelo y herramientas; sin cadena privada de pensamiento. |
| 8 | Memoria multidimensional | Seis capas con TTL, permisos y purga verificable. |
| 9 | Resiliencia antifrágil | Fallos en cuarentena; no modificar políticas automáticamente sin revisión. |
| 10 | Autoevaluación continua | Self-check/test/validation; fallo degrada o retira el componente. |
| 11 | Razón de Estado Digital | Riesgo, impacto, coste y beneficio; aprobación para acciones sensibles. |
| 12 | Seguridad operacional | Sandbox real, red denegada por defecto, límites y contención. |
| 13 | Federaciones autónomas | Cloud/privada/edge/móvil; fallo de dependencia no se reporta como saludable. |
| 14 | Continuidad operativa | Backup, restore test, failover y recuperación medida. |
| 15 | Gestión de capacidades | Catálogo de herramientas y permisos; capacidad no es permiso. |
| 16 | Economía computacional | Cuotas CPU/RAM/GPU/tokens/energía/almacenamiento. |
| 17 | Planificación estratégica | Objetivos y tareas con dependencias; aprobación para acciones irreversibles. |
| 18 | Metaaprendizaje | Evaluación offline, dataset versionado y rollback. |
| 19 | Interoperabilidad | REST/MCP/gRPC/eventos versionados y pruebas de contrato. |
| 20 | Soberanía operacional | Portabilidad, exportación, recuperación y ruta de salida probada. |

## 4. Isabella Native ML Engine

### 4.1 Alcance realista

El motor nativo no es un sustituto general de un LLM. Su primera versión debe ejecutar tareas acotadas, locales, reproducibles y explicables: clasificación tabular, regresión, clustering, detección de anomalías/drift, evaluación, selección de modelos, explicación de variables y telemetría. El pronóstico requiere implementación y evaluación propias. Generación libre, MoE a gran escala, entrenamiento distribuido FP8, HDC/VSA y metaaprendizaje avanzado permanecen experimentales hasta contar con artefactos, benchmarks y recursos comprobados.

### 4.2 Estructura de paquete

```
isabella-native-ml/
├── pyproject.toml
├── README.md
├── src/isabella_native_ml/
│   ├── __init__.py
│   ├── governance.py
│   ├── engine.py
│   ├── memory/bounded.py
│   ├── provenance/bookpi.py
│   ├── models/registry.py
│   ├── monitoring/drift.py
│   └── adapters/{rest,mcp,providers}.py
└── tests/
    ├── test_governance.py
    ├── test_memory.py
    ├── test_bookpi.py
    └── test_engine.py
```

### 4.3 API pública

```
fit(X, y, algorithm, config) -> ModelArtifact
predict(model_id, X, request_context) -> PredictionReceipt
explain(model_id, X, method) -> Explanation
evaluate(model_id, dataset_version) -> EvaluationReport
monitor(model_id, telemetry) -> MonitoringReport
register_model(artifact, manifest) -> RegistryReceipt
rollback(model_id, target_version, approval) -> RollbackReceipt
```

Las operaciones que cambian estado exigen identidad, autorización, política y evidencia. La API pública atraviesa CROWN/AEGIS.

### 4.4 Perfiles de dependencias

- **Mínimo local:** Python 3.11+ y biblioteca estándar.
- **ML clásico:** NumPy/scikit-learn con versiones fijadas; pandas/scipy solo si hacen falta.
- **Deep learning:** PyTorch o JAX/TensorFlow como extras separados; no instalar todos por defecto.
- **API:** FastAPI/Pydantic o el runtime existente del repositorio.
- **Edge:** C/C++ sobre Zephyr, superficie reducida y sin runtime Python en el microcontrolador.

## 5. Núcleo de referencia ejecutable

Este núcleo no requiere dependencias externas. Incluye compuerta fail-closed, memoria acotada, cadena de evidencia SHA3-512 y regresión logística binaria determinista. Es una base comprobable, no el catálogo completo de algoritmos ni un ledger distribuido.

### 5.1 pyproject.toml

```toml
[build-system]
requires = ["setuptools>=69", "wheel"]
build-backend = "setuptools.build_meta"

[project]
name = "isabella-native-ml"
version = "1.0.0"
requires-python = ">=3.11"
dependencies = []

[project.optional-dependencies]
test = ["pytest>=8.0"]

[tool.pytest.ini_options]
testpaths = ["tests"]
addopts = "-q"
```

### 5.2 governance.py

```python
from dataclasses import dataclass
from typing import Mapping, Any

@dataclass(frozen=True)
class Decision:
    allowed: bool
    reason: str
    policy_version: str

GATES = ("identity", "authority", "policy", "evidence", "safety")

def evaluate_allow(context: Mapping[str, Any]) -> Decision:
    if not isinstance(context, Mapping):
        return Decision(False, "invalid_context", "crown-v1")
    if any(k not in context for k in GATES):
        return Decision(False, "missing_gate", "crown-v1")
    if any(type(context[k]) is not bool for k in GATES):
        return Decision(False, "invalid_gate_type", "crown-v1")
    failed = [k for k in GATES if context[k] is not True]
    if failed:
        return Decision(False, "gate_denied:" + ",".join(failed), "crown-v1")
    return Decision(True, "all_gates_passed", "crown-v1")
```

### 5.3 memory/bounded.py

```python
from collections import deque
from dataclasses import dataclass
from typing import Generic, TypeVar

T = TypeVar("T")

@dataclass(frozen=True)
class MemoryItem(Generic[T]):
    sequence: int
    value: T

class BoundedMemory(Generic[T]):
    def __init__(self, capacity: int = 42):
        if type(capacity) is not int or capacity < 1:
            raise ValueError("capacity debe ser entero >= 1")
        self._items: deque[MemoryItem[T]] = deque(maxlen=capacity)
        self._sequence = 0

    def append(self, value: T) -> MemoryItem[T]:
        self._sequence += 1
        item = MemoryItem(self._sequence, value)
        self._items.append(item)
        return item

    def snapshot(self) -> tuple[MemoryItem[T], ...]:
        return tuple(self._items)

    def clear(self) -> None:
        self._items.clear()

    def __len__(self) -> int:
        return len(self._items)
```

### 5.4 provenance/bookpi.py

```python
import hashlib, json, time
from dataclasses import dataclass
from typing import Any

GENESIS_HASH = "0" * 128

def canonical_json(value: Any) -> bytes:
    return json.dumps(
        value, ensure_ascii=False, sort_keys=True,
        separators=(",", ":"), allow_nan=False
    ).encode("utf-8")

@dataclass(frozen=True)
class EvidenceEvent:
    sequence: int
    timestamp_ms: int
    event_type: str
    payload: dict[str, Any]
    previous_hash: str
    entry_hash: str

class EvidenceChain:
    """Cadena local de evidencia; no es almacenamiento WORM distribuido."""
    def __init__(self):
        self._events: list[EvidenceEvent] = []

    @property
    def head(self) -> str:
        return self._events[-1].entry_hash if self._events else GENESIS_HASH

    def append(self, event_type: str, payload: dict[str, Any]) -> EvidenceEvent:
        if not event_type or not isinstance(payload, dict):
            raise ValueError("event_type y payload son obligatorios")
        body = {
            "sequence": len(self._events) + 1,
            "timestamp_ms": int(time.time() * 1000),
            "event_type": event_type, "payload": payload,
            "previous_hash": self.head,
        }
        digest = hashlib.sha3_512(canonical_json(body)).hexdigest()
        event = EvidenceEvent(
            body["sequence"], body["timestamp_ms"], event_type,
            payload, body["previous_hash"], digest
        )
        self._events.append(event)
        return event

    def verify(self) -> bool:
        previous = GENESIS_HASH
        for seq, event in enumerate(self._events, 1):
            body = {
                "sequence": event.sequence, "timestamp_ms": event.timestamp_ms,
                "event_type": event.event_type, "payload": event.payload,
                "previous_hash": event.previous_hash,
            }
            if event.sequence != seq or event.previous_hash != previous:
                return False
            if hashlib.sha3_512(canonical_json(body)).hexdigest() != event.entry_hash:
                return False
            previous = event.entry_hash
        return True
```

El código anterior mantiene los eventos en RAM. En producción debe persistirse de forma transaccional, protegerse contra escrituras concurrentes, firmarse con claves gestionadas por KMS/HSM/Vault y verificarse tras restauración. Una hash-chain por sí sola no prueba autoría ni impide que quien controle todo reescriba toda la cadena.

### 5.5 engine.py

```python
from dataclasses import dataclass
from math import exp
from typing import Sequence

Vector = Sequence[float]

@dataclass(frozen=True)
class LogisticModel:
    weights: tuple[float, ...]
    bias: float
    feature_count: int
    threshold: float = 0.5

    def predict_proba_one(self, row: Vector) -> float:
        if len(row) != self.feature_count:
            raise ValueError("feature_count no coincide")
        z = self.bias + sum(w * float(x) for w, x in zip(self.weights, row))
        if z >= 0:
            return 1.0 / (1.0 + exp(-z))
        ez = exp(z)
        return ez / (1.0 + ez)

    def predict(self, rows: Sequence[Vector]) -> list[int]:
        return [int(self.predict_proba_one(row) >= self.threshold) for row in rows]

class NativeMLEngine:
    """Regresión logística binaria por descenso de gradiente batch."""
    def fit(self, X: Sequence[Vector], y: Sequence[int], *,
            learning_rate: float = 0.1, epochs: int = 500,
            threshold: float = 0.5) -> LogisticModel:
        if not X or len(X) != len(y):
            raise ValueError("X e y deben ser no vacíos y tener igual longitud")
        if type(epochs) is not int or epochs < 1 or learning_rate <= 0:
            raise ValueError("epochs y learning_rate inválidos")
        n_features = len(X[0])
        if n_features < 1 or any(len(row) != n_features for row in X):
            raise ValueError("X debe ser matriz rectangular no vacía")
        if any(label not in (0, 1) for label in y):
            raise ValueError("solo se admiten etiquetas 0/1")
        weights, bias, n = [0.0] * n_features, 0.0, len(X)
        for _ in range(epochs):
            grad_w, grad_b = [0.0] * n_features, 0.0
            for row, label in zip(X, y):
                z = bias + sum(w * float(x) for w, x in zip(weights, row))
                p = 1 / (1 + exp(-z)) if z >= 0 else exp(z) / (1 + exp(z))
                error = p - int(label)
                for j, x in enumerate(row):
                    grad_w[j] += error * float(x)
                grad_b += error
            weights = [w - learning_rate * g / n for w, g in zip(weights, grad_w)]
            bias -= learning_rate * grad_b / n
        return LogisticModel(tuple(weights), bias, n_features, threshold)
```

### 5.6 Pruebas tests/test_core.py

```python
from isabella_native_ml.governance import evaluate_allow
from isabella_native_ml.memory.bounded import BoundedMemory
from isabella_native_ml.provenance.bookpi import EvidenceChain
from isabella_native_ml.engine import NativeMLEngine

def test_fail_closed():
    assert not evaluate_allow({}).allowed
    ctx = dict(identity=True, authority=True, policy=True, evidence=True, safety=False)
    assert not evaluate_allow(ctx).allowed

def test_memory_capacity():
    m = BoundedMemory[int](2)
    m.append(10); m.append(20); m.append(30)
    assert [x.value for x in m.snapshot()] == [20, 30]

def test_evidence_chain():
    c = EvidenceChain()
    c.append("prediction", {"model_id": "demo-v1", "label": 1})
    c.append("policy", {"allowed": True})
    assert c.verify()

def test_logistic_engine():
    X, y = [[0.0], [1.0], [2.0], [3.0]], [0, 0, 1, 1]
    model = NativeMLEngine().fit(X, y, epochs=1000, learning_rate=0.2)
    assert model.predict([[0.0], [3.0]]) == [0, 1]
```

### 5.7 Ejecutar

```
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -e ".[test]"
pytest
```

El resultado esperado son cuatro pruebas aprobadas. No se afirma que hayan sido ejecutadas en el entorno del usuario; deben correrse tras incorporar estos archivos al repositorio.

## 6. Manifiesto TPG

El esquema compartido requiere `manifest_version`, `dataset_id`, `federation_scope`, `source_uri`, `license_spdx`, `consent_verified`, `provenance_chain`, `sha3_512_digest`, `bookpi_prev_hash`, `bookpi_entry_hash` y `created_at_utc`.

### 6.1 Validaciones semánticas necesarias

- `created_at_utc` debe ser RFC 3339 UTC con sufijo `Z`.
- `source_uri` debe validarse como URI y además contra política de fuentes; `minLength` no basta.
- `consent_verified: true` solo lo emite un proceso de consentimiento autorizado.
- Los hashes SHA3-512 requieren 128 caracteres hex minúscula.
- Firma y clave pública deben aparecer juntas y la firma debe verificarse sobre bytes canónicos.
- `TAMV-SOVEREIGN-OWNED` no es un identificador SPDX estándar; debe documentarse como licencia interna versionada.
- `record_count` y `token_estimate`, si aparecen, deben corresponder al artefacto real.
- JSON Schema no valida consentimiento real, digest del archivo, firma ni cadena BookPI; esos controles son de aplicación.

### 6.2 Esquema JSON Schema 2020-12 recomendado

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://tamv.online/schemas/tpg-dataset-manifest-v1.json",
  "title": "TAMV Provenance Genome Dataset Manifest",
  "type": "object",
  "additionalProperties": false,
  "required": ["manifest_version", "dataset_id", "federation_scope", "source_uri",
    "license_spdx", "consent_verified", "provenance_chain", "sha3_512_digest",
    "bookpi_prev_hash", "bookpi_entry_hash", "created_at_utc"],
  "properties": {
    "manifest_version": {"const": "1.0.0"},
    "dataset_id": {"type": "string", "minLength": 4, "maxLength": 200},
    "federation_scope": {"enum": ["F1", "F2", "F3", "F4", "F5", "F6", "F7", "SHARED"]},
    "source_uri": {"type": "string", "format": "uri"},
    "license_spdx": {"enum": ["CC-BY-4.0", "CC0-1.0", "Apache-2.0", "MIT",
      "BSD-3-Clause", "TAMV-SOVEREIGN-OWNED"]},
    "consent_verified": {"const": true},
    "provenance_chain": {"type": "array", "minItems": 1,
      "items": {"type": "string", "minLength": 1}},
    "record_count": {"type": "integer", "minimum": 1},
    "token_estimate": {"type": "integer", "minimum": 1},
    "sha3_512_digest": {"type": "string", "pattern": "^[a-f0-9]{128}$"},
    "bookpi_prev_hash": {"type": "string", "pattern": "^[a-f0-9]{128}$"},
    "bookpi_entry_hash": {"type": "string", "pattern": "^[a-f0-9]{128}$"},
    "ed25519_signature_b64": {"type": "string", "minLength": 1},
    "ed25519_public_key_hex": {"type": "string", "pattern": "^[a-f0-9]{64}$"},
    "created_at_utc": {"type": "string", "format": "date-time"}
  },
  "allOf": [
    {"if": {"required": ["ed25519_signature_b64"]},
     "then": {"required": ["ed25519_public_key_hex"]}},
    {"if": {"required": ["ed25519_public_key_hex"]},
     "then": {"required": ["ed25519_signature_b64"]}}
  ]
}
```

Activar explícitamente la validación de `format` en el validador. La firma debe definirse sobre una serialización canónica única; JSON Schema no verifica firmas criptográficas.

## 7. BookPI: evidencia y correcciones críticas al firmware

Cada evento debe incluir `event_id`, `correlation_id`, `timestamp_utc`, actor/servicio/federación, tipo y versión de esquema, digest de entrada, modelo y política, decisión, herramientas utilizadas, digest de resultado, `previous_hash`, `entry_hash` y `signature_key_id`. No registrar secretos ni cadena privada de pensamiento.

### 7.1 Protocolo de integridad

- Definir serialización canónica (por ejemplo, RFC 8785 o wire format binario versionado).
- Calcular hash del cuerpo canónico antes de añadir hash y firma.
- Firmar con clave administrada por KMS/HSM/Vault; almacenar `key_id`, algoritmo y vigencia.
- Persistir con transacción y control de concurrencia.
- Anclar periódicamente checkpoints/Merkle roots en almacenamiento independiente.
- Probar recuperación, rotación y revocación de claves.

### 7.2 Defectos del fragmento C recibido

- El comentario afirma trama de 168 bytes, pero el tamaño real debe comprobarse con `static_assert(sizeof(...))` y pruebas de serialización.
- `prev_hash[32]`/SHA-256 no coincide con TPG SHA3-512 de 64 bytes; decidir algoritmo por versión de protocolo.
- Se calcula hash antes de finalizar `route_interface`, que luego se modifica: el hash no describe el paquete final.
- El campo `ed25519_sig` existe, pero el fragmento no firma ni verifica una firma real.
- `memset_s` no está garantizado en todos los toolchains de Zephyr; usar borrado seguro soportado y verificar optimizaciones.
- LittleFS no es "inmutable"; es persistente, pero susceptible a modificación. Firmas, encadenamiento, ACL y anclaje externo dan evidencia de alteración.
- `global_seq` y `last_chain_hash` en RAM se pierden al reiniciar; recuperar último estado validado y proteger anti-replay.
- La ruta CoAP/DTLS y el ACK firmado están comentados como futuro, no implementados en el fragmento.
- Configurar el watchdog no demuestra salud; hace falta supervisor real y política de alimentación.
- La cola offline requiere formato versionado, longitud, protección ante escrituras parciales, límites y estrategia de desgaste Flash.

## 8. Criptografía, Zero Trust y plugins

- Kyber es el nombre histórico de la familia estandarizada como ML-KEM (FIPS 203).
- Dilithium corresponde a ML-DSA (FIPS 204).
- SPHINCS+ corresponde a SLH-DSA (FIPS 205).
- Falcon debe mantenerse como adaptador experimental/alternativo hasta confirmar estandarización y validación de la implementación elegida.
- Ed25519/X25519 sirven para compatibilidad clásica/híbrida, pero no deben describirse como resistentes por sí solos a un adversario cuántico relevante.
- No implementar criptografía propia; fijar bibliotecas y versiones revisadas.
- Rotación de claves cada 15 minutos (sesión) y 24 horas (servicio) son parámetros iniciales, no una garantía universal. Definir solapamiento de verificación, revocación, propagación, recuperación, inventario y pruebas.
- Cada plugin necesita identidad propia, permisos explícitos, red denegada por defecto, filesystem temporal, límites CPU/RAM/tiempo/salida, credenciales de corta duración, hash/firma del paquete, revisión de dependencias y salida validada. `isolated-worker` no constituye por sí solo un sandbox de seguridad.

## 9. API unificada de referencia

| Método | Endpoint propuesto | Uso | Gate |
|---|---|---|---|
| GET | `/health/live` | proceso vivo | sin datos sensibles |
| GET | `/health/ready` | dependencias esenciales | falla si CROWN/BookPI requeridos no están listos |
| POST | `/v1/ml/predict` | predicción gobernada | identidad, autoridad, política, evidencia y safety |
| POST | `/v1/ml/evaluate` | evaluación offline | permiso de evaluación |
| GET | `/v1/models/{id}` | metadatos | autorización por ámbito |
| POST | `/v1/models/{id}/promote` | promoción | evaluación, evidencia y aprobación humana |
| POST | `/v1/models/{id}/rollback` | rollback | rol, motivo y recibo |
| POST | `/v1/bookpi/events` | anexar evento | servicio autenticado y firma |
| GET | `/v1/bookpi/verify/{event_id}` | verificación | acceso autorizado |
| GET | `/v1/federations/capabilities` | catálogo | filtrar por permisos |

Son contratos propuestos, no afirmación de rutas ya existentes. Si el repo tiene rutas equivalentes, adaptar el contrato en lugar de duplicar. REST/OpenAPI es contrato público; MCP expone herramientas de privilegio mínimo; gRPC sirve comunicación interna; WebSocket requiere autenticación, límites y cierre seguro; GraphQL necesita límites de coste/profundidad y autorización por campo. Ningún transporte evita CROWN.

## 10. Memoria multidimensional

| Capa | Finalidad | Controles |
|---|---|---|
| Inmediata | estado de petición | purga al terminar |
| Contextual | sesión autorizada | TTL y aislamiento por tenant |
| Semántica | hechos/documentos indexados | licencia, fuente, versión y ACL |
| Episódica | eventos resumidos | consentimiento, exportación y borrado |
| Institucional | políticas/documentación aprobada | versionado y revisión humana |
| Estratégica | objetivos y métricas agregadas | acceso restringido y minimización |

Cada capa debe tener propietario, finalidad, retención, TTL, exportación, borrado y auditoría. No reutilizar datos personales para aprendizaje fuera de su autorización original.

## 11. MLOps y promoción segura

Estados: `DRAFT → TRAINED → EVALUATED → SIGNED → STAGED → CANARY/SHADOW → APPROVED → PRODUCTION → DEPRECATED`.

Cada transición registra responsable, autoridad, hashes de datos/código/dependencias/artefacto, parámetros, semillas, métricas, conjunto de evaluación, decisión CROWN, aprobación y rollback. `fit()` no puede modificar directamente producción.

Validaciones mínimas: esquema/calidad del dataset, separación train/validation/test, métricas adecuadas, calibración, robustez, análisis por segmentos cuando proceda, drift, latencia/memoria/coste, reproducibilidad, licencia/procedencia, firma del artefacto y rollback. El fallback informa `provider="native"` y `degraded=true` cuando aplique; si la tarea excede capacidades, devuelve error tipado o se abstiene.

## 12. Zephyr RTOS y nodo edge

Secuencia recomendada:

1. Fijar board y versión de Zephyr; pin de módulos a tag/commit revisado.
2. Compilar aplicación mínima.
3. Incorporar MCUboot y probar validación de firma.
4. Activar watchdog y probar fallos deliberados.
5. Incorporar LittleFS y pruebas de corte de energía.
6. Implementar CROWN en C como función pura con tests.
7. Definir wire format con endianess, versión, longitud y checksum.
8. Implementar firma/verificación mediante APIs soportadas.
9. Implementar CoAP/DTLS, ACK autenticado, reconexión, duplicados y replay tests.
10. Añadir ML cuantizado solo después de medir RAM, Flash, latencia y consumo.

Comandos generales, sujetos a versión y board:

```
west init -l tamv-edge-node
west update
west zephyr-export
west build -b <board_target> tamv-edge-node/app
west flash
```

No fijar dependencias críticas a main, no incrustar la clave privada raíz en el repo/dispositivo y no afirmar soporte DTLS 1.3 o latencias de firma sin comprobar la pila concreta y medir en hardware. `net_if_is_up()` no prueba conectividad extremo a extremo.

## 13. Azure/Chia y continuidad de ledger

Azure Samples Blockchain y Chia son referencias diferentes, no una capa de consenso intercambiable. Azure puede aportar patrones de integración empresarial; Chia permite estudiar Proof of Space and Time y Chialisp. BookPI debe definir primero si requiere procedencia interna, recibos, anclaje externo, consenso multioperador o liquidación. No añadir blockchain solo por disponer de hashes. Evaluar privacidad, coste, latencia, Sybil, gobierno de validadores, finalidad y obligaciones de datos.

## 14. CI, seguridad y criterios de producción

Pruebas requeridas:

- unitarias de CROWN, esquema, memoria/purga, hash-chain y modelos;
- fuzz/property tests para campos ausentes, tipos erróneos, payloads grandes, NaN/Inf, Unicode, timestamps, duplicados y replay;
- integración con base de datos de prueba, BookPI, colas y proveedores;
- seguridad: permisos mínimos, inyección indirecta, tool poisoning, fuga de secretos, dependencias, firma inválida;
- MLOps: reproducibilidad, drift, rollback, firma y canary;
- edge: reinicio, energía, Flash llena, paquete truncado, firma inválida, ausencia de red y reconexión.

Workflow:

- runtime y dependencias fijadas;
- lockfile congelado;
- lint/formato/typecheck;
- unit tests e integración;
- SAST, dependencias y secretos;
- build reproducible;
- SBOM y provenance;
- firma de artefactos;
- staging;
- smoke/health tests;
- promoción manual con evidencia y rollback.

No promover si faltan CI, configuración de claves seguras, backup/restore test, health/readiness reales, alertas, retención, rollback, revisión de seguridad y recibo de promoción BookPI.

## 15. Integración en el repositorio TAMV

Antes de agregar código, inventariar rutas, librerías, migraciones, scripts y tests existentes. El README institucional consultado separa capacidades locales, probadas, dependientes de servicios externos y no implementadas; por ello, se deben reutilizar componentes existentes y no crear compuertas duplicadas.

Orden:

1. inventario de repositorio y ramas;
2. mapa capacidad → archivo → prueba → estado;
3. congelar catálogo F1–F7;
4. elegir un solo contrato de identidad, política y evidencia;
5. integrar Native ML como paquete aislado;
6. conectar a CROWN existente;
7. conectar BookPI persistente;
8. pruebas con DB de prueba;
9. CI completo;
10. staging;
11. promoción manual con evidencia.

| Capacidad | Estado que puede afirmarse desde los materiales | Siguiente prueba |
|---|---|---|
| Native ML | especificado en machinelearning-isabella.docx; el grado de integración debe verificarse | ejecutar tests del repo |
| Fallback determinista | descrito como objetivo/prototipo | probar sin proveedor externo |
| CROWN/AEGIS/BookPI | aparecen en arquitectura y referencias de código; producción varía por módulo | auditoría por archivo e integración |
| TPG | esquema propuesto | validar schema, digest, firma y cadena |
| Heptafederación | especificada, con colisión de taxonomías | congelar registro canónico |
| Zephyr edge | ejemplo propuesto | build real en board fijada |
| PQC | algoritmos nombrados | revisar biblioteca, versiones, rendimiento y licencia |
| API | contratos propuestos | generar OpenAPI/protobuf y pruebas |
| Producción | no demostrada por este documento | deploy verificable y health checks |

## 16. Hoja de ruta ejecutable

- **Fase A — Núcleo verificable:** paquete Python, tests de CROWN/memoria/modelo/evidencia, TPG versionado y API de contrato. Salida: CI reproducible.
- **Fase B — Integración TAMV:** adaptadores CROWN/BookPI, endpoint de predicción, autenticación y redacción. Salida: pruebas de integración con DB real de prueba.
- **Fase C — MLOps:** registro firmado, evaluación offline, drift, canary/shadow, métricas y rollback. Salida: rollback ensayado.
- **Fase D — Federación y memoria:** adaptadores F1–F7, TTL/ACL/borrado y enrutamiento por capacidad/coste. Salida: pruebas de partición y aislamiento.
- **Fase E — Edge/PQC:** Zephyr, MCUboot, watchdog, LittleFS, wire format, ML-KEM/ML-DSA vía bibliotecas verificadas. Salida: pruebas hardware y recuperación.
- **Fase F — Investigación avanzada:** HDC/VSA, MoE, metaaprendizaje y aprendizaje federado. Salida: mejora estadística reproducible antes de promoción.

## 17. Riesgos críticos

| Riesgo | Mitigación |
|---|---|
| Confundir documento con implementación | estados separados y artefactos de CI |
| Colisión F1–F7 | catálogo canónico y migración versionada |
| Hash sin firma/anclaje | claves gestionadas, firmas y checkpoint externo |
| Autoaprendizaje sin gate | entrenamiento offline, revisión y rollback |
| Plugin privilegiado | sandbox real y deny-by-default |
| Fallback fingiendo ser LLM | proveedor/degradación explícitos y abstención |
| Dependencias flotantes | lockfile, SBOM, firma y provenance |
| Schema sin validación semántica | validar consentimiento, digest, firma y cadena |
| Firmware sin hardware real | board fijada y pruebas HIL |
| Archivos de Drive no inspeccionados | conectar Drive o exportar corpus e inventariarlo |

## 18. Definición de "operativo y funcional"

Solo etiquetar un módulo como operativo cuando: existe código versionado; dependencias fijadas; pruebas reproducibles; integración con persistencia real; observabilidad; secretos y permisos seguros; CI verificable; staging probado; rollback/recuperación ensayados; y producción confirmada por evidencia de despliegue.

Un documento, por completo que sea, no satisface por sí solo esos criterios. Este documento proporciona especificación consolidada y un núcleo mínimo de referencia que debe incorporarse, ejecutarse y probarse.

## Anexo A — Checklist de integración

- [ ] Confirmar repo, rama y runtime.
- [ ] Inventariar módulos Isabella actuales antes de duplicar.
- [ ] Congelar F1–F7.
- [ ] Implementar CROWN fail-closed.
- [ ] Validar TPG con `format` activo.
- [ ] Verificar firma con claves fuera del repositorio.
- [ ] Persistir BookPI transaccionalmente.
- [ ] Integrar modelo al registro y CROWN.
- [ ] Añadir pruebas adversariales.
- [ ] Aplicar límites y rate limiting.
- [ ] Redactar secretos en telemetría.
- [ ] Probar backup/restore y rollback.
- [ ] Ejecutar CI.
- [ ] Verificar staging y readiness.
- [ ] Aprobar promoción con evidencia.

## Anexo B — Estados

- **SPECIFIED:** definido en documento/contrato.
- **IMPLEMENTED:** existe código integrado.
- **TESTED:** pruebas reproducibles.
- **DEPLOYED:** desplegado en entorno identificado.
- **PRODUCTION:** entorno productivo validado, monitorizado y recuperable.

## Anexo C — Fuentes de trabajo

- `machinelearning-isabella.docx`: Native ML Engine, fit/predict/explain/monitor, algoritmos clásicos, explicabilidad, drift y FGAIS/CROWN/AEGIS/BookPI.
- `README_TAMV_ONLINE_NETWORK_INSTITUCIONAL_FINAL.md`: matriz de capacidades y estados del proyecto.
- Texto aportado en esta conversación: introducción institucional, TPG, heptafederación, 20 subsistemas, Zephyr/MSR/BookPI y API unificada.
- Zephyr: https://docs.zephyrproject.org/
- NIST FIPS 203/204/205; OpenAPI 3.1; JSON Schema 2020-12; W3C DID/VC; RFC 8785 para JSON canónico.

*Fin del documento.*
