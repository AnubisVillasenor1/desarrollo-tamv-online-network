# Siete federaciones: realidad documental y reconciliación

## 1. Mapa A del portado, referencia de esta Wiki

| ID wiki | Área | Frontera de responsabilidad documental | Propuesta de contrato |
|---|---|---|---|
| A1 | Identidad y confianza | Identidad, credenciales, confianza | `identity.subject.resolve` |
| A2 | Conocimiento e investigación | Evidencia, fuentes, búsqueda | `knowledge.query` |
| A3 | Gobernanza y responsabilidad | Política, supervisión, revisión | `governance.decision.evaluate` |
| A4 | Inteligencia artificial | Asistencia y operaciones cognitivas | `ai.task.propose` |
| A5 | Aprendizaje y academia | Recursos pedagógicos e investigación | `learning.resource.list` |
| A6 | Economía y participación | Participación, cobros y conciliación | `economy.ledger.read` |
| A7 | Territorio y comunidad | Memoria viva, mapas, participación local | `territory.resource.query` |

**Atención:** los nombres de contrato de la última columna son requisitos **propuestos**, no rutas comprobadas. El mapa A se documenta en [Federaciones y mapas históricos](https://desarrollo-tamv-online-network.vercel.app/enciclopedia/02-federaciones-y-modelos-historicos).

## 2. Otras representaciones no equivalentes

El Living Atlas de la portada usa F01 cognición, F02 identidad, F03 bóveda, F04 gobernanza, F05 persistencia, F06 territorio y F07 educación y cultura; no se declara equivalente al mapa A. La enciclopedia preserva seis mapas históricos: capas fundacionales/narrativas/técnicas; CITEMESH/UTAMV/BookPI; turismo/comercio/gobierno; patrimonio/gemelos/PQC; identidad/mentoría/cripto/ética; y ontología/plataforma/IA/XR/territorio. El HCU histórico utiliza **seis dominios**, no «siete federaciones en ejecución».

## 3. Contrato de reconciliación propuesto

```json
{
  "mapId": "tamv:portal-areas:a",
  "scope": "portal-documental",
  "version": "propuesta-1",
  "source": "docs/architecture/federation-reconciliation.md",
  "items": [{"id":"A1","name":"Identidad y confianza"}],
  "links": [{"from":"A1","to":"living-atlas:F02","relation":"unknown","evidence":[]}]
}
```

Relaciones permitidas: `equivalent`, `overlaps`, `subsumes`, `disjoint`, `unknown`. Para `equivalent` son imprescindibles contratos, objetos, datos y autoridad coincidentes, evidencia y revisión responsable. `unknown` no es un error.

## 4. Gobernanza de cada dominio

Cada ámbito debe definir: owner real; activos y datos; permisos; datos sensibles; SLO objetivo específico; presupuestos; interfaces y esquema; compilación; consumidores; mecanismos de recuperación; pruebas de aislamiento; política de continuidad; limitaciones; estado de despliegue; fecha y commit.

## 5. Principio de no confusión

Federación lógica ≠ microservicio ≠ DAO ≠ tenant ≠ jurisdicción ≠ clúster ≠ consenso distribuido. El número siete es taxonomía de dominios; **no** demuestra resiliencia ni independencia física.
