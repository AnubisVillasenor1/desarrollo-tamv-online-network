<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/TAMV-literature-roadmap-v1.md
Migration status: source document export; research/documentation only; implementation not implied.
Source body SHA-256: b5ff8d26190b331c8985e4b78a71d63eae2ba03308273fa88c004a865c943dc7
Rights status: review required before redistribution or reuse of third-party material.
-->

# TAMV Online Network — Síntesis científica aplicada y hoja de ruta de investigación
**Versión:** 1.2 · **Fecha de base:** 2026-11-23 · **Actualización:** 2026-12-17. Síntesis aplicada con control de vigencia; se incorpora la propuesta PQC v1.1 como especificación candidata, no como capacidad desplegada. Las notas históricas sobre búsquedas, conteos y cuota de lectura se reemplazaron; para el mapa transversal y la auditoría de evidencia, consultar **Mapa maestro de evidencia**.

## 1. Propósito y alcance
Convertir investigación académica afín a TAMV Online Network en decisiones verificables para ocho repositorios y sistemas autónomos: `desarrollo-tamv-online-network`, `tamvonline-weboficial.com`, `litle-atlas-suite`, `WEBINSTITUCIONAL-TAMVONLINE`, `tamv-core-atlas`, `heptafederate-heart-3f66f855`, `metodo4l` y `litle-verified-trust`. La literatura orienta controles y experimentos; no demuestra por sí misma que la implementación de TAMV esté desplegada, sea conforme, esté certificada o tenga eficacia medida.

## 2. Estado de investigación al 15 de diciembre de 2026

El workspace reúne 19 búsquedas profundas completadas. Los conteos, temáticas y trabajos añadidos después de los informes originales están inventariados en **Mapa maestro de evidencia**. Los conteos antiguos de 297 y 469 para las búsquedas de IA confiable y arquitecturas soberanas quedaron supersedidos: el snapshot actual muestra 418 y 566 registros, respectivamente. Las tres búsquedas que en la versión original aparecían pendientes ya están completadas.

La nota original sobre una cuota de lectura que se restablecería el 24 de noviembre de 2026 es histórica y no describe el acceso actual. Se leyeron en texto completo trabajos clave de varias líneas; esta lectura selectiva no equivale a validar todos los artículos de las búsquedas. Los conteos por búsqueda incluyen duplicados entre temas y no son una medida de calidad o consenso.

## 3. Hallazgos que pueden orientar decisiones de ingeniería

### 3.1 Seguridad de Isabella y agentes con herramientas
La literatura sobre inyección indirecta de prompts documenta ataques que usan contenido externo para alterar el comportamiento de aplicaciones integradas con LLMs [Abd23]. Los benchmarks de agentes muestran la necesidad de probar ataques y defensas en tareas que incluyen uso de herramientas, no solo prompts aislados [Deb24]. Diseños que controlan privilegios y flujo de información son líneas prometedoras, pero sus resultados dependen del modelo de amenaza y del entorno de evaluación [Deb25, Cos25, Shi25].

**Decisiones recomendadas para implementar y probar:**
1. El modelo propone; un componente determinista y separado autoriza cada herramienta, recurso, argumento y efecto.
2. Denegar por defecto; scopes mínimos; credenciales efímeras; no exponer secretos al prompt, memoria, trazas ni mensajes entre agentes.
3. Tratar páginas web, archivos, documentos recuperados, resultados de búsqueda y mensajes de otros agentes como entrada no confiable.
4. Requerir aprobación humana para efectos irreversibles o de alto impacto (publicar, borrar, transferir fondos, modificar permisos, desplegar).
5. Validar argumentos contra esquemas y reglas de negocio; el JSON válido no implica una operación correcta o autorizada.
6. Evaluar por separado utilidad, fuga de información, acciones no autorizadas, resistencia a inyección, degradación ante fallback y recuperación ante error.
7. Ejecutar red teaming recurrente con conjuntos versionados, casos de regresión y umbrales de liberación; no declarar inmunidad a prompt injection.

**Base de literatura:** [Abd23], [Deb24], [Deb25], [Cos25], [Shi25]. El perfil generativo del NIST ayuda a estructurar gestión del riesgo y gobernanza del ciclo de vida, pero no es por sí mismo prueba experimental de eficacia [Rob24].

### 3.2 CI/CD, cadena de suministro y seguridad del repositorio
El análisis de workflows de GitHub Actions es un área relevante porque los workflows pueden manejar secretos, tokens y eventos que proceden de contribuciones no confiables [Mur23]. La búsqueda también identifica estudios sobre permisos de CI y reducción de privilegios [Tys26].

**Controles de implementación recomendados:**
- Fijar GitHub Actions de terceros a SHA completos y actualizar con proceso revisado.
- Aplicar permisos mínimos a `GITHUB_TOKEN`; workflows de validación de PR no confiables no deben acceder a secretos ni disparar despliegues privilegiados.
- Separar entornos de preview y producción; proteger secretos, aprobaciones de despliegue y ramas de liberación.
- Ejecutar pruebas, typecheck, build de producción, análisis de dependencias, secret scanning y análisis estático en CI; conservar logs accesibles y asociar resultados al SHA.
- No atribuir un fallo a una causa concreta sin logs. Un estado rojo sin evidencia diagnóstica es un bloqueo real, pero no identifica por sí solo el defecto.

**Base de literatura:** [Mur23], [Tys26]. Los resultados académicos deben complementarse con revisión de los workflows reales de TAMV y evidencia de ejecución por commit.

### 3.3 Identidad federada entre ocho sistemas
La federación no debe reducirse a compartir cookies, tokens o campos de correo electrónico. El análisis formal de OpenID Connect documenta la importancia de implementar cuidadosamente los flujos y validar sus propiedades de seguridad [Fet17]; estudios de cumplimiento de OAuth señalan que los errores de implementación siguen siendo una superficie de riesgo [Phi22]. La literatura sobre identidad autosoberana identifica retos persistentes de interoperabilidad, revocación y adopción [Sat24].

**Contrato mínimo recomendado:**
- Cada sistema conserva su propio sistema de registro y permisos; el catálogo compartido no concede acceso.
- Para identidad federada, validar emisor, audiencia, firma, expiración, nonce/state según flujo y rotación de claves; vincular identidades por `(issuer, sub)`, no por email.
- Definir scopes por API, autorización por objeto en servidor y pruebas negativas de acceso cruzado.
- Usar contratos versionados, idempotencia, límites de tasa, timeouts, trazas con correlation ID y respuestas de error consistentes.
- No hacer escrituras directas en bases de datos ajenas ni replicar sesiones de Better Auth, Auth0 o Supabase.
- Empezar con adaptadores de solo lectura; añadir escritura únicamente tras un contrato explícito, modelo de amenazas, auditoría y estrategia de compensación.

**Base de literatura:** [Fet17], [Phi22], [Sat24]. Las recomendaciones deben validarse contra los proveedores, flujos y código desplegado de cada repo.

### 3.4 Infraestructura de investigación abierta y procedencia
Los principios FAIR proponen que los datos sean encontrables, accesibles, interoperables y reutilizables; no significan que todos los datos deban ser públicos [Wil16]. CARE añade responsabilidad colectiva, autoridad para controlar, responsabilidad y ética, especialmente importantes para datos indígenas y comunitarios [Car21]. RO-Crate proporciona una vía práctica para empaquetar artefactos de investigación y metadatos de procedencia [Soi21], y se ha aplicado a registrar procedencia de ejecuciones de workflows [Leo23].

**Aplicación a TAMV / Atlas / LITLE:**
- Distinguir metadatos públicos de datos personales, secretos, contenido comunitario restringido y materiales con derechos reservados.
- Registrar procedencia de afirmaciones y artefactos: fuente, versión, fecha, autoría declarada, licencia, hash, proceso de transformación y evidencia de validación.
- Usar DOI/ORCID/ROR cuando proceda y esté confirmado; nunca fabricar identificadores, revisión por pares, acreditación ni respaldo institucional.
- Adoptar un perfil de metadatos interoperable y exportable; considerar RO-Crate/PROV para empaquetar evidencia de experimentos, datasets y ejecuciones.
- Aplicar revisión comunitaria y consentimiento apropiado a patrimonio cultural sensible; la apertura científica no anula derechos colectivos.
- Un hash identifica contenido con alta probabilidad; por sí solo no prueba autoría, firma, fecha confiable, calidad científica ni autenticidad de la fuente.

**Base de literatura:** [Wil16], [Car21], [Soi21], [Leo23].

### 3.5 Auditoría algorítmica y gobernanza
El marco de auditoría interna de sistemas algorítmicos propone un enfoque de extremo a extremo que conecta objetivos, evaluación, documentación y seguimiento [Raj20]. El trabajo sobre gobernanza multinivel de plataformas muestra que el reparto de poder y la toma de decisiones comunitarias son variables de diseño, no atributos que se obtienen automáticamente al descentralizar infraestructura [Jha21].

**Mecanismos que TAMV debería convertir en políticas verificables:**
- Matriz pública de quién propone, revisa, aprueba, ejecuta, apela y audita cada tipo de decisión.
- Registro de cambios de políticas y versiones de modelos, junto con evaluación de impacto y responsables.
- Canal de reclamación, corrección y apelación con plazos y trazabilidad.
- Separación entre moderación, apelación, auditoría y administración de infraestructura cuando la escala lo permita.
- Indicadores públicos definidos con metodología: tiempos de respuesta, disponibilidad medida, errores, apelaciones, resultados de auditoría y cobertura lingüística.
- Pilotos y evaluación comunitaria antes de atribuir impacto social o sostenibilidad a un modelo de gobernanza.

**Base de literatura:** [Raj20], [Jha21], [Rob24].

### 3.6 Criptografía poscuántica y migración

La propuesta *TAMV_PQC_Bridge_Propuesta_Final_v1.1* plantea una canalización de tres zonas para investigación asistida por Isabella y un plan de migración P0–P6 para las siete federaciones. Se conserva como especificación candidata; el documento informa pruebas de referencia en sandbox, pero no demuestra auditoría independiente, custodia de claves, integración F1–F7, rendimiento edge ni producción. Consultar **Puente PQC de TAMV** para el resumen de estado y las comprobaciones abiertas.

La literatura favorece una transición escalonada con inventario, interoperabilidad y crypto-agility, pero advierte que la seguridad de un esquema híbrido depende del combiner, la política de aceptación y el control de downgrade; los diseños conceptuales no equivalen a despliegues [Bas25c]. Un prototipo de Fabric demuestra que una capa de firma PQ puede añadirse progresivamente, mientras deja clásicas las capas nativas de identidad, endorsement y TLS; sus resultados están limitados a su propio entorno y workload [Oua26]. Otro prototipo anterior también presenta límites concretos de versión, cobertura y entorno [Das20]. Ninguno valida la referencia TAMV.

**Decisiones de ingeniería a conservar:**

- Inventariar algoritmos, claves, endpoints, vida útil y responsables antes de escoger perfiles.
- Tratar los perfiles por federación y el sobre `TAMV-PQC-v1` como propuestas sujetas a modelado de amenazas y revisión independiente.
- No usar el código de referencia basado en CLI/archivos temporales como componente de producción.
- Reconciliar los informes de 7/7 y 17/17 pruebas del sobre e identificar comandos, commits, vectores y logs.
- Probar autenticación, rotación/revocación, canonicalización, política anti-downgrade, persistencia anti-replay, interoperabilidad y rendimiento en el entorno de destino.
- Verificar versiones y fechas de estándares/bibliotecas en fuentes oficiales al momento de tomar decisiones; no convertir escenarios de CRQC en pronósticos.

### Gates de migración propuestos

| Gate | Salida | Evidencia previa a aceptación |
|---|---|---|
| P0 — Inventario | Usos cripto y vida útil del dato | Archivos/commits, propietarios y prioridad por riesgo |
| P1 — Transporte | Piloto híbrido de TLS | Negociación e interoperabilidad capturadas en endpoints definidos |
| P2 — Firmas | Firmas duales en recibos/checkpoints | Vectores, autenticación de claves y métricas |
| P3 — Mensajes | Sobre con bindings de biblioteca/HSM | Revisión externa, fuzzing y validación de vectores |
| P4 — Largo plazo | Sellos duraderos y rotación | Verificación histórica tras rotación |
| P5 — Agilidad | Sustitución controlada de algoritmos | Simulación sin downgrade ni invalidación de evidencia |
| P6 — Retiro | Desactivación de algoritmos heredados | Estándares y fechas verificados, calendario aprobado |

Estos gates reflejan la propuesta recibida; requieren ajuste contra el inventario real y aprobación de gobernanza antes de convertirse en compromisos de implementación.

## 4. Matriz de prioridades técnicas

| Prioridad | Acción | Evidencia de salida exigible | Criterio de aceptación |
|---|---|---|---|
| P0 | Seguridad de CI y secretos | Logs por SHA, permisos de workflows, inventario de secretos sin valores | Ningún workflow no confiable accede a secretos o despliega |
| P0 | Autorización de herramientas Isabella | Matriz de permisos, pruebas de denegación, red-team versionado | Ninguna acción protegida se ejecuta solo porque el modelo la proponga |
| P0 | Inventario criptográfico y exposición de datos | Algoritmos, claves, endpoints, responsables y vida útil por activo | Alcance priorizado y trazable antes de fijar perfiles PQC |
| P1 | Pilotos de migración PQC | Evidencia de interoperabilidad, firmas, rotación, replay y rendimiento | Solo avanzar gates con pruebas reproducibles y revisión humana |
| P0 | Identidad y límites de confianza | Contrato de identidad por sistema, pruebas OIDC/OAuth y de autorización por objeto | No se aceptan identidades/roles solo desde el cliente |
| P1 | Contratos API federados | OpenAPI/versionado, esquemas, errores, idempotencia y límites | Adaptadores de lectura con pruebas de contrato y timeout |
| P1 | Procedencia de datos e investigación | Esquema de metadatos, licencias, fuente, versión y evidencia | Cada afirmación verificada apunta a una fuente y estado de revisión |
| P1 | Evaluación y auditoría de IA | Registro de evaluaciones, incidentes, decisiones y cambios | Métricas reproducibles y criterios de release documentados |
| P2 | CARE/FAIR y gobernanza comunitaria | Política de acceso, consentimiento, apelación y revisión comunitaria | Datos sensibles y colectivos no se publican por defecto |
| P2 | Sostenibilidad del ecosistema | Costes reales, escenarios, gobernanza financiera y métricas de uso | No presentar proyecciones como ingresos o impacto realizados |

## 5. Principios de diseño no negociables
1. **Descubrimiento no equivale a confianza.** Un repositorio catalogado no es automáticamente compatible, seguro ni verificado.
2. **Capacidad no equivale a autoridad.** El modelo no debe concederse a sí mismo permisos.
3. **Autenticación no equivale a autorización.** Cada recurso y operación se valida en el servidor.
4. **Hash no equivale a firma ni acreditación.** La procedencia necesita contexto y evidencia.
5. **Código público no equivale a permiso ilimitado de reutilización.** Verificar licencia, marcas, assets y dependencias.
6. **Investigación publicada no equivale a validación de la implementación TAMV.** Cada control debe probarse en el entorno propio.
7. **Estado de CI no equivale a diagnóstico.** Conservar logs, reproducir y atribuir causa solo con evidencia.
8. **Un catálogo de ocho sistemas no equivale a ocho integraciones operativas.** Cada integración necesita contrato, adaptador, pruebas, observabilidad y evidencia de despliegue.

## 6. Prioridades de investigación actualizadas

La cuota de lectura citada en la versión inicial ya no debe guiar el trabajo. Una selección de fuentes centrales se leyó en texto completo y sus límites están sintetizados en **Mapa maestro de evidencia**. Las investigaciones de federación, infraestructura científica abierta y gobernanza comunitaria también están completadas; las adiciones posteriores a sus informes siguen requiriendo criba.

1. Revisar los trabajos nuevos aún no cribados en las búsquedas actualizadas, priorizando calidad de publicación, método y capacidad de cambiar decisiones.
2. Verificar derechos, deduplicación por obra canónica y pertinencia de los 200 registros del corpus antes de ingestar textos en Isabella.
3. Construir una matriz afirmación → fuente primaria/pasaje → requisito → componente → prueba → resultado → versión/despliegue.
4. Auditar repositorios, licencias, workflows y configuraciones reales antes de afirmar seguridad o interoperabilidad.
5. Convertir controles prioritarios en pruebas reproducibles; reportar por separado propuesta, implementación, prueba, despliegue y evaluación independiente.
6. Mantener esta hoja como síntesis aplicada y usar el mapa maestro para la auditoría transversal y el estado de evidencia vigente.
7. Ejecutar el P0 criptográfico de la propuesta PQC antes de adoptar sus recomendaciones para F1–F7; no elevar las pruebas reportadas a evidencia independiente sin reproducirlas.



## 8. Resultados de las tres búsquedas especializadas (corte original: 23 de noviembre de 2026)

Los siguientes resúmenes conservan la síntesis de los informes originales, que en esa fecha se basó principalmente en abstracts y metadatos por una limitación temporal de lectura de PDF. Esa limitación y el estado de lectura pendiente son históricos. La lectura selectiva posterior y los límites de inferencia se documentan en **Mapa maestro de evidencia**.

### 8.1 Interoperabilidad federada: evidencia y decisiones

La búsqueda recuperó 209 trabajos relevantes. La conclusión central es que una federación segura exige autorización verificada por el dominio que posee el recurso; un catálogo compartido o un proveedor de identidad común no crea confianza por sí solo.

- **Seguridad OAuth:** seguir el perfil de buenas prácticas OAuth 2.0 BCP, restringir los tokens al recurso destinatario y evaluar mecanismos de tokens ligados al cliente —mTLS o DPoP— según el modelo de amenazas. No implementar todos los mecanismos automáticamente: elegirlos con análisis de riesgo y capacidades reales de los proveedores. [Lod25]
- **Propiedad de datos por servicio:** la revisión de gestión de datos en microservicios identifica problemas recurrentes de consistencia y coordinación que no se resuelven solo dividiendo una aplicación en servicios. [Lai21]
- **Evolución de contratos:** entrevistas en 11 empresas identificaron compatibilidad hacia atrás, comunicación de cambios y consumidores que permanecen en versiones obsoletas como problemas prácticos. [Ler23]
- **Eventos:** un estudio de más de 8.000 preguntas técnicas encontró dificultades con payloads grandes, esquemas, orden, auditoría y depuración de eventos. [Lai24]
- **Pruebas de contratos:** el estudio sobre pruebas consumidor-proveedor respalda su uso para detectar incompatibilidades sintácticas antes de producción. [Sch25c]
- **Regresiones:** las pruebas diferenciales sobre 17 versiones de APIs de Azure detectaron 14 regresiones; esto demuestra el valor de probar especificaciones y comportamiento entre versiones, pero no garantiza detectar todos los fallos. [God20]
- **Federación Zero Trust:** la propuesta basada en atestación cuenta con una prueba de concepto; no debe tratarse como evidencia suficiente para afirmar que una federación completa de TAMV es Zero Trust. [Poi25b]

**Decisión para TAMV:** publicar contratos OpenAPI versionados; comenzar con adaptadores de solo lectura; probar consumidores y proveedores en CI; definir idempotencia, límites de tasa, timeouts, correlación y recuperación; no prometer “exactly once” entre bases de datos o servicios independientes. Para operaciones asíncronas, asumir entregas al menos una vez y diseñar consumidores idempotentes, salvo que una garantía más fuerte se pruebe en el sistema concreto.

### 8.2 Infraestructura científica abierta y procedencia

La búsqueda recuperó 189 trabajos relevantes. La síntesis distingue prácticas maduras de aspectos todavía discutidos:

**Prácticas consolidadas para adoptar gradualmente**
- DOI para productos y versiones cuando corresponda; ORCID para personas; ROR para organizaciones. Conservar la fuente de cada relación y verificar cada identificador.
- Exponer metadatos interoperables y relaciones entre publicaciones, datos, software y métodos.
- Utilizar W3C PROV para representar procedencia y considerar RO-Crate para empaquetar artefactos, software, métodos y contexto de ejecución.
- Mantener títulos y resúmenes originales con etiquetas de idioma; medir la calidad de búsqueda en español y portugués.
- Tratar FAIR como diagnóstico incremental: diferentes herramientas y métricas pueden producir resultados divergentes; publicar versión de criterios, alcance y resultado de cada evaluación.
- No usar GRADE como escala universal para toda plataforma: su respaldo empírico corresponde a contextos específicos, especialmente síntesis de evidencia sanitaria.
- Pilotar credenciales verificables y registros de confianza para afirmaciones acotadas, sin sustituir procedencia, evaluación ni gobernanza.

Referencias semilla: [Bat23b], [Bil15], [Soi21], [Can24], [Car20], [Mea19], [Gou23], [Hen20], [Leb13], [Leo23], [Ces24], [Pet20], [Bar20], [Bie25].

**Decisión para TAMV:** implementar un registro de metadatos con fuente, versión, licencia, idioma, relaciones, estado de revisión y evidencia de procedencia; exportación interoperable; perfil inicial de RO-Crate/PROV para proyectos seleccionados; y evaluación de FAIR con criterios explícitos, no con una puntuación universal sin metodología.

### 8.3 Gobernanza comunitaria y soberanía digital latinoamericana

La búsqueda recuperó 232 trabajos relevantes. La evidencia regional favorece una federación territorialmente arraigada que comparta infraestructura y aprendizaje sin quitar autoridad local sobre prioridades, trabajo y datos. La fuerza de evidencia es moderada para mecanismos organizativos y factibilidad contextual; es insuficiente para afirmar sostenibilidad o impacto escalable general, dado el predominio de estudios cualitativos de caso y un campo de investigación todavía emergente.

- **Cooperativismo de plataformas en Argentina:** el caso de CoopCycle informa posibilidades y obstáculos de implementación local; no prueba que el modelo pueda trasladarse sin cambios a TAMV. [Kas24]
- **Tecnologías de propiedad colectiva en América Latina:** trabajos de Brasil y otros contextos describen iniciativas y desafíos políticos, económicos y tecnológicos; los resultados son contextuales y no equivalen a una evaluación causal del modelo TAMV. [Gro23], [Man24], [Fol26b], [Alv26b], [Ben26]
- **Soberanía de redes en México y Tanzania:** el estudio destaca la participación comunitaria, el conocimiento local, la educación tecnológica y la propiedad económica como factores que condicionan el empoderamiento. [Par21]
- **Redes indígenas comunitarias en Chiapas y Oaxaca:** la investigación describe cómo las comunidades pueden participar en el diseño y la gobernanza de redes, articulando infraestructura con valores locales. [Ros21]
- **Sostenibilidad de archivos culturales comunitarios:** el modelo Oyster destaca la importancia de equipos, socios, contribuyentes, usuarios y aliados, así como de relaciones de reciprocidad. [Fen25]
- **Experiencias fallidas:** el estudio de una iniciativa cooperativa fallida en Brasil advierte que la dependencia de infraestructuras globales puede restringir la autonomía efectiva. [Est25]

**Decisión para TAMV:** establecer una gobernanza por niveles —local, federativo e infraestructura compartida— con competencias escritas, representación comunitaria, decisiones apelables, revisión periódica y transparencia sobre financiación y mantenimiento. Medir participación efectiva, concentración de decisiones, tiempos de apelación, continuidad técnica y dependencia de proveedores. No afirmar representación, soberanía efectiva, sostenibilidad ni impacto social sin indicadores y evaluación.

### 8.4 Bibliografía adicional con DOI verificado en los metadatos de Undermind

- [Lod25] *Best Current Practice for OAuth 2.0 Security*. https://doi.org/10.17487/rfc9700
- [Lai21] *Data Management in Microservices: State of the Practice, Challenges, and Research Directions*. https://doi.org/10.48550/arXiv.2103.00170
- [Lai24] *An Empirical Study on Challenges of Event Management in Microservice Architectures*. https://doi.org/10.1145/3776581
- [Ler23] *Microservice API Evolution in Practice: A Study on Strategies and Challenges*. https://doi.org/10.1016/j.jss.2024.112110
- [Poi25b] *Building a Zero Trust Federation*. https://doi.org/10.1109/JSAC.2025.3560014
- [Sch25c] *Ensuring Syntactic Interoperability Using Consumer-Driven Contract Testing*. https://doi.org/10.1002/stvr.70006
- [God20] *Differential regression testing for REST APIs*. https://doi.org/10.1145/3395363.3397374
- [Par21] *Digital empowerment for whom? An analysis of ‘Network sovereignty’ in low-income, rural communities in Mexico and Tanzania*. https://doi.org/10.1080/1369118X.2021.1928264
- [Ros21] *From community networks to shared networks: the paths of Latin-Centric Indigenous networks to a pluriversal internet*. https://doi.org/10.1080/1369118X.2022.2085614
- [Fen25] *The Oyster Model: understanding community roles in sustaining digital cultural knowledge infrastructures*. https://doi.org/10.1007/s10502-025-09510-z
- [Fol26b] *Beyond platform capitalism: Digital solidarity economy and free culture networks in Argentina and Brazil*. https://doi.org/10.14763/2026.1.2061
- [Alv26b] *Engineering platform cooperativism: Contributions from the Brazilian solidarity economy*. https://doi.org/10.14763/2026.1.2051
- [Ben26] *Building Worker-Owned Technologies in Latin America: Shared Learning, Intersectionality, and Collective Futures*. https://doi.org/10.1163/24714607-bja10222
- [Man24] *Cooperativismo de plataformas e federações de cooperativas: unindo forças na busca por soberania digital e autonomia no trabalho no contexto Norte-Sul*. https://doi.org/10.18617/liinc.v20i2.7294

### 8.5 Inventario inicial de compatibilidad de los ocho repositorios

Una inspección de solo lectura de metadatos, directorios raíz y manifiestos muestra que TAMV no es un monorepo homogéneo:
- desarrollo-tamv-online-network y tamvonline-weboficial.com: Next.js/React con pnpm, pero con diferentes dependencias, scripts y límites de autenticación/datos.
- litle-atlas-suite y litle-verified-trust: Vite/TanStack Start, React, Bun y dependencias de Supabase; deben seguir siendo servicios independientes hasta definir contratos.
- tamv-core-atlas y heptafederate-heart-3f66f855: manifiestos y estructura raíz muy parecidos; es necesario comparar historial y código antes de concluir si son productos distintos, forks o trabajo duplicado.
- metodo4l: Turborepo, Next.js 15, React 18, Prisma y Express; no comparte la misma generación de runtime que los proyectos Next.js 16.
- WEBINSTITUCIONAL-TAMVONLINE: sitio HTML estático bilingüe sin package.json raíz observado; debe tratarse como superficie de publicación, no como API runtime.
- Los metadatos del repositorio reportan licencias explícitas MIT para WEBINSTITUCIONAL-TAMVONLINE y CC0-1.0 para metodo4l; para los otros seis no se devolvió una licencia de repositorio explícita. Revisar LICENSE/NOTICE y activos antes de reutilizar código.

**Alerta de seguridad P0:** el listado de archivos raíz de litle-verified-trust incluye un archivo llamado .env. Esto es un indicador de riesgo, no prueba de que contenga credenciales reales. Un mantenedor autorizado debe inspeccionarlo sin publicar valores; si hay credenciales reales, revocarlas/rotarlas, revisar logs, eliminar el archivo y escanear el historial Git. No se recuperaron ni reprodujeron valores secretos.

Documento de inventario creado en GitHub: https://github.com/OsoPanda1/desarrollo-tamv-online-network/blob/docs/tamv-research-roadmap-main/docs/research/TAMV-REPOSITORY-COMPATIBILITY-INVENTORY-v1.md

### 8.6 Estado y siguiente puerta de validación

Las tres búsquedas estaban completadas al corte del 23 de noviembre de 2026. La mención a un límite de lectura que se restablecería el 24 de noviembre es una nota histórica y no describe el estado actual. Se leyeron en texto completo fuentes centrales como [Deb24], [Abd23], [Fet17], [Soi21] y [Car20], junto con trabajos de otras líneas; la muestra selectiva no valida todos los artículos. La siguiente puerta sigue siendo convertir afirmaciones relevantes en una matriz fuente primaria y pasaje → requisito → componente TAMV → prueba → resultado → versión/despliegue. Ningún requisito se considerará implementado solo por aparecer en esta síntesis.

## 7. Bibliografía semilla prioritaria
- [Abd23] Not What You've Signed Up For: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection. DOI: 10.1145/3605764.3623985.
- [Deb24] AgentDojo: A Dynamic Environment to Evaluate Attacks and Defenses for LLM Agents. DOI: 10.48550/arXiv.2406.13352.
- [Deb25] Defeating Prompt Injections by Design. DOI: 10.1109/SaTML68715.2026.00040.
- [Shi25] Progent: Securing AI Agents with Privilege Control. https://arxiv.org/abs/2504.11703
- [Cos25] Securing AI Agents with Information-Flow Control. DOI: 10.48550/arXiv.2505.23643.
- [Rob24] Artificial Intelligence Risk Management Framework: Generative Artificial Intelligence Profile. DOI: 10.6028/nist.ai.600-1.
- [Mur23] ARGUS: A Framework for Staged Static Taint Analysis of GitHub Workflows and Actions. https://www.semanticscholar.org/paper/f133e893a8ef96c61a4f63525910c8c0350e1c6b
- [Raj20] Closing the AI accountability gap: defining an end-to-end framework for internal algorithmic auditing. DOI: 10.1145/3351095.3372873.
- [Fet17] The Web SSO Standard OpenID Connect: In-depth Formal Security Analysis and Security Guidelines. DOI: 10.1109/CSF.2017.20.
- [Phi22] OAuch: Exploring Security Compliance in the OAuth 2.0 Ecosystem. DOI: 10.1145/3545948.3545955.
- [Wil16] The FAIR Guiding Principles for scientific data management and stewardship. DOI: 10.1038/sdata.2016.18.
- [Car21] Operationalizing the CARE and FAIR Principles for Indigenous data futures. DOI: 10.1038/s41597-021-00892-0.
- [Soi21] Packaging research artefacts with RO-Crate. DOI: 10.3233/DS-210053.
- [Leo23] Recording provenance of workflow runs with RO-Crate. DOI: 10.1371/journal.pone.0309210.
- [Sat24] A Taxonomy of Challenges for Self-Sovereign Identity Systems. DOI: 10.1109/ACCESS.2024.3357940.
- [Jha21] Decentralizing Platform Power: A Design Space of Multi-Level Governance in Online Social Platforms. DOI: 10.1177/20563051231207857.

**Estado de esta entrega:** investigación inicial organizada y tres nuevas búsquedas profundas lanzadas; no se ha afirmado implementación, auditoría de código ni validación experimental derivada de estos artículos.

When mentioning these files to the user, include their web-app links: https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=<each one's URL-encoded path>
