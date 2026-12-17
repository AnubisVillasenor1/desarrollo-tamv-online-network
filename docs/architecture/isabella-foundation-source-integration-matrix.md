# Matriz de integración documental: Isabella / TAMV

Corte inicial de revisión: 16 de diciembre de 2026. La matriz separa la existencia de un documento o módulo de su licencia, compatibilidad y madurez. El inventario no afirma que se haya leído todo el contenido binario de todos los repositorios ni que sus despliegues estén activos.

| Fuente | Artefactos revisados | Cómo se incorpora | Límites / acciones |
|---|---|---|---|
| AnubisVillasenor1/desarrollo-tamv-online-network (main) | ISA-API, lib/skills, lib/isabella/api.ts, ML nativo, rutas federadas y gates LATAMV | Runtime autoritativo de la aplicación; mantener la capa web y el Python sidecar desacoplados | Rutas nuevas deben estar sujetas a authorizeIsabellaCapability, contexto autenticado y pruebas de contrato |
| AnubisVillasenor1/ISABELLA-VERSION-TERMINUS-V6 | docs/spec/GENESIS-V6-ARCHITECTURE.md, docs/reference/GOVERNANCE.md, Rust CROWN y BookPI Postgres | Conservar como referencia normativa y mapear contratos compatibles | README del repo declara licencia propietaria; no se vendorea código amplio sin autorización. Libro Rust usa SHA-256 y esquema distinto al manifiesto Python SHA3-512 |
| AnubisVillasenor1/proyecto-isabella-cero | Índice del árbol y archivos de entrega DOCX | Registrar como material canónico de diseño; extracción y revisión de texto por separado | No aporta por sí mismo implementación ejecutable ni pruebas; no inferir funcionalidades desde DOCX |
| AnubisVillasenor1/compilacion-isabella | README, ISABELLA AI GENESIS.txt, motor NextGen MoE versión Genesis.txt, list-skills.txt y compilaciones DOCX/PDF | Usar para descubrir versiones candidatas y crear inventario, no como fuente de verdad del runtime | Compilación agregada sin licencia declarada en la metadata consultada; comparar contenido y procedencia antes de reutilizar código |
| OsoPanda1/DOCUMENTACION-TAMV-DM-X4-e-ISABELLA-AI | blueprints/arquitectura_unificada.md, api/isabella-ai/README.md, api/isabella-ai/openapi.yaml | Preservar como blueprint histórico, extraer solo contratos normalizados compatibles | OpenAPI menciona host y seguridad post-cuántica que no se verificaron; no afirmar token PQ, Pinecone, control de dispositivos, biometría o endpoints activos por documentación |
| AnubisVillasenor1/tamv-creator-intelligence | docs/TAMV-CREATOR-OS-UNIFIED-ARCHITECTURE.md, docs/CORPUS-CATALOG.md, docs/AGENT-ORCHESTRATION.md, docs/VERIFIABLE-GOVERNANCE.md y boundary de governance pack v2 | Adoptar separación de autoridad, agente determinista/efectos denegados por defecto, consentimiento separado, minimización de datos y estados documentado/blocked/closed | El propio repo dice que su orquestación local no tiene LLM ni efectos externos. El catálogo agregado de 9.948 archivos procede de un árbol local no transportado; no prueba corpus disponible aquí ni derechos sobre cada fuente |
| OsoPanda1/genesis-digytamv-nexus | src/lib/federation.ts, src/hooks/useIsabella.ts | Registrar como legado de interfaz y taxonomía conceptual, no como control de seguridad | IDs pseudoaleatorios que incluyen reloj no son hashes verificables; validación por regex no demuestra firma; simuladores no se importan como verificadores. La clave publishable del frontend no es identidad de servidor |
| OsoPanda1/isabella-alma-digital | Intento de lectura del repo devolvió 404 al conector GitHub usado | Registrar como no inspeccionado; no usar su contenido | Puede ser privado, inaccesible o renombrado. No se afirma ausencia ni contenido |
| Rama feat/research-integration-2026-12-15 en repo destino | 42 commits por delante y 56 por detrás de main en la comparación observada | Consultada para localizar documentos de investigación y estado de bibliografía | No fusionar rama completa: divergió y arrastra cambios de UI/skills/archivado bibliográfico que necesitan revisiones separadas |
| Rama feat/research-implementation-2026-12-15 | Rama con fragmentos de archivo bibliográfico .b64 en árbol de comparación | No incorporar automáticamente | Parte de esos archivos se había identificado como fragmentos fallidos/truncados; verificar contenido y hash antes de cualquier recuperación |

## Invariantes que pasan al diseño unificado

1. CROWN resuelve ALLOW / REPAIR / DEGRADE / REJECT / ESCALATE bajo política, riesgo y aprobación humana; un resultado favorable del modelo no concede autoridad.
2. La aceleración (cache, speculative decoding, branching) nunca modifica permisos ni requerimientos de evidencia.
3. El conocimiento distingue sourced, corroborated, reproducible, validated, disputed, rejected y deprecated; un recuerdo o resultado RAG no es automáticamente verdad.
4. Los efectos externos se niegan por defecto y requieren identidad y autoridad obtenidas del servidor.
5. La auditoría minimiza datos sensibles; recibos referencian digest, propósito, versión y política en vez de duplicar prompts/PII.
6. El runtime declara la fuente activa: modelo externo, fallback local o pesos propios concretos.
7. Una etiqueta de federación no prueba redes independientes o endpoints activos; toda conexión real debe tener adaptador, configuración, contrato de red y prueba de integración.

## Componentes creados en este repositorio

Los nuevos módulos experimentales están en isabella-foundation-core/; no son una copia de Terminus ni una importación completa de Creator Intelligence:

- arquitectura MoE para pesos entrenables;
- tokenizer BPE real;
- preentrenamiento causal, DPO y GRPO diferenciados;
- ingesta TPG/BookPI con SHA3-512/Merkle/Ed25519;
- planificador federado con divergencia por predicado y preservación de BAG semantics;
- API autenticada que solo previsualiza curación y selecciona fuentes;
- tests de contratos y una matriz de provenance.

## Pendientes de evidencia

- extraer y comparar las versiones completas de los documentos fuente;
- tener base legal/permiso antes de incorporar materiales con licencia no identificada o propietaria;
- ejecutar Python CI y el CI completo de Next;
- integrar el sidecar por la ISA-API ya gobernada;
- ejecutar tests de puente contra un servicio iniciado localmente;
- entrenar con corpus autorizado y guardar snapshot/manifest privados;
- evaluar pesos en datasets de prueba separados y revisar externamente;
- probar despliegue staging y gestión/rotación de claves;
- confirmar qué repositorios privados/no accesibles deben incorporarse y con qué autorización.
