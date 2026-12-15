<!-- Imported from Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53; source path: /TAMV-literature-roadmap-v1.md. Imported 2026-12-13. Original document content retained below. -->

# TAMV Online Network — Síntesis científica aplicada y hoja de ruta de investigación
**Versión:** 1.0 · **Fecha:** 2026-11-23 · **Estado:** síntesis inicial basada en metadatos, resúmenes y resultados de búsquedas de literatura; lectura de texto completo pendiente por límite temporal de Undermind.

## 1. Propósito y alcance
Convertir investigación académica afín a TAMV Online Network en decisiones verificables para ocho repositorios y sistemas autónomos: `desarrollo-tamv-online-network`, `tamvonline-weboficial.com`, `litle-atlas-suite`, `WEBINSTITUCIONAL-TAMVONLINE`, `tamv-core-atlas`, `heptafederate-heart-3f66f855`, `metodo4l` y `litle-verified-trust`. La literatura orienta controles y experimentos; no demuestra por sí misma que la implementación de TAMV esté desplegada, sea conforme, esté certificada o tenga eficacia medida.

## 2. Estado de investigación en Undermind
Dos búsquedas profundas ya completadas:
- **IA confiable, agentes y seguridad de producción** — 297 trabajos relevantes en los resultados consultados. [Abrir búsqueda](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2FIA%20confiable%2C%20agentes%20y%20seguridad%20de%20producci%C3%B3n)
- **Arquitecturas soberanas, gobernanza IA y ecosistemas digitales** — 469 trabajos relevantes en los resultados consultados. [Abrir búsqueda](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2FArquitecturas%20soberanas%2C%20gobernanza%20IA%20y%20ecosistemas%20digitales)

Se iniciaron tres búsquedas nuevas, aún pendientes de finalización:
- [Interoperabilidad federada, identidad y contratos de API](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Ffederacion%2FInteroperabilidad%20federada%2C%20identidad%20y%20contratos%20de%20API)
- [Infraestructura científica abierta, procedencia y evaluación verificable](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-abierta%2FInfraestructura%20cient%C3%ADfica%20abierta%2C%20procedencia%20y%20evaluaci%C3%B3n%20verificable)
- [Gobernanza de plataformas comunitarias y soberanía digital latinoamericana](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Fgobernanza-comunitaria%2FGobernanza%20de%20plataformas%20comunitarias%20y%20soberan%C3%ADa%20digital%20latinoamericana)

**Limitación de acceso:** al intentar leer PDFs completos, Undermind indicó que se alcanzó el límite de uso gratuito y que se restablece aproximadamente el **2026-11-24 00:00 UTC**. Por tanto, esta versión no presenta resultados como si ya se hubieran validado leyendo todos los artículos. La síntesis debe profundizarse cuando se restablezca la cuota.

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

## 4. Matriz de prioridades técnicas

| Prioridad | Acción | Evidencia de salida exigible | Criterio de aceptación |
|---|---|---|---|
| P0 | Seguridad de CI y secretos | Logs por SHA, permisos de workflows, inventario de secretos sin valores | Ningún workflow no confiable accede a secretos o despliega |
| P0 | Autorización de herramientas Isabella | Matriz de permisos, pruebas de denegación, red-team versionado | Ninguna acción protegida se ejecuta solo porque el modelo la proponga |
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

## 6. Plan de trabajo de investigación
1. Tras el reinicio de cuota de Undermind, leer los textos completos de los artículos prioritarios sobre prompt injection, AgentDojo, control de privilegios, seguridad de workflows, OIDC, CARE/FAIR y RO-Crate.
2. Esperar y evaluar los resultados de las tres búsquedas nuevas: federación, infraestructura científica abierta y gobernanza comunitaria.
3. Crear una matriz evidencia → requisito → archivo/componente TAMV → prueba → resultado → commit/URL de despliegue.
4. Auditar cada repositorio y su licencia real antes de definir adaptadores o copiar componentes.
5. Convertir las recomendaciones P0 en pruebas automatizadas y puertas de release; no declarar cerrado un control hasta contar con evidencia de ejecución.
6. Publicar una versión revisada de esta síntesis con citas DOI, limitaciones y hallazgos de texto completo.



## 8. Resultados de las tres búsquedas especializadas (23 de noviembre de 2026)

Las tres búsquedas especializadas ya figuran como **completadas** en Undermind. Los siguientes resúmenes se basan en abstracts y metadatos disponibles; la lectura de texto completo sigue pendiente porque la cuota gratuita de lectura de PDF no se había restablecido al momento de esta actualización.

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

Las tres búsquedas están completadas; la lectura de PDFs completos no se ha ejecutado porque Undermind indicó que el límite gratuito seguía activo y se restablecería aproximadamente el 2026-11-24 00:00 UTC. La siguiente revisión debe leer primero [Deb24], [Abd23], [Fet17], [Soi21], [Can24], [Car20] y trabajos de gestión de eventos/contratos, y después convertir las afirmaciones relevantes en una matriz fuente → requisito → componente TAMV → prueba → resultado → commit/despliegue. Ningún requisito se considerará implementado solo por aparecer en esta síntesis.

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

## 9. Síntesis complementaria: infraestructura abierta, gobernanza y evidencia de madurez

**Procedencia:** resultados de la búsqueda de literatura enlazada desde el espacio Undermind `35383148-1cf7-4662-8e78-a2ce27051a53` (búsqueda `1e30da1b-caab-42ca-b740-6a337165247d`) y extracto textual adjunto por el usuario. Undermind muestra el título del proyecto, pero exige sesión para cargar el contenido de la búsqueda. Esta ampliación se limita al extracto proporcionado: combina resúmenes de texto completo y resúmenes basados en metadatos/abstracts. No implica que se hayan leído ni validado los artículos completos.

### 9.1 Infraestructura de ciencia abierta como servicio sociotécnico

La infraestructura de investigación durable no es solo software y datos: requiere gobernanza comunitaria, financiación, mantenimiento, responsabilidad y capacidad de interoperar. Las experiencias de América Latina y el Sur Global (incluidas infraestructuras de propiedad académica o comunitaria y modelos como AmeliCA) son contexto valioso para diseñar desde necesidades regionales; no son prueba de que TAMV ya sea sostenible, representativo o interoperable. La evidencia regional también advierte fragmentación, metadatos desiguales y dependencia de recursos. [Bil15], [Fec21], [Her22], [Bei22], [Bat23b], [Bec18], [Coh25]

**Implicación para TAMV:** publicar responsabilidades, vías de participación y apelación, mantenimiento, financiación y límites de cada integración; medir continuidad y participación con indicadores y método expuestos, sin convertir una arquitectura federativa declarada en evidencia de autonomía o sostenibilidad real.

### 9.2 FAIR, CARE, TRUST y software de investigación

FAIR orienta encontrabilidad, accesibilidad, interoperabilidad y reutilización, pero no certifica calidad, seguridad ni fiabilidad. CARE incorpora beneficio colectivo, autoridad de control, responsabilidad y ética; la apertura no sustituye el consentimiento ni derechos culturales. TRUST ayuda a examinar transparencia, responsabilidad, enfoque en usuarios, sostenibilidad y tecnología. FAIR para software y modelos de madurez como RSMM añaden versionado, dependencias, reproducibilidad, comunidad y adopción. Son marcos para evaluar y mejorar, no sellos automáticos ni predictores de impacto. [Wil16], [Car20], [Lin20], [Bar22], [Dee24], [Dee26], [Cos26], [Tri21]

**Implicación para TAMV:** asociar cada conjunto de datos/software con versión, fuente, licencia, idioma, procedencia, responsable y política de acceso; ejecutar pruebas en entorno limpio; registrar cobertura y limitaciones de metadatos. No tratar una puntuación FAIR, una lista de chequeo o una prueba de ejecución como garantía de resultados científicos reproducibles.

### 9.3 Gobernanza y auditoría de IA: declarar alcance y acceso

Los marcos de auditoría end-to-end y de tres capas distinguen controles organizacionales, evaluación técnica y vigilancia de aplicaciones desplegadas. Las tarjetas de modelo/dataset pueden documentar versión, uso previsto, evaluación y riesgos, pero no reemplazan evaluación independiente. La calidad de una auditoría depende de acceso, métodos, independencia, participación de afectados, publicación de hallazgos y seguimiento de remediación. Un registro de decisiones vincula evidencia técnica con responsables y aprobaciones, sin probar por sí mismo que los registros sean completos o verdaderos. [Raj20], [Bir24], [Cas24], [Mit18], [Geb18b], [Mok23b], [Oje24], [Oje26]

**Implicación para Isabella:** mantener por separado las etapas `ESPECIFICADO`, `IMPLEMENTADO`, `PROBADO`, `INTEGRADO`, `DESPLEGADO` y `VERIFICADO EXTERNAMENTE`; mantener un manifiesto de evaluación por versión de modelo, corpus y prompt; incluir idioma, grounding/citas, seguridad, latencia/coste y riesgos. Las salidas generativas no se convierten en autoridad ni en aprobación humana.

### 9.4 Federación, confianza y seguridad comunitaria

La federación distribuye decisiones, pero no resuelve de forma automática moderación, rendición de cuentas ni protección frente a abuso. La literatura sobre plataformas federadas resalta mecanismos compartidos de reporte y respuesta, junto con privacidad, debido proceso y apelación; las taxonomías de gobernanza multinivel ayudan a explicitar qué autoridad corresponde a cada nivel. Las señales compartidas pueden ser incompletas, erróneas o manipulables, por lo que deben ser revisables y no deben convertirse en sanción automática sin garantías. [Rot24], [Jha21]

**Implicación para TAMV:** documentar competencias de instancia y federación, interoperabilidad de reportes con minimización de datos, revisión humana, apelación, expiración y auditoría de decisiones. No presentar “siete federaciones” como siete redes operativas mientras no existan pruebas de transporte, gobernanza y despliegue entre nodos.

### 9.5 Recibos criptográficos, procedencia y veracidad

Una firma o hash puede ayudar a detectar alteraciones respecto de bytes o eventos concretos; no demuestra que el evento se registró íntegramente, que su contenido sea verdadero, que el firmante estuviera autorizado o que haya ocurrido una acción externa. Un ledger hash-chained descrito como prototipo de viabilidad tampoco acredita seguridad, accountability ni operación a escala. [Oje26], [Lin20]

**Implicación para MSR/BookPI:** vincular cada recibo a un objeto/versionado y explicar exactamente qué valida el verificador; declarar el origen, los datos omitidos, el método de firma y el límite del reloj/almacenamiento; conservar evidencia externa separada cuando sea necesaria. Nunca usar la presencia de un digest como sinónimo de blockchain, certificación o verdad.

### 9.6 Priorización de deuda técnica basada en esta revisión

1. **P0 — evidencias por SHA:** vincular typecheck, pruebas, análisis de seguridad y estado de CI al commit exacto; el estado de GitHub sin logs no permite atribuir causa.
2. **P0 — límites de Isabella:** probar cada frontera de autorización antes del adaptador/efecto; probar denegaciones y no solo caminos permitidos; documentar versión, alcance y entorno del modelo externo.
3. **P1 — reproducibilidad y datos:** inventariar licencias/metadatos, procedencia y calidad de corpus; añadir validación de entradas y reproducción de builds en checkout limpio.
4. **P1 — interoperabilidad:** inventariar cada API, contrato, identidad, scope, rate limit, timeout e idempotencia; mantener escritura externa desactivada hasta que el flujo y su compensación estén probados.
5. **P1 — gobernanza comunitaria:** publicar roles, revisión, apelación, retención y privacidad en moderación federada, con pruebas negativas.
6. **P2 — sostenibilidad:** mantener costes, mantenimiento, contribuciones y dependencias de proveedor como datos medibles, no como promesas.

Las prioridades son una guía de trabajo derivada de la literatura, no una auditoría de todos los archivos de TAMV. En este checkout ya existen pruebas y contratos relacionados con varias de estas áreas; cada afirmación de cierre debe seguir sustentándose en los controles ejecutados y el entorno correspondiente.

### 9.7 Calidad y límites del extracto

La etiqueta de relevancia que presenta Undermind es un indicador de selección del buscador, no una evaluación por pares ni una medida de certeza. El extracto deja sin resumen analítico (solo título/metadatos y la instrucción “Summarize in Undermind”) estas referencias: [Kim26i], [Has25f], [Bes26], [Mam26b], [Fer20b], [Fra25b], [Sie26b], [Geh22], [Mok22], [Sta25c] y [Hwa25]. Se conservan como pendientes y no se usan para sostener hallazgos en esta síntesis. Antes de usar cualquier referencia en publicación académica, verificar título, autoría, venue, año, DOI/URL, versión y texto original. Esta síntesis no verifica ninguna de las afirmaciones de producto de TAMV.
