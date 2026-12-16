<!-- Undermind deep search import. Source: https://app.undermind.ai/projects/5a993225-4386-4dcd-918d-518f6c8ad5e4?path=%2F%C3%89tica%20de%20agentes%20Web3%20y%20TAMV -->

# Ética de agentes Web3 y TAMV

Workspace: 5a993225-4386-4dcd-918d-518f6c8ad5e4
Source path: `/Ética de agentes Web3 y TAMV`
Import date: 2026-12-15

/Ética de agentes Web3 y TAMV (status: completed, finished: 2026-11-28)
  Research goal:
  ```
  Identificar y evaluar literatura académica relevante para una contribución al Research Topic de Frontiers “Ethical Issues, Challenges and Solutions in Metaverse and Web3, Vol II”, enfocándose en la gobernanza y responsabilidad de agentes de IA capaces de usar herramientas, wallets, contratos inteligentes o tokens en entornos Web3/metaverso. Analizar autoridad y delegación, identidad, autorización y revocación, responsabilidad por acciones, seguridad y auditabilidad, consentimiento y privacidad, soberanía de datos e infraestructura, participación y legitimidad en gobernanza descentralizada, y desigualdad de acceso en contextos del Sur Global. Priorizar estudios empíricos y evaluaciones técnicas cuando existan, distinguir evidencia validada de propuestas conceptuales, identificar vacíos y criterios de evaluación aplicables a un caso territorial latinoamericano como TAMV sin asumir que sus capacidades declaradas están implementadas o validadas. El objetivo es construir un marco crítico para diseñar una investigación de caso apta para el tema, no buscar ni verificar información específica del proyecto TAMV.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  La evidencia empírica más pertinente sitúa el riesgo central en la brecha entre intención delegada, contexto del agente y efecto ejecutado: la manipulación de memoria y entradas puede inducir transferencias Web3 pese a defensas basadas en prompts [Pat25c], mientras que controles de autorización previos a la acción y explicaciones semánticas de firmas muestran mitigaciones evaluables, aún en prototipos o estudios acotados [Uch26b, Qin26b].
  
  La identidad criptográfica no equivale a autorización ni responsabilidad. Las propuestas de delegación, revocación y auditoría abarcan piezas del ciclo de vida, pero las revisiones disponibles señalan que no existe validación integrada de extremo a extremo en producción [Alq26b, Cai26]. Para un caso, conviene medir límites de gasto y destinatarios, vigencia y revocación, correspondencia entre mandato y transacción, resistencia a inyección, registros atribuibles y opciones de reparación; distinguir controles probados en testbeds de arquitecturas conceptuales.
  
  La gobernanza descentralizada tampoco garantiza legitimidad: análisis empíricos de DAOs encuentran concentración de poder y barreras de participación [Gol23, Pen24]. En América Latina, estudios de monedas comunitarias y tecnologías solidarias documentan tensiones entre inclusión, dependencia técnica y asimetrías de poder [Raf25, San24]; no son evidencia sobre agentes autónomos. Para TAMV, la investigación debería verificar capacidades mediante artefactos y pruebas, y examinar consentimiento, privacidad, soberanía de datos, participación efectiva y accesibilidad territorial —incluidas lenguas, conectividad y alfabetización— sin tratar afirmaciones del proyecto como implementación validada.
  ```
  Relevant Papers (showing 1-20 of 185):
    [Pat25c] r=1.600 - Real AI Agents with Fake Memories: Fatal Context Manipulation Attacks on Web3 Agents (2025)
    Unknown Journal
    By Atharv Singh Patlan, ..., and P. Viswanath - 35 citations - 20 cit./yr
    PDF ✓
    Full text summary: This paper evalúa ataques que manipulan la memoria de agentes de IA para provocar acciones no autorizadas en Web3.
    + Demuestra en ElizaOS el desvío de una transferencia mediante memoria compartida; la transacción ocurrió en una red de pruebas.
    + Propone CrAIBench, con tareas financieras y de votación, y métricas de éxito del ataque y cumplimiento de instrucciones legítimas.
    • El ajuste del modelo redujo el éxito de ataques del 85,1 % al 1,7 %, pero solo se evaluó en tareas de un paso.
    − No estudia la atribución de responsabilidad, la legitimidad de la gobernanza ni desigualdades de acceso en el Sur Global.
    [Mar25c] r=1.490 - Giving AI Agents Access to Cryptocurrency and Smart Contracts Creates New Vectors of AI Harm (2025)
    ArXiv
    By B. Marino, A. Juels - 7 citations - 4.9 cit./yr
    PDF ✓
    Full text summary: This paper es un artículo de posición que propone una taxonomía de riesgos cuando agentes de IA controlan criptomonedas o contratos inteligentes y plantea medidas para mitigarlos.
    + Relaciona autonomía, seudonimato e irreversibilidad con dificultades para atribuir y detener acciones dañinas de agentes.
    + Propone salvaguardas concretas, como límites de gasto, aprobación humana, monitoreo, evaluación previa y mecanismos de interrupción.
    • Su marco puede orientar criterios de responsabilidad, autorización y auditabilidad, aunque no desarrolla un modelo de gobernanza o delegación.
    − Los riesgos y controles son principalmente argumentativos e hipotéticos; no presenta una evaluación empírica ni aborda el metaverso, el Sur Global o la desigualdad de acceso.
    [Alq26b] r=1.450 - Autonomous Agents on Blockchains: Standards, Execution Models, and Trust Boundaries (2026)
    ArXiv
    By Saad Alqithami - 20 citations - 21 cit./yr
    PDF ✓
    Full text summary: This paper ofrece una revisión sistemática de sistemas que conectan agentes de IA con blockchains, y organiza sus patrones de autoridad, amenazas, controles y necesidades de evaluación.
    + Compara 85 sistemas según custodia, permisos, políticas, auditabilidad y recuperación, dimensiones útiles para evaluar delegación y responsabilidad.
    + Su taxonomía distingue desde agentes de solo lectura hasta ejecución delegada y coordinación multiagente, y relaciona cada patrón con riesgos y límites de confianza.
    • Propone esquemas de intención y registros de decisión auditables como agenda de investigación; no los valida como estándares ni demuestra su eficacia.
    − Se centra principalmente en aplicaciones financieras de blockchains públicas; ofrece poca evidencia empírica y no aborda en profundidad metaversos, desigualdad de acceso ni contextos del Sur Global.
    [Ami26b] r=1.390 - Compositional Security for Blockchain‐Based Agentic Commerce: Cross‐Layer Binding, Predicate‐Constrained Settlement, and Evidence‐Linked Verification in AI‐Agent Payments (2026)
    Engineering Reports
    By Md Al Amin, ..., and Saha Reno - 1 citations - 2.0 cit./yr
    PDF X
    [Bre26] r=1.390 - I-HITL: Inalienable Human-in-the-Loop (2026)
    ArXiv
    By Samuel Breckenridge, ..., and A. Juels - 1 citations - 2.0 cit./yr
    PDF ✓
    [Che26h] r=1.370 - Accountability in smart contracts and agentic AI: How to address the responsibility gap and retain meaningful human control? (2026)
    AI and Ethics
    By K. Cheung, Sridhar Ramamoorti
    PDF ✓
    [Gor25] r=1.360 - Account Abstraction for Enforcing Blockchain-Based AI Agent Non-Functional Requirements (2025)
    2025 IEEE 33rd International Requirements Engineering Conference Workshops (REW), pp. 359-364
    By J. Gorzny, Fatemeh Heidari Soureshjani, Martin Derka - 1 citations - 0.8 cit./yr
    PDF X
    [Gho26] r=1.360 - Proof-Gated Signing: Solver-Checked Transaction Guards that Hold Under State Drift for Onchain AI Agents (2026)
    ArXiv
    By Bravish Ghosh - 1 citations - 2.0 cit./yr
    PDF ✓
    [Mur26d] r=1.330 - Attributing Legal Liability for Autonomous AI Agents in Crypto-Asset Transactions: A Comparative Analysis of the European Union, England and Wales and Pakistan (2026)
    Journal of Language, Literature &amp; Social Affairs
    By Shah Murad
    PDF ✓
    [Mao26] r=1.320 - SoK: Security of Autonomous LLM Agents in Agentic Commerce (2026)
    ArXiv
    By Qian'ang Mao, ..., and Jia-Qi Yan - 17 citations - 25 cit./yr
    PDF ✓
    [Che26j] r=1.320 - Holding Agents Accountable with Verifiable Agent Insurance (2026)
    ArXiv
    By Cheng Hua, ..., and Giulia Fanti
    PDF ✓
    [Sou25b] r=1.310 - Authenticated Delegation and Authorized AI Agents (2025)
    ArXiv
    By Tobin South, ..., and A. Pentland - 107 citations - 56 cit./yr
    PDF ✓
    [Rom25b] r=1.310 - SoK: Security and Privacy of AI Agents for Blockchain (2025)
    2025 7th International Conference on Blockchain Computing and Applications (BCCA), pp. 708-720
    By Nicolò Romandini, ..., and R. Montanari - 8 citations - 6.3 cit./yr
    PDF ✓
    [Ota25] r=1.310 - Regulatory Challenges of LLM-Integrated Blockchain Agents in the Metaverse (2025)
    2025 3rd International Conference on Intelligent Metaverse Technologies & Applications (iMETA), pp. 33-38
    By Francisco Cordoba Otalora, M. Themistocleous
    PDF X
    [Gol23] r=1.300 - Metaverse governance: An empirical analysis of voting within Decentralized Autonomous Organizations (2023)
    Journal of Business Research
    By Mitchell Goldberg, F. Schär - 21 citations - 5.8 cit./yr
    PDF X
    [Jia26b] r=1.300 - A Formal Analysis of Agent Payment Protocols (2026)
    ArXiv
    By Ke Jiang, ..., and Yin-Qian Zhang - 6 citations - 12 cit./yr
    PDF ✓
    [Uch26] r=1.290 - APort Vault: Benchmarking AI Agent Payment Authorization with the Open Agent Passport (2026)
    ArXiv
    By Uchi Uchibeke - 1 citations - 2.0 cit./yr
    PDF ✓
    [Raf25] r=1.290 - Navigating the Nexus: Blockchain technology, social Innovation, and complementary digital currencies (2025)
    Arbor
    By Paola Raffaelli, V. Nowak
    PDF ✓
    [Kim26c] r=1.280 - When LLM agents act on-chain: A systematic cross-layer security analysis across reasoning, identity, and execution (2026)
    ICT Express
    By Namryeong Kim, ..., and Il-Gu Lee
    PDF X
    [Xia26] r=1.270 - Toward Web 4.0: Bidirectional Trust between AI Agents and Blockchain (2026)
    ArXiv
    By Yu Xia, ..., and Wei Wang - 2 citations - 3.3 cit./yr
    PDF ✓

Scores (r): r=1 is the 'precisely relevant' threshold — a paper that just barely meets the search goal. Everything else is relative importance: r=2 is 2× as relevant, r=0.5 is half as relevant.

PDF symbols - ✓ PDF available; X No PDF available; … PDF download attempt in progress

Paper list capped at 20 in standard detail to keep response size manageable; continue paginating with references_only=True to avoid re-reading the report.
