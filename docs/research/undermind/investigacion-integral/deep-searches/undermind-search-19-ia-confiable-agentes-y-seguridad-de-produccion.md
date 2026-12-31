<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/IA confiable, agentes y seguridad de producción
Migration status: research report snapshot; ranked results are not a complete bibliography and are not independent verification.
Content SHA-256: c68e8ee5674f5775ffdb545c93c12af9d78a38871349eace82a303d82e4dd293
-->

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
  This report covers the references found by 2026-11-23; it does not cover later additions. To see only the references added later, use since="2026-11-23".
  Relevant References (showing 1-20 of 501):
    [Deb25] r=1.300 - Defeating Prompt Injections by Design (2025)
    2026 IEEE Conference on Secure and Trustworthy Machine Learning (SaTML), pp. 587-618
    By Edoardo Debenedetti, ..., and Florian Tramèr - 640 citations - 361 cit./yr
    Full text ✓
    [Deb24] r=1.280 - AgentDojo: A Dynamic Environment to Evaluate Attacks and Defenses for LLM Agents (2024)
    ArXiv
    By Edoardo Debenedetti, ..., and Florian Tramèr - 164 citations - 65 cit./yr
    Full text ✓
    [Shi25] r=1.270 - Progent: Securing AI Agents with Privilege Control (2025)
    Unknown Journal
    By Tian-Neng Shi, ..., and D. Song - 307 citations - 180 cit./yr
    Full text ✓
    [Pra26f] r=1.270, added 2026-12-01 - Ghost Approvals: Approval-Provenance Failure in Agentic AI Frameworks (2026)
    Proceedings of the 19th ACM Workshop on Artificial Intelligence and Security
    By Yuvraj Pradhan, ..., and D. Singh
    Full text X
    [Aka26b] r=1.270, added 2026-12-14 - Execution-Bound Authorization for Delegated AI Agents (2026)
    Unknown Journal
    By Ali Akarma, ..., and Mansur Arief - 2 citations - 4.0 cit./yr
    Full text ✓
    [Hos26e] r=1.250, added 2026-12-28 - Right Tool, Wrong Task: Stopping Malicious Agent Skills Before They Act (2026)
    Unknown Journal
    By Ismail Hossain, ..., and Sajedul Talukder
    Full text ✓
    [Ten26] r=1.240, added 2026-12-01 - MCP-Guard: Runtime Capability Enforcement and Tamper-Evident Audit for MCP in Agentic AI Systems (2026)
    2026 IEEE Conference on Generative AI for Secure Systems (GAISS), pp. 1-6
    By Aniket Tendulkar, Kuldeep Marganache
    Full text X
    [Cos26d] r=1.240, added 2026-12-28 - Security and Forensic Readiness of LLM-Based Multi-Agent Systems in Enterprise Automation (2026)
    Journal of Cybersecurity, Digital Forensics and Jurisprudence
    By Cristian Cosentino
    Full text ✓
    [Cos25] r=1.230 - Securing AI Agents with Information-Flow Control (2025)
    ArXiv
    By Manuel Costa, ..., and Santiago Zanella-Béguelin - 264 citations - 166 cit./yr
    Full text ✓
    [Laz26] r=1.230, added 2026-12-01 - Evaluating Authorization and Trust Boundaries in Agentic Orchestration Frameworks (2026)
    Unknown Journal
    By Sahaya Jestus Lazer, ..., and Elisa Bertino - 2 citations - 4.0 cit./yr
    Full text ✓
    [Aks26] r=1.230, added 2026-12-14 - Security Cannot Be Retrofitted: An Authorization-Approval-Accountability Assessment of Agentic AI Systems (2026)
    2026 18th International Conference on Security of Information and Networks (SIN), pp. 239-244
    By Muhammed Aksoy, Yakup Karataş
    Full text X
    [Hua26l] r=1.230, added 2026-12-28 - The Agent Runs in Ring 3: An Operating System Kernel for LLM Agents (AaOS) (2026)
    Unknown Journal
    By Ai-Chun Huang, ..., and Zhe-Li Liu
    Full text ✓
    [Abd23] r=1.220 - Not What You've Signed Up For: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection (2023)
    Proceedings of the 16th ACM Workshop on Artificial Intelligence and Security
    By Sahar Abdelnabi, ..., and M. Fritz - 3064 citations - 795 cit./yr
    Full text ✓
    [Rob24] r=1.220 - Artificial Intelligence Risk Management Framework: Generative Artificial Intelligence Profile (2024)
    Unknown Journal
    By K. Roberts - 560 citations - 192 cit./yr
    Full text X
    [Ali26c] r=1.220, added 2026-12-14 - Controlled Autonomy for Agentic AI: A Layer-by-Layer Evaluation of Policy Enforcement, Cryptographic Identity and Isolation (2026)
    Unknown Journal
    By Hisham Ali, ..., and W. Buchanan
    Full text ✓
    [San26m] r=1.210, added 2026-12-14 - Oops!... I Parsed It Again: Tool-Call Smuggling Against LLM Agents (2026)
    Unknown Journal
    By Igor Santos-Grueiro, Daniel Romero-Ruiz
    Full text ✓
    [Zha24c] r=1.200 - InjecAgent: Benchmarking Indirect Prompt Injections in Tool-Integrated Large Language Model Agents (2024)
    ArXiv
    By Qiusi Zhan, ..., and Daniel Kang - 1050 citations - 372 cit./yr
    Full text ✓
    [Kay25] r=1.200 - When AI Meets the Web: Prompt Injection Risks in Third-Party AI Chatbot Plugins (2025)
    2026 IEEE Symposium on Security and Privacy (SP), pp. 4223-4242
    By Yigitcan Kaya, ..., and G. Vigna - 21 citations - 18 cit./yr
    Full text ✓
    [Che26o] r=1.200, added 2026-12-01 - GapLeak: When Privacy-Preserving LLM-based Web Agents Become a Privacy Risk (2026)
    Unknown Journal
    By Chaklam Cheong, ..., and M. Zulkernine
    Full text ✓
    [Ma26i] r=1.190, added 2026-12-14 - MAP: Remapping Runtime Intent in Database-Backed Model Context Protocol (MCP) Servers (2026)
    Unknown Journal
    By Bo-Yang Ma, ..., and Yue Zhang
    Full text ✓

Scores (r): r=1 is the 'precisely relevant' threshold — a reference that just barely meets the search goal. Everything else is relative importance: r=2 is 2× as relevant, r=0.5 is half as relevant.

added YYYY-MM-DD: added to the search after its report was written, so the report does not cover it.

Full text symbols - ✓ Full text available; X No full text available; … Full text download in progress

Use get_reference_info for abstracts.

When presenting references in your reply, fetch their DOIs or links with get_reference_info (include=['links']) and present cite keys as [[cite_key]](url) — using https://doi.org/<DOI> when a DOI is returned, or the Link returned by get_reference_info otherwise.
