<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/Mapa maestro de evidencia
Migration status: curated research import; not proof of implementation or independent verification.
Content SHA-256: ecac4f0a197395300cd866425f453d0d44d37eeda4d1879b65fdf3d8a202cc77
-->

# Mapa maestro de investigación y auditoría de evidencia

**Corte del inventario bibliográfico:** 15 de diciembre de 2026 · **Actualización documental:** 18 de diciembre de 2026. **Estado:** síntesis transversal del workspace; no es una revisión sistemática publicada, una auditoría independiente de TAMV ni una certificación. Las actualizaciones del 17–18 de diciembre incorporan la propuesta PQC v1.1, la revisión de APIs y el mapa de implementación; no implican validación de código ni revisión de todos los objetos fuente.

## Actualización de fuentes primarias TAMV — 17 de diciembre de 2026

Se incorporó un inventario forense del repositorio público [AnubisVillasenor1/archivos-tamv](https://github.com/AnubisVillasenor1/archivos-tamv), cuyo árbol de referencia es `dd40d3310e296efc4da1ee475c9dd609576963c1` y contiene 125 blobs en raíz. Se archivaron 156 documentos/segmentos en la carpeta [archivos-tamv-fuente](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Farchivos-tamv-fuente%2F), incluidos documentos fuente, código/configuración legible, exportaciones bibliográficas y evidencias históricas. La cifra 156 cuenta documentos/segmentos en Undermind; no equivale a 125 archivos de Git completamente extraídos, deduplicados y validados. Los binarios, objetos Git y artefactos de terceros tienen estado pendiente o exclusión justificada en el [informe de auditoría e ingesta](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Farchivos-tamv-fuente%2FAUDITORIA_INTEGRAL_E_INGESTA_ARCHIVOS_TAMV_2026-12-17.md).

**Hallazgo de procedencia que afecta la interpretación:** el README se describe como TAMV Creator Intelligence y referencia otro repositorio (`tamv-creator-intelligence`) y directorios que no aparecen en el árbol de `archivos-tamv`; el `SKILL.md` de raíz declara ser la skill de terceros `dotenv`. También hay nombres de objetos/índices Git en la raíz. Hasta reconciliar estas divergencias, la documentación es evidencia de declaraciones históricas, no prueba de que todos los módulos pertenezcan a un único producto ni de que estén desplegados. Se aplica la escala `SPECIFIED ≠ IMPLEMENTED ≠ TESTED ≠ PRODUCTION` y no se ejecutó código durante la ingesta.

## Alcance y reglas de lectura

El workspace está reunido bajo la carpeta principal **investigacion-integral**, que actualmente contiene siete subcarpetas: `archivos-tamv-fuente`, `blockchain-evolution`, `federacion`, `gobernanza-comunitaria`, `ia-agentes-y-gobernanza`, `investigacion-abierta` e `isabella-native-llm-corpus`. Este mapa conserva un corte bibliográfico del 15 de diciembre de 2026; una actualización posterior incorporó archivos del repositorio `archivos-tamv` y el documento **Presentación integral de TAMV Online Network**. El inventario del 17 de diciembre registraba 19 búsquedas profundas, 131 objetos documentales/de archivo, 495 asignaciones directas de registros bibliográficos a grupos de papers y 5.404 apariciones de resultados. La reconsulta del 18 de diciembre encuentra 20 búsquedas completadas: la nueva búsqueda de gateway aporta 334 resultados y eleva a 5.738 las apariciones sumadas. Los 131 objetos documentales corresponden al corte anterior; se añadieron documentos de integración el 18 de diciembre y el conteo actual requiere reconciliar los objetos segmentados. Estas cifras son categorías separadas: los resultados y las asignaciones se solapan y no equivalen a obras únicas. La carpeta `archivos-tamv-fuente` conserva 119 objetos derivados/segmentados y un inventario de un snapshot del repositorio de 125 blobs en la rama `main`, commit `dd40d3310e296efc4da1ee475c9dd609576963c1`; la ingestión y lectura integral de todos los originales no está cerrada. La vista actual muestra 260 registros directamente asociados a la carpeta principal, frente a los 248 del corte histórico del 15 de diciembre.

Los conteos de resultados que siguen describen cada búsqueda por separado: los mismos artículos pueden aparecer en varias búsquedas y también en los grupos de papers de las carpetas. No son 20 conjuntos disjuntos ni un recuento de literatura única. La relevancia asignada por una búsqueda mide ajuste al objetivo de búsqueda, no calidad metodológica, revisión por pares, actualidad o fuerza de evidencia.

La carpeta Isabella contiene 200 registros con disponibilidad de PDF indicada para los 200 por Undermind. Esto no demuestra por sí solo que sean 200 obras canónicas únicas, que sus licencias permitan retener o redistribuir los textos, que todos hayan sido evaluados en texto completo o que hayan sido ingeridos en el runtime. El documento de readiness registra derechos aún no verificados y cero textos comprobados como ingeridos en Isabella.

En la integración al 15 de diciembre se leyeron en texto completo 27 trabajos representativos sobre FAIR/CARE, procedencia, seguridad de agentes y RAG, identidad OAuth/OIDC, reproducibilidad, gemelos digitales, evaluación de infraestructura abierta, gobernanza cooperativa y seguridad CI/CD. La actualización PQC del 17 de diciembre añadió lectura de tres trabajos sobre migración poscuántica y firmas híbridas [Bas25c, Oua26, Das20]. Esto fortalece conclusiones transversales; no equivale a leer todos los PDFs de las búsquedas ni los 200 PDFs del corpus.

## Inventario de investigaciones

Los conteos reflejan el snapshot del workspace del 15 de diciembre de 2026. “Nuevos” indica trabajos añadidos después del informe original y aún no incorporados en su síntesis publicada.

| Tema | Investigación | Resultados directos | Estado de actualización |
|---|---|---:|---|
| Ciencia abierta | Open Science governance and transparent AI infrastructure | 248 | Informe completado el 15 dic 2026 |
| Corpus y RAG | Isabella native LLM corpus and retrieval architecture | 223 | Informe completado el 11 dic 2026 |
| Gobernanza e IA | Arquitecturas soberanas, gobernanza IA y ecosistemas digitales | 566 | 97 añadidos desde el informe; revisión pendiente |
| Seguridad de agentes | IA confiable, agentes y seguridad de producción | 418 | 121 añadidos desde el informe; revisión pendiente |
| Blockchain | Blockchain architecture and scalability prototypes 2022–2026 | 350 | Informe completado el 1 dic 2026 |
| Blockchain | Zero knowledge, privacy and post-quantum blockchain prototypes | 343 | Informe completado el 1 dic 2026 |
| Blockchain | Blockchain interoperability, governance, auditability and recovery | 258 | Informe completado el 1 dic 2026 |
| Federación | Open-source security assessment and verifiable software provenance | 255 | Informe completado el 26 nov 2026 |
| Federación | Interoperabilidad federada, identidad y contratos de API | 251 | 42 añadidos desde el informe; revisión pendiente |
| Gobernanza comunitaria | Gobernanza de plataformas comunitarias y soberanía digital latinoamericana | 279 | 47 añadidos desde el informe; revisión pendiente |
| Investigación abierta | TAMV encyclopedia evidence audit and socio-technical governance | 229 | Informe completado el 9 dic 2026 |
| Investigación abierta | TAMV Secure Encyclopedia Membership and Knowledge Commons | 138 | Informe completado el 4 dic 2026 |
| Investigación abierta | TAMV Encyclopedia Architecture and Evidence Publishing | 229 | Informe completado el 4 dic 2026 |
| Investigación abierta | TAMV Verifiable Governance and Reproducible Digital Twins | 271 | Informe completado el 4 dic 2026 |
| Investigación abierta | TAMV Open Knowledge Multi-Universe Architecture | 271 | Informe completado el 4 dic 2026 |
| Investigación abierta | Enciclopedia TAMV — trazabilidad académica y consolidación | 286 | Informe completado el 2 dic 2026 |
| Investigación abierta | TAMV web research evidence and source citations | 392 | Informe completado el 26 nov 2026 |
| Investigación abierta | Accessible multimedia web experience and visual storytelling | 167 | Informe completado el 26 nov 2026 |
| Investigación abierta | Infraestructura científica abierta, procedencia y evaluación verificable | 230 | 41 añadidos desde el informe; revisión pendiente |
| Gateway de IA | Production-grade AI Gateway systems and native TAMV gateway architecture | 334 | Informe completado el 18 dic 2026 |

Las cinco investigaciones con adiciones posteriores al informe reúnen **348 registros nuevos** al corte previo; la búsqueda gateway añadida el 18 de diciembre agrega 334 resultados adicionales. Las apariciones de resultados se solapan entre búsquedas. En la primera pasada se revisaron los 20 resultados más relevantes que muestra cada búsqueda actualizada y se leyeron siete artículos nuevos en texto completo; los registros posteriores a esos primeros resultados no se cribaron de forma exhaustiva. Los trabajos nuevos más útiles encontrados se incorporan en las síntesis temáticas de este documento; preprints y estudios de un solo caso se identifican como evidencia acotada, no como consenso.

## Documentos de trabajo integrados

| Documento | Uso y vigencia |
|---|---|
| TAMV-literature-roadmap-v1 | Hoja de ruta aplicada; su sección de estado original y algunas fechas de cuota de lectura eran históricas. Se corrigieron los estados y conteos obsoletos y se conserva la síntesis previa como registro. |
| TAMV-multiuniverso-architecture-v1 | Arquitectura y matriz de implementación con fecha de corte 4 dic 2026. Incluye conteos y descripciones de código comunicados en ese momento; pruebas, despliegue y validación externa no quedan demostrados por el documento. |
| TAMV-section-evidence-v1 | Guía editorial por secciones con fecha de corte 25 nov 2026. Úsese como matriz previa, no como auditoría actual de cada afirmación publicada. |
| CORPUS-200-READINESS | Estado del corpus al 11 dic 2026: 200 registros con PDF disponible, derechos por revisar y cero textos cuya ingestión al runtime esté confirmada. Se corrigieron ruta y lenguaje de conteo para no equiparar registros con obras únicas verificadas. |
| Puente PQC de TAMV | Integración de la propuesta v1.1, perfiles candidatos para F1–F7 y gates P0–P6. Los resultados de pruebas y las afirmaciones de estándares se conservan como reportados por la propuesta, no como verificación independiente. |
| Integración de APIs y servicios TAMV | Matriz técnica de APIs y conectores oficiales para ciencia abierta, AI Lounge, Red Hat y redes federadas; no se ejecutó contra el repo destino. |
| Mapa de implementación de código TAMV | Traducción por subcarpeta y búsqueda a módulos, contratos, endpoints, código de referencia, pruebas y gates; no está compilado en el repositorio objetivo. |

## Síntesis transversal con límites de evidencia

### Afirmaciones, fuentes y procedencia

La unidad útil para una enciclopedia verificable es una afirmación versionada enlazada a fuentes concretas, pasajes de apoyo y de refutación, métodos, responsables y fecha de revisión. Los modelos de micropublicaciones y evidencia semántica permiten representar argumentos y evidencia, pero no determinan si la fuente es sólida ni resuelven automáticamente desacuerdos [Cla13]. PROV-O y RO-Crate ofrecen vocabularios y empaquetado para describir entidades, actividades, personas y artefactos; no prueban la verdad de los datos ni que un resultado se pueda reproducir [Soi21].

Una nueva propuesta de evaluación FAIR, FAIR-IF, reporta un modelo implementado en herramientas y registros para hacer explícitos métricas, pruebas y resultados; el artículo presenta adopción y ejemplos, pero no una comparación controlada que demuestre que el marco mejora la calidad o consistencia de evaluaciones [Gar26j]. La hoja de ruta CODE recomienda prácticas graduales de apertura, documentación, ejecución y colaboración para software de investigación; es una guía, no evidencia experimental de calidad, reproducibilidad o sostenibilidad [Cos26]. Por tanto, toda puntuación FAIR debe guardar la versión del benchmark, la prueba ejecutada, su contexto y el resultado individual, además de límites e incertidumbres.

### Apertura, autoridad comunitaria y soberanía

FAIR no exige que los datos sean descargables sin restricciones. Los principios admiten autenticación y autorización y no constituyen por sí solos una norma técnica ni un esquema de certificación [Wil16]. CARE fue concebido para la gobernanza de datos indígenas, centrando beneficio colectivo, autoridad, responsabilidad y ética; no debe trasladarse mecánicamente a otras comunidades sin liderazgo, consentimiento y adaptación por quienes tienen autoridad sobre esos datos [Car20, Car21].

La evidencia regional sobre infraestructura abierta describe experiencia valiosa, pero también fragmentación, desigualdad de cobertura y carencias de metadatos. La evaluación de Iberoamérica de 2023 usa una muestra exploratoria de 16 infraestructuras y datos de repositorios que reflejan condiciones de ese periodo; no es un censo ni valida una nueva plataforma [Bat23b]. Un estudio de encuestas de 2023–2024, con muestra optativa y no probabilística de investigadores que publican internacionalmente, halló menor exposición a políticas y apoyo para depósito en América Latina, mientras que la asociación entre políticas percibidas y depósito no fue más débil que en Europa. Son asociaciones observacionales, no efectos causales de políticas [Ram26f].

Un análisis de artículos COVID-19 con afiliación española encontró que una declaración de disponibilidad no equivale a un depósito verificable: de 342 declaraciones de repositorio, 107 apuntaban a depósitos verificables y 68 contenían datos generados por el estudio. El corpus, el periodo, la disciplina y la afiliación delimitan la inferencia; no es una medida de todas las plataformas ni de todos los campos [Cer26].

La arquitectura federada tampoco prueba por sí sola una gobernanza responsable. El marco de gobernanza multinivel de plataformas es una herramienta conceptual y cualitativa, no una escala validada que prediga resultados [Jha21]. Un análisis de plataformas federadas combina documentación de capacidades e entrevistas cualitativas; destaca límites de moderación distribuida y recursos, pero no mide causalmente los resultados de moderación [Rot24]. Un estudio etnográfico de una cooperativa indonesia muestra que los mismos canales digitales pueden ampliar la voz colectiva o reforzar el control según las relaciones de poder y las condiciones organizativas; sirve como lente para formular preguntas, no como evidencia directa sobre cooperativas latinoamericanas [Pus26]. Una revisión conceptual brasileña añade que soberanía digital no debe reducirse a control estatal o a reemplazar un proveedor: debe examinar quién diseña, mantiene y gobierna la tecnología, desde qué relaciones de poder y con qué participación popular [Cos26b].

### Interoperabilidad, identidad y seguridad de software

La interoperabilidad segura exige contratos versionados, autorización en el servicio dueño del recurso, límites de confianza explícitos y recuperación probada. Un análisis formal de OIDC demuestra propiedades bajo un modelo y supuestos declarados; no certifica implementaciones reales ni cubre todos los ataques de aplicación [Fet17]. OAuch probó 100 proveedores públicos y 113 casos de conformidad con OAuth/OIDC; halló brechas frecuentes en esa muestra y periodo, no una tasa vigente para todos los proveedores [Phi22].

Un estudio de 2026 sobre documentación oficial de GitHub Actions examinó 639 archivos de documentación, no repositorios de terceros ni workflows de TAMV. Encontró que solo cerca de la mitad de los consejos accionables correspondían a prácticas accionables del marco OWASP elegido; esto justifica revisar permisos, secretos, plugins y eventos de CI en cada repositorio, pero no permite declarar a ningún repositorio seguro o inseguro [Bos26d].

### Agentes y RAG

La inyección indirecta de prompts se demostró en aplicaciones sintéticas con herramientas simuladas y en algunos productos concretos; los ejemplos de Abdelnabi et al. no estiman tasas generales de ataque y no prueban exfiltración real en todas las integraciones [Abd23]. Una revisión sistemática de 128 trabajos describe un espacio de diseño heterogéneo y concluye que no hay una receta RAG que funcione mejor en toda tarea; sus criterios de inclusión favorecen trabajos citados y en inglés hasta mayo de 2025 [Bro25]. AgentDojo aporta una evaluación controlada de 97 tareas y 629 casos de seguridad. Sus métricas varían por modelo, tarea y defensa, y el artículo presenta inconsistencias internas en conteos de herramientas y ciertas tasas de ataque; no se debe citar un solo porcentaje como riesgo universal [Deb24].

CaMeL propone separación entre el planificador privilegiado y el procesamiento de datos no confiables, con un intérprete y políticas de capacidades. El 77.3% frente a 84.5% es utilidad benigna de o3 High con CaMeL frente a llamadas nativas, no un promedio de todos los modelos ni una métrica de seguridad. El trabajo no verifica formalmente su intérprete y reporta costos de utilidad, cobertura de políticas y canales laterales pendientes [Deb25]. ToolFence, aún como preprint, obtuvo tasas de ataque bajas en AgentDojo para modelos evaluados, pero también redujo utilidad en algunas condiciones y tuvo fallos cuando la procedencia permitida no bastó para identificar si la elección reflejaba la intención del usuario [Li26b]. Ambas líneas respaldan control de ejecución medible, no autonomía segura por defecto.

PoisonedRAG mostró ataques dirigidos con pocos textos maliciosos en bases y tareas de evaluación concretas; sus altas tasas de éxito no son una estimación de la probabilidad de compromiso de un corpus real [Zou24c]. La evaluación de respuestas con citas debe separar calidad de recuperación, corrección de respuesta y apoyo de las citas. ALCE es un referente útil para esa separación, pero trabaja con conjuntos en inglés y no valida evaluadores automáticos para un corpus académico en español [Gao23d]. MMTEB cubre cientos de tareas y más de 250 idiomas, incluye tareas en español, pero no entrega una prueba concluyente de rendimiento para un corpus temático español concreto [Ene25].

### Criptografía poscuántica y migración

La propuesta *TAMV_PQC_Bridge_Propuesta_Final_v1.1* define una arquitectura de ingesta en cuarentena, bóveda de solo lectura, sandbox sin red y revisión humana, además de referencias para un puente de ingesta y un sobre híbrido. El nuevo documento **Puente PQC de TAMV** conserva sus perfiles, gates y cuestiones abiertas. Su estado es especificación candidata: la fuente informa pruebas en sandbox, pero esta integración no reproduce el código ni acredita despliegue, revisión criptográfica, custodia de claves o integración con F1–F7.

La evidencia publicada recomienda migración escalonada y crypto-agility, con evaluación de combinadores, downgrade, rendimiento e interoperabilidad; un “híbrido” no es una propiedad única que pueda darse por segura sin especificar su construcción y política [Bas25c]. Un prototipo reciente de firmas PQ en Hyperledger Fabric protege evidencia de aplicación, pero deja clásicas varias capas nativas y mide un entorno acotado; es precedente de integración, no validación del diseño TAMV [Oua26]. Un prototipo anterior de Fabric tiene límites de alcance y entorno igualmente específicos [Das20].

La propuesta debe conservarse como plan de trabajo, no como estado de capacidad. En particular, sus cifras de pruebas, recomendaciones de algoritmos y fechas de estándares deben cotejarse con el código, artefactos y fuentes oficiales antes de convertirse en requisitos operativos. El sobre de referencia requiere revisión independiente, especificación de codificación, autenticación/rotación de claves y estado anti-replay persistente; el uso de CLI y archivos temporales impide tratarlo como implementación de producción.

### Reproducibilidad, gemelos digitales y registros criptográficos

Un estudio a gran escala de código R reporta 25% de éxito para archivos con resultado explícito de éxito o error en la corrida sin limpieza, excluyendo timeouts del denominador; no equivale a “25% de todos los archivos recopilados” ni a reproducibilidad de resultados publicados [Tri21]. El documento maestro distingue ejecución, réplica de outputs y reproducibilidad integral.

Un gemelo digital requiere un activo de referencia, acoplamiento con observaciones, propósito de decisión y validación pertinente al uso. En el caso UAV de Kapteyn et al., hubo calibración física, pero la misión operativa presentada fue simulada; esto no es evidencia de validación de vuelo en producción [Kap20].

Los hashes y registros encadenados ayudan a detectar cambios en los eventos que se presentan al verificador. Un trabajo reciente propone una arquitectura de trazabilidad y una prueba de concepto, pero no formaliza un modelo de amenaza ni evalúa seguridad, rendimiento o despliegue. Una cadena de hashes sin anclaje confiable de su cabeza tampoco prueba que no falten eventos al final del registro; además, integridad no demuestra veracidad, causalidad ni justicia [Oje26].

## Correcciones de rigor incorporadas

| Tema | Lectura débil que se evita | Interpretación calibrada |
|---|---|---|
| Estado del roadmap | Mantener como actual conteos de 297/469 trabajos, tres búsquedas pendientes y un reinicio de cuota en noviembre | Esos estados eran históricos. Los conteos actuales de las dos búsquedas citadas son 418 y 566; las 19 búsquedas figuran completadas. La lectura de PDFs se evalúa por disponibilidad actual, no por esa nota vencida. |
| Corpus Isabella | “200 referencias” equivale a 200 trabajos únicos, con derechos y runtime confirmados | Hay 200 registros con PDF disponible; hay que deduplicar obras/versiones, verificar derechos y comprobar ingestión en runtime. Derechos siguen sin verificar y el conteo de runtime permanece en cero según el registro. |
| Reproducibilidad | El 25% de Trišović equivale a todos los archivos recolectados | 952/3.830 resultados explícitos de éxito/error, con timeouts excluidos. El conjunto listado incluía 7.659 archivos; el denominador cambia la interpretación [Tri21]. |
| Seguridad de agentes | Un benchmark o una defensa demuestra seguridad de producción | Las pruebas cubren entornos y modelos concretos; utility y ataque son métricas distintas, y las políticas, herramientas y límites de confianza importan [Deb24, Deb25, Li26b]. |
| Gobierno federado | La topología federada implica democracia o rendición de cuentas | Hay que documentar autoridad, autonomía, apelación, coordinación, soporte y distribución de poder; los marcos publicados no certifican resultados [Jha21, Pus26]. |
| Open data | Una DAS, registro, DOI o puntuación FAIR prueba acceso utilizable y calidad | Verificar objeto, permiso, enlace, metadatos y método; declaración y disponibilidad operativa son fenómenos distintos [Wil16, Cer26, Gar26j]. |
| Blockchain y auditoría | Firma, hash, recibo o ledger prueba veracidad y totalidad | Esas herramientas sustentan integridad/procedencia bajo supuestos; verdad, completitud, validez y reparación requieren controles independientes [Oje26]. |
| Puente PQC TAMV | Una propuesta con pruebas reportadas equivale a protocolo seguro, interoperable o desplegado | Mantenerla como referencia candidata; reconciliar suites de 7 y 17 pruebas, fijar artefactos/commits, revisar protocolo y verificar cada capa y estándar por separado [Bas25c, Oua26]. |

## Escala común para afirmaciones sobre TAMV

Cada afirmación técnica, social, institucional o de impacto debe etiquetarse por separado:

- **Propuesta:** intención o hipótesis documentada.
- **Especificada:** requisitos, contrato, política y límites están escritos.
- **Implementada:** código o artefacto localizable con versión/commit.
- **Probada:** método, entorno, datos, versión y resultado reproducibles disponibles.
- **Observada en producción:** sistema vivo, periodo de observación, telemetría y límites reportados.
- **Evaluada independientemente:** evaluador, alcance, acceso, metodología, conflictos y resultados declarados.

La escala no es certificación y no progresa automáticamente. Los informes de literatura justifican preguntas y diseño, pero no verifican que TAMV tenga una característica, que una integración funcione o que exista impacto social. El documento de arquitectura del 4 de diciembre afirma algunos conteos y componentes de repositorio; como los artefactos, pruebas y despliegues correspondientes no se revalidaron aquí, esos datos se mantienen fechados y atribuidos al documento, no como hechos actuales confirmados.

## Prioridades de integración

1. **Cerrar la criba de novedades:** revisar los 248 registros nuevos restantes de las cinco búsquedas actualizadas, separar artículos revisados por pares, preprints y fuentes de calidad dudosa, y leer texto completo solo de los trabajos que puedan cambiar decisiones. Los registros nuevos no deben incorporarse como evidencia por su fecha o ranking solamente.
2. **Auditar los 200 registros Isabella:** normalizar DOI/título/versiones; separar obras, ediciones y archivos; documentar licencia o acceso como verificado/desconocido; fijar criterios de inclusión y revisar pertinencia del corpus antes de ingerir texto completo.
3. **Verificar afirmaciones de implementación:** vincular cada afirmación pública a un artefacto primario, commit/release, prueba reproducible, entorno y fecha. Las referencias a `.env` en el roadmap anterior son una alerta histórica no revalidada: un mantenedor autorizado debe inspeccionar el archivo sin divulgar valores y rotar credenciales solo si se confirma exposición.
4. **Construir el claim ledger:** preservar texto de la afirmación, idioma, fuente primaria, pasaje exacto, evidencia contraria, responsable, fecha, estado, licencia y criterio de revisión.
5. **Evaluar Isabella en su dominio:** congelar un benchmark en español e inglés; medir recuperación, respuesta, fidelidad de citas, abstención, privacidad, ataque y latencia por separado; probar antes de calificar embeddings o incorporar entrenamiento.
6. **Pilotar gobernanza situada:** publicar decisión, apelación, moderación, acceso y retirada de datos; revisar con las comunidades pertinentes antes de representar conocimiento sensible o atribuir soberanía, sostenibilidad o impacto.
7. **Integrar la migración PQC por evidencia:** comenzar con inventario de algoritmos y vida útil de datos; verificar la fuente de cada estándar y repositorio; reproducir las pruebas reportadas; revisar el protocolo híbrido y medir los pilotos antes de adoptar perfiles F1–F7. Los gates P0–P6 de la propuesta no son un calendario aprobado.

## Referencias clave revisadas en texto completo

FAIR y CARE [Wil16, Car20, Car21]; RO-Crate [Soi21]; seguridad de agentes [Abd23, Deb24, Deb25, Li26b]; identidad [Fet17, Phi22]; RAG y citas [Zou24c, Gao23d, Bro25, Ene25]; ejecución de código [Tri21]; gemelos digitales [Kap20]; gobernanza federada y cooperativa [Jha21, Rot24, Pus26, Cos26b]; ciencia abierta regional y declaraciones de datos [Bat23b, Ram26f, Cer26]; assessment FAIR [Gar26j]; software de investigación [Cos26]; documentación de CI [Bos26d]; registros de auditoría [Oje26]; migración poscuántica y firmas híbridas [Bas25c, Oua26, Das20]. Cada referencia respalda únicamente el alcance y las condiciones resumidas arriba.

## Traducción de la investigación a implementación

El inventario actualizado conecta cada subcarpeta y búsqueda con módulos, APIs, contratos, pruebas y gates de implementación en **Mapa de implementación de código TAMV**. Esa propuesta mantiene separadas las capacidades documentadas, el código que aparece en snapshots externos y las funciones que todavía deben verificarse en el repositorio objetivo. El mapa no sustituye el checkout, ni declara que el código de referencia haya sido compilado, desplegado o validado.

La reconsulta halló **20 búsquedas profundas completadas**. El inventario anterior de 19 quedó desactualizado por la búsqueda de gateway completada el 18 de diciembre de 2026. También se detectaron diferencias de propietario/ruta entre documentos del workspace y el repositorio que el usuario confirmó; hasta inspeccionar el árbol y commit del repositorio correcto, las rutas propuestas son orientativas.
