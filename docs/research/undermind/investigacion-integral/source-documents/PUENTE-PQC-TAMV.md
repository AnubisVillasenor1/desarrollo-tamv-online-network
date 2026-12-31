<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/investigacion-abierta/Puente PQC de TAMV.md
Migration status: curated source document; research/specification only; no implementation claim.
Content SHA-256: d31c64194e08d2d09d57b1ef35bdf69eeb7a5d0db2bf2be8170bdbdae1b26375
Rights status: review required before redistribution or reuse of third-party material.
-->

# Puente PQC de TAMV

**Versión:** 1.0 · **Fecha de integración:** 17 de diciembre de 2026  
**Fuente principal:** *TAMV_PQC_Bridge_Propuesta_Final_v1.1*  
**Canon de la propuesta:** `CANON-EOC-TAMV-PQC-BRIDGE-2026-V1.1`  
**Estado documental:** propuesta incorporada al mapa técnico; no es una aprobación de arquitectura, auditoría criptográfica ni evidencia de producción.

## Alcance y estado de evidencia

La propuesta define un puente de conocimiento poscuántico para Isabella, una arquitectura de tres zonas, dos implementaciones de referencia y una secuencia de migración para las siete federaciones. El documento fuente informa pruebas en sandbox; esos resultados no se han reproducido de forma independiente durante esta integración. Docker/CI, hardware edge, integración F1–F7, custodia de claves, revisión independiente y despliegue productivo siguen sin demostrarse según el propio entregable.

La regla de integración es conservar la propuesta como **especificación candidata** y mantener separados estos estados:

| Elemento | Estado que puede afirmarse ahora | Evidencia que falta para avanzar |
|---|---|---|
| Arquitectura roja–ámbar–verde | Especificada en la propuesta | Revisión de amenazas, configuración ejecutada y pruebas de aislamiento |
| `tamv_bridge.py` | La propuesta informa 9/9 pruebas en sandbox | Código fuente identificable, commit, comandos, logs y reproducción independiente |
| Sobre `TAMV-PQC-v1` | La propuesta informa pruebas con OpenSSL 3.5.5 | Aclarar el alcance de las suites, revisar el protocolo y reproducir vectores y pruebas |
| Compose, RAG y escáneres reales | Propuestos, no ejecutados según la fuente | Build reproducible, digest de imagen, escáneres y CI ejecutados |
| Perfiles F1–F7 y gates P0–P6 | Propuestos | Inventario real, análisis de riesgo por dato/servicio y aprobación de gobernanza |
| Producción o certificación | No demostrado | Auditoría independiente, despliegue identificado por SHA y evaluación operacional |

## Arquitectura propuesta

El flujo separa el material externo de los sistemas de producción: la Zona Roja fija y examina fuentes; la Zona Ámbar mantiene una bóveda de solo lectura y un sandbox sin red; la Zona Verde solo recibe cambios revisados y aprobados por una persona. La salida `/output` y los modelos de embeddings también se tratan como superficies de riesgo: la propuesta exige escaneo de salida y descarga previa con hash verificado.

El sobre de referencia combina X25519 con ML-KEM-768 para derivar una clave de sesión, usa AES-256-GCM y exige Ed25519 más ML-DSA-65 para aceptar una firma. La propuesta añade campos de federación y contador para enrutar y detectar replay. Esto describe el diseño del artefacto; no constituye una construcción criptográfica estandarizada ni una demostración de seguridad del protocolo.

Los perfiles criptográficos sugeridos para F1–F7 y las preferencias por OpenSSL, SLH-DSA, XMSS/LMS o HQC son recomendaciones de la propuesta, no decisiones aprobadas de TAMV. Antes de fijarlos, comprobar la versión vigente de cada estándar, biblioteca y perfil de interoperabilidad en sus fuentes oficiales.

## Relación con evidencia publicada

La literatura apoya una migración por etapas, con inventario, compatibilidad, pruebas y planificación de costes; no respalda una sustitución algorítmica aislada como garantía de seguridad. Una revisión de migración blockchain distingue los diseños híbridos y advierte que los combinadores, las políticas de aceptación y las rutas de interoperabilidad cambian la propiedad de seguridad; sus arquitecturas nuevas son análisis de diseño, no despliegues probados [Bas25c].

Un prototipo de Fabric implementó firmas PQ de capa de aplicación, pero dejó clásicas varias capas nativas, incluidas identidad, endorsement y TLS. Sus mediciones corresponden a una red pequeña, de un solo host y a una carga concreta; sirven como antecedente para diseñar pruebas TAMV, no para proyectar rendimiento a las siete federaciones [Oua26]. Un trabajo anterior sobre PQFabric ofrece otro prototipo de firmas híbridas y una ruta de migración; sus resultados también son específicos de su versión y entorno, y no establecen una migración en producción [Das20].

## Comprobaciones necesarias antes de adoptar la referencia

1. **Reconciliar los informes de pruebas.** La sección principal del documento informa 7/7 pruebas del sobre, mientras que el Anexo A informa una suite de 17/17. Aclarar si son suites distintas o una ampliación, y asociar cada resultado al código, comando, entorno, commit y artefactos de ejecución.
2. **Publicar una especificación de protocolo revisable.** Fijar codificación canónica, campos obligatorios, límites, tratamiento de errores, negociación de algoritmos y reglas contra downgrade. El helper llamado `jcs` en el código usa `json.dumps` con claves ordenadas; por sí solo no demuestra conformidad completa con una especificación de canonicalización JSON. Añadir vectores interoperables.
3. **Revisar el diseño híbrido.** Documentar el modelo de seguridad y el combiner de secretos, los dominios de separación, la autenticación de claves, la rotación/revocación y el comportamiento si falta una clave o un algoritmo. Someterlo a revisión criptográfica independiente antes de atribuirle propiedades de seguridad.
4. **Cerrar el estado anti-replay.** El ejemplo recibe `last_counter` como argumento y compara el valor; la fuente no demuestra persistencia transaccional, atomicidad bajo concurrencia, recuperación ni sincronización del contador entre réplicas.
5. **Mantener el límite de la referencia.** El código usa la CLI de OpenSSL y archivos temporales para material de claves; no se debe trasladar a producción. Bindings o HSM/KMS, manejo de claves, pruebas de canal lateral, fuzzing y vectores de validación siguen siendo gates.
6. **Verificar la cadena de suministro.** Resolver y revisar URL canónica, licencia y commit de cada repositorio; completar los pins que faltan. Las listas de repositorios de la propuesta se declaran pendientes de verificación.
7. **Medir cada entorno real.** Evaluar tamaño, latencia, consumo, recuperación e interoperabilidad en edge/Island Mode y por flujo de cada federación. Las recomendaciones de firmar checkpoints por lote deben tratarse como hipótesis de diseño hasta medirlas.
8. **Aprobar perfiles por riesgo.** Para cada dato y servicio, registrar vida útil, exposición, política de claves, dependencias y responsable. Los perfiles de algoritmo y la matriz F1–F7 no sustituyen ese análisis.

La propuesta también usa simulaciones de Shor de tamaño juguete y escenarios hipotéticos de CRQC. No usarlos como pronóstico de fecha de ataque ni como evidencia de seguridad de ML-KEM o ML-DSA. Priorizar la migración según vida útil de los datos, coste y tiempo de transición, con supuestos documentados.

## Gates de integración

| Gate | Resultado documental/operativo | Condición mínima de aceptación |
|---|---|---|
| P0 — Inventario | Usos criptográficos, activos, datos y vida útil | Repositorio/commit y propietario identificados; riesgos priorizados |
| P1 — Transporte | Piloto de TLS híbrido | Negociación capturada y pruebas de interoperabilidad en extremos definidos |
| P2 — Firmas | Piloto de firmas duales en recibos/checkpoints | Vectores válidos e inválidos, clave autenticada y métricas de coste |
| P3 — Mensajes | Evaluación del sobre de referencia | Especificación revisada, bindings seguros, fuzzing y revisión externa |
| P4 — Evidencia duradera | Verificación de sellos tras rotación | Política de retención/rotación y prueba de verificación histórica |
| P5 — Agilidad | Cambio controlado de algoritmo/clave | Migración simulada sin invalidar evidencia previa ni aceptar downgrade |
| P6 — Retiro | Calendario de desactivación | Estándares y fechas comprobados en fuentes oficiales; aprobación de gobernanza |

Estos gates están transcritos como propuesta de trabajo, no como calendario autorizado. El orden y los criterios finales deben derivarse del inventario P0 y de las dependencias reales de TAMV.

## Integración en la documentación TAMV

- **Mapa maestro de evidencia:** registrar la propuesta y sus límites como nueva línea temática.
- **TAMV-literature-roadmap-v1:** añadir PQC como frente de ingeniería escalonada y asociar literatura de prototipos/híbridos.
- **Guía manual de integración:** enlazar requisitos de inventario, evidencia reproducible, pruebas y aprobación humana.
- **TAMV-multiuniverso-architecture-v1:** conectar los recibos criptográficos con procedencia y checkpoints, sin equiparar integridad con verdad ni con gobernanza.

La fuente extensa y sus artefactos adjuntos se conservan por separado: *TAMV_PQC_Bridge_Propuesta_Final_v1.1.md*, PDF v1.1 y *v2-SHA256SUMS.txt*. Los hashes de entrega identifican los archivos según el manifiesto proporcionado; no sustituyen firmas verificadas, procedencia de origen ni validación del contenido.
