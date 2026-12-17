---
source_system: Undermind
source_workspace_id: 5a993225-4386-4dcd-918d-518f6c8ad5e4
source_path: "/blockchain-evolution-2026/Investigacion_Tecnica_Blockchain_2022_2026.md"
source_sha256: pending_local_import_hash
license_status: unknown_unverified
---

# Investigación técnica de prototipos para la evolución de blockchain (2022–2026)
**Corte:** 30 de noviembre de 2026  
**Propósito:** evaluación crítica para TAMV Online Network, priorizando gobernanza verificable, operación federada, recuperación ante fallos, interoperabilidad y seguridad a largo plazo.

## Estado y método
Síntesis inicial de literatura científica, documentos normativos y especificaciones primarias. La búsqueda profunda de Undermind sobre consenso y escalabilidad sigue en curso. Una segunda búsqueda sobre privacidad, gobernanza y criptografía poscuántica no pudo iniciarse por el límite temporal de consultas de la cuenta; por ello, este documento no debe presentarse como revisión sistemática cerrada. Los benchmarks solo son comparables cuando coinciden hardware, topología, número de nodos, adversario y carga.

Para cada propuesta se distingue entre idea/protocolo, prototipo reproducible, testnet, producción observada y verificación independiente. Un artículo no demuestra seguridad operacional; un hash no es una firma, consenso, marca de tiempo confiable ni prueba de disponibilidad.

## Conclusiones ejecutivas
1. La evolución más útil no es necesariamente otra blockchain monolítica, sino una arquitectura modular con límites explícitos entre identidad/autoridad, ejecución, consenso, disponibilidad de datos, evidencia, gobernanza y recuperación.
2. Los DAG y BFT modernos abordan difusión y ordenamiento; no eliminan supuestos de seguridad ni la necesidad de validar el estado.
3. La disponibilidad de datos (DA) y el muestreo por nodos ligeros reducen la necesidad de descargar bloques completos, pero la disponibilidad reciente no garantiza almacenamiento histórico permanente.
4. Los rollups y secuenciadores compartidos pueden escalar la ejecución, pero siguen existiendo riesgos de censura, ordenamiento, fallos correlacionados y puentes.
5. Las pruebas ZK recursivas y los esquemas de folding permiten verificación compacta; sus supuestos y costes varían, y la etiqueta “poscuántico” requiere análisis de toda la construcción.
6. La migración poscuántica afecta formato de claves, firmas, certificados, identidad, rotación, recuperación, ancho de banda y compatibilidad histórica.
7. La votación en cadena no resuelve por sí sola la legitimidad ni la captura de gobernanza. Se necesitan controles procedimentales, separación de funciones, timelocks, apelación y auditoría.
8. Para TAMV, el prototipo de mayor valor inmediato es un ledger de operaciones y evidencia con recuperación idempotente, verificador independiente y pruebas R1/R2. Es más demostrable para OmniNode que iniciar una nueva L1.

## 1. Consenso BFT y DAG
**Problema:** protocolos tradicionales pueden gastar rondas de comunicación en ordenamiento global y sufrir cuellos de botella de difusión.

**Mecanismo:** Narwhal/Bullshark separan difusión de datos y ordenamiento; un DAG representa relaciones entre vértices y el protocolo determina un orden consistente. DAG-Rider explora otras garantías de orden y progreso bajo distintos modelos de sincronía.

**Ventaja potencial:** difusión paralela, mejor uso de red y dependencias explícitas entre eventos.

**Límites:** la latencia depende de RTT, tamaño del comité, mensajes, distribución de nodos y proporción de adversarios. DAG no significa automáticamente sin líder, sin censura ni más descentralizado. Deben probarse particiones, caídas, cambios de líder, recuperación y umbrales Byzantine.

**Madurez:** hay literatura y adopciones concretas, pero cada protocolo requiere evaluación independiente. Véase el análisis de retrasos de Narwhal/Bullshark (2025): https://doi.org/10.1016/j.comcom.2025.108278 y el estudio de protocolos de consenso (2026): https://link.springer.com/article/10.1186/s42400-025-00417-x.

**Experimento TAMV:** 3–7 nodos en laboratorio; comparar un log serial con DAG de eventos. Medir latencia p50/p95/p99, throughput, bytes por operación, recuperación, reentrada y comportamiento con nodos lentos. No afirmar tolerancia Byzantine sin certificados y pruebas de umbrales.

## 2. Modularidad y disponibilidad de datos
**Problema:** si cada nodo debe descargar y ejecutar todo, los requisitos aumentan con el volumen de actividad.

**Mecanismo:** separar ejecución, liquidación/consenso y disponibilidad de datos. Data Availability Sampling (DAS) permite a nodos ligeros verificar muestras autenticadas. EIP-7594 describe PeerDAS para blobs de Ethereum: https://eips.ethereum.org/EIPS/eip-7594. Celestia documenta DA modular, DAS y Namespaced Merkle Trees: https://docs.celestia.org/learn/celestia-101/data-availability/.

**Ventaja:** mayor capacidad de publicación de datos y participación de nodos con recursos limitados.

**Riesgos:** withholding de datos, eclipse, diversidad de peers, validación de codificación y reconstrucción. DA no garantiza almacenamiento histórico indefinido; Celestia documenta la diferencia entre disponibilidad y recuperación histórica: https://docs.celestia.org/learn/celestia-101/retrievability/.

**Experimento TAMV:** publicar lotes sintéticos, verificar commitments y simular retención de fragmentos y aislamiento de peers. Para gobernanza puede bastar primero un almacén durable y anclaje periódico; DA descentralizada completa debe justificarse por necesidad real.

## 3. Rollups, secuenciación compartida y orden justo
**Problema:** secuenciadores centralizados pueden censurar o detener un rollup; secuenciación descentralizada puede añadir latencia.

**Mecanismos:** secuenciadores compartidos, elección de líderes, separación proposer-builder, rollups basados y reglas de ordenamiento. Un prototipo de 2025 propone un modelo de secuenciador compartido con elección de líder multislots y separación entre secuenciación y consenso: https://doi.org/10.1016/j.bcra.2025.100292.

**Ventaja:** coordinación de múltiples cadenas de ejecución y reducción de dependencia de un secuenciador único.

**Riesgos:** censura, comités comunes como punto de fallo, diferencia entre confirmación suave y finalización, y complejidad de mensajes entre rollups.

**Experimento TAMV:** simular dos servicios federados y un coordinador de secuencia; inyectar caída, censura, reordenamiento y duplicados. Comprobar reconstrucción del orden y detección de conflictos sin confundir confirmación temporal con finalización.

## 4. ZK, recursión y folding
**Problema:** verificar cómputos extensos o estados remotos puede ser caro si el verificador repite la ejecución.

**Mecanismo:** ZK-SNARK/STARK y sistemas de folding/IVC acumulan o comprimen comprobaciones. Nova, SuperNova, HyperNova y otras variantes difieren en restricciones, compromiso, recursión, setup y costes. Un survey de folding de 2026: https://doi.org/10.1016/j.ins.2025.122698. Un survey de 25 frameworks ZK: https://arxiv.org/abs/2502.07063.

**Línea poscuántica:** LatticeFold propone folding basado en retículos y Module-SIS, como alternativa a construcciones dependientes de logaritmo discreto: https://eprint.iacr.org/2024/257.

**Ventaja para TAMV:** demostrar que un lote de eventos cumple reglas sin revelar todos los datos, o verificar de forma compacta un estado o una política.

**Riesgos:** generación costosa de pruebas, memoria, trusted setup en algunos sistemas, fugas por datos auxiliares y complejidad de implementación. La seguridad poscuántica no se hereda automáticamente. No usar ZK donde un digest, firma y log basten.

**Experimento:** verificar lotes de 100–1000 eventos y una regla simple de secuencia/autorización. Comparar firma, Merkle proof y ZK por tamaño, tiempo, memoria y reproducibilidad. ZK debe justificarse por privacidad o coste del verificador.

## 5. Interoperabilidad y light clients
**Problema:** puentes basados en multisig o comités pueden permitir robo si las claves se comprometen o el comité miente.

**Mecanismos:** light clients que verifican encabezados y pruebas de consenso remotas; relayers no confiables; pruebas de inclusión/estado; reglas explícitas de finalización y actualización. Una revisión de arquitecturas multicadena clasifica sistemas trusted, trust-minimized y trustless: https://doi.org/10.32604/cmc.2026.077332.

**Riesgos:** actualización de clientes, finalización entre cadenas, rotación de validadores, replay, desajuste de versiones y claves de gobernanza comprometidas.

**Experimento TAMV:** un adaptador valida comprobante, esquema, ID de cadena, nonce, expiración y secuencia. Después puede sustituirse el emisor simulado por un light client real. No denominar trustless al adaptador inicial.

## 6. Criptografía poscuántica y agilidad
NIST FIPS 203 define ML-KEM, FIPS 204 define ML-DSA y FIPS 205 define SLH-DSA. NIST IR 8547, publicado en octubre de 2026, trata la transición de algoritmos vulnerables: https://doi.org/10.6028/NIST.IR.8547. Página oficial: https://csrc.nist.gov/Projects/Post-Quantum-Cryptography.

**Hallazgo:** no basta con reemplazar una función de firma. Se necesita abstracción criptográfica versionada, IDs de algoritmo, rotación/revocación, verificación híbrida planificada, tratamiento de artefactos históricos y límites de tamaño de transacción. Firmas mayores pueden afectar throughput y ancho de banda. Un estudio de arquitectura poscuántica con benchmarks de sistema fue publicado en 2026: https://journals.sagepub.com/doi/10.1177/18758967261489311.

**Riesgos:** bibliotecas inmaduras, componentes clásicos críticos, formato de claves incompatible, tamaño, errores de implementación y recuperación de claves. PQC no sustituye control de acceso.

**Experimento TAMV:** incluir versión de algoritmo en el sobre de evidencia y comparar Ed25519 con ML-DSA-65 para comprobantes sintéticos; medir tamaño, latencia, throughput y compatibilidad. No desplegar PQC como único mecanismo hasta validar bibliotecas, vectores y plan de migración.

## 7. Gobernanza on-chain/off-chain
**Problema:** registrar una votación no demuestra por sí solo legitimidad, ausencia de captura ni que la ejecución respete el mandato.

**Mecanismos:** políticas explícitas, propuestas versionadas y con hash, quórum, delegación, timelock, veto de emergencia, separación propuesta/revisión/aprobación/ejecución, apelación, trazas de cambio y pruebas de conformidad. Survey sobre gobernanza de blockchain: https://link.springer.com/article/10.1007/s11704-023-3113-x. Revisión sistemática sobre gobernanza y confianza: https://doi.org/10.1016/j.heliyon.2024.e32975.

**Riesgos:** plutocracia por token, compra de votos, Sybil, baja participación, captura de delegados y abuso de emergencia.

**Recomendación TAMV:** gobernanza híbrida: política legible por máquina + revisión humana + evidencia criptográfica + retraso de ejecución + pausa y apelación. Separar claves de emergencia de claves operativas; no exponer datos personales en votos y registros públicos.

## 8. Ledger de operaciones y recuperación de escrituras
**Problema:** si una respuesta HTTP se pierde, no se puede deducir si una mutación fue confirmada. Una cadena de hashes solo vincula los registros disponibles; no prueba que el evento sea completo ni que el efecto de negocio ocurriera.

**Prototipo recomendado:** registro duradero con operation_id, clave idempotente, digest canónico de solicitud, estado, versión, intentos, actor/ámbito, secuencia, previous_hash, digest de resultado y razón de recuperación. La mutación y el evento se confirman atómicamente cuando están bajo la misma transacción. Para efectos remotos: outbox/inbox, deduplicación y reconciliación; no prometer atomicidad entre sistemas que no comparten transacción.

**Estados mínimos:** RECEIVED → PENDING → COMMITTED o REJECTED. Si el cliente pierde la respuesta: UNKNOWN/RECONCILING; después consulta la fuente duradera. UNKNOWN no es equivalente a fracaso. Misma clave + mismo digest debe recuperar el resultado original; misma clave + digest diferente debe generar conflicto.

**Pruebas obligatorias:**
- R1: confirmar escritura, perder respuesta y reintentar con la misma clave. Un solo efecto y resultado original.
- R2: rollback antes de confirmación duradera con observación ambigua. Ningún comprobante de éxito falso; reconciliación y reintento controlado.
- R3: dos solicitudes concurrentes con la misma clave y digest.
- R4: misma clave con digest diferente.
- R5: caída entre efecto local y publicación del evento.
- R6: restauración de backup y verificación de secuencias, unicidad y evidencia.

**Métricas:** duplicaciones (objetivo 0 en escenarios definidos), falsas confirmaciones (0), tiempo p50/p95/p99 de reconciliación, eventos perdidos, conflictos, coste de evidencia y tasa de recuperación tras reinicio. No declarar exactly-once global: declarar idempotencia y ausencia de duplicados dentro de los límites probados.

## 9. Identidad, privacidad y datos
Guardar en cadena compromisos, IDs opacos, versiones de política y eventos mínimos. Mantener datos personales, documentos y cargas voluminosas fuera de la cadena con control de acceso y retención. Un hash de datos personales no los vuelve automáticamente anónimos. Deben existir revocación, rotación, eliminación del dato off-chain y respuesta a incidentes.

## 10. Agentes de IA que operan sobre blockchain
Línea emergente y heterogénea. No dar a un agente una clave de administrador; emitir capacidades acotadas por contrato/endpoint, presupuesto, frecuencia, caducidad, lista permitida y doble aprobación para acciones críticas. El agente propone, el motor de políticas autoriza, el ejecutor registra y el verificador comprueba. Las entradas y llamadas a herramientas son no confiables y requieren defensa frente a prompt injection, repetición y manipulación de parámetros.

## Comparación de prioridades

| Línea | Madurez típica | Riesgo dominante | Prioridad TAMV |
|---|---|---|---|
| DAG + BFT moderno | Investigación e implementaciones; depende del protocolo | Supuestos de consenso y latencia real | Media |
| Modularidad + DA sampling | Especificaciones y redes activas | Disponibilidad vs. archivo histórico | Media |
| Rollups/secuenciación compartida | Heterogénea | Censura, secuenciador y puentes | Media-baja inicialmente |
| ZK recursivo/folding | Investigación madura en partes; coste variable | Complejidad y coste del prover | Media |
| Light clients/interoperabilidad | Depende del protocolo | Actualizaciones y finalización remota | Media-alta |
| Agilidad poscuántica | Estándares disponibles; integración variable | Tamaño, compatibilidad y migración | Alta como diseño |
| Gobernanza programable | Herramientas activas; eficacia sociotécnica difícil de probar | Captura y legitimidad | Muy alta |
| Ledger y recuperación idempotente | Construible con componentes existentes | Atomicidad y estados ambiguos | **Máxima** |
| Agentes con permisos acotados | Muy heterogénea | Acciones no autorizadas | Media, tras controles básicos |

## Arquitectura de referencia recomendada
1. **Policy/Authority Plane:** identidad, roles, capacidades, límites, aprobaciones y política versionada.
2. **Operation Plane:** API idempotente, registro duradero, control de concurrencia, estados y reconciliación.
3. **Evidence Plane:** eventos append-only, hashes vinculados, recibos versionados y exportación reproducible.
4. **Execution/Adapter Plane:** adaptadores MSR/BookPI/servicios externos; outbox/inbox, reintentos y compensación.
5. **Verification Plane:** verificador independiente de recibos, firmas y secuencias.
6. **Governance Plane:** propuesta, revisión, aprobación, timelock, veto, auditoría y apelación.
7. **Crypto-Agility Plane:** IDs de algoritmo, versiones de clave, verificación híbrida y migración.
8. **Capa distribuida opcional:** anclaje externo o DA descentralizada cuando exista una necesidad probada.

## Hoja de ruta orientativa de 90 días
**Fase A — Contrato y persistencia:** congelar esquema y estados; migración SQL transaccional, índices únicos, restricciones y roles; implementar idempotencia en una base de datos; pruebas concurrentes y negativas. Evidencia: commit exacto, logs, CI y migración en staging.

**Fase B — Fallos reales:** ejecutar R1/R2 con inyección de fallos; simular reinicio, pérdida de red y respuesta duplicada; implementar outbox/inbox para efectos remotos; probar backup/restore.

**Fase C — Gobernanza demostrable:** política versionada, separación de funciones, aprobaciones, timelock y veto; verificador independiente; exportación de evidencia; prueba externa sin exponer secretos.

**Fase D — Una prueba avanzada:** elegir light client, ZK de un lote, firma PQC de recibos o DA sampling; medir contra baseline y documentar limitaciones.

## Prueba conjunta sugerida para OmniNode
1. Congelar versión del esquema, operación sintética y política.
2. Cada sistema genera sus registros; no se intercambian secretos.
3. Ejecutar R1 y R2.
4. Repetir con concurrencia, reinicio y reintento.
5. Comparar operation_id, idempotency_key, request_digest, estado duradero, secuencia, hash, resultado, intentos y motivo de recuperación.
6. Acordar qué se considera éxito, qué no se puede demostrar y qué campos difieren.
7. Publicar matriz de resultados con commit/configuración, hashes de artefactos, versiones, fallos y limitaciones.

## Recomendación final
La diferenciación de TAMV no debe ser afirmar que inventó una blockchain más rápida ni acumular nombres criptográficos. Debe demostrar una gobernanza federada verificable: autoridad explícita, escrituras recuperables, comprobantes auditables independientemente y límites declarados. Orden recomendado: (1) recuperación idempotente R1/R2; (2) verificador de evidencia independiente; (3) gobernanza con separación de funciones y timelock; (4) adaptador de interoperabilidad; (5) experimento de agilidad poscuántica; (6) ZK/DA/DAG solo si un benchmark prueba su utilidad.

## Fuentes iniciales
- Arafat, “A study of blockchain consensus protocols” (2026): https://link.springer.com/article/10.1186/s42400-025-00417-x
- Hwerbi et al., “Delay analysis of BFT consensus: Case study of Narwhal and Bullshark protocols” (2025): https://doi.org/10.1016/j.comcom.2025.108278
- Ethereum EIP-7594, PeerDAS: https://eips.ethereum.org/EIPS/eip-7594
- Celestia, Data availability layer: https://docs.celestia.org/learn/celestia-101/data-availability/
- Celestia, Data retrievability and pruning: https://docs.celestia.org/learn/celestia-101/retrievability/
- “A Layer-2 expansion shared sequencer model for blockchain scalability” (2025): https://doi.org/10.1016/j.bcra.2025.100292
- Sakwa, Anyembe & Li, “A survey of folding-based zero-knowledge proofs” (2026): https://doi.org/10.1016/j.ins.2025.122698
- Sheybani et al., “Zero-Knowledge Proof Frameworks: A Systematic Survey” (2025): https://arxiv.org/abs/2502.07063
- Boneh & Chen, “LatticeFold” (2024): https://eprint.iacr.org/2024/257
- Zhu et al., “The governance technology for blockchain systems: a survey” (2024): https://link.springer.com/article/10.1007/s11704-023-3113-x
- “Blockchain governance and trust” (2024): https://doi.org/10.1016/j.heliyon.2024.e32975
- NIST IR 8547, “Transition to Post-Quantum Cryptography Standards” (October 2026): https://doi.org/10.6028/NIST.IR.8547
- NIST PQC project: https://csrc.nist.gov/Projects/Post-Quantum-Cryptography
- “Architecting Quantum-Resilient Blockchains” (2026): https://journals.sagepub.com/doi/10.1177/18758967261489311
- “A Survey of Multi-Blockchain” (2026): https://doi.org/10.32604/cmc.2026.077332
- “Multivocal literature review of software architectures for blockchain networks” (2026): https://www.frontiersin.org/journals/blockchain/articles/10.3389/fbloc.2026.1781539/full

## Limitaciones explícitas
- La búsqueda profunda de consenso/escalabilidad sigue en curso en Undermind.
- La búsqueda complementaria no pudo iniciarse por el límite temporal de la cuenta; esta síntesis no es exhaustiva.
- La evidencia sobre prototipos se basa en las fuentes citadas; no equivale a auditoría de código ni a verificación independiente de benchmarks.
- Las recomendaciones son propuestas, no afirmaciones de que estén implementadas en TAMV.

