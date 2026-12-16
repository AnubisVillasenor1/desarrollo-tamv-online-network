<!-- Undermind deep search import. Source: https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2FIA%20confiable%2C%20agentes%20y%20seguridad%20de%20producci%C3%B3n -->

# IA confiable, agentes y seguridad de producción

Workspace: 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: `/investigacion-integral/IA confiable, agentes y seguridad de producción`
Import date: 2026-12-15

/investigacion-integral/IA confiable, agentes y seguridad de producción (status: completed, finished: 2026-11-23)
  Research goal:
  ```
  Conduct a focused scholarly literature review for production-grade trustworthy AI and agent-enabled web systems relevant to TAMV Online Network and its Isabella AI orchestration component. Find strong evidence on LLM application security, prompt injection, tool-use authorization, least privilege, secrets handling, model/provider fallback, output validation, evaluation and red teaming, hallucination measurement, human oversight, incident response, privacy, auditability, and AI risk governance. Include relevant technical standards or research frameworks when represented in scholarly literature. Prefer empirical studies, systematic reviews, benchmark papers, and research with accessible full text. For each highly relevant paper provide title, authors, year, venue, DOI/stable URL, evidence strength, limitations, and concrete safe implementation recommendations. Explicitly distinguish research findings from vendor marketing and do not assume AI agents should have autonomous authority.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  La evidencia más consistente es que la inyección indirecta convierte contenido web no confiable en una vía de control sobre agentes con herramientas; la separación entre instrucciones y datos no puede confiarse al prompt por sí solo [Abd23, Deb24, Zha24c]. Defensas basadas solo en instrucciones o detección pueden fallar ante ataques adaptativos [Zha25b].
  
  Para Isabella, la prioridad arquitectónica es mantener la autoridad fuera del modelo: un monitor determinista debe autorizar cada llamada y sus argumentos, con mínimo privilegio, denegación por defecto y flujos de datos con procedencia. CaMeL y Fides evalúan separación de planificación y datos, y control de flujo de información; CaMeL completa el 77% de tareas de AgentDojo frente a 84% sin defensa, con las garantías declaradas dentro de ese entorno [Deb25, Cos25]. Esto apoya controles estructurales, no autonomía irrestricta ni garantías de producción.
  
  - Limitar credenciales a permisos efímeros y acotados; no incluir secretos en contexto, memoria o registros accesibles al modelo. Estudios de skills encuentran filtraciones reales en artefactos examinados [Che26e]; en sistemas multiagente, auditar también mensajes internos, no solo respuestas finales [Yag26b].
  - Validar efectos y argumentos semánticamente: JSON Schema asegura forma, no corrección [Gen25]. Medir fidelidad factual a nivel de afirmaciones y reconocer límites de los detectores automáticos [Min23, Kul25].
  - Probar ataques adaptativos y de larga duración; medir utilidad, efectos no autorizados y fallos de recuperación por separado [Deb24, Zha25b]. En fallbacks, preservar contexto y permisos, y fallar de forma segura [Pan26b].
  
  NIST AI RMF y su perfil generativo orientan la gobernanza del ciclo de vida, pero son marcos de gestión, no evidencia experimental de eficacia [Nis23, Rob24]. Los resultados de benchmarks —incluidos trabajos de autores industriales— no equivalen a validación independiente ni a garantías operativas; la supervisión humana tampoco sustituye controles de ejecución [Buc21, Ste24].
  ```
  This report covers the papers found by 2026-11-23; it does not cover later additions. To see only the papers added later, use since="2026-11-23".
  Relevant Papers (showing 1-20 of 418):
    [Deb25] r=1.300 - Defeating Prompt Injections by Design (2025)
    2026 IEEE Conference on Secure and Trustworthy Machine Learning (SaTML), pp. 587-618
    By Edoardo Debenedetti, ..., and Florian Tramèr - 558 citations - 323 cit./yr
    PDF ✓
    [Deb24] r=1.280 - AgentDojo: A Dynamic Environment to Evaluate Attacks and Defenses for LLM Agents (2024)
    ArXiv
    By Edoardo Debenedetti, ..., and Florian Tramèr - 160 citations - 64 cit./yr
    PDF ✓
    [Shi25] r=1.270 - Progent: Securing AI Agents with Privilege Control (2025)
    Unknown Journal
    By Tian-Neng Shi, ..., and D. Song - 269 citations - 162 cit./yr
    PDF ✓
    [Pra26f] r=1.270, added 2026-12-01 - Ghost Approvals: Approval-Provenance Failure in Agentic AI Frameworks (2026)
    Proceedings of the 19th ACM Workshop on Artificial Intelligence and Security
    By Yuvraj Pradhan, ..., and D. Singh
    PDF X
    [Aka26b] r=1.270, added 2026-12-14 - Execution-Bound Authorization for Delegated AI Agents (2026)
    Unknown Journal
    By Ali Akarma, ..., and Mansur Arief
    PDF ✓
    [Ten26] r=1.240, added 2026-12-01 - MCP-Guard: Runtime Capability Enforcement and Tamper-Evident Audit for MCP in Agentic AI Systems (2026)
    2026 IEEE Conference on Generative AI for Secure Systems (GAISS), pp. 1-6
    By Aniket Tendulkar, Kuldeep Marganache
    PDF X
    [Cos25] r=1.230 - Securing AI Agents with Information-Flow Control (2025)
    ArXiv
    By Manuel Costa, ..., and Santiago Zanella-Béguelin - 232 citations - 150 cit./yr
    PDF ✓
    [Laz26] r=1.230, added 2026-12-01 - Evaluating Authorization and Trust Boundaries in Agentic Orchestration Frameworks (2026)
    Unknown Journal
    By Sahaya Jestus Lazer, ..., and Elisa Bertino - 1 citations - 2.0 cit./yr
    PDF ✓
    [Aks26] r=1.230, added 2026-12-14 - Security Cannot Be Retrofitted: An Authorization-Approval-Accountability Assessment of Agentic AI Systems (2026)
    2026 18th International Conference on Security of Information and Networks (SIN), pp. 239-244
    By Muhammed Aksoy, Yakup Karataş
    PDF X
    [Abd23] r=1.220 - Not What You've Signed Up For: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection (2023)
    Proceedings of the 16th ACM Workshop on Artificial Intelligence and Security
    By Sahar Abdelnabi, ..., and M. Fritz - 2857 citations - 750 cit./yr
    PDF ✓
    [Rob24] r=1.220 - Artificial Intelligence Risk Management Framework: Generative Artificial Intelligence Profile (2024)
    Unknown Journal
    By K. Roberts - 483 citations - 166 cit./yr
    PDF X
    [Ali26c] r=1.220, added 2026-12-14 - Controlled Autonomy for Agentic AI: A Layer-by-Layer Evaluation of Policy Enforcement, Cryptographic Identity and Isolation (2026)
    Unknown Journal
    By Hisham Ali, ..., and W. Buchanan
    PDF ✓
    [San26m] r=1.210, added 2026-12-14 - Oops!... I Parsed It Again: Tool-Call Smuggling Against LLM Agents (2026)
    Unknown Journal
    By Igor Santos-Grueiro, Daniel Romero-Ruiz
    PDF ✓
    [Zha24c] r=1.200 - InjecAgent: Benchmarking Indirect Prompt Injections in Tool-Integrated Large Language Model Agents (2024)
    ArXiv
    By Qiusi Zhan, ..., and Daniel Kang - 972 citations - 350 cit./yr
    PDF ✓
    [Kay25] r=1.200 - When AI Meets the Web: Prompt Injection Risks in Third-Party AI Chatbot Plugins (2025)
    2026 IEEE Symposium on Security and Privacy (SP), pp. 4223-4242
    By Yigitcan Kaya, ..., and G. Vigna - 21 citations - 19 cit./yr
    PDF ✓
    [Che26o] r=1.200, added 2026-12-01 - GapLeak: When Privacy-Preserving LLM-based Web Agents Become a Privacy Risk (2026)
    Unknown Journal
    By Chaklam Cheong, ..., and M. Zulkernine
    PDF ✓
    [Ma26i] r=1.190, added 2026-12-14 - MAP: Remapping Runtime Intent in Database-Backed Model Context Protocol (MCP) Servers (2026)
    Unknown Journal
    By Bo-Yang Ma, ..., and Yue Zhang
    PDF ✓
    [Lia26c] r=1.190, added 2026-12-14 - From Denial to Detour: How Recovery Hints Enable Authorization Bypass in LLM Agents (2026)
    Unknown Journal
    By Zhuo-Tao Lian, ..., and Chun-Hua Su
    PDF ✓
    [Beu25] r=1.180 - Design Patterns for Securing LLM Agents against Prompt Injections (2025)
    ArXiv
    By Luca Beurer-Kellner, ..., and Václav Volhejn - 147 citations - 97 cit./yr
    PDF ✓
    [Nis23] r=1.170 - Artificial Intelligence Risk Management Framework (AI RMF 1.0) (2023)
    Unknown Journal
    By AI Nist, Secretary Gina M. Raimondo, Laurie Locascio - 2077 citations - 530 cit./yr
    PDF X

Scores (r): r=1 is the 'precisely relevant' threshold — a paper that just barely meets the search goal. Everything else is relative importance: r=2 is 2× as relevant, r=0.5 is half as relevant.

added YYYY-MM-DD: added to the search after its report was written, so the report does not cover it.

PDF symbols - ✓ PDF available; X No PDF available; … PDF download attempt in progress

Paper list capped at 20 in standard detail to keep response size manageable; continue paginating with references_only=True to avoid re-reading the report.
