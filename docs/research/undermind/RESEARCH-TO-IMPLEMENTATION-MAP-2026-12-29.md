# Undermind — mapa de investigación a implementación TAMV

**Corte:** 29 de diciembre de 2026  
**Workspace:** [TAMV Online Network — investigación aplicada y evolución de producción](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53)  
**Repositorio canónico:** [desarrollo-tamv-online-network](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network)

## Alcance y límites

El workspace informa 175 archivos y 20 búsquedas profundas completadas. Esta matriz organiza esas líneas en requisitos técnicos y gates verificables. Está basada en los objetivos y resúmenes disponibles de las búsquedas; no afirma que cada artículo se haya leído íntegramente ni que cada recomendación esté implementada.

Los estudios son evidencia sobre sus propios trabajos y entornos, no pruebas de que TAMV alcance el mismo rendimiento, seguridad o madurez. Cada adopción requiere fuente, limitaciones, decisión, cambio de código, prueba y evidencia del entorno.

## Matriz de las 20 búsquedas

| # | Búsqueda | Alcance | Superficies TAMV a revisar | Gate/aceptación prioritaria |
|---:|---|---|---|---|
| 1 | [Production-grade AI Gateway systems and native TAMV gateway architecture](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Ffederacion%2FProduction-grade%20AI%20Gateway%20systems%20and%20native%20TAMV%20gateway%20architecture) | Control/data plane, model routing, MCP effects, identity, policy, budgets, secrets, audit, federation. | Isabella routing/adapters; CROWN; BookPI/MSR; usage metering; tool authorization. | P0: fail-closed effect gateway, identity/tenant tests, durable evidence, replay safety. |
| 2 | [Open Science governance and transparent AI infrastructure](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2FOpen%20Science%20governance%20and%20transparent%20AI%20infrastructure) | Open-science infrastructure, governance, transparent AI and research lifecycle. | docs/research; citation/provenance contracts; release evidence; public-access policies. | P1: versioned claims, FAIR/CARE boundaries, open-science release gates. |
| 3 | [Isabella native LLM corpus and retrieval architecture](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2FIsabella%20native%20LLM%20corpus%20and%20retrieval%20architecture) | Corpus ingestion, retrieval, chunking, provenance and runtime constraints. | scripts/build-isabella-corpus.mjs; data/isabella/corpus.json; Isabella retrieval/runtime. | P0: reproducible corpus check, source hashes, retrieval citations and access policy. |
| 4 | [TAMV encyclopedia evidence audit and socio-technical governance](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Finvestigacion-abierta%2FTAMV%20encyclopedia%20evidence%20audit%20and%20socio-technical%20governance) | Evidence quality, encyclopedia claims, governance and auditability. | docs/encyclopedia; evidence records; publication/review workflow. | P1: claim-source traceability, conflict states, reviewer identity, publication gates. |
| 5 | [TAMV Secure Encyclopedia Membership and Knowledge Commons](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Finvestigacion-abierta%2FTAMV%20Secure%20Encyclopedia%20Membership%20and%20Knowledge%20Commons) | Membership/access model, commons governance, privacy and sustainability. | Auth/authorization; encyclopedia APIs/pages; license and access policies. | P1: entitlement tests, public/private boundary, no paid control over scientific conclusions. |
| 6 | [TAMV Encyclopedia Architecture and Evidence Publishing](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Finvestigacion-abierta%2FTAMV%20Encyclopedia%20Architecture%20and%20Evidence%20Publishing) | Persistent identifiers, linked knowledge, PROV-O, RO-Crate and snapshots. | docs/encyclopedia; research catalog; DOI/ORCID metadata and releases. | P1: schema validation, citable snapshots, identifier/provenance checks. |
| 7 | [TAMV Verifiable Governance and Reproducible Digital Twins](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Finvestigacion-abierta%2FTAMV%20Verifiable%20Governance%20and%20Reproducible%20Digital%20Twins) | Append-only events, signatures, provenance, twin credibility and recovery. | MSR/BookPI/TOIP, HCU, policy receipts, test/simulation harnesses. | P1: separate integrity from truth; test replay, revocation and reproducibility. |
| 8 | [TAMV Open Knowledge Multi-Universe Architecture](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Finvestigacion-abierta%2FTAMV%20Open%20Knowledge%20Multi-Universe%20Architecture) | Knowledge graph, multi-domain architecture, federation and evidence. | HCU graph surfaces, federation registry, research graph and evidence APIs. | P2: versioned graph schema, source-backed relationships, no unvalidated predictions. |
| 9 | [Enciclopedia TAMV — trazabilidad académica y consolidación](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Finvestigacion-abierta%2FEnciclopedia%20TAMV%20%E2%80%94%20trazabilidad%20acad%C3%A9mica%20y%20consolidaci%C3%B3n) | Academic traceability, source reconciliation and encyclopedia structure. | docs/encyclopedia, citation review reports, research catalog. | P1: DOI/title/author reconciliation and sampled claim-level source audit. |
| 10 | [Blockchain interoperability, governance, auditability and recovery](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Fblockchain-evolution%2FBlockchain%20interoperability%2C%20governance%2C%20auditability%20and%20recovery) | Interoperability, consensus/finality, bridges, receipts and failure recovery. | MSR, federative contracts, TOIP receipts, replay/reconciliation. | P1: verify source finality/inclusion; test partitions and recovery. |
| 11 | [Zero knowledge, privacy and post-quantum blockchain prototypes](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Fblockchain-evolution%2FZero%20knowledge%2C%20privacy%20and%20post-quantum%20blockchain%20prototypes) | ZK/zkVM, selective disclosure, PQC migration, key rotation and assumptions. | security/pqc-bridge; identity evidence; TOIP/BookPI receipts. | P2: crypto-agile interfaces and threat model; no unverified ZK/PQC claims. |
| 12 | [Blockchain architecture and scalability prototypes 2022–2026](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Fblockchain-evolution%2FBlockchain%20architecture%20and%20scalability%20prototypes%202022%E2%80%932026) | BFT/DAG, modular consensus, data availability, rollups and scalability trade-offs. | MSR node/edge WAL, federation transports, load and recovery tests. | P2: benchmark on TAMV workloads; record hardware/network assumptions. |
| 13 | [Open-source security assessment and verifiable software provenance](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Ffederacion%2FOpen-source%20security%20assessment%20and%20verifiable%20software%20provenance) | Dependency security, SBOM, source provenance, build attestations and supply chain. | CI workflows, dependency audit, SBOM, CodeQL, secret scanning, release evidence. | P0: green release gates and provenance per SHA. |
| 14 | [Accessible multimedia web experience and visual storytelling](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Finvestigacion-abierta%2FAccessible%20multimedia%20web%20experience%20and%20visual%20storytelling) | Accessibility, responsive media, performance, storytelling and interaction. | app/, components/, design system and E2E tests. | P2: keyboard/screen-reader, reduced-motion, responsive and performance checks. |
| 15 | [TAMV web research evidence and source citations](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Finvestigacion-abierta%2FTAMV%20web%20research%20evidence%20and%20source%20citations) | Source discovery, citation accuracy, claims and web evidence. | docs/research, citation QA, research catalog, DOI/metadata reconciliation. | P1: evidence ledger, citation resolution, claim-level support and human review. |
| 16 | [Gobernanza de plataformas comunitarias y soberanía digital latinoamericana](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Fgobernanza-comunitaria%2FGobernanza%20de%20plataformas%20comunitarias%20y%20soberan%C3%ADa%20digital%20latinoamericana) | Community governance, local authority, sustainable funding, inclusion and CARE. | docs/community, role policies, appeals, membership and revenue policy. | P1: decision-rights matrix, appeals SLA, participation metrics, transparent funding. |
| 17 | [Infraestructura científica abierta, procedencia y evaluación verificable](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Finvestigacion-abierta%2FInfraestructura%20cient%C3%ADfica%20abierta%2C%20procedencia%20y%20evaluaci%C3%B3n%20verificable) | FAIR/CARE, persistent identifiers, provenance, reproducibility and evaluation. | Research catalog, ORCID/DOI, PROV/RO-Crate, data/release policies. | P1: metadata validation, license checks, reproducibility and community authority. |
| 18 | [Interoperabilidad federada, identidad y contratos de API](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Ffederacion%2FInteroperabilidad%20federada%2C%20identidad%20y%20contratos%20de%20API) | Federation identity, API contracts, trust, versioning and revocation. | Better Auth, federation registry, API schemas, policy/signing contracts. | P0: cross-tenant isolation, signed/versioned contracts and revocation tests. |
| 19 | [IA confiable, agentes y seguridad de producción](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2FIA%20confiable%2C%20agentes%20y%20seguridad%20de%20producci%C3%B3n) | Agent security, action authorization, monitoring, human approval and failures. | Isabella, CROWN, runtime/tool adapters, evidence receipts, rate/budget limits. | P0: prompt-injection red team, least privilege, exact-action authorization, fail-closed. |
| 20 | [Arquitecturas soberanas, gobernanza IA y ecosistemas digitales](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2FArquitecturas%20soberanas%2C%20gobernanza%20IA%20y%20ecosistemas%20digitales) | Sovereign/federated architecture, governance, local control and interoperability. | F1–F7 contracts, policy registry, local/federated routing and deployment model. | P2: explicit authority boundaries, portable deployment, data residency/runbooks. |

## Prioridad de implementación

### P0 — seguridad, integridad y release
1. **Gateway y agentes:** mediación fail-closed en cada efecto, identidad/tenant confiables, autorización ligada a la acción canónica, idempotencia, broker de credenciales y evidencia durable.
2. **Corpus Isabella:** reproducibilidad entre fuentes versionadas, hashes, chunks y manifiesto; citas por respuesta; separación de datos públicos/privados.
3. **Interoperabilidad e identidad:** contratos versionados, verificación de emisor/audiencia, aislamiento multi-tenant, revocación y pruebas de compatibilidad.
4. **Cadena de suministro:** tests, typecheck, build, SBOM, auditoría de dependencias, CodeQL y escaneo de secretos asociados al mismo SHA.
5. **Integridad de cambios:** proteger `main`, exigir revisión independiente en rutas sensibles y no desactivar Quarantine Guard para conseguir un check verde.

### P1 — evidencia, ciencia abierta y gobernanza
1. Registrar claims con fuente, fecha, nivel de evidencia, contraevidencia y estado de revisión.
2. Aplicar identificadores persistentes y FAIR cuando corresponda; usar CARE y autoridad comunitaria cuando los datos lo requieran.
3. Separar integridad criptográfica, autenticidad del firmante, procedencia, validez científica y reproducibilidad.
4. Publicar snapshots versionados de documentación, datasets, software y métodos; revisar licencias por activo.
5. Definir derechos de decisión, apelaciones, acceso a datos, sostenibilidad y conflictos de interés.

### P2 — federación, PQC/ZK, escala y multimedia
1. Probar consenso/finalidad, particiones, replay, recuperación y conciliación antes de declarar un protocolo federado operativo.
2. Tratar ZK/zkVM/PQC como módulos sujetos a amenaza, coste y madurez; no anunciar seguridad poscuántica sin revisión y pruebas.
3. Medir rendimiento con workloads y hardware identificados; no extrapolar benchmarks publicados a TAMV.
4. Verificar accesibilidad, teclado, lector de pantalla, movimiento reducido, responsividad y rendimiento multimedia.

## Registro obligatorio por recomendación

Cada recomendación derivada de Undermind debe originar issue/ADR con: fuente/fecha; afirmación; tipo y fuerza de evidencia; limitaciones; decisión `ADOPT`, `ADAPT`, `DEFER` o `REJECT`; archivos afectados; responsable; pruebas adversariales; SHA; resultados CI; entorno; evidencia de despliegue; reversión.

## Estados de evidencia

- `IMPLEMENTED`: el código existe.
- `TESTED`: la prueba se ejecutó y su resultado está disponible.
- `STAGING_VERIFIED`: se validó en staging identificado.
- `PRODUCTION_VERIFIED`: se validó en producción para SHA/entorno concretos.
- `BLOCKED`: falta permiso, configuración, infraestructura o revisión.
- `NOT_IMPLEMENTED`: falta código.

El gateway cuenta con una hoja de ruta específica en [PRODUCTION-AI-GATEWAY-IMPLEMENTATION.md](./PRODUCTION-AI-GATEWAY-IMPLEMENTATION.md). Las demás líneas deben convertirse en cambios y pruebas por prioridad; no se declara que todas las recomendaciones estén incorporadas.
