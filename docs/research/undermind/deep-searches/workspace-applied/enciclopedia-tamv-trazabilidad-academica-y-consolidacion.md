---
source_system: Undermind
source_workspace_id: 35383148-1cf7-4662-8e78-a2ce27051a53
source_search_path: "/investigacion-integral/investigacion-abierta/Enciclopedia TAMV — trazabilidad académica y consolidación"
source_url: "https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Finvestigacion-abierta%2FEnciclopedia%20TAMV%20%E2%80%94%20trazabilidad%20acad%C3%A9mica%20y%20consolidaci%C3%B3n"
license_status: unknown_unverified
---

# Enciclopedia TAMV — trazabilidad académica y consolidación

/investigacion-integral/investigacion-abierta/Enciclopedia TAMV — trazabilidad académica y consolidación (status: completed, finished: 2026-12-02)
  Research goal:
  ```
  Build an evidence-based literature review and implementation roadmap for a versioned technical, historical and epistemic encyclopedia of TAMV Online Network. Treat TAMV-specific claims as unverified until checked against primary artifacts. Focus on: scientific metadata and provenance; FAIR principles and reproducibility; software supply-chain provenance and security; AI governance and risk management; cryptographic transparency logs, signatures and Merkle trees; federated identity and verifiable credentials; federation and community governance; digital twins for territorial and cultural heritage; technical debt and documentation quality; Latin American innovation policy and R&D indicators. Prioritize standards and original institutional documents (W3C, NIST, ISO where public, DataCite, ORCID, Zenodo/CERN, OpenAIRE, CEPAL, World Bank, WIPO) and peer-reviewed systematic reviews. Identify exact papers, DOI/official URLs, methodological type, what claim they support, and limits. Include a reproducible evidence grading protocol and recommendations for a claim ledger, source register, version chronology, architecture map and separation of aspirational/specification/implemented/tested/deployed/independently validated claims. Output in Spanish if possible.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  La enciclopedia TAMV debe tratarse como un registro de afirmaciones versionadas y auditables, no como evidencia de sí misma: W3C PROV-DM/PROV-O modelan entidades, actividades y agentes, mientras FAIR y RO-Crate conectan metadatos, artefactos y reproducibilidad [Bel13b, Leb13, Wil16, Soi21]. El corpus recibido no incluye artefactos primarios de TAMV; por tanto, sus afirmaciones históricas, técnicas e institucionales siguen sin verificar.
  
  #### Modelo de evidencia y arquitectura
  PROV debe enlazar cada afirmación con fuentes, responsables, fechas y transformaciones; RO-Crate puede empaquetar documentos, código, datos y manifiestos reproducibles [Leo23]. DataCite/OpenAIRE y ORCID sirven como referencias de identificadores e interoperabilidad; FAIR no implica apertura ni demuestra veracidad [Hig19]. Para releases de software, combinar SBOM, procedencia firmada y verificación de builds; in-toto y Sigstore ofrecen patrones complementarios, no garantías de que el contenido sea correcto [Tor19, New22, Lam21]. Los registros de transparencia y las firmas prueban integridad/origen bajo supuestos definidos, no la verdad de una afirmación. En IA, documentar uso, evaluación, límites y riesgos con NIST AI RMF y model cards [Tab23, Mit18]. Si hay datos comunitarios o patrimoniales, incorporar gobernanza CARE junto con FAIR, participación y control local [Car20, Car21]. Revisiones de patrimonio encuentran que muchos “gemelos digitales” siguen siendo réplicas estáticas; no presentar esa etiqueta como madurez operativa [Vuo23, Nic22].
  
  #### Protocolo y hoja de ruta
  - **Grado de evidencia:** A, artefacto primario fechado y verificable; B, documento institucional o corroboración independiente; C, literatura secundaria/metodología; D, declaración sin respaldo. Registrar búsqueda, fecha, criterios y desacuerdos; el grado mide respaldo, no verdad [Pag20].
  - **Fase 1:** claim ledger con texto atómico, fuente/URL, DOI o PID, hash, fecha, custodio, citas y grado; source register y cronología de versiones.
  - **Fase 2:** mapa de arquitectura, dependencias, repositorios, políticas y pruebas; auditoría de documentación y deuda [Nar23b, Men24].
  - **Fase 3:** publicar cada afirmación como aspiracional, especificada, implementada, probada, desplegada o validada independientemente; separar estas etapas en la cronología.
  
  Para indicadores regionales, contextualizar métricas con Frascati y el Manual de Bogotá, evitando equiparar actividad declarada con I+D demostrada [Ocd16, Man01].
  ```
  Relevant Papers (showing 1-10 of 286):
    [Leb13] r=1.300 - PROV-O: The PROV Ontology (2013)
    Unknown Journal
    By Timothy Lebo, ..., and Jun Zhao - 924 citations - 68 cit./yr
    Full text X
    Abstract-only summary: This paper presenta una ontología formal en OWL 2 para representar la procedencia según el modelo PROV.
    + Permite intercambiar información de procedencia entre sistemas y contextos, útil para un registro de fuentes y afirmaciones.
    + Puede especializarse con clases y propiedades para las necesidades de documentación de la enciclopedia.
    [Bel13b] r=1.300 - PROV-DM: The PROV Data Model (2013)
    Unknown Journal
    By K. Belhajjame, ..., and C. Tilmes - 874 citations - 64 cit./yr
    Full text X
    Abstract-only summary: This paper defines PROV-DM, a domain-agnostic W3C model for describing data provenance through entities, activities, agents, derivations, and related structures.
    + Aporta una base útil para diseñar un registro de procedencia y vincular artefactos, actividades y responsables.
    + Incluye mecanismos para documentar la procedencia de la propia información de procedencia y ampliar el modelo con datos específicos del dominio.
    • Es un modelo conceptual; por sí solo no verifica afirmaciones sobre TAMV ni demuestra que un sistema lo haya implementado o desplegado.
    [Nis23] r=1.280 - Artificial Intelligence Risk Management Framework (AI RMF 1.0) (2023)
    Unknown Journal
    By AI Nist, Secretary Gina M. Raimondo, Laurie Locascio - 2077 citations - 530 cit./yr
    Full text X
    Abstract-only summary: This paper presenta un marco de gestión de riesgos de IA para orientar su tratamiento a lo largo del ciclo de vida.
    + Aporta una referencia institucional pertinente para el componente de gobernanza y gestión de riesgos de IA de la hoja de ruta.
    • Es una guía general; no verifica afirmaciones específicas sobre TAMV ni cubre por sí sola los demás ejes del proyecto.
    [Soi21] r=1.250 - Packaging research artefacts with RO-Crate (2021)
    ArXiv
    By Stian Soiland-Reyes, ..., and C. Goble - 299 citations - 56 cit./yr
    Full text ✓
    [Wil16] r=1.250 - The FAIR Guiding Principles for scientific data management and stewardship (2016)
    Scientific Data
    By M. Wilkinson, ..., and B. Mons - 18476 citations - 1718 cit./yr
    Full text ✓
    [Tab23] r=1.250 - AI Risk Management Framework (2023)
    Unknown Journal
    By Elham Tabassi - 371 citations - 95 cit./yr
    Full text X
    [Abe25] r=1.240 - A Conceptual Model for Claim Validation Based on Cryptographically Signed Data (2025)
    IEEE Access, pp. 2723-2735
    By Ryosuke Abe, Shigeya Suzuki, Osamu Nakamura - 2 citations - 1.0 cit./yr
    Full text ✓
    [Tor19] r=1.230 - in-toto: Providing farm-to-table guarantees for bits and bytes (2019)
    USENIX Security Symposium, pp. 1393-1410
    By Santiago Torres-Arias, ..., and Justin Cappos - 257 citations - 32 cit./yr
    Full text X
    [New22] r=1.220 - Sigstore: Software Signing for Everybody (2022)
    Proceedings of the 2022 ACM SIGSAC Conference on Computer and Communications Security
    By Zachary Newman, J. Meyers, Santiago Torres-Arias - 164 citations - 40 cit./yr
    Full text ✓
    [Ocd16] r=1.180 - Frascati manual 2015 : guidelines for collecting and reporting data in research and experimental development: the measurement of scientific, technological and innovation activities. (2016)
    Unknown Journal
    By Organización Para la Cooperación Y el Desarrollo Económicos Ocde - 446 citations - 42 cit./yr
    Full text X

Scores (r): r=1 is the 'precisely relevant' threshold — a paper that just barely meets the search goal. Everything else is relative importance: r=2 is 2× as relevant, r=0.5 is half as relevant.

Full text symbols - ✓ Full text available; X No full text available; … Full text download in progress

Use get_reference_info for paper abstracts.

When presenting papers in your reply, fetch their DOIs with get_reference_info (include=['links']) and present cite keys as [[cite_key]](https://doi.org/<DOI>). Use the Link returned by get_reference_info for papers without a DOI.
