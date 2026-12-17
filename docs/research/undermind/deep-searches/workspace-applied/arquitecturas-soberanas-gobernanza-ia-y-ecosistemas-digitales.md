---
source_system: Undermind
source_workspace_id: 35383148-1cf7-4662-8e78-a2ce27051a53
source_search_path: "/investigacion-integral/Arquitecturas soberanas, gobernanza IA y ecosistemas digitales"
source_url: "https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2FArquitecturas%20soberanas%2C%20gobernanza%20IA%20y%20ecosistemas%20digitales"
license_status: unknown_unverified
---

# Arquitecturas soberanas, gobernanza IA y ecosistemas digitales

/investigacion-integral/Arquitecturas soberanas, gobernanza IA y ecosistemas digitales (status: completed, finished: 2026-11-23)
  Research goal:
  ```
  Identify and critically synthesize the most relevant peer-reviewed and high-quality scholarly research to guide the technical evolution and production hardening of TAMV Online Network, a Latin American digital ecosystem combining identity, federated governance, trustworthy AI orchestration, privacy/security, research and knowledge infrastructure, creator/community economy, digital public-interest infrastructure, and resilient cloud deployment. Prioritize evidence that can be translated into concrete engineering decisions: secure software supply chains and DevSecOps, OWASP-aligned application security, zero-trust and identity management, privacy engineering and data governance, human-centered AI governance and risk management, AI agent/tool permissions and evaluation, federated/decentralized architectures and interoperability, digital identity and verifiable credentials, provenance and open scholarly infrastructure, observability/reliability, accessibility and multilingual inclusion, sustainable funding/governance models for digital commons. Prefer systematic reviews, standards-backed empirical studies, reproducible methods, and papers with accessible full text. Distinguish established evidence from emerging hypotheses; return bibliographic metadata, DOI or stable links, publication date, main findings, limitations, and specific implementation implications for a real web platform deployed through GitHub and Vercel. Avoid treating speculative claims as validated capabilities.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  La evidencia más sólida para endurecer TAMV favorece una arquitectura de límites de confianza explícitos, permisos mínimos, trazabilidad verificable y gobernanza comunitaria; no una tecnología única que garantice “soberanía” [Mur23, Abd23, Wil16, Jha21].
  
  #### Decisiones de ingeniería
  - **GitHub y despliegue:** tratar workflows y dependencias como superficies de ataque: fijar Actions por SHA, limitar `GITHUB_TOKEN`, separar pruebas de PR no confiables de despliegues con secretos y revisar flujos de datos de eventos. Análisis a gran escala encuentra inyección de comandos en miles de workflows [Mur23] y fallas de aislamiento/token en CI [Gu23]. Para Vercel, aplicar entornos y secretos separados para preview y producción; son controles de diseño, no una garantía atribuible a la plataforma.
  - **Identidad y APIs:** preferir OIDC/OAuth implementados conforme a guías verificables, scopes mínimos, PKCE y pruebas continuas de autorización por objeto; especificaciones formalmente seguras no evitan errores de implementación [Fet17, Phi22]. SSI/credenciales verificables son prometedoras, pero persisten retos de interoperabilidad, revocación y adopción [Sat24].
  - **Agentes IA:** la inyección indirecta compromete aplicaciones reales [Abd23] y ataques adaptativos derrotan defensas basadas en prompts [Zha25b]. Mantener agentes fuera de rutas críticas hasta imponer permisos por herramienta, aislamiento, aprobaciones para efectos irreversibles y evaluación adversarial recurrente [Wu24, Deb24].
  - **Datos, conocimiento y gobernanza:** combinar FAIR con CARE —especialmente para datos indígenas— y registrar procedencia interoperable con RO-Crate/PROV [Wil16, Car21, Leo23]. Evaluaciones de impacto deben continuar durante el ciclo de vida; su eficacia práctica aún tiene evidencia limitada [Sta23]. Probar accesibilidad y seguridad lingüística en español y lenguas indígenas: el desempeño y la seguridad multilingües no se transfieren uniformemente [Wan24, Kan22b].
  
  La evidencia es más madura para controles de CI, autenticación y procedencia que para defensas universales de agentes o modelos sostenibles de gobernanza; estos últimos requieren pilotos, evaluación comunitaria y financiamiento diversificado [Hoo25].
  ```
  This report covers the papers found by 2026-11-23; it does not cover later additions. To see only the papers added later, use since="2026-11-23".
  Relevant Papers (showing 1-10 of 566):
    [Bos26d] r=1.320, added 2026-12-14 - Evaluating CI/CD Security Best Practices in the GitHub Actions Documentation (2026)
    International Symposium on Empirical Software Engineering and Measurement, pp. 15:1-15:20
    By Lukas Boschanski, Marco Vieira
    Full text ✓
    [Laz26] r=1.300, added 2026-12-01 - Evaluating Authorization and Trust Boundaries in Agentic Orchestration Frameworks (2026)
    Unknown Journal
    By Sahaya Jestus Lazer, ..., and Elisa Bertino - 1 citations - 2.0 cit./yr
    Full text ✓
    [Abd23] r=1.250 - Not What You've Signed Up For: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection (2023)
    Proceedings of the 16th ACM Workshop on Artificial Intelligence and Security
    By Sahar Abdelnabi, ..., and M. Fritz - 2857 citations - 749 cit./yr
    Full text ✓
    [Ali26c] r=1.250, added 2026-12-14 - Controlled Autonomy for Agentic AI: A Layer-by-Layer Evaluation of Policy Enforcement, Cryptographic Identity and Isolation (2026)
    Unknown Journal
    By Hisham Ali, ..., and W. Buchanan
    Full text ✓
    [Deb24] r=1.230 - AgentDojo: A Dynamic Environment to Evaluate Attacks and Defenses for LLM Agents (2024)
    ArXiv
    By Edoardo Debenedetti, ..., and Florian Tramèr - 160 citations - 64 cit./yr
    Full text ✓
    [Yan26c] r=1.220, added 2026-12-01 - Governing AI Agent with Capability and Delegation Chain (2026)
    Proceedings of the 2026 ACM SIGSAC Conference on Computer and Communications Security
    By Jia-Qin Yan, ..., and Hao-Jin Zhu - 1 citations - 2.0 cit./yr
    Full text X
    [Mur23] r=1.200 - ARGUS: A Framework for Staged Static Taint Analysis of GitHub Workflows and Actions (2023)
    USENIX Security Symposium, pp. 6983-7000
    By Siddharth Muralee, ..., and A. Machiry - 42 citations - 11 cit./yr
    Full text X
    [Raj20] r=1.200 - Closing the AI accountability gap: defining an end-to-end framework for internal algorithmic auditing (2020)
    Proceedings of the 2020 Conference on Fairness, Accountability, and Transparency
    By I. Raji, ..., and Parker Barnes - 2000 citations - 288 cit./yr
    Full text ✓
    [Rah26b] r=1.200, added 2026-12-01 - Beyond Stars: MTTX Brings Developer Responsiveness to Dependency Decisions, from Dashboard to IDE to GitHub Actions (2026)
    Unknown Journal
    By Imranur Rahman, ..., and Laurie A. Williams
    Full text ✓
    [Tys26] r=1.190 - COSSETER: GitHub Actions Permission Reduction Using Demand-Driven Static Analysis (2026)
    2026 IEEE Symposium on Security and Privacy (SP), pp. 2628-2645
    By Greg Tystahl, ..., and W. Enck - 5 citations - 8.6 cit./yr
    Full text X

Scores (r): r=1 is the 'precisely relevant' threshold — a paper that just barely meets the search goal. Everything else is relative importance: r=2 is 2× as relevant, r=0.5 is half as relevant.

added YYYY-MM-DD: added to the search after its report was written, so the report does not cover it.

Full text symbols - ✓ Full text available; X No full text available; … Full text download in progress

Use get_reference_info for paper abstracts.

When presenting papers in your reply, fetch their DOIs with get_reference_info (include=['links']) and present cite keys as [[cite_key]](https://doi.org/<DOI>). Use the Link returned by get_reference_info for papers without a DOI.
