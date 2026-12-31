<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/investigacion-abierta/TAMV-section-evidence-v1.md
Migration status: curated source document; research/specification only; no implementation claim.
Content SHA-256: 8b53c67731e913d13cde618f0bfaa037f574bf540932bf4e3ad87e3d62b87098
Rights status: review required before redistribution or reuse of third-party material.
-->

# TAMV Online Network — Evidencia académica por sección y guía de publicación

**Versión:** 1.1 · **Fecha de corte original:** 2026-11-25 · **Actualización:** 2026-12-17  
**Estado:** síntesis editorial/técnica con estándares primarios y metadatos académicos. La sección PQC se añadió el 17 de diciembre; las demás secciones siguen siendo una matriz histórica, no una auditoría actualizada de cada afirmación de implementación. Consultar **Mapa maestro de evidencia** para las revisiones transversales y los pendientes.

## Cómo usar esta investigación

Las referencias académicas fundamentan decisiones de diseño; no prueban que TAMV cumpla automáticamente un estándar ni que una función esté desplegada. Para cada afirmación del sitio, guardar: texto exacto, página, tipo de evidencia, referencia, commit o registro asociado, fecha de verificación, limitaciones y responsable.

Etiquetas editoriales:
- **Estándar/documentación primaria:** define una práctica o contrato técnico.
- **Investigación académica:** evidencia contextualizada, sujeta a método y limitaciones.
- **Hecho de implementación:** respaldado por código, prueba o despliegue exacto.
- **Declaración del proyecto:** intención o descripción propia.
- **Roadmap:** trabajo futuro.
- **Evaluación externa:** solo si el evaluador emitió un resultado verificable.

## 1. Gobernanza comunitaria, cooperación y soberanía digital

La literatura sobre cooperativismo de plataformas y soberanía digital latinoamericana apunta a la importancia de la gobernanza participativa, la propiedad/autoridad local y la sostenibilidad organizativa. La evidencia no demuestra que cualquier iniciativa federada vaya a escalar o mantenerse; algunos trabajos son estudios de caso y sus resultados dependen del contexto.

- Estudios sobre plataformas cooperativas en Argentina y soberanía digital latinoamericana: [Kas24], [Gue22b], [Gro23], [Man24].
- Principios de gobierno de datos indígenas y comunitarios: [Car20].
- Implicación TAMV: publicar una matriz de autoridad, roles y apelaciones; diferenciar infraestructura federada de autoridad local; medir participación, concentración de decisiones, retención de contribuyentes y continuidad de mantenimiento.
- Límite: no afirmar impacto regional, representación comunitaria efectiva o sostenibilidad demostrada sin indicadores y metodología publicados.

## 2. Investigación abierta, metadatos y repositorios

FAIR orienta descubribilidad, accesibilidad, interoperabilidad y reutilización; TRUST se centra en confianza y sostenibilidad de repositorios; CARE introduce beneficio colectivo, autoridad para controlar, responsabilidad y ética. Los criterios no son intercambiables: una puntuación FAIR no prueba calidad científica, ni la apertura irrestricta es siempre ética.

- FAIR: [Wil16].
- TRUST: [Lin20].
- CARE: [Car20].
- Evaluación de métricas FAIR y sus divergencias: [Can24].
- Infraestructura y evaluación de ciencia abierta en Iberoamérica: [Bat23b].
- Empaquetado de artefactos de investigación con RO-Crate: [Soi21].
- Implicación TAMV: metadatos por recurso con autoría, versión, idioma, licencia, fecha, método, identificador persistente, procedencia y limitaciones; conservar texto original y traducción; exponer criterios de evaluación y su versión.
- Límite: un registro indexado o DOI no certifica revisión por pares ni calidad.

## 3. Procedencia, artefactos y TPVA

W3C PROV ofrece un modelo para describir entidades, actividades y agentes; RO-Crate empaqueta recursos y contexto; SLSA define información verificable sobre cómo se produjo un artefacto. Estos mecanismos hacen rastreable una cadena de producción, pero no demuestran por sí mismos ausencia de vulnerabilidades o veracidad de afirmaciones.

- RO-Crate y paquetes de investigación: [Soi21].
- Implicación TAMV: asociar commit, builder, workflow, artefactos, digests, herramientas/versiones, checks, firmas, clave pública y revocación; permitir verificación offline; registrar el alcance exacto.
- Estados TPVA son estados del recibo interno. No deben representarse como una insignia externa, certificación ni aprobación independiente.
- Un hash acredita coincidencia con bytes esperados; una firma permite verificar que una clave firmó esos bytes; la confianza en el emisor y el significado de la afirmación requieren controles adicionales.

## 4. Seguridad de Isabella y agentes de IA

La investigación documenta ataques de inyección indirecta de prompts y muestra que los agentes con herramientas necesitan pruebas que representen tareas y flujos de información reales. Los enfoques de control de privilegios y flujo de información son prometedores, pero deben evaluarse contra el modelo de amenaza específico.

- Inyección indirecta en aplicaciones LLM integradas: [Abd23].
- Entorno de evaluación de ataques/defensas de agentes: [Deb24].
- Defensas por diseño frente a prompt injection: [Deb25].
- Control de flujo de información para agentes: [Cos25].
- Control de privilegios para agentes: [Shi25].
- Marco de riesgos generativos NIST: [Rob24].
- Implicación TAMV: el modelo propone; un controlador determinista autoriza cada herramienta y argumento; denegación por defecto; scopes mínimos; credenciales efímeras; pruebas de fuga, uso indebido de herramientas y recuperación; aprobación humana para efectos irreversibles.
- Límite: ningún marco o benchmark demuestra inmunidad universal a prompt injection.

## 5. CI/CD, repositorios y cadena de suministro

Los workflows de CI son una frontera de seguridad porque pueden tener acceso a tokens, secretos, releases y despliegues. La revisión de permisos y la reducción de privilegios deben realizarse sobre el YAML real y los runs por commit.

- Análisis estático de workflows de GitHub: [Mur23].
- Reducción de permisos de GitHub Actions: [Tys26].
- Implicación TAMV: fijar actions de terceros a SHA completos; limitar GITHUB_TOKEN; aislar PRs no confiables; separar preview/producción; conservar logs; ejecutar tests, typecheck, build, análisis de dependencias y secret scanning.
- Límite: un check rojo sin logs no identifica causa raíz; un check verde no equivale a auditoría de seguridad.

## 6. Criptografía poscuántica y migración

La propuesta *TAMV_PQC_Bridge_Propuesta_Final_v1.1* describe una arquitectura de referencia y gates de migración para las siete federaciones. Para publicación, distinguir con precisión entre **propuesta**, **especificación**, **prueba reportada en sandbox**, **integración**, **despliegue** y **evaluación independiente**. No presentar los perfiles sugeridos para F1–F7, los resultados de pruebas del documento ni los escenarios de CRQC como una migración desplegada, una auditoría criptográfica o una fecha de ataque.

Los trabajos de migración poscuántica muestran que los resultados dependen de qué capas se actualizan, de la política híbrida y del entorno probado. Un prototipo de firmas PQ en Fabric dejó clásicas varias capas nativas y usó un entorno acotado, por lo que no valida el estado de TAMV [Oua26]. Una revisión de diseños híbridos recomienda evaluar explícitamente combinadores, compatibilidad y downgrade; los diseños conceptuales no son evidencia de producción [Bas25c].

Antes de publicar afirmaciones de implementación, enlazar el commit, comandos, entorno y logs; reconciliar los resultados de 7/7 y 17/17 pruebas del sobre; informar que Docker/CI y la integración F1–F7 no se demostraron en la propuesta; y separar integridad criptográfica de verdad, completitud y autoridad institucional. La síntesis y pendientes están en **Puente PQC de TAMV**.

## 7. Federación, identidad y APIs

Un catálogo común no crea confianza, identidad compartida ni sincronización de datos. Cada servicio debe validar la identidad del consumidor, autorizar recursos, versionar contratos y documentar errores, límites y procedencia.

- Implicación TAMV: OpenAPI versionado; authn/authz por servicio; idempotencia; límites de consumo; timeouts; compatibilidad de esquemas; ownership de datos; política de deprecación; telemetría con datos sensibles redactados.
- No presentar repositorios enlazados como una integración funcional hasta probar intercambio de datos, autorización, manejo de fallos y consistencia.

## 8. Visualización HCU, memoria territorial y UX

Las visualizaciones deben exponer fuente, fecha, método, unidad, estado de evidencia y límites. Un grafo o una animación puede ayudar a explorar relaciones, pero la posición visual no demuestra causalidad ni importancia real. La documentación HCU del repositorio reconoce que algunos valores y umbrales son convenciones descriptivas.

- Implicación TAMV: alternativas textuales y 2D; navegación por teclado; reduced motion; leyendas; exportación de datos fuente; separar el grafo activo de cualquier corpus estático y mostrar la procedencia de cada vista.
- Límite: un URL de fuente no prueba que esa fuente respalde la relación dibujada.

## 9. Imágenes y videos accesibles

El diseño multimedia debe planear accesibilidad desde el contenido: texto alternativo que depende de la función de la imagen, subtítulos sincronizados y transcripciones; si la información visual relevante no está en el audio, ofrecer descripción equivalente. Reservar dimensiones, aplicar carga diferida a recursos fuera de pantalla y registrar derechos.

- Guías primarias: [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [WAI Images Tutorial](https://www.w3.org/WAI/tutorials/images/), [WAI Audio/Video](https://www.w3.org/WAI/media/av/).
- Implicación TAMV: los 20 slots de imagen deben tener propósito, alt, pie, crédito, licencia, fecha y consentimiento; los 12 slots de video deben tener fuente, subtítulos ES/EN cuando se publiquen, transcripción, idioma, derechos y fecha de revisión.
- Límite: los placeholders no deben simular que hay contenido publicado ni mostrar botones de reproducción sin video.

## 10. Membresías y transparencia

La sostenibilidad de una infraestructura de conocimiento depende de mantenimiento, responsabilidades, financiación y gobernanza, no solo del stack tecnológico. Los beneficios comerciales deben reflejar lo que existe hoy y separar lo que se promete para el futuro.

- Implicación TAMV: publicar periodicidad, precio, alcance, cancelación, tratamiento de datos y uso declarado de fondos; distinguir aportación, donación, cuota y producto de inversión conforme al contexto legal; no prometer asientos de empresa si no hay roles/invitaciones implementados.
- Límite: no inferir estatus legal, deducibilidad fiscal, acreditación académica o retorno financiero.

## 11. Matriz de referencias académicas con DOI

- [Wil16] Wilkinson et al. (2016), *The FAIR Guiding Principles for scientific data management and stewardship*, DOI 10.1038/sdata.2016.18.
- [Lin20] Lin et al. (2020), *The TRUST Principles for digital repositories*, DOI 10.1038/s41597-020-0486-7.
- [Car20] Carroll et al. (2020), *The CARE Principles for Indigenous Data Governance*, DOI 10.5334/dsj-2020-043.
- [Soi21] Soiland-Reyes et al. (2021), *Packaging research artefacts with RO-Crate*, DOI 10.3233/DS-210053.
- [Can24] Candela, Mangione & Pavone (2024), *The FAIR Assessment Conundrum: Reflections on Tools and Metrics*, DOI 10.5334/dsj-2024-033.
- [Bat23b] Batthyány, Vommaro & Rovelli (2023), *Iniciativas y regulaciones multinivel para la Ciencia Abierta: Infraestructuras abiertas y sistemas de evaluación en Iberoamérica*, DOI 10.33960/issn-e.1885-9119.dt91.
- [Kas24] Kasparian (2024), *How do platform co-ops work? Social empowerment challenges from the implementation of CoopCycle in Argentina*, DOI 10.1080/02692171.2024.2433443.
- [Gue22b] Guerra-González, Suárez Estrada & Cerratto Pargman (2022), *Construyendo soberanía digital en América Latina*, DOI 10.16921/chasqui.v1i149.4628.
- [Gro23] Grohmann (2023), *Not just platform, nor cooperatives: worker-owned technologies from below*, DOI 10.1093/ccc/tcad036.
- [Man24] Mano (2024), *Cooperativismo de plataformas e federações de cooperativas*, DOI 10.18617/liinc.v20i2.7294.
- [Abd23] Abdelnabi et al. (2023), *Not What You've Signed Up For: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection*, DOI 10.1145/3605764.3623985.
- [Deb24] Debenedetti et al. (2024), *AgentDojo: A Dynamic Environment to Evaluate Attacks and Defenses for LLM Agents*, DOI 10.48550/arXiv.2406.13352.
- [Deb25] Debenedetti et al. (2025/2026 publication record), *Defeating Prompt Injections by Design*, DOI 10.1109/SaTML68715.2026.00040.
- [Cos25] Costa et al. (2025), *Securing AI Agents with Information-Flow Control*, DOI 10.48550/arXiv.2505.23643.
- [Shi25] Shi et al. (2025), *Progent: Securing AI Agents with Privilege Control*, https://arxiv.org/abs/2504.11703.
- [Rob24] NIST (2024), *Artificial Intelligence Risk Management Framework: Generative Artificial Intelligence Profile*, DOI 10.6028/NIST.AI.600-1.
- [Mur23] Muralee et al. (2023), *ARGUS: A Framework for Staged Static Taint Analysis of GitHub Workflows and Actions*, https://www.usenix.org/conference/usenixsecurity23/presentation/muralee.
- [Tys26] Tystahl et al. (2026), *COSSETER: GitHub Actions Permission Reduction Using Demand-Driven Static Analysis*, DOI 10.1109/SP63933.2026.00067.
- [Bas25c] Baseri et al. (2025), *Blockchain Security Risk Assessment in Quantum Era, Migration Strategies, and Proactive Defense*, DOI 10.1109/COMST.2025.3621113. Revisión sobre evaluación de riesgo y migración; los diseños propuestos no equivalen a despliegues validados.
- [Oua26] Ouadrassi et al. (2026), *Toward Quantum-Safe Permissioned Blockchains: Evaluating Hybrid ML-DSA-65/ECDSA Signatures on Hyperledger Fabric*, DOI 10.1109/ACCESS.2026.3735938. Prototipo acotado de firma PQ a nivel de aplicación.
- [Das20] Das et al. (2021), *PQFabric: A Permissioned Blockchain Secure from Both Classical and Quantum Attacks*, DOI 10.1109/ICBC51069.2021.9461070. Prototipo de firmas híbridas en Hyperledger Fabric; no demuestra migración productiva.

## 12. Estado y siguientes tareas

Tres búsquedas nuevas se lanzaron en Undermind el 25 de noviembre de 2026: investigación aplicada a las secciones del sitio; accesibilidad multimedia; seguridad de software/procedencia verificable. Deben revisarse al finalizar y sus conclusiones no se deben copiar como “consenso” sin comprobar los estudios clave.

Siguientes tareas:
1. Leer texto completo de fuentes clave disponibles y registrar método/limitaciones.
2. Revisar la afirmación pública de cada página contra su evidencia real.
3. Comprobar cada DOI y enlace.
4. Probar la accesibilidad de los slots multimedia y la carga de medios en producción.
5. Mantener esta matriz versionada por fecha y commit.
