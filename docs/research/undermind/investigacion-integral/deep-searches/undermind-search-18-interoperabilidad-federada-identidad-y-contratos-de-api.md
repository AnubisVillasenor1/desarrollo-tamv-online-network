<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/federacion/Interoperabilidad federada, identidad y contratos de API
Migration status: research report snapshot; ranked results are not a complete bibliography and are not independent verification.
Content SHA-256: b086ac9994c0d2561ccad6d16c8f0653745134b0049438195a5eaac9cb058f66
-->

/investigacion-integral/federacion/Interoperabilidad federada, identidad y contratos de API (status: completed, finished: 2026-11-23)
  Research goal:
  ```
  Conduct a comprehensive scholarly review to guide implementation of secure interoperability across eight independently deployed TAMV Online Network repositories and services. Focus on federated software architecture, API contracts and versioning, service-to-service identity, OAuth 2.0/OIDC, workload identity, authorization boundaries, event-driven integration, schema evolution, idempotency, consistency, data ownership, zero-trust principles, observability, resilience, and secure cross-domain federation. Prioritize empirical systems research, systematic reviews, and standards-backed work with accessible full text. For each central source, report bibliographic metadata, DOI or stable URL, evidence strength, limitations, and concrete implementation consequences. Explicitly distinguish standards from empirical results and avoid assuming that a catalog or common identity automatically creates trusted federation.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  Una federación segura de ocho servicios requiere confianza y autorización verificadas por cada dominio; un catálogo común o un IdP compartido no establece por sí solo confianza entre repositorios [Ros19, Poi25b]. Las normas OAuth fijan mecanismos, no una garantía de despliegue: aplicar BCP [Lod25], restringir tokens al recurso destinatario [Cam20b], y usar intercambio de tokens [Bra20b] y tokens ligados a mTLS [Cam20] o DPoP [Fet23] según el modelo de amenaza; OIDC autentica usuarios, mientras la identidad de workload debe ser independiente y de corta duración. El análisis formal de OIDC [Fet17] y la medición de 100 proveedores OAuth —con incumplimientos extendidos— muestran que conformidad protocolaria e implementación segura son cuestiones distintas [Phi22]. La federación zero-trust basada en atestación tiene prueba de concepto, pero evidencia aún acotada [Poi25b].
  
  Para contratos, priorizar especificaciones versionadas, compatibilidad hacia atrás y pruebas consumidor-proveedor: entrevistas en 11 empresas detectan acoplamiento organizativo y consumidores en versiones obsoletas [Ler23]; pruebas diferenciales encontraron regresiones en 17 versiones de API [God20]. Mantener propiedad de datos por servicio; usar eventos versionados y evolución explícita de esquemas, pues los problemas de payload, orden, auditoría y depuración son recurrentes [Lai21, Lai24, Ove21]. Diseñar entregas como al-menos-una-vez con consumidores idempotentes: “exactamente una vez” en Kafka no equivale a una transacción global [Wan21]. La evidencia práctica sustenta contratos verificables y observabilidad distribuida; las garantías de consistencia, autorización y recuperación deben definirse y probarse por operación y frontera.
  ```
  This report covers the references found by 2026-11-23; it does not cover later additions. To see only the references added later, use since="2026-11-23".
  Relevant References (showing 1-20 of 281):
    [Lod25] r=1.620 - Best Current Practice for OAuth 2.0 Security (2025)
    RFC, pp. 1-46
    By T. Lodderstedt, ..., and Daniel Fett - 43 citations - 22 cit./yr
    Full text X
    [Lai21] r=1.520 - Data Management in Microservices: State of the Practice, Challenges, and Research Directions (2021)
    ArXiv
    By R. Laigner, ..., and M. Kalinowski - 139 citations - 24 cit./yr
    Full text ✓
    [Lai24] r=1.510 - An Empirical Study on Challenges of Event Management in Microservice Architectures (2024)
    ACM Transactions on Software Engineering and Methodology, pp. 1 - 62
    By R. Laigner, ..., and Yongluan Zhou - 22 citations - 9.1 cit./yr
    Full text ✓
    [Ler23] r=1.500 - Microservice API Evolution in Practice: A Study on Strategies and Challenges (2023)
    ArXiv
    By Alexander Lercher, ..., and Martin Pinzger - 82 citations - 26 cit./yr
    Full text ✓
    [Poi25b] r=1.490 - Building a Zero Trust Federation (2025)
    IEEE Journal on Selected Areas in Communications, pp. 2113-2125
    By Alexandre Poirrier, Laurent Cailleux, T. Clausen - 5 citations - 3.2 cit./yr
    Full text X
    [Bra20b] r=1.480 - OAuth 2.0 Token Exchange (2020)
    RFC, pp. 1-27
    By J. Bradley, ..., and M. Jones - 87 citations - 12 cit./yr
    Full text X
    [Sch25c] r=1.450 - Ensuring Syntactic Interoperability Using Consumer‐Driven Contract Testing (2025)
    Software Testing
    By Georg-Daniel Schwarz, Felix Quast, Dirk Riehle - 7 citations - 4.6 cit./yr
    Full text X
    [Cam20] r=1.430 - OAuth 2.0 Mutual-TLS Client Authentication and Certificate-Bound Access Tokens (2020)
    RFC, pp. 1-24
    By B. Campbell, ..., and T. Lodderstedt - 70 citations - 10 cit./yr
    Full text X
    [Fet23] r=1.410 - OAuth 2.0 Demonstrating Proof of Possession (DPoP) (2023)
    RFC, pp. 1-39
    By Daniel Fett, ..., and D. Waite - 72 citations - 22 cit./yr
    Full text X
    [Ros19] r=1.400 - Zero Trust Architecture (2019)
    Unknown Journal
    By S. Rose, ..., and Sean Connelly - 1825 citations - 251 cit./yr
    Full text X
    [God20] r=1.390 - Differential regression testing for REST APIs (2020)
    Proceedings of the 29th ACM SIGSOFT International Symposium on Software Testing and Analysis
    By Patrice Godefroid, Daniel Lehmann, M. Polishchuk - 77 citations - 12 cit./yr
    Full text ✓
    [Cam20b] r=1.380 - Resource Indicators for OAuth 2.0 (2020)
    RFC, pp. 1-11
    By B. Campbell, J. Bradley, H. Tschofenig - 21 citations - 3.0 cit./yr
    Full text X
    [Gre25] r=1.360 - A Taxonomy of Integration-Relevant Faults for Microservice Testing (2025)
    2025 IEEE Conference on Software Testing, Verification and Validation (ICST), pp. 138-149
    By Lena Gregor, ..., and A. Pretschner - 6 citations - 3.4 cit./yr
    Full text X
    [Ove21] r=1.350 - An Empirical Characterization of Event Sourced Systems and Their Schema Evolution - Lessons from Industry (2021)
    ArXiv
    By Michiel Overeem, ..., and S. Brinkkemper - 34 citations - 5.7 cit./yr
    Full text ✓
    [Wan21] r=1.350 - Consistency and Completeness: Rethinking Distributed Stream Processing in Apache Kafka (2021)
    Proceedings of the 2021 International Conference on Management of Data
    By Guozhang Wang, ..., and Jun Rao - 81 citations - 15 cit./yr
    Full text ✓
    [Sed22] r=1.330 - An Empirical Study of Service Mesh Traffic Management Policies for Microservices (2022)
    Proceedings of the 2022 ACM/SPEC on International Conference on Performance Engineering
    By Mohammad Reza Saleh Sedghpour, C. Klein, Johan Tordsson - 58 citations - 12 cit./yr
    Full text X
    [Mei21] r=1.320 - Service-Level Fault Injection Testing (2021)
    Proceedings of the ACM Symposium on Cloud Computing
    By Christopher S. Meiklejohn, ..., and Rohan Padhye - 57 citations - 11 cit./yr
    Full text X
    [Deo25] r=1.310 - A Multi-Cloud Framework for Zero Trust Workload Authentication (2025)
    2025 Annual Computer Security Applications Conference Workshops (ACSAC Workshops), pp. 523-530
    By Saurabh Deochake, Ryan Murphy, Jeremiah Gearheart - 4 citations - 3.3 cit./yr
    Full text ✓
    [Fie22] r=1.300 - HTTP Semantics (2022)
    RFC, pp. 1-194
    By R. Fielding, M. Nottingham, Julian Reschke - 110 citations - 24 cit./yr
    Full text X
    [Lai24b] r=1.290 - Online Marketplace: A Benchmark for Data Management in Microservices (2024)
    Proceedings of the ACM on Management of Data, pp. 1 - 26
    By R. Laigner, ..., and Yongluan Zhou - 12 citations - 4.3 cit./yr
    Full text ✓

Scores (r): r=1 is the 'precisely relevant' threshold — a reference that just barely meets the search goal. Everything else is relative importance: r=2 is 2× as relevant, r=0.5 is half as relevant.

Full text symbols - ✓ Full text available; X No full text available; … Full text download in progress

Use get_reference_info for abstracts.

When presenting references in your reply, fetch their DOIs or links with get_reference_info (include=['links']) and present cite keys as [[cite_key]](url) — using https://doi.org/<DOI> when a DOI is returned, or the Link returned by get_reference_info otherwise.
