# Isabella Foundation Core: arquitectura e integración

**Versión:** 0.1.0 (candidata de integración)  
**Estado:** código del núcleo en rama candidata; validación CI, entrenamiento de pesos y despliegue pendientes.  
**Rama:** feat/isabella-omega-foundation-2026-12-16

## Decisión de arquitectura

La arquitectura mantiene el runtime gobernado ya existente de TAMV como plano de autoridad, y el nuevo paquete Python como plano de computación/entrenamiento:

    Cliente autenticado
      → ISA-API / lib/isabella/api.ts
      → política firmada LATAMV + capability gate + límites de solicitud
      → adaptador de servicio (URL/token fijos en entorno, no input del usuario)
      → Isabella Foundation Core API
          ├─ TPG: curación y manifiesto
          ├─ DivFedQPL: planificación de consultas federadas
          ├─ MoE: arquitectura / preentrenamiento / inferencia local
          ├─ DPO / GRPO: alineación supervisada por oráculo externo
          └─ endpoint de capacidades: describe el estado y bloqueos

El nuevo servicio no autoriza acciones del usuario, no escribe en memoria del producto, no llama herramientas del navegador, no despliega modelos ni ejecuta consultas SPARQL remotas por sí solo. Su endpoint federado devuelve **selección y plan**, no resultados de una consulta a fuentes reales. La aplicación Next debe decidir si una capacidad puede invocarse mediante políticas y registrar los eventos en su ledger autoritativo.

## Responsabilidad por capa

| Capa | Responsabilidad | Estado actual |
|---|---|---|
| ISA-API | Autenticación interna, contexto del principal, límites y gobernanza por ruta | Existe en lib/isabella/api.ts; la nueva superficie aún requiere cableado de rutas y tests de integración |
| Foundation Core API | Preview de curación, capacidades declaradas, selección federada | Implementación escrita; CI y smoke pendientes |
| TPG | Normalización, filtro conservador, deduplicación exacta, SHA3-512, Merkle, firma Ed25519 | Código escrito; no prueba que haya sido usado con corpus real |
| MoE | Arquitectura Transformer con GQA/RoPE/SwiGLU, router TINA y 7 expertos + shared | Código escrito; no se han producido pesos validados |
| Entrenamiento | Preentrenamiento causal, DPO y GRPO como rutinas separadas | Código escrito; necesita datasets autorizados, modelo de referencia, oráculos, hardware y evaluación |
| DivFedQPL | Selección de fuentes, límites de divergencia por predicado, digest desfasado y semántica BAG/SET | Motor escrito; no hay adaptadores remotos productivos preconfigurados |
| BookPI duradero | Persistencia transaccional y anclaje de recibos al BookPI canónico del runtime | Pendiente de adaptador; el manifiesto firmado del sidecar no se declara como ledger distribuido |
| vLLM/Trinidad | Servir un artefacto validado | Pendiente de implementación y prueba de integración |

## Regla de gobernanza

IDENTIDAD × AUTORIDAD × POLÍTICA × EVIDENCIA × SEGURIDAD se evalúa en la frontera del runtime. Los parámetros del modelo y las etiquetas de entrada no son evidencia de identidad ni autorización. Las banderas que la rutina de entrenamiento exige son contrato de admisión: hasta que el llamante obtenga pruebas externas y las vincule al dataset y al commit, se consideran afirmaciones del llamante.

Toda acción con efectos requiere el gate firmado que ya exista en ISA-API/CROWN y una referencia de evidencia durable. La puerta Python es un control adicional en memoria, no el único guardián.

## Pipeline de corpus

1. Inventariar fuentes permitidas y condiciones de uso.
2. Exportar cada documento a JSONL con source URI, titularidad/licencia, consentimiento, identificador y cadena de procedencia.
3. Ejecutar curación y revisar rechazos; no omitir rechazos para mejorar métricas.
4. Particionar manifiestos por licencia y federación para que la declaración sea clara.
5. Firmar con una clave Ed25519 de un titular autorizado, guardada fuera del repo y cargada por entorno seguro.
6. Conservar el resultado bajo almacenamiento privado con políticas de retención y control de acceso. No commitear corpus, claves ni checkpoints.
7. Verificar el manifiesto, el hash del artefacto y la evidencia de autorización antes del entrenamiento.
8. Registrar evaluación independiente, benchmark de español/código y regresiones de privacidad y seguridad.

La lista SPDX permitida en el esquema es una allowlist del código, no una opinión jurídica ni una concesión universal de derechos. Un indicador consent_verified=true del archivo de entrada tampoco puede validar por sí mismo consentimiento real.

## Integración del modelo

- El tokenizador debe entrenarse sobre datos ya curados; vocab_size de configuración debe coincidir con el artefacto generado.
- Primero ejecutar una configuración pequeña y limitada por max-steps; conservar checkpoint/manifest, hashes, configuración, métricas y logs.
- La pérdida de preentrenamiento por sí sola no determina calidad; faltan conjuntos de validación independientes y evaluación factual, seguridad, robustez, rendimiento y memoria.
- DPO requiere preferencias revisadas y un modelo de referencia; GRPO requiere grupos de respuestas, snapshots de policy/reference y scores externos realmente medidos. Un puntaje heurístico construido dentro del agente no puede aprobarse a sí mismo.
- Cargar checkpoint solo si configuración y hash del tokenizador coinciden.
- Promover a servicio solo luego de revisión humana y pruebas de integración de un SHA específico. El modelo local no es un sustituto de la política runtime.

## API del sidecar

- GET /health: liveness no autenticado; no afirma que un modelo esté cargado.
- GET /v1/foundation/capabilities: requiere token de servicio; informa bloqueos de producción.
- POST /v1/corpus/curation-preview: requiere token, no persiste ni devuelve texto.
- POST /v1/federation/source-selection: requiere token y devuelve planificación, no ejecuta consultas remotas.

La URL del sidecar y su token son configuración interna. No se aceptan hosts/URLs como parte de peticiones del usuario ni se permite que el servicio redirija tokens. Producción requiere límites de tasa distribuidos, autorización multi-tenant y observabilidad central verificable.

## Diferencias criptográficas

El código Python TPG usa SHA3-512 para digest del dataset/manifiesto y Ed25519 para firmarlo. El BookPI Rust observado en Terminus serializa eventos con SHA-256 y esquema propio, con bloqueo transaccional de Postgres. No son protocolos intercambiables sin un contrato de canonicalización versionado, vectores compartidos, migración y pruebas de compatibilidad. Esta entrega no pretende reemplazar el BookPI canónico.

## Criterios de salida

No se debe elevar el estado a TESTED hasta que los workflows se ejecuten y pasen sobre el SHA candidato. No se debe elevarlo a INTEGRATED hasta que ISA-API tenga rutas autorizadas y los tests de puente ejerciten la comunicación real en un entorno controlado. No se debe declarar PRODUCTION hasta completar despliegue, autorización del operador, corpus permitido, claves gestionadas, observabilidad, recuperación, límites de carga y aprobación del release.

Regla final: SPECIFIED ≠ IMPLEMENTED ≠ TESTED ≠ INTEGRATED ≠ VERIFIED ≠ DEPLOYED ≠ PRODUCTION.
