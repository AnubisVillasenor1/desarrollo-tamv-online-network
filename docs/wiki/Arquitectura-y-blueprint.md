# Arquitectura y blueprint de convergencia TAMV

## 1. Contexto, fronteras y decisión central

TAMV reúne múltiples superficies y repositorios. El repositorio central documentado contiene sitio Next.js, APIs en App Router, contratos, datos, verificadores, código de dominio y materiales de investigación. Proyectos Isabella, RDM y Creator Intelligence tienen ciclos de vida y licencias propios. **La SPA, un catálogo y una tarjeta visual nunca convierten varios repositorios en un proceso federado operacional.**

### Blueprint lógico propuesto (no diagrama de despliegue actual)

```mermaid
flowchart TB
  U[Persona / cliente accesible] --> E[Experiencia web]
  E --> G[Gateway HTTP y contratos versionados]
  G --> A[Autenticación del dominio receptor]
  A --> P[Autorización local y política versionada]
  P --> O[Orquestación acotada]
  O --> K[Consulta conocimiento / PostgreSQL]
  O --> I[Adaptador Isabella bajo contrato]
  O --> X[Adaptadores territoriales y externos]
  O --> T[Outbox transaccional]
  T --> D[Dispatcher / consumidores idempotentes]
  O --> V[Verificación por tipo: CEV / TPVA / MSR]
  V --> R[Respuesta con provenance y traceId]
  P --> R
  R --> E
  O --> M[Observabilidad y auditoría restringida]
  D --> M
```

Mermaid es una fuente esquemática textual. Los nodos propuestos no se declaran desplegados.

## 2. Cuatro clases de relaciones

- **Documental:** referencias cruzadas y catálogos, sin llamada de runtime.
- **API:** contrato, autenticación y ejecución comprobada.
- **Evento:** productor, outbox duradera, consumidor idempotente, retry y reconciliación probados.
- **Dependencia humana:** revisión, autorización privilegiada, reclamación y procedimiento de apelación.

Toda arista del blueprint debe indicar clase, origen, destino, dueño, protocolo, SLA objetivo, dependencia y estado verificado. Una arista sin prueba es propuesta.

## 3. Límites de autoridad

- UI: presenta y solicita; nunca concede permisos.
- Router/Isabella: clasifica, propone y obtiene información dentro de permisos.
- Identidad: autentica según issuer, audiencia y contexto.
- Gobernanza: determina permiso de ejecutar una **acción concreta** con decisión fail-closed.
- Servicio propietario: vuelve a autorizar, ejecuta y valida estado.
- Evidencia: conserva integridad y contexto, sin atribuir verdad, autoría ni confianza externa por el hash.

## 4. Estrategia de modularización

Mantener módulos internos con dependencias dirigidas: `contracts → domain → adapters → HTTP/UI`, evitando accesos directos de la UI a persistencia. No iniciar con siete despliegues; separar procesos sólo ante evidencia de límites de capacidad, riesgo o autonomía real. Propietario único de escritura por agregado, lectura mediante contratos; evitar transacciones distribuidas nuevas hasta justificar su necesidad.

## 5. Decisiones arquitectónicas pendientes (ADRs)

- ADR-001: mapa canónico de federaciones por superficie y versión.
- ADR-002: origen legítimo y repositorio principal de publicación.
- ADR-003: clasificación de datos y tenancy.
- ADR-004: autoridad de CROWN/LATAMV y rutas obligatorias.
- ADR-005: expectativas de entrega de eventos: al menos una vez + idempotencia.
- ADR-006: cumplimiento o no de RFC 8785 declarado por MSR.
- ADR-007: protocolo de identidad federada con issuer independientes.
- ADR-008: catálogo de versiones de contrato y deprecation.

## 6. Estrategia de migración sin ruptura

Primero inventario y contratos; después test de consumidor; incorporar adaptadores detrás de flags desactivados; ejecutar shadow reads donde se permita; medir divergencias; activar por cohortes internas y asegurar rollback. Jamás mover datos de producción alterando el histórico sin respaldo restaurable.
