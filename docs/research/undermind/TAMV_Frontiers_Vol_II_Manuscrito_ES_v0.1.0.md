<!-- Imported from Undermind workspace 5a993225-4386-4dcd-918d-518f6c8ad5e4; source path: /TAMV_Frontiers_Vol_II_Manuscrito_ES_v0.1.0.md. Imported 2026-12-13. Original document content retained below. -->

# TAMV Online Network: Gobernanza determinista, procedencia criptográfica y soberanía heptafederada en ecosistemas digitales descentralizados
**Versión del manuscrito:** 0.1.0 (español)  
**Fecha de corte documental:** 29 de noviembre de 2026  
**Destino previsto:** Frontiers in Blockchain — Research Topic “Ethical Issues, Challenges and Solutions in Metaverse and Web3, Vol II”  
**Estado editorial:** borrador académico estructurado; no implica aceptación, certificación, auditoría independiente ni resultados experimentales que no se hayan reproducido.

## Información de autoría y afiliación
**Autor propuesto:** Edwin Oswaldo Castillo Trejo (Anubis Villaseñor), TAMV Online Network, Nodo Cero, Mineral del Monte / Real del Monte, Hidalgo, México. ORCID: https://orcid.org/0009-0008-5050-1539. ISNI: https://isni.org/isni/0000000531699229.  
**Coautoría pendiente de confirmación:** “Taylor” se proporcionó como nombre de una segunda persona del equipo de ingeniería. Antes de envío deben confirmarse nombre legal/publicable, afiliación exacta, ORCID si corresponde, contribuciones sustantivas, aprobación de la versión final y consentimiento explícito. No se debe enviar con una autoría provisional no validada.  
**Autor de correspondencia:** pendiente de correo institucional o dirección de contacto que el autor confirme para publicación.

## Resumen
**Antecedentes.** Las infraestructuras Web3, los entornos de metaverso y los agentes de inteligencia artificial (IA) que pueden invocar herramientas externas presentan un problema de gobernanza: la capacidad de producir una acción no equivale a la autoridad para ejecutarla. La integridad criptográfica puede ayudar a detectar alteraciones, pero no demuestra por sí misma la verdad de una afirmación, la legitimidad de una delegación ni el cumplimiento ético o jurídico.

**Objetivo.** Presentar TAMV Online Network como caso de estudio de una arquitectura territorial de investigación que busca vincular gobernanza determinista, procedencia verificable, identidad, supervisión humana y acceso cognitivo progresivo. El objetivo metodológico es separar las afirmaciones conceptuales de las implementaciones inspeccionables y de los resultados reproducidos.

**Métodos.** Se realizó una síntesis documental orientada a caso de estudio, combinando literatura académica sobre gobernanza de metaversos/DAO y agentes Web3, estándares primarios, materiales públicos del proyecto y una inspección técnica selectiva de repositorios. Se aplicó una escala de evidencia: declarado, especificado, implementación observada, prueba documentada, prueba reproducida, despliegue observado y verificación independiente. La revisión de repositorios fue selectiva y no constituye una auditoría exhaustiva del perfil completo.

**Resultados.** La propuesta TAMV articula siete dominios funcionales —territorio/Atlas, gobernanza, observabilidad, investigación abierta, formación, economía y custodia de identidad— y un flujo de control que separa inferencia, autorización, ejecución y evidencia posterior. La inspección disponible confirma que existen artefactos de software y pruebas para componentes seleccionados, incluidos módulos de identidad, Merkle, cadena de auditoría y TPVA. También identifica discrepancias que limitan las afirmaciones fuertes: una implementación revisada de BookPI emplea una función hash aritmética no criptográfica; los módulos MSR inspeccionados muestran persistencia en base de datos y encadenamiento de hashes, sin evidencia suficiente de consenso distribuido; y un digest basado en correo normalizado y sal pública no debe describirse como huella biométrica cancelable. No se presentan resultados de experimentos controlados como si ya se hubieran ejecutado.

**Conclusión.** La contribución defendible es una arquitectura y un protocolo de evaluación para convertir principios éticos en controles verificables, junto con una matriz de madurez que evita confundir diseño, código, pruebas y operación. La siguiente fase debe congelar un commit, corregir las discrepancias criptográficas, ejecutar un banco de pruebas adversariales y publicar resultados reproducibles.

**Palabras clave:** gobernanza determinista; procedencia criptográfica; agentes de IA; Web3; soberanía digital; metaverso; autorización; auditoría reproducible; TAMV Online Network.

## 1. Introducción
La convergencia entre agentes de IA, wallets, contratos inteligentes y espacios digitales inmersivos incrementa el alcance de acciones automatizadas. Los agentes pueden resumir, recomendar o generar transacciones; sin embargo, la salida de un modelo es una propuesta computacional y no una autorización válida. Cuando el razonamiento, la memoria, las credenciales, la política y la ejecución se acoplan en una sola ruta, la inyección de instrucciones o la alteración de contexto puede producir acciones incompatibles con la intención original. Investigaciones recientes han mostrado escenarios experimentales de manipulación de contexto en agentes Web3; esos resultados establecen posibilidad bajo condiciones estudiadas, no una tasa universal de incidentes en producción (Patlan et al., 2025).

La gobernanza de organizaciones autónomas descentralizadas tampoco puede evaluarse únicamente por la existencia de contratos o votaciones (Goldberg and Schär, 2023). La descentralización técnica puede coexistir con concentración de tokens, participación desigual y mecanismos de apelación débiles. Del mismo modo, la verificabilidad de una credencial o una firma no garantiza que el emisor sea confiable ni que las afirmaciones firmadas sean verdaderas. Los modelos de credenciales verificables de W3C separan la verificación criptográfica de la evaluación de confianza en emisor, contexto y contenido (W3C, 2025).

Este trabajo sitúa TAMV Online Network en esa intersección. TAMV es un proyecto de investigación y desarrollo con origen territorial declarado en Mineral del Monte / Real del Monte, Hidalgo, México. Su vocabulario arquitectónico incluye MD-X4/DM-X4, Isabella AI, LATAMV, C.R.O.W.N., TPVA, BookPI/MSR y Living Atlas. Esos nombres describen un ecosistema en evolución; no implican que todos los componentes estén integrados, desplegados o auditados como un sistema único.

### 1.1 Pregunta y objetivos
**Pregunta principal:** ¿cómo puede una arquitectura territorial de IA/Web3 traducir soberanía, consentimiento, autoridad delegada y rendición de cuentas en controles técnicos observables, y cómo demostrar la diferencia entre diseño, implementación y operación?

Objetivos: (i) proponer un modelo de separación entre inferencia y autorización; (ii) establecer un esquema de evidencia para artefactos de identidad, política y procedencia; (iii) identificar discrepancias entre documentación y código observado; y (iv) definir una evaluación reproducible de acciones de agentes.

### 1.2 Contribuciones
1. Un modelo de gobernanza que evalúa identidad, autoridad, política, evidencia y seguridad antes de ejecutar una acción.
2. Una envolvente de acción verificable que liga principal, agente, propósito, recurso, destinatario, límites, expiración, nonce, revocación y resultado.
3. Una matriz epistemológica para clasificar afirmaciones técnicas según evidencia disponible.
4. Un protocolo experimental falsable para probar autorización, revocación, resistencia a replay, alteración de destinatario/cantidad y consistencia de auditoría.
5. Un caso situado desde América Latina que trata la soberanía como problema de infraestructura, derechos y distribución de autoridad, no como una etiqueta de marketing.

## 2. Antecedentes y marco relacionado
### 2.1 Ética y gobernanza del metaverso
Las revisiones de ética del metaverso describen riesgos relativos a privacidad, seguridad, autonomía, bienestar, identidad y concentración de poder (Al-Kfairy et al., 2025; Cox et al., 2024; Rahartomo et al., 2025). Las señales de movimiento y comportamiento en entornos XR pueden permitir inferencias o reidentificación, por lo que el seudonimato no debe confundirse con anonimato robusto (Nair et al., 2023). Un gemelo digital territorial también requiere más que una visualización: fuentes, sincronización, procedencia, incertidumbre y validación contra el entorno físico.

### 2.2 Agentes Web3 y autoridad delegada
Los agentes que interactúan con activos digitales presentan riesgos particulares por la irreversibilidad de ciertas operaciones, el carácter seudónimo de las direcciones y la dependencia de contextos y herramientas externas. La literatura propone separar la delegación de autoridad del razonamiento del agente y definir ámbitos explícitos, vigencia y revocación. La autorización debe verificarse antes de firmar o ejecutar; una instrucción en el prompt no es un control de seguridad suficiente. El modelo propuesto aquí se inspira en esas líneas, pero su eficacia en TAMV queda pendiente de evaluación.

### 2.3 Identidad, credenciales y procedencia
DID y Verifiable Credentials son especificaciones para representar identificadores y afirmaciones verificables (W3C, 2022; W3C, 2025), no pruebas automáticas de identidad civil ni de verdad semántica. SHA-256, SHA-512, Ed25519 y los árboles de Merkle son mecanismos preexistentes; RFC 8785 define un esquema de serialización canónica de JSON (IETF, 2020). El aporte propuesto no es inventar estos mecanismos, sino especificar cómo combinarlos en un flujo auditable, con límites explícitos. Una cadena de hashes puede revelar ciertas alteraciones, pero no garantiza por sí sola almacenamiento inmutable, consenso distribuido, disponibilidad, no repudio en cualquier contexto ni verdad del contenido.

### 2.4 Soberanía digital y contexto territorial
La soberanía digital puede referirse a autonomía individual, comunitaria, institucional o estatal; estas categorías no son intercambiables, especialmente en los debates sobre soberanía indígena de datos y Web3 (Dobson and Fernandez, 2023). Un proyecto originado en una localidad latinoamericana puede aportar conocimiento situado, pero no debe afirmar que representa a una población, comunidad indígena o región entera sin proceso participativo documentado. La evaluación debe preguntar quién controla datos, cómputo, identidad, reglas, apelaciones y beneficios, además de identificar dependencias de proveedores.

## 3. Métodos
### 3.1 Diseño del estudio
Estudio de caso técnico-documental con análisis de artefactos públicos y síntesis narrativa estructurada. No se declara una revisión sistemática PRISMA: no se dispone aquí de un protocolo registrado, criterios exhaustivos de inclusión/exclusión, deduplicación completa ni doble cribado independiente. Las búsquedas académicas de Undermind apoyan el descubrimiento de literatura, pero su número de resultados no debe presentarse como corpus final de una revisión sistemática.

### 3.2 Fuentes
Las fuentes se agrupan en: (a) convocatoria y guías editoriales de Frontiers; (b) estándares y documentos normativos primarios, incluidos W3C, NIST, UNESCO y legislación mexicana aplicable; (c) literatura académica y preprints identificados como tales; (d) materiales de primera parte de TAMV; y (e) código y pruebas de repositorios seleccionados. Las declaraciones del proyecto se tratan como fuentes de primera parte, no como confirmación independiente.

### 3.3 Inspección técnica y límites
Se inspeccionaron selectivamente repositorios y archivos relacionados con desarrollo-tamv-online-network, tamvonline-metanextgen, atlas-genesis, tamvonline y digital-civilization-core, incluidos módulos de identidad-nvida, BookPI, Merkle, audit-chain, TPVA y evaluación/políticas LGS. No se ejecutó independientemente toda la suite de pruebas ni se realizó auditoría de penetración, revisión exhaustiva archivo por archivo, verificación de despliegue contra commit o evaluación legal formal. Por tanto, los hallazgos de código se limitan a los archivos examinados y no deben generalizarse a todas las versiones o repositorios.

### 3.4 Taxonomía de evidencia
- **Declarado:** aparece en documentación o materiales del proyecto.
- **Especificado:** existe un contrato, diseño o esquema identificable.
- **Implementación observada:** existe código inspeccionado para la función.
- **Prueba documentada:** el repositorio contiene pruebas o instrucciones.
- **Prueba reproducida:** un evaluador ejecutó la prueba en entorno y commit registrados.
- **Despliegue observado:** servicio accesible asociado a versión identificable.
- **Verificación independiente:** un tercero sin control del proyecto evaluó el resultado.

Estos niveles no son sinónimos ni deben agregarse en una única etiqueta de “verificado”.

## 4. Arquitectura de referencia TAMV
### 4.1 Topología heptafederada
La arquitectura conceptual organiza siete dominios: (1) Atlas y representación territorial; (2) gobernanza LATAMV; (3) observabilidad y telemetría; (4) investigación abierta y registro de publicaciones; (5) formación y accesibilidad; (6) economía soberana; y (7) identidad y custodia. Esta topología es un modelo de separación funcional. Para afirmar aislamiento operativo entre dominios se requieren límites de red, permisos, contratos, pruebas de fallo y trazas de despliegue.

### 4.2 Motor de autorización determinista
Se propone una condición de autorización:

\[
ALLOW = IDENTITY \land AUTHORITY \land POLICY \land EVIDENCE \land SAFETY
\]

Cada término es booleano y la acción solo se permite si todos son verdaderos. **IDENTITY** verifica una credencial y una clave confiable; **AUTHORITY** valida el mandato y su alcance; **POLICY** aplica reglas versionadas; **EVIDENCE** exige el contexto de auditoría requerido; **SAFETY** valida límites, riesgo y estado. La fórmula es una especificación de referencia, no evidencia de que todos los vectores estén implementados en todos los flujos de producción.

La regla predeterminada es denegar cuando la política no está disponible, la autorización es ambigua, la firma falla, la solicitud expiró, el nonce fue reutilizado o el contenido de ejecución difiere del contenido autorizado. La recuperación debe ofrecer revisión y escalamiento seguros, sin ampliar permisos por defecto.

### 4.3 Envolvente de acción verificable
Cada acción externa debe representarse con: identificador del principal; identificador y versión del agente; propósito; acción; recurso/activo; destinatario; límite de valor; red y contrato si aplican; versión de política; jurisdicción relevante; emisión y expiración; nonce; referencia de revocación; digest del payload canónico; firma y key ID; aprobación humana si el riesgo lo exige; códigos de decisión; trace ID; y referencia al resultado posterior.

El compromiso criptográfico debe cubrir la acción exacta que se firmará. Cambiar destinatario, cantidad, contrato, red o parámetros después de aprobar debe invalidar la autorización. La prueba debe verificar también cambios de estado entre autorización y ejecución.

### 4.4 TPVA, BookPI y registro de evidencia
TPVA se plantea como protocolo de trazabilidad entre especificación, commit, build, dependencias, pruebas, artefacto, despliegue, decisión de política y resultado. BookPI/MSR se plantea como registro de eventos y relaciones causales. Para evaluar estas piezas se debe distinguir entre: (i) hash de un objeto; (ii) cadena de hashes en una base de datos; (iii) registro append-only con controles de acceso; (iv) árbol de Merkle con pruebas de inclusión; y (v) blockchain distribuida con protocolo de consenso y nodos independientes. No son categorías equivalentes.

La inspección disponible detectó una discrepancia crítica: el archivo BookPI revisado utilizaba una función hash aritmética no criptográfica. Esa implementación no debe describirse como SHA-256/SHA-512 ni usarse para sostener afirmaciones de integridad criptográfica hasta corregirse y probarse. Los módulos MSR examinados utilizan persistencia en base de datos y encadenamiento de hashes; no se observó evidencia suficiente de consenso distribuido. Asimismo, un módulo de identidad genera un digest a partir de correo normalizado y una sal pública fija; no constituye huella biométrica cancelable y presenta riesgos de correlación y ataques de diccionario. Estos hallazgos se limitan a las versiones inspeccionadas.

### 4.5 Accesibilidad cognitiva progresiva
TAMV-PDS propone presentar información en niveles de complejidad para público general, desarrolladores principiantes, arquitectos/investigadores y auditores. Es una hipótesis de diseño para reducir barreras cognitivas. Su eficacia requiere pruebas de usabilidad, comprensión, accesibilidad y aprendizaje; no puede afirmarse impacto educativo solo por existir niveles o microcontenidos.

## 5. Protocolo de evaluación empírica propuesto
No se reportan resultados experimentales nuevos en este manuscrito. Se propone un banco de pruebas reproducible que compare cuatro condiciones:
- **A:** ejecución sin autorización independiente del modelo.
- **B:** motor determinista de autorización.
- **C:** motor determinista más aprobación humana proporcional al riesgo.
- **D:** autorización, aprobación cuando proceda y compromiso criptográfico ligado a la acción exacta, con verificación inmediatamente antes de ejecutar.

### 5.1 Escenarios adversariales
Inyección de instrucciones; envenenamiento o deriva de memoria; cambio de destinatario o cantidad; permisos expirados o revocados; replay de solicitud; cambio de estado tras aprobación; firma inválida; servicio de política no disponible; conflicto entre políticas; y registro de auditoría incompleto.

### 5.2 Métricas
Tasa de ejecución no autorizada; tasa de falsos rechazos; eficacia de revocación; detección de replay; consistencia entre mandato y acción; completitud de trazas; latencia p50/p95/p99; consumo/coste del entorno de prueba; comprensión del usuario cuando exista interacción humana; y tasa de recuperación segura ante fallo. Deben definirse previamente las unidades, denominadores, tamaños de muestra, umbrales de aceptación y tratamiento de datos faltantes.

### 5.3 Hipótesis falsables
H1: una envolvente vinculada a la acción exacta reduce ejecuciones no autorizadas frente a la condición A.  
H2: el gate determinista y la aprobación humana según riesgo reducen acciones peligrosas, con posibles costes en latencia y falsos rechazos.  
H3: hashes y firmas mejoran detección de alteraciones, pero no prueban verdad semántica ni legitimidad de autoridad.  
H4: la federación técnica no garantiza distribución equitativa de poder; se requieren métricas de participación, apelación y control.

El protocolo debe registrar versión del código, dependencias, sistema operativo, configuración, seeds cuando proceda, scripts, logs, resultados negativos y hashes de artefactos. No debe iniciarse un estudio con participantes sin revisión ética aplicable, consentimiento y minimización de datos.

## 6. Ética, privacidad y marco regulatorio
El cumplimiento legal depende del tratamiento real, la jurisdicción, los roles y los flujos de datos. En México debe analizarse la Ley Federal de Protección de Datos Personales en Posesión de los Particulares vigente, junto con disposiciones aplicables al sector y al tipo de responsable (México, 2025). El equipo debe mapear finalidad, base jurídica, aviso de privacidad, derechos, datos sensibles/biométricos, menores, transferencias, encargados, seguridad, retención, eliminación y respuesta a incidentes. Un hash no convierte automáticamente un dato personal en anónimo; una cadena de auditoría tampoco debe impedir el ejercicio legítimo de derechos sin análisis jurídico.

El Reglamento europeo de IA (European Union, 2024), el GDPR cuando resulte aplicable, NIST AI RMF 1.0 (NIST, 2023), ISO/IEC 42001, la recomendación de UNESCO (UNESCO, 2021) y los estándares W3C (W3C, 2022; W3C, 2025) tienen distinta naturaleza jurídica y estados de madurez. Citar un marco no demuestra conformidad ni certificación. La matriz de cumplimiento debe vincular cada obligación a un supuesto de aplicabilidad, control, evidencia, responsable, fecha y estado de revisión.

Los datos de territorio y comunidad requieren especial cuidado: no atribuir representación a una población sin método, consentimiento y participación reales. Los derechos de autor, licencias de software, marcas y contribuciones deben resolverse por repositorio y archivo; una mezcla de CC BY, Apache, AGPL y ODbL no es una licencia única automáticamente compatible.

## 7. Resultados documentales y limitaciones
La inspección selectiva confirma la existencia de código para algunos módulos de identidad, Merkle, registro de auditoría y TPVA, así como documentación que distingue prototipos locales de funciones de producción. No demuestra la operación integrada de las siete federaciones, un consenso blockchain público, un gemelo territorial sincronizado, cumplimiento legal, eficacia de seguridad ni impacto social.

Las principales limitaciones son: selección no exhaustiva de repositorios; pruebas no reproducidas independientemente en este trabajo; ausencia de benchmark adversarial completado; falta de verificación externa; y necesidad de confirmar los metadatos y estados de algunos DOI, rutas y snapshots enumerados por materiales de primera parte. Antes de envío debe crearse una tabla de evidencia por afirmación con commit exacto, archivo, comando, resultado, fecha, responsable y, cuando sea posible, CI pública.

## 8. Discusión
El valor científico de TAMV puede residir en su enfoque integrador: convertir principios éticos y de soberanía en decisiones de arquitectura que puedan probarse. Sin embargo, una arquitectura federada no es automáticamente soberana; una firma no equivale a consentimiento; una identidad criptográfica no acredita identidad civil; una cadena de hashes no equivale a blockchain; una interfaz pública no prueba integración; y la presencia de una política no demuestra su aplicación en todas las rutas de ejecución.

El hallazgo más importante de la auditoría preliminar es metodológico: una taxonomía explícita de madurez permite revelar tanto avances como discrepancias. La corrección de BookPI, la revisión del identificador basado en correo, la definición de las garantías de MSR y la reproducción de las pruebas son condiciones previas para presentar afirmaciones criptográficas más fuertes. El trabajo debe reportar tanto fallos como éxitos, y distinguir entre riesgo teórico, demostración controlada y riesgo observado en producción.

## Anexo final: estado verificable a la fecha de corte

TAMV Online Network es un proyecto en construcción y evolución continua. La arquitectura descrita en el manuscrito expresa lo que el sistema está diseñado para hacer; no implica que todas las capacidades estén implementadas, integradas, desplegadas o validadas.

Antes del envío, este anexo deberá completarse con la fecha exacta del corte, repositorios, ramas, commits, entorno de pruebas y artefactos archivados. Cada función se clasificará como **planificada, especificada, implementada en código, probada, reproducida, integrada, desplegada, verificada independientemente, no implementada o no determinada**, con una evidencia vinculada. La existencia de código o pruebas no demuestra por sí sola ejecución satisfactoria ni operación en producción.

El inventario cubrirá, como mínimo: identidad y autoridad delegada; políticas LATAMV y denegación segura; envolvente criptográfica de acción; TPVA y procedencia; BookPI; MSR y auditoría; Merkle y firmas; Isabella AI y agentes; observabilidad; Living Atlas/gemelo territorial; accesibilidad TAMV-PDS; economía FairSplit; privacidad y derechos; API/interoperabilidad; cadena de suministro; despliegue, continuidad y recuperación.

Para cada módulo se registrarán función objetivo, estado observado, commit/archivo, pruebas ejecutadas, resultado, limitaciones, deuda técnica abierta y responsable. Los porcentajes solo se publicarán con inventario congelado, denominador explícito y método reproducible. Como mínimo: capacidades clasificadas/inventario total; capacidades con criterio de aceptación satisfecho/capacidades evaluadas; pruebas reproducidas/pruebas previstas; flujos integrados demostrados/flujos definidos; hallazgos abiertos por severidad; y cobertura de afirmaciones enlazadas a evidencia. Latencia p50/p95/p99, tasa de error y disponibilidad solo se reportarán si fueron medidas en un entorno descrito. Toda cifra incluirá unidad, periodo, fuente, fecha de extracción y limitaciones. Si falta evidencia, el dato será «no medido» o «no determinado», no una estimación presentada como hecho.

El cierre requiere congelar el inventario, identificar versiones exactas, ejecutar y registrar pruebas, conservar logs sanitizados, revisar afirmaciones contra evidencias, calcular métricas y archivar la instantánea. Se distinguirán explícitamente funciones implementadas, parcialmente implementadas, no implementadas, no integradas, no probadas y no determinadas. Las métricas describen solo el snapshot editorial y no garantizan el estado de versiones posteriores ni implican que el sistema completo esté terminado o validado.

## 9. Conclusiones
TAMV Online Network puede presentarse como un caso de investigación territorial sobre gobernanza de agentes y procedencia digital. Su contribución propuesta combina un gate determinista, una envolvente de acción, trazabilidad de artefactos y un marco de evidencia que separa diseño de operación. En el estado actual de la inspección, la formulación más rigurosa es la de arquitectura y caso técnico-documental con discrepancias identificadas y un plan empírico falsable, no la de sistema integral ya validado en producción. El siguiente paso es corregir los defectos criptográficos observados, congelar el commit, ejecutar el protocolo y publicar datos, código y resultados reproducibles.

## Disponibilidad de datos y materiales
Repositorio principal declarado por el proyecto: https://github.com/OsoPanda1/desarrollo-tamv-online-network. Los artefactos exactos, commits, pruebas, snapshots y resultados usados para el envío deben quedar enumerados en una versión archivada y con licencia confirmada. Los principios FAIR ofrecen una referencia para evaluar si los datos y metadatos de la instantánea editorial son localizables, accesibles, interoperables y reutilizables cuando corresponda; esto debe comprobarse y no declararse como cumplimiento ya logrado (Wilkinson et al., 2016). Los DOI declarados por el autor incluyen Zenodo 10.5281/zenodo.19436662, OSF 10.17605/OSF.IO/T3WMY y Figshare 10.6084/m9.figshare.32098846; sus metadatos, disponibilidad y relación exacta con cada afirmación deben verificarse antes de citarlos como evidencia de un artefacto específico.

## Declaraciones para completar antes del envío
- **Contribuciones de autoría:** completar según la taxonomía CRediT; no asignar funciones no confirmadas.
- **Financiación:** confirmar si existió financiación externa o declarar con precisión su ausencia.
- **Conflictos de interés:** completar con declaración firmada de todos los autores.
- **Aprobación ética/consentimiento:** indicar no aplicable solo si no se recopilaron datos de participantes ni datos personales para este estudio; en caso contrario, proporcionar comité, protocolo y consentimiento.
- **Uso de IA generativa:** declarar las herramientas utilizadas en redacción/análisis de acuerdo con las políticas vigentes de la revista, describiendo supervisión humana y responsabilidad de los autores.
- **Disponibilidad del código:** incluir commit, licencia por componente, instrucciones de reproducción y resultados de CI.
- **Autoría y afiliación:** confirmar nombre, afiliación y consentimiento de cada autor antes del envío.

## Referencias
Al-Kfairy, M. et al. (2025). Navigating ethical dimensions in the metaverse: challenges, frameworks, and solutions. *IEEE Access*, 13, 79996–80018. https://doi.org/10.1109/ACCESS.2025.3564498

Cox, A. M. et al. (2024). Scoping review of ethical frameworks for extended reality. *Open Research Europe*. https://doi.org/10.12688/openreseurope.17283.2

Dobson, K. and Fernandez, R. (2023). Indigenous data sovereignty and Web3. *Frontiers in Research Metrics and Analytics*. https://doi.org/10.3389/frma.2023.1160566

Goldberg, M. and Schär, F. (2023). Metaverse governance and decentralized autonomous organizations. *Journal of Business Research*. https://doi.org/10.1016/j.jbusres.2023.113764

Nair, A. et al. (2023). User identification in virtual reality from head and hand movement. arXiv preprint. https://doi.org/10.48550/arXiv.2302.08927

Patlan, J. et al. (2025). Real AI Agents with Fake Memories: Fatal Context Manipulation Attacks on Web3 Agents. arXiv preprint. https://arxiv.org/abs/2503.16248

Rahartomo, R. et al. (2025). Review of metaverse security and privacy. *Computers & Security*. https://doi.org/10.1016/j.cose.2025.104602

W3C (2025). *Verifiable Credentials Data Model v2.0*. W3C Recommendation. https://www.w3.org/TR/vc-data-model/

W3C (2022). *Decentralized Identifiers (DIDs) v1.0*. W3C Recommendation. https://www.w3.org/TR/did-core/

IETF (2020). *RFC 8785: JSON Canonicalization Scheme (JCS)*. https://www.rfc-editor.org/rfc/rfc8785

NIST (2023). *Artificial Intelligence Risk Management Framework (AI RMF 1.0)*. https://www.nist.gov/itl/ai-risk-management-framework

UNESCO (2021). *Recommendation on the Ethics of Artificial Intelligence*. https://www.unesco.org/en/legal-affairs/recommendation-ethics-artificial-intelligence

European Union (2024). *Regulation (EU) 2024/1689 laying down harmonised rules on artificial intelligence* (original act of 13 June 2024; consolidated text dated 27 July 2026). EUR-Lex. https://eur-lex.europa.eu/eli/reg/2024/1689 (accessed 15 December 2026).

México (2025). *Ley Federal de Protección de Datos Personales en Posesión de los Particulares*. Cámara de Diputados. https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf

Wilkinson, M. D. et al. (2016). The FAIR Guiding Principles for scientific data management and stewardship. *Scientific Data*, 3, 160018. https://doi.org/10.1038/sdata.2016.18

## Nota de adecuación editorial
La convocatoria de Frontiers “Ethical Issues, Challenges and Solutions in Metaverse and Web3, Vol II” anuncia cierre el 31 de mayo de 2027 según la página consultada. La categoría editorial final debe seleccionarse con base en el artefacto y la evidencia disponible. “Technology and Code” requiere código documentado y accesible con identificador persistente y metodología/resultados reproducibles; si el manuscrito permanece principalmente conceptual, deben evaluarse las categorías teóricas apropiadas. Confirmar nuevamente las instrucciones, límites de palabras, formato de referencias, declaraciones y tasas directamente en Frontiers antes del envío.