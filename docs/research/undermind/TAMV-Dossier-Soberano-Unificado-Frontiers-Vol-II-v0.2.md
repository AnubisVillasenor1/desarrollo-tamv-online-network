<!-- Imported from Undermind workspace 5a993225-4386-4dcd-918d-518f6c8ad5e4; source path: /TAMV Dossier Soberano Unificado Frontiers Vol II v0.2. Imported 2026-12-13. Original document content retained below. -->

# TAMV ONLINE NETWORK — Dossier Soberano Unificado para Frontiers in Blockchain, Vol. II
**Versión:** 0.2 — síntesis crítica y protocolo de validación  
**Corte:** 28 de noviembre de 2026  
**Código canónico declarado:** CANON-EOC-TAMV-GOVERNANCE-2026-V1.0  
**Caso:** TAMV Online Network/Enterprise; MD-X4/DM-X4/MD-X5; Isabella; LATAMV Governance System; TPVA; BookPI/MSR; RDM Digital/Living Atlas  
**Nodo territorial declarado:** Real del Monte / Mineral del Monte, Hidalgo, México  
**Estado:** dossier de investigación y diseño; no es manuscrito listo para envío, dictamen jurídico ni auditoría independiente.

## 1. Dictamen ejecutivo

La contribución científicamente defendible no es afirmar que TAMV ya ha resuelto la soberanía digital, la ética de agentes o la gobernanza Web3. Es presentar TAMV como un caso de investigación territorial que hace explícita una pregunta comprobable: **¿cómo convertir principios de soberanía, consentimiento, agencia humana y rendición de cuentas en límites técnicos observables, y cómo demostrar la diferencia entre lo declarado, implementado, probado, desplegado y verificado externamente?**

El expediente reunido describe una línea de investigación coherente en sus temas y vocabulario: TAMV Online Network/Enterprise, MD-X4/DM-X4/MD-X5, Isabella/TINA, RDM Digital, LATAMV Governance System, TPVA, CROWN y BookPI/MSR. El dossier previo documenta una interfaz pública TAMV Living Atlas que expone arquitectura, módulos y comprobaciones locales, a la vez que reconoce límites: catálogo no significa integración activa; las comprobaciones CROWN/LATAMV de demostración no equivalen a autorización de producción; y el gemelo territorial/feed público BookPI no deben describirse como conectados en vivo sin evidencia nueva. Son datos de primera parte y necesitan reproducción independiente.

La convocatoria de Frontiers in Blockchain, “Ethical Issues, Challenges and Solutions in Metaverse and Web3, Vol II”, publica como fecha límite el 31 de mayo de 2027 y cubre agentes de IA que actúan mediante wallets y contratos, gobernanza descentralizada, consentimiento, identidad, soberanía de datos, infraestructura, gemelos digitales, inclusión y economías tokenizadas. La página pública no nombra TAMV. El correo editorial compartido por el autor, según el expediente previo, indica que su investigación influyó en el tema; debe conservarse como correspondencia, no interpretarse como aceptación del manuscrito, certificación técnica ni atribución causal exclusiva.

**Formato recomendado:** Technology and Code u Original Research si se congela un artefacto y se ejecuta una evaluación reproducible; Community Case Study solo si se documentan participación comunitaria real, consentimiento, método y resultados; Perspective si el aporte sigue siendo principalmente conceptual. Confirmar la selección contra las guías vigentes de Frontiers.

## 2. Alcance y método de revisión

No es posible certificar que se revisó “todo lo publicado en la web”. Hay fuentes no indexadas, cerradas, retiradas, duplicadas o inaccesibles. El alcance correcto es una **revisión estructurada, reproducible y con límites explícitos**, no una afirmación de exhaustividad absoluta.

### 2.1 Corpus
1. Convocatoria y guías editoriales oficiales de Frontiers.
2. Literatura académica: revisiones, estudios empíricos, análisis técnicos y preprints identificados como tales.
3. Fuentes normativas y estándares primarios: legislación mexicana aplicable; normativa europea cuando proceda; UNESCO, OECD, NIST, ISO/IEC y W3C.
4. Fuentes primarias TAMV: repositorios, README, commits, releases, artefactos de build, pruebas, contratos API, Atlas, DOI y registros persistentes.
5. Evidencia de despliegue: URL/entorno, commit desplegado, logs, transacciones públicas si existen, incidentes y mediciones.
6. Evidencia comunitaria: protocolo ético, participantes, consentimiento, método y resultados, únicamente si se realiza un estudio con personas.

### 2.2 Niveles de evidencia
- **A. Fuente primaria externa:** ley, estándar, convocatoria o publicación oficial.
- **B. Publicación académica:** artículo revisado por pares.
- **C. Preprint/literatura no revisada:** útil, pero con estado explícito.
- **D. Declaración de primera parte:** README, sitio o documento del proyecto.
- **E. Artefacto inspeccionable:** código/configuración de un commit concreto.
- **F. Prueba reproducida:** salida de test/CI reproducible, con versión y entorno.
- **G. Despliegue observado:** servicio accesible vinculado a una versión identificable.
- **H. Verificación independiente:** evaluación de tercero sin control sobre el proyecto.
- **I. Evidencia social/territorial:** datos recogidos con método y salvaguardas.

No sumar fuentes de primera parte repetidas como confirmaciones independientes. Una firma criptográfica puede acreditar integridad/control de una clave bajo ciertos supuestos, pero no la verdad de una afirmación, identidad civil, consentimiento, licitud, calidad científica ni operación en producción.

## 3. Pregunta, objetivos e hipótesis

### Pregunta principal
¿Cómo puede una arquitectura territorial de IA/Web3 traducir principios de soberanía, consentimiento, agencia humana y memoria en controles técnicos y evidencia pública verificable, y qué distancia existe entre capacidades declaradas, código implementado, pruebas reproducibles y operación desplegada en TAMV?

### Subpreguntas
1. ¿Qué entidad delega autoridad, a qué agente, para qué propósito, sobre qué recurso/activo, con qué límites, durante cuánto tiempo y con qué revocación?
2. ¿Cómo se vinculan identidad, mandato, contexto, destinatario, acción y settlement para impedir que un agente ejecute una intención alterada?
3. ¿Qué controles se evalúan antes de invocar una herramienta o firmar, y cuáles verifican el resultado?
4. ¿Qué pruebas distinguen denegación correcta de falsa aceptación o falso rechazo?
5. ¿Quién define/modifica políticas, quién apela y quién responde por una decisión dañina?
6. ¿Qué dependencias materiales —nube, modelo, identidad, almacenamiento, RPC, wallet, contratos— limitan la soberanía efectiva?
7. ¿Qué pruebas y participación serían necesarias para sostener afirmaciones de beneficio territorial o inclusión?

### Hipótesis falsables
- **H1:** una envolvente de acción que vincula principal, agente, alcance, recurso, destinatario, límites, expiración, nonce y descriptor de liquidación reduce ejecuciones no autorizadas frente a una condición sin gate.
- **H2:** un gate determinista previo a la ejecución, combinado con aprobación humana proporcional al riesgo, reduce acciones peligrosas, aunque puede aumentar latencia y falsos rechazos.
- **H3:** una prueba criptográfica de integridad mejora la detección de alteración, pero no basta para demostrar autorización válida, verdad del contenido ni cumplimiento jurídico.
- **H4:** la descentralización técnica no garantiza participación, legitimidad ni distribución equitativa del poder; estas dimensiones requieren indicadores propios.

Estas hipótesis son propuestas, no resultados ya obtenidos por TAMV.

## 4. Marco teórico integrado

### 4.1 Ética de IA y gobernanza basada en riesgo
UNESCO recomienda proporcionalidad, prevención de daño, seguridad y evaluación durante el ciclo de vida; para consecuencias irreversibles o de vida/muerte, indica que debe aplicarse determinación humana final. NIST AI RMF es un marco voluntario de gestión de riesgos; ISO/IEC 42001 especifica requisitos para un sistema de gestión de IA. Citar estos marcos no certifica TAMV.

Traducción operacional: matriz principio → riesgo → control → evidencia → responsable → reclamación → prueba de eficacia. “Ética por diseño” debe expresarse como decisiones de arquitectura y gobernanza observables.

### 4.2 Agentes de IA con autoridad externa
La literatura de agentes Web3 identifica fronteras de confianza entre razonamiento, memoria/contexto, identidad, autorización y ejecución. La manipulación de memoria o entradas puede inducir acciones no autorizadas; el acceso a criptomonedas/contratos añade riesgos de irreversibilidad, seudonimato y atribución. La delegación autenticada y la autorización previa a la acción son líneas prometedoras, pero no reemplazan evaluación de extremo a extremo.

El control debe ubicarse antes de la llamada a wallet/contrato/herramienta y no depender únicamente del prompt. La salida del modelo es una solicitud, no una autorización.

### 4.3 Gobernanza descentralizada
Las DAO pueden distribuir ciertas facultades y aun así presentar concentración de tokens, participación desigual, delegación opaca o barreras técnicas. “Federado” no implica por sí mismo democracia, inclusión, soberanía o justicia. La legitimidad exige especificar quién propone, vota, veta, apela, modifica reglas y audita la ejecución.

### 4.4 Soberanía digital y conocimiento situado
La literatura latinoamericana y del Sur Global advierte que la soberanía digital es una disputa por el control legítimo de datos, infraestructura, modelos y decisiones. Autonomía estatal, soberanía empresarial, autonomía individual y soberanía comunitaria no son equivalentes. El anclaje de TAMV en Real del Monte puede aportar una perspectiva situada, pero no autoriza a hablar en nombre de la población, pueblos indígenas o toda América Latina sin participación y método explícitos.

Los CARE Principles son pertinentes cuando la investigación involucra datos indígenas/colectivos: beneficio colectivo, autoridad para controlar, responsabilidad y ética. No son una etiqueta decorativa. FAIR y CARE son marcos complementarios, no intercambiables.

### 4.5 Identidad y credenciales verificables
W3C DID define identificadores descentralizados; Verifiable Credentials Data Model 2.0 permite expresar afirmaciones de emisores y presentarlas de forma verificable. La verificabilidad criptográfica no prueba que las afirmaciones sean verdaderas: el verificador debe evaluar emisor, sujeto, vigencia, revocación y política de confianza. Un DID no es automáticamente identidad civil validada ni una credencial equivale a licencia profesional.

### 4.6 Metaverso y gemelo digital territorial
Un gemelo digital no debe confundirse con un mapa 3D o una representación conceptual. Para afirmar operación se necesitan fuentes de datos, sincronización temporal, procedencia, tasas de actualización, validación contra el entorno físico, tratamiento de incertidumbre y procedimientos para corregir datos erróneos. Sin sensores, endpoints y sincronización observables, describirlo como modelo/diseño o prototipo visual.

## 4.7 Hallazgos de la búsqueda académica ampliada

La búsqueda profunda sobre ética de metaversos/Web3 recuperó 265 trabajos relevantes para la consulta (incluyendo artículos, revisiones, preprints y literatura técnica heterogénea). Este número describe el corpus recuperado por la herramienta y no una garantía de exhaustividad. La búsqueda legal y regulatoria latinoamericana seguía en curso al momento de esta actualización.

Hallazgos convergentes:
- La arquitectura descentralizada no demuestra por sí sola gobernanza democrática ni protección del usuario. Estudios empíricos de DAOs encuentran concentración de poder y participación débil; por tanto, medir tokens o contar nodos no sustituye medir quién decide, quién participa y quién puede apelar [Gol23, Pen24, Ma24].
- Los entornos XR pueden extraer señales biométricas/conductuales que permiten reidentificación; la privacidad debe medirse frente a tareas y configuraciones concretas, no asumirse por seudonimato [Nai23b, Cox24, Rah25c].
- Los riesgos de agentes deben analizarse en capas conectadas: contexto/razonamiento, identidad, autorización, firma, ejecución y verificación posterior [Kim26c, Pat25c, Alq26b].
- Los principios de soberanía indígena/comunitaria exigen autoridad, autodeterminación, beneficio y control real; una plataforma no debe atribuirse representación comunitaria sin proceso documentado [Dob23, San24].
- La literatura de revisión de ética del metaverso es útil para mapear temas, pero una revisión narrativa no equivale a evidencia causal de que una intervención funcione [Alk25]. Las afirmaciones de mitigación requieren pruebas, métricas y límites.

Lecturas prioritarias:
- Patlan et al., contexto/memoria manipulados en agentes Web3: preprint, https://arxiv.org/abs/2503.16248. El texto completo describe 135 tareas multi-paso y 31 de un paso en CrAIBench, con 685 casos de inyección; presenta una demostración de redirección de transacción en Sepolia. El resultado prueba posibilidad en el escenario estudiado, no prevalencia en producción.
- Marino & Juels, riesgos de dar criptomonedas/contratos a agentes: preprint, DOI 10.48550/arXiv.2507.08249. Propone las categorías Autonomy, Anonymity y Automaticity, pero no evalúa experimentalmente las mitigaciones enumeradas.
- Alqithami, revisión de agentes en blockchain: preprint, DOI 10.48550/arXiv.2601.04583. La revisión distingue cinco patrones de autoridad, siete clases de amenaza y criterios de evaluación; sus umbrales son propuestas, no puntuaciones observadas de todos los sistemas.
- South et al., delegación autenticada: preprint, DOI 10.48550/arXiv.2501.09674. Propone una cadena de credenciales y scopes, pero no reporta implementación funcional ni evaluación empírica; además, la credencial de delegación no equivale a una envolvente criptográfica de cada acción.
- Goldberg & Schär, gobernanza de metaverso/DAO, DOI 10.1016/j.jbusres.2023.113764; Peña-Calvin et al., concentración de poder, DOI 10.1145/3589335.3651481; Ma et al., seguridad del proceso de gobernanza DAO, DOI 10.1109/TSE.2025.3543280.
- Al-kfairy et al., revisión narrativa de ética del metaverso, DOI 10.1109/ACCESS.2025.3564498; Cox et al., revisión de alcance de marcos éticos XR, DOI 10.12688/openreseurope.17283.2; Rahartomo et al., revisión sistemática de seguridad y privacidad del metaverso, DOI 10.1016/j.cose.2025.104602.
- Nair et al., identificación de usuarios de VR a partir de movimiento de cabeza/manos, DOI 10.48550/arXiv.2302.08927; Dobson & Fernandez, soberanía de datos indígenas y Web3, DOI 10.3389/frma.2023.1160566; Sanches et al., tecnología social y pluralidad epistémica en moneda solidaria latinoamericana, DOI 10.1111/isj.12566.

## 5. Mapa legal y normativo

### México
La Ley Federal de Protección de Datos Personales en Posesión de los Particulares fue expedida como nueva ley el 20 de marzo de 2025, junto con cambios del marco federal de protección de datos. El equipo legal debe revisar el texto vigente y la distribución institucional actual antes de emitir una evaluación de cumplimiento. La aplicabilidad depende de quién trata datos, con qué fines, en qué carácter y bajo qué excepciones.

Analizar como mínimo:
- aviso de privacidad, finalidad, proporcionalidad y minimización;
- bases jurídicas/consentimiento cuando proceda, derechos y mecanismos de atención;
- datos sensibles, biométricos y datos de menores;
- encargados, transferencias, almacenamiento, seguridad y respuesta a incidentes;
- conservación/eliminación: un hash no anonimiza necesariamente el dato original;
- derechos de autor, titularidad de contribuciones, licencias, marcas y contenido de terceros;
- obligaciones de consumidor y contratos si se comercializan membresías;
- régimen financiero/fintech y activos virtuales solo si el modelo real entra en esos supuestos.

No presentar este dossier como opinión jurídica ni afirmar que existe un régimen integral mexicano de IA por inferencia. Cada obligación debe vincularse a texto vigente, supuesto de hecho y asesoría competente.

### Unión Europea y estándares
El Reglamento (UE) 2024/1689 (AI Act) tiene aplicación escalonada y alcance extraterritorial en ciertos supuestos, incluyendo algunos proveedores/deployers fuera de la UE cuando el output se utiliza en la Unión. Su aplicación a TAMV depende de actividad, roles, producto, ubicación y uso. GDPR puede ser relevante de forma separada cuando se cumplan sus criterios.

NIST AI RMF es voluntario; ISO/IEC 42001 es un estándar de sistema de gestión; UNESCO es una recomendación internacional, no equivalente a ley nacional; W3C publica especificaciones con distintos estados de madurez. Los mapeos LATAMV deben registrar nombre/versión, disposición aplicable, evidencia requerida y estado: mapeado, implementado, probado o auditado. No mostrar insignias de cumplimiento/certificación sin base verificable.

## 6. Modelo integrado: LATAMV + TPVA + envolvente de acción

El aporte no es un algoritmo criptográfico nuevo ni un estándar universal. Es una propuesta de gobernanza y evaluación que compone mecanismos existentes y los somete a pruebas.

### 6.1 Envolvente de acción verificable
Campos mínimos:
- principal_id: persona/organización que delega, separada de la cuenta técnica;
- agent_id y agent_version: agente y versión exacta;
- purpose: finalidad concreta y legible;
- resource, action, recipient, asset, chain_id, contract y value_limit;
- policy_version y jurisdiction_context;
- issued_at, expires_at, nonce y revocation_reference;
- settlement_descriptor: descripción canónica de lo que se ejecutará/liquidará;
- human_approval: aprobación requerida y evidencia según riesgo;
- payload_digest, signature y key_id;
- decision, reason_codes y trace_id;
- result_reference: evidencia del resultado posterior.

El commitment debe cubrir la acción concreta, no una descripción genérica. Si se usa EIP-712, definir dominio, chain ID, verifying contract, tipos exactos y canonicalización; probar alteraciones de campos, cambio de destinatario/cantidad y state drift. No afirmar compatibilidad efectiva con ERC-8004, AP2 o x402 sin implementar y probar adaptadores específicos.

### 6.2 Pipeline de autorización
1. Recibir intención.
2. Resolver identidad del principal y agente.
3. Convertir intención en acción estructurada.
4. Validar esquema y normalizar representación.
5. Comprobar mandato, alcance, recurso, destinatario, activo y límite.
6. Comprobar vigencia, nonce, revocación y política vigente.
7. Evaluar riesgo y exigir aprobación humana cuando corresponda.
8. Crear commitment vinculado a la acción exacta.
9. Verificar commitment y estado inmediatamente antes de firmar/ejecutar.
10. Ejecutar primero en sandbox/testnet.
11. Verificar resultado y registrar evidencia tamper-evident.
12. Permitir revisión, reclamación, revocación y respuesta a incidentes.

### 6.3 Regla de denegación
DEFAULT = DENY significa denegar cuando faltan credenciales, la política no está disponible, la firma no verifica, la solicitud está expirada, el nonce se reutiliza, hay contradicción de políticas, el destinatario/cantidad difiere, el estado cambió o la integridad no puede confirmarse. No significa bloquear indefinidamente toda recuperación: debe existir escalamiento seguro y revisión humana. Registrar causa, no exponer secretos y evitar que un fallback abra permisos más amplios.

### 6.4 TPVA / BookPI
TPVA puede organizar un grafo de evidencia con nodos para commit, build, pruebas, SBOM, artefacto, despliegue, política, decisión y resultado; aristas con relaciones explícitas; hashes/firma para detectar alteración. BookPI/MSR puede registrar eventos y vínculos causales. Hash-chain o Merkle tree mejoran la detección de modificación, pero no garantizan inmutabilidad absoluta, completitud, veracidad ni inclusión en blockchain pública. La amenaza debe incluir administrador malicioso, clave comprometida, evento omitido, reloj manipulado y fuente falsa.

## 7. Diseño de estudio reproducible

### Fase 0 — congelación
- Definir repositorio canónico y resolver duplicidad de cuentas/variantes MD-X4, DM-X4 y MD-X5.
- Fijar URL, rama, commit SHA completo, release/tag, fecha, licencias por archivo, SBOM y entorno.
- Guardar lockfile, runtime, instrucciones, comandos de prueba y artefactos de CI.
- Generar hash de archivos y explicar qué bytes cubre; no sustituye firma de procedencia ni auditoría.
- Registrar módulos ausentes, mocks, endpoints no configurados y servicios externos.

### Fase 1 — caso acotado
Implementar un flujo demostrable: un agente solicita una acción inocua de testnet/sandbox; el usuario concede mandato con alcance y límites; un gate independiente autoriza o rechaza; se produce recibo de decisión y se verifica el resultado. Usar activos sin valor y red de prueba. Si no existe wallet/contrato, etiquetar como simulación, no transacción on-chain.

### Fase 2 — escenarios adversariales
- prompt injection directa e indirecta;
- memoria/contexto adulterado;
- destinatario/cantidad alterados tras aprobación;
- mandato expirado o revocado;
- replay;
- cambio de chain/contract/domain;
- escalamiento entre tenants;
- herramienta/endpoint comprometido;
- servicio de autorización caído;
- timeout, reintento y doble ejecución;
- clave inválida/comprometida;
- cambio de estado entre validación y ejecución;
- resultado ambiguo o parcialmente fallido.

### Fase 3 — condiciones comparativas
A. Sin gate determinista.  
B. Gate determinista previo a la acción.  
C. Gate + explicación legible + aprobación humana proporcional al riesgo.  
D. Gate + commitment cross-layer + verificación inmediatamente antes de ejecutar.

### Fase 4 — métricas
- tasa de ejecución no autorizada;
- tasa de rechazo de acciones legítimas;
- detección de replay y revocación;
- correspondencia entre mandato y acción ejecutada;
- latencia p50/p95/p99;
- fallos/recuperación de outbox y reintentos;
- completitud/integridad de logs;
- costos/gas si hay contrato en testnet;
- comprensión del usuario sobre destinatario, activo, importe, propósito y reversibilidad;
- accesibilidad/diferencias por experiencia, idioma o dispositivo si se estudian personas.

Definir antes numerador, denominador, tamaño de muestra, umbrales, intervalos de confianza y tratamiento de datos ausentes. Reportar falsos positivos, fallos y limitaciones.

### Fase 5 — análisis y reproducción
- repetir escenarios con semillas/cargas predefinidas;
- fijar versiones del modelo, prompt, tools, políticas y dependencias;
- conservar traces saneadas sin datos personales innecesarios;
- ofrecer scripts y fixtures reproducibles;
- incluir amenazas a la validez y límites del sandbox;
- solicitar revisión independiente y, si hay participantes, aprobación ética aplicable.

## 8. Matriz de evaluación de componentes

| Componente | Afirmación a evaluar | Evidencia mínima | Riesgo de sobreafirmación |
|---|---|---|---|
| MD-X4/MD-X5 | Federación/orquestación | contratos versionados, despliegue, trazas entre servicios, pruebas de caída | diagrama confundido con integración |
| Isabella/TINA | agente gobernado | versión exacta, skills, permisos, tool calls y pruebas adversariales | README confundido con conducta real |
| LATAMV/CROWN | política determinista | tabla de decisión, casos frontera, pruebas de precedencia, vigencia y fallos | regla documentada confundida con cumplimiento legal |
| TPVA | procedencia verificable | canonicalización, verificación de firma, gestión de claves y tests negativos | hash confundido con verdad/autoría |
| BookPI/MSR | trazabilidad de eventos | esquema, append-only, integridad, detección de omisiones y recuperación | log local confundido con ledger inmutable |
| RDM/gemelo | modelo territorial | fuentes, timestamps, sincronización, validación y privacidad | visualización confundida con gemelo en vivo |
| DID/VC | credenciales verificables | emisor, prueba, vigencia, revocación, privacidad y confianza | DID confundido con identidad civil |
| Licenciamiento | derechos claros | registro de activos, licencias por componente, titulares y compatibilidad | licencia raíz confundida con derechos de todo |
| Membresías/pagos | transacción comercial | proveedor, entorno, flujo, protección al consumidor y conciliación | precio en interfaz confundido con cobro operativo |
| Gobernanza comunitaria | legitimidad/participación | reglas, participantes, poder efectivo, apelación e indicadores | retórica soberana confundida con consentimiento |

## 9. Licenciamiento e integridad de derechos

La combinación propuesta —Apache-2.0 para software, CC BY 4.0 para documentación, ODbL 1.0 para bases de datos públicas, licencia privada para activos territoriales y política separada de marca— puede ser razonable por capas, pero no como paraguas indiferenciado. Antes del envío:
- comprobar titularidad y compatibilidad de cada archivo;
- resolver filas UNREVIEWED del registro de activos;
- separar dependencias, datasets, contenido de usuarios, imágenes, modelos y marcas;
- documentar contribuciones de terceros y acuerdos;
- comprobar si las bases contienen datos personales o derechos de terceros;
- definir distribución de versiones modificadas, avisos y atribución;
- no asumir que código abierto autoriza usar marca TAMV ni que CC BY cubre material de terceros;
- evitar datos personales en blockchain por irreversibilidad y dificultad de rectificación.

Se requiere revisión de propiedad intelectual conforme a la legislación mexicana y países de distribución.

## 10. Bibliografía semilla y fuentes normativas

El workspace de Undermind ya contiene búsquedas previas de 185 trabajos sobre ética de agentes Web3 y TAMV y 364 trabajos sobre soberanía digital; estos son conteos del workspace, no prueba de cobertura universal. Dos búsquedas adicionales de metaverso/Web3 y marco jurídico latinoamericano se encuentran en curso al redactar esta versión. Depurar bibliografía, resolver DOI/metadatos y clasificar artículos revisados por pares frente a preprints.

### Literatura académica prioritaria
- Patlan et al. (2025), “Real AI Agents with Fake Memories: Fatal Context Manipulation Attacks on Web3 Agents”, preprint arXiv:2503.16248. https://arxiv.org/abs/2503.16248
- Marino & Juels (2025), “Giving AI Agents Access to Cryptocurrency and Smart Contracts Creates New Vectors of AI Harm”, preprint, DOI: 10.48550/arXiv.2507.08249.
- Alqithami (2026), “Autonomous Agents on Blockchains: Standards, Execution Models, and Trust Boundaries”, preprint, DOI: 10.48550/arXiv.2601.04583.
- South et al. (2025), “Authenticated Delegation and Authorized AI Agents”, preprint, DOI: 10.48550/arXiv.2501.09674.
- Goldberg & Schär (2023), “Metaverse governance: An empirical analysis of voting within Decentralized Autonomous Organizations”, Journal of Business Research, DOI: 10.1016/j.jbusres.2023.113764.
- Peña-Calvin et al. (2024), “Concentration of Power and Participation in Online Governance: the Ecosystem of Decentralized Autonomous Organizations”, Companion Proceedings of the ACM Web Conference, DOI: 10.1145/3589335.3651481.
- Costa-Barbosa, Herlo & Joost (2024), “Digital Sovereignty in times of AI: between perils of hegemonic agendas and possibilities of alternative approaches”, Liinc em Revista, DOI: 10.18617/liinc.v20i2.7312.
- Filgueira (2024), “Desafíos de gobernanza de inteligencia artificial en América Latina. Infraestructura, descolonización y nueva dependencia”, Revista del CLAD Reforma y Democracia, DOI: 10.69733/clad.ryd.n87.a3.
- Roberts (2024), “Digital sovereignty and artificial intelligence: a normative approach”, Ethics and Information Technology, DOI: 10.1007/s10676-024-09810-5.
- Couture & Toupin (2019), “What does the notion of ‘sovereignty’ mean when referring to the digital?”, New Media & Society, DOI: 10.1177/1461444819865984.

### Fuentes primarias
- Frontiers, convocatoria Vol. II: https://www.frontiersin.org/research-topics/87052/ethical-issues-challenges-and-solutions-in-metaverse-and-web3-vol-ii
- Frontiers, tipos de artículo: https://www.frontiersin.org/journals/blockchain/for-authors/article-types
- Frontiers, guía de autores: https://www.frontiersin.org/journals/blockchain/for-authors/author-guidelines
- UNESCO, Recommendation on the Ethics of AI: https://www.unesco.org/en/legal-affairs/recommendation-ethics-artificial-intelligence
- NIST AI RMF: https://www.nist.gov/itl/ai-risk-management-framework
- ISO/IEC 42001:2023: https://www.iso.org/standard/42001
- Reglamento (UE) 2024/1689, EUR-Lex: https://eur-lex.europa.eu/eli/reg/2024/1689
- W3C DID Core: https://www.w3.org/TR/did/
- W3C Verifiable Credentials Data Model 2.0: https://www.w3.org/TR/vc-data-model/
- Cámara de Diputados de México, LFPDPPP publicada el 20-03-2025: https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf

La bibliografía completa debe normalizarse en BibTeX/RIS, verificarse DOI por DOI y acompañarse de fecha de consulta, versión de estándar y clasificación de fuerza de evidencia. No citar preprints como artículos revisados por pares.

## 11. Correspondencia editorial y afirmaciones que deben evitarse

No afirmar:
- que Frontiers ha aceptado, aprobado o certificado TAMV;
- que la invitación prueba causalidad exclusiva o prioridad absoluta;
- que TAMV/MD-X4/Isabella/LATAMV están certificados por NIST, ISO, UNESCO o gobiernos sin certificado verificable;
- que hay blockchain operativa sin cadena, contrato, wallet, tx hash y método de verificación;
- que hash/firma demuestra verdad, legalidad, consentimiento o identidad civil;
- que se implementó PQC, ZK, TEE o HSM si solo hay interfaces, adaptadores conceptuales o roadmap;
- que el gemelo está conectado a sensores sin fuentes y sincronización observables;
- que hubo impacto social sin estudio;
- que la plataforma es soberana sin analizar dependencias y autoridad real;
- que Isabella es consciente, AGI o sujeto de derechos;
- que una licencia abierta resuelve titularidad de todos los activos.

## 12. Contribución defendible

La contribución propuesta es una **envolvente de acción verificable para agentes de IA en un caso territorial Web3**, integrada con matriz de gobernanza constitucional y grafo de evidencia. Su valor no es inventar otra etiqueta, sino vincular:
1. identidad diferenciada de persona, organización, servicio y agente;
2. delegación explícita de privilegio mínimo;
3. alcance ligado a recurso, acción, destinatario, activo, valor, cadena y contrato;
4. vigencia, nonce, anti-replay y revocación;
5. autorización determinista previa a ejecución;
6. commitment cross-layer de mandato y acción;
7. explicación legible y aprobación humana proporcional al riesgo;
8. ejecución aislada y verificación del resultado;
9. registro de evidencia tamper-evident con límites documentados;
10. gobernanza de políticas, excepciones, apelación y responsabilidad;
11. evaluación de dependencias y jurisdicción;
12. doctrina de cinco niveles que impide confundir especificación, implementación, prueba, despliegue y verificación externa.

Regla editorial central: **cada afirmación relevante se acompaña de una fuente, un artefacto, una prueba reproducible o una etiqueta explícita de incertidumbre.** Reportar fallos y límites con la misma precisión que las capacidades.

## 13. Plan de trabajo hasta el envío
1. Completar y revisar búsquedas de literatura; priorizar trabajos centrales y lectura de texto completo.
2. Verificar convocatoria, tipo de artículo, guía editorial, declaraciones de uso de IA, datos/código, costos y permisos.
3. Congelar un repositorio y un flujo de agente; resolver nombres, versiones, propietarios, licencias y conteos contradictorios.
4. Crear matriz claim → source → artifact → test → status.
5. Implementar/validar gate de autorización y envolvente; si no es viable, declarar el artículo como diseño/protocolo, no evaluación de sistema.
6. Ejecutar escenarios adversariales con métricas predefinidas.
7. Verificar bibliografía, DOI y estado editorial.
8. Revisar privacidad, licencias, marca, activos y contratos con asesoría competente.
9. Si hay participantes, establecer aprobación ética, consentimiento, minimización y protección de datos.
10. Depositar código/datos no sensibles, versión, SBOM, instrucciones y resultados; asignar DOI a la versión final cuando corresponda.
11. Redactar métodos, resultados, discusión, amenazas a validez y límites.
12. Revisar consistencia de citas, lógica por párrafo y estilo de Frontiers.

**Conclusión:** TAMV puede contribuir al debate de ética de metaversos y Web3 desde una genealogía territorial latinoamericana y un marco de gobernanza de agentes. La demostración científica exige fijar una versión concreta, ejecutar pruebas reproducibles, diferenciar diseño de operación y tratar la legitimidad comunitaria y jurídica como cuestiones que requieren evidencia propia.