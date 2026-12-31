# Enciclopedia TAMV â€” expansiÃ³n de investigaciÃ³n, evidencia y arquitectura sociotÃ©cnica

**VersiÃ³n:** 1.0.0  
**Fecha de corte editorial:** 9 de diciembre de 2026  
**Repositorio de referencia:** [OsoPanda1/desarrollo-tamv-online-network](https://github.com/OsoPanda1/desarrollo-tamv-online-network)  
**Estado:** suplemento de investigaciÃ³n y arquitectura; sujeto a revisiÃ³n editorial, verificaciÃ³n bibliogrÃ¡fica reproducible y validaciÃ³n tÃ©cnica en el SHA que se publique.  
**Regla rectora:** *especificado â‰  implementado â‰  probado â‰  desplegado â‰  validado externamente.*

> Este documento amplÃ­a la enciclopedia existente; no reemplaza los capÃ­tulos canÃ³nicos ni convierte una propuesta en capacidad operativa. La versiÃ³n de cÃ³digo, las pruebas ejecutadas, el registro de migraciones y la evidencia de despliegue tienen prioridad sobre textos promocionales, diagramas, planes y documentos histÃ³ricos.

## 0. CÃ³mo leer esta enciclopedia

La enciclopedia debe funcionar como un sistema de conocimiento vivo, no como un manifiesto que se autovalida. Cada entrada sustantiva debe identificar: (a) la entidad o afirmaciÃ³n; (b) su fuente primaria; (c) fecha de observaciÃ³n; (d) versiÃ³n/commit cuando corresponda; (e) estado de evidencia; (f) derechos y restricciones de reutilizaciÃ³n; (g) incertidumbres y contradicciones; y (h) un mÃ©todo de refutaciÃ³n o revisiÃ³n.

### 0.1 Estados epistemolÃ³gicos

| CÃ³digo | Estado | Criterio mÃ­nimo | No significa |
|---|---|---|---|
| E0 | Propuesto | HipÃ³tesis, intenciÃ³n, diseÃ±o o requisito futuro. | Que existe o funciona. |
| E1 | Declarado por fuente | La fuente identificada contiene la afirmaciÃ³n. | Que la afirmaciÃ³n sea verdadera. |
| E2 | Registro persistente | Existe un registro identificable en un repositorio o catÃ¡logo. | Calidad, revisiÃ³n por pares o adopciÃ³n. |
| E3 | Observado en artefacto | Se inspeccionÃ³ un archivo, commit, configuraciÃ³n o endpoint concreto; se conserva la referencia. | Funcionamiento completo ni producciÃ³n. |
| E4 | Prueba reproducible | Comando, entorno, versiÃ³n, salida y lÃ­mites registrados; resultado repetible. | Ausencia de defectos fuera de la prueba. |
| E5 | ValidaciÃ³n operativa | Prueba de extremo a extremo en entorno identificado, con datos y controles apropiados. | Disponibilidad permanente. |
| E6 | RevisiÃ³n independiente | EvaluaciÃ³n por tercero competente, con alcance, mÃ©todo y hallazgos publicados. | CertificaciÃ³n formal salvo que exista acreditaciÃ³n explÃ­cita. |
| E7 | Evidencia longitudinal | Resultados replicados durante un periodo y/o por equipos independientes. | Verdad universal o validez para cualquier contexto. |

Los niveles no deben usarse como una escala de calidad personal ni sumarse en una puntuaciÃ³n Ãºnica. Una afirmaciÃ³n puede tener evidencia E4 para una prueba concreta y E0 para adopciÃ³n, seguridad integral o impacto social.

### 0.2 Clases de fuente

- **Primaria normativa:** estÃ¡ndar, recomendaciÃ³n, ley, especificaciÃ³n o documentaciÃ³n oficial del proveedor.
- **Primaria del proyecto:** cÃ³digo versionado, pruebas, migraciÃ³n, configuraciÃ³n no secreta, contrato de API, salida reproducible o registro de despliegue.
- **Registro de repositorio:** DOI, ORCID, ISNI, registro de software o metadato persistente.
- **Literatura acadÃ©mica:** artÃ­culo revisado por pares, acta, monografÃ­a acadÃ©mica o preprint claramente etiquetado.
- **Fuente institucional/periodÃ­stica:** Ãºtil para contexto, no sustituye evidencia tÃ©cnica.
- **AutodeclaraciÃ³n:** biografÃ­a, whitepaper, manifiesto, propuesta, documento de visiÃ³n o texto del propio proyecto.
- **Inferencia editorial:** conclusiÃ³n derivada de varias fuentes, que debe exponer sus premisas.
- **Desconocida/no accesible:** no se transforma en evidencia negativa. Debe quedar como brecha.

### 0.3 Registro mÃ­nimo de una afirmaciÃ³n

Cada afirmaciÃ³n publicable deberÃ­a poder expresarse como objeto con identificador estable:

```json
{
  "id": "TAMV-CLAIM-0001",
  "statement": "La ruta X rechaza solicitudes sin sesiÃ³n.",
  "claimType": "runtime-behavior",
  "status": "tested",
  "evidenceLevel": "E4",
  "source": {
    "kind": "repository",
    "uri": "https://github.com/OsoPanda1/desarrollo-tamv-online-network",
    "path": "app/api/example/route.ts",
    "revision": "FULL_COMMIT_SHA"
  },
  "method": "pnpm test -- <test-file>",
  "observedAt": "YYYY-MM-DD",
  "environment": "local disposable PostgreSQL / Node version",
  "limitations": ["No prueba configuraciÃ³n de producciÃ³n"],
  "reviewedBy": [],
  "supersedes": null
}
```

El ejemplo es un esquema editorial ilustrativo, no un registro de una prueba real. Los valores de marcador de posiciÃ³n no deben publicarse como evidencia.

## 1. Identidad, alcance y lÃ­mites de TAMV

TAMV Online Network es el nombre pÃºblico del proyecto. La expansiÃ³n preferida consignada en la documentaciÃ³n del repositorio es **TecnologÃ­a Avanzada Mexicana VersÃ¡til**. La frase institucional preferida es **Â«Orgullosamente LatinoamericanosÂ»**. Expansiones alternativas presentes en materiales histÃ³ricos deben registrarse con fecha y fuente, no intercambiarse silenciosamente.

La documentaciÃ³n del proyecto sitÃºa su origen narrativo y territorial en Real del Monte / Mineral del Monte, Hidalgo, MÃ©xico, y articula lÃ­neas de trabajo en software, investigaciÃ³n, ciencia abierta, gobernanza de IA, memoria territorial, comunidad y herramientas de creaciÃ³n. Estos son elementos de identidad y propÃ³sito. El impacto, la adopciÃ³n, la independencia tecnolÃ³gica y el cumplimiento de estÃ¡ndares necesitan pruebas especÃ­ficas.

### 1.1 Regla de atribuciÃ³n y credenciales

El repositorio atribuye el proyecto a Edwin Oswaldo Castillo Trejo, tambiÃ©n conocido como Anubis VillaseÃ±or. Identificadores pÃºblicos como ORCID o ISNI deben enlazarse al registro oficial y describirse de acuerdo con su contenido. La presencia de una obra en un repositorio prueba la existencia del registro, no revisiÃ³n por pares, calidad, citas independientes ni impacto. Una forma honorÃ­fica de tratamiento en correspondencia no acredita por sÃ­ sola un grado acadÃ©mico.

### 1.2 LÃ­mites de lenguaje

No describir software como consciente, sentiente, infalible, inquebrantable o autÃ³nomo en sentido fuerte sin una definiciÃ³n operacional y evidencia. Si un nombre de producto histÃ³rico usa esos tÃ©rminos, citarlo como lenguaje de la fuente y ofrecer una descripciÃ³n tÃ©cnica verificable por separado.

No afirmar Â«descentralizadoÂ» por usar firmas, hashes, Merkle trees o varias APIs. La descentralizaciÃ³n requiere especificar quiÃ©n opera los nodos, quÃ© consenso existe, cÃ³mo se resuelven conflictos, cÃ³mo se toleran fallos y quiÃ©n puede censurar, reescribir o detener el sistema.

No afirmar Â«cero confianzaÂ», Â«zero-knowledgeÂ», Â«poscuÃ¡nticoÂ», Â«conformeÂ», Â«certificadoÂ», Â«producciÃ³nÂ» o Â«seguroÂ» solo porque el diseÃ±o mencione esas palabras. Cada tÃ©rmino exige una propiedad, un modelo de amenaza y una prueba.

## 2. Fuentes internas y reconciliaciÃ³n documental

### 2.1 Orden de precedencia

Cuando dos fuentes discrepan, aplicar esta precedencia, sin borrar el historial:

1. ObservaciÃ³n reproducible del artefacto exacto y su SHA.
2. Prueba automatizada o de extremo a extremo, con entorno y salida.
3. Contrato, migraciÃ³n o configuraciÃ³n versionada que coincida con el runtime.
4. Registro de despliegue y observaciÃ³n HTTP fechada.
5. AuditorÃ­a de cÃ³digo con alcance y limitaciones explÃ­citos.
6. DocumentaciÃ³n tÃ©cnica mantenida y vinculada a la versiÃ³n.
7. PublicaciÃ³n depositada o perfil pÃºblico, para afirmar existencia y metadatos.
8. Documento histÃ³rico, whitepaper, propuesta, diapositivas o narrativa promocional.
9. Inferencia sin fuente primaria.

La precedencia no implica que un test sea infalible: una prueba puede estar mal diseÃ±ada, no cubrir un caso o ser obsoleta. La discrepancia se registra como conflicto con resoluciÃ³n, evidencia y fecha.

### 2.2 Documento maestro de 2025 en Dropbox

Se localizÃ³ en Dropbox el documento **â€œTAMV Network 4D Metaverse â€” DocumentaciÃ³n TÃ©cnicaâ€**, con modificaciÃ³n de servidor registrada el 10 de julio de 2025 y fecha de emisiÃ³n declarada de 10 de junio de 2025. Su tabla de contenidos propone una arquitectura inmersiva 4D, orquestaciÃ³n, mÃ³dulos de IA, seguridad, economÃ­a, APIs, objetivos de rendimiento, hitos y proyecciones de negocio.

Este documento es una fuente histÃ³rica de visiÃ³n y requisitos; no es evidencia de implementaciÃ³n ni de resultados. Las afirmaciones de Â«concienciaÂ», Â«seguridad inquebrantableÂ», Â«escalabilidad infinitaÂ», uso operativo de proveedores, nÃºmero de usuarios, mÃ¡rgenes financieros y finalizaciÃ³n de hitos no se adoptan como hechos sin artefactos, contratos, pruebas y registros independientes. Los fragmentos de cÃ³digo incluidos requieren revisiÃ³n frente al stack actual; no deben copiarse automÃ¡ticamente a producciÃ³n. Los precios, comisiones y proyecciones histÃ³ricas no deben mezclarse con el modelo actual sin una tabla de decisiones fechada.

### 2.3 Repositorio y README

El README actual contiene un mapa Ãºtil de capacidades, pruebas locales y lÃ­mites de despliegue. Sus cifras y resultados deben citarse con su fecha de corte y SHA, no perpetuarse sin reevaluaciÃ³n. Un resultado local no demuestra CI remoto verde; un endpoint que responde 200 no prueba persistencia; un readiness 503 revela una limitaciÃ³n concreta, no la inexistencia de toda la aplicaciÃ³n. Cada cifra debe enlazar a un log o artefacto reproducible y especificar si se midiÃ³ en rama, commit, staging o producciÃ³n.

### 2.4 Control de duplicados

La enciclopedia puede contener capÃ­tulos histÃ³ricos, resÃºmenes, Ã­ndices y referencias repetidas. No borrar por similitud textual Ãºnicamente. Para cada duplicado candidato:

1. Identificar documento canÃ³nico, versiÃ³n y alcance.
2. Comparar definiciones, fuentes, estatus, fecha y decisiones.
3. Fusionar contenido no redundante y preservar atribuciÃ³n.
4. AÃ±adir una nota de supersesiÃ³n con enlace al historial.
5. Ejecutar validaciÃ³n de enlaces, encabezados, referencias y anchors.
6. Mantener archivos de auditorÃ­a histÃ³ricos si son necesarios para reproducir decisiones.

## 3. Arquitectura de conocimiento recomendada

La enciclopedia debe separar la interfaz de lectura, el modelo semÃ¡ntico, el registro de evidencia, los artefactos originales y el proceso editorial. El diseÃ±o recomendado es federado en las fuentes, centralizado solo en la experiencia de consulta si resulta prÃ¡ctico y exportable por contrato.

### 3.1 Capas

1. **Fuentes:** repositorios, publicaciones, DOI, perfiles, documentos, datasets, APIs, sitios pÃºblicos y actas de decisiÃ³n.
2. **Ingesta controlada:** lista de permitidos, respeto de robots y tÃ©rminos, lÃ­mites de tasa/tamaÃ±o, detecciÃ³n de cambios, metadatos y huellas de respuesta.
3. **NormalizaciÃ³n:** IDs persistentes, tÃ­tulos, autores, fechas, licencias, idioma, versiÃ³n, tipo de recurso y relaciones.
4. **Grafo de conocimiento:** entidades, afirmaciones, actividades, agentes, versiones y relaciones semÃ¡nticas.
5. **Libro de evidencia:** fuente exacta, cita localizada, hash de artefacto cuando proceda, mÃ©todo de validaciÃ³n, contradicciones y estado.
6. **CuradurÃ­a y gobierno:** revisiÃ³n humana, licencias, privacidad, correcciones, retractaciones, apelaciÃ³n y polÃ­tica de publicaciÃ³n.
7. **PublicaciÃ³n:** pÃ¡ginas navegables, bÃºsqueda, API versionada, exportaciÃ³n JSON-LD/CSV/BibTeX/RO-Crate y snapshots citable.
8. **Observabilidad y preservaciÃ³n:** pruebas de integridad, monitoreo de enlaces, copias, restauraciÃ³n ensayada y registro de cambios.

### 3.2 EstÃ¡ndares adecuados por funciÃ³n

- **FAIR:** propiedades para que los objetos de investigaciÃ³n sean encontrables, accesibles bajo condiciones explÃ­citas, interoperables y reutilizables. No significa que todos los objetos deban ser de acceso irrestricto.
- **FAIR4RS:** extensiÃ³n especÃ­fica para software de investigaciÃ³n, que contempla versiones, ejecutabilidad, licencia, procedencia y referencias a otros objetos.
- **CARE:** autoridad colectiva, beneficio, responsabilidad y Ã©tica para gobernanza de datos indÃ­genas cuando corresponda. No sustituye la autorizaciÃ³n de comunidades ni se reduce a abrir datos.
- **POSI:** principios de sostenibilidad y confianza para infraestructuras acadÃ©micas abiertas; debe usarse como marco de autoevaluaciÃ³n, no como sello de certificaciÃ³n.
- **W3C PROV-O:** vocabulario interoperable para representar entidades, actividades y agentes relacionados con la procedencia.
- **JSON-LD y schema.org:** publicaciÃ³n de datos estructurados compatibles con la Web; no sustituyen validaciÃ³n semÃ¡ntica ni un modelo de permisos.
- **RO-Crate:** empaquetado de objetos de investigaciÃ³n y metadatos conectados; Ãºtil para distribuir un snapshot reproducible.
- **SHACL o validaciÃ³n equivalente:** reglas verificables para forma y cardinalidad de los grafos. Una validaciÃ³n sintÃ¡ctica no demuestra exactitud factual.
- **ORCID, DOI, ROR y citas de software:** identificadores para desambiguar personas, obras/versiones y organizaciones. No confieren aval de calidad.

### 3.3 Propuesta de entidades

El modelo canÃ³nico deberÃ­a incluir como mÃ­nimo:

- `Project`: identidad estable, repositorio y periodo.
- `Component`: mÃ³dulo, responsabilidades, interfaces y dependencias.
- `Claim`: enunciado atÃ³mico y falsable.
- `EvidenceItem`: prueba, artefacto, referencia, observaciÃ³n o resultado.
- `Source`: URL/URI, autorÃ­a, clase, fecha de acceso, licencia y estado de captura.
- `Release`: tag, commit, checksum, fecha, changelog y artefactos.
- `Person` / `Organization`: identificadores persistentes, con minimizaciÃ³n de datos personales.
- `Dataset` / `Software` / `Publication`: metadatos y licencia por activo.
- `Decision`: regla, responsable, justificaciÃ³n, alcance, vigencia y apelaciÃ³n.
- `Event`: transiciÃ³n de estado con actor, tiempo, objeto y relaciÃ³n causal.
- `Review`: criterio, revisor, conflicto de interÃ©s, resultado y limitaciones.
- `Incident` / `Correction` / `Retraction`: correcciones sin borrar el historial pÃºblico necesario.

Las relaciones deben distinguir `supports`, `contradicts`, `derivedFrom`, `supersedes`, `implements`, `tests`, `observedIn`, `licensedUnder` y `reviewedBy`. No inferir que una fuente apoya una afirmaciÃ³n solo porque comparte palabras clave.

### 3.4 API y snapshots

Publicar contratos versionados con compatibilidad definida. Cada snapshot debe incluir versiÃ³n de esquema, fecha de corte, commit fuente, licencia, lista de elementos y checksum. Mantener la vista actual mutable separada de los snapshots histÃ³ricos citables. Evitar IDs que dependan del tÃ­tulo o del orden en una lista.

## 4. Procedencia, hashes y recibos verificables

Los hashes criptogrÃ¡ficos detectan cambios respecto de un valor de referencia; no demuestran por sÃ­ solos quiÃ©n produjo un archivo, cuÃ¡ndo existiÃ³ ni que su contenido sea cierto. Una firma digital puede vincular una clave a un mensaje; la atribuciÃ³n a una persona depende de la custodia, verificaciÃ³n y revocaciÃ³n de la clave. Una cadena de hashes puede hacer visible una alteraciÃ³n si se conserva un punto de comparaciÃ³n confiable, pero no impide que un operador reescriba toda la cadena antes de publicarla.

### 4.1 Controles de integridad recomendados

1. Canonicalizar la representaciÃ³n antes de calcular hashes y versionar el algoritmo/canonicalizador.
2. Separar el hash del contenido, el manifiesto de metadatos y el recibo de evento.
3. Firmar con claves protegidas; documentar rotaciÃ³n, revocaciÃ³n, compromiso y recuperaciÃ³n.
4. AÃ±adir checkpoints pÃºblicos o testigos independientes solo cuando existan operadores reales y polÃ­tica de disponibilidad.
5. Validar pruebas de inclusiÃ³n Merkle con vectores conocidos, casos lÃ­mite y testigos negativos.
6. Registrar cambios de polÃ­tica y de esquema, no solo cambios de contenido.
7. DiseÃ±ar exportaciÃ³n y verificaciÃ³n offline; documentar quÃ© datos faltan cuando el nodo original desaparece.
8. No incluir secretos, datos personales ni contenido restringido en logs pÃºblicos o metadatos de prueba.

### 4.2 MSR y otros prototipos

La documentaciÃ³n del repositorio distingue MSR v2, pilotos de ledger y otras superficies. La enciclopedia debe mantenerlos como sistemas separados hasta que una prueba de conformidad demuestre interoperabilidad. Por cada variante: ruta del cÃ³digo, versiÃ³n, algoritmo, formato canÃ³nico, claves, almacenamiento, endpoints, migraciones, vectores, resultados y lÃ­mites. No llamar a un registro Â«inmutableÂ» si el administrador puede modificarlo sin un testigo independiente; usar Â«append-only por diseÃ±oÂ» o Â«tamper-evident bajo el modelo de amenaza declaradoÂ» cuando sea exacto.

### 4.3 Modelo de amenaza mÃ­nimo

| Amenaza | Control | Prueba requerida |
|---|---|---|
| ModificaciÃ³n de archivo tras publicaciÃ³n | Hash del objeto y verificaciÃ³n del recibo | Alterar un byte debe fallar. |
| Reordenamiento/eliminaciÃ³n de eventos | Encadenamiento y checkpoint externo, si estÃ¡ configurado | Eliminar/reordenar debe detectarse desde checkpoint confiable. |
| Clave privada expuesta | RotaciÃ³n, revocaciÃ³n y periodo de compromiso | Verificar firma antigua/nueva y estado de revocaciÃ³n. |
| Operador malicioso | Testigos independientes, copias fuera de control administrativo | Comparar checkpoints de operadores distintos. |
| Metadato falso firmado | CuradurÃ­a y evidencia externa | Firma vÃ¡lida no debe elevar automÃ¡ticamente la verdad factual. |
| Algoritmo o canonicalizaciÃ³n ambigua | Versionado, vectores, identificadores de dominio | Vectores incompatibles deben fallar explÃ­citamente. |

## 5. Gobernanza federada y autoridad humana

La federaciÃ³n es un acuerdo entre dominios autÃ³nomos, no un sinÃ³nimo de microservicios. Una federaciÃ³n operativa necesita identidades de nodo, contratos, polÃ­tica de confianza, lÃ­mites de autoridad, resoluciÃ³n de conflictos, manejo de revocaciÃ³n, auditorÃ­a y procedimiento de salida.

La arquitectura conceptual de siete federaciones debe permanecer como propuesta hasta que cada federaciÃ³n tenga contrato, lÃ­mites, interfaces y pruebas. Evitar publicar una cifra de federaciones como si fuera topologÃ­a desplegada si los nodos y enlaces no estÃ¡n observados.

### 5.1 SeparaciÃ³n de dominios

Separar de forma explÃ­cita:

- **Capacidad:** quÃ© puede hacer un sistema tÃ©cnico.
- **Autoridad:** quiÃ©n tiene permiso legÃ­timo para ordenar una acciÃ³n.
- **EjecuciÃ³n:** quÃ© ocurriÃ³ realmente.
- **Evidencia:** quÃ© registro permite comprobarlo.
- **Aprendizaje:** cÃ³mo cambian modelos, reglas o parÃ¡metros.
- **ProducciÃ³n:** quÃ© versiÃ³n se encuentra desplegada y bajo quÃ© controles.

Esta separaciÃ³n es un principio de diseÃ±o del proyecto. Debe verificarse por flujo y no atribuirse globalmente por la existencia de un directorio de gobernanza.

### 5.2 Compuertas fail-closed

Una compuerta debe denegar una operaciÃ³n privilegiada si falta identidad, autorizaciÃ³n, consentimiento requerido, polÃ­tica vÃ¡lida o evidencia necesaria. La denegaciÃ³n debe ser explÃ­cita, explicable, registrada de forma proporcional y susceptible de revisiÃ³n. Fail-closed no significa bloquear toda lectura pÃºblica, borrar datos, sancionar sin debido proceso ni ocultar el motivo al afectado.

### 5.3 Gobernanza comunitaria

La comunidad requiere reglas publicadas, categorÃ­as y permisos transparentes, controles contra spam, reportes, cola de moderaciÃ³n, notificaciÃ³n de decisiones, apelaciÃ³n, lÃ­mites de tasa y una polÃ­tica de retenciÃ³n. Las medidas de moderaciÃ³n deben ser proporcionales y distinguibles de la verificaciÃ³n cientÃ­fica.

El foro TAMV debe evaluarse por capacidades separadas: lectura pÃºblica, creaciÃ³n autenticada, respuesta, ediciÃ³n/borrado, reacciones, adjuntos, reportes, moderaciÃ³n, notificaciones, privacidad, exportaciÃ³n, eliminaciÃ³n de cuenta y pruebas E2E. El cÃ³digo o una prueba contractual no acredita por sÃ­ solo que migraciones estÃ©n aplicadas o que el flujo funcione en producciÃ³n.

## 6. Seguridad de software y cadena de suministro

La enciclopedia debe describir seguridad como proceso de verificaciÃ³n por amenaza y control, no como atributo absoluto. Usar una lÃ­nea base de desarrollo seguro: inventario de activos, modelo de amenazas, requisitos de seguridad, revisiÃ³n de cÃ³digo, pruebas negativas, gestiÃ³n de dependencias, escaneo de secretos, anÃ¡lisis de composiciÃ³n de software, SBOM, procedencia de build, permisos mÃ­nimos y plan de respuesta a incidentes.

### 6.1 Controles de release

- Instalar dependencias desde lockfile con instalaciÃ³n reproducible.
- Ejecutar lint, typecheck, pruebas unitarias/integraciÃ³n, build y pruebas E2E en CI.
- Firmar o atestar artefactos cuando la infraestructura lo soporte.
- Asociar cada release a commit, dependencias, migraciones y variables de configuraciÃ³n no secretas.
- Verificar que secretos no aparecen en repositorio, logs ni artefactos.
- Aplicar migraciones con plan, digest, backup, rollback/forward-fix y comprobaciÃ³n posterior.
- Ejecutar pruebas de autorizaciÃ³n por objeto, tenant y rol; no confiar en ocultar controles de UI.
- Comprobar encabezados, CSP, CORS, rate limits, CSRF, validaciÃ³n de entrada y lÃ­mites de almacenamiento.
- Probar restauraciÃ³n de backup, no solo existencia del backup.
- Separar la evidencia de CI, staging y producciÃ³n; registrar fallos y causas sin atribuirlas por conjetura.

### 6.2 IA y modelos

Mantener inventario de cada modelo, versiÃ³n, proveedor/origen, licencia, checksum, dataset conocido, configuraciÃ³n, propÃ³sito, lÃ­mites, evaluaciones y fecha de retiro. Los pesos, datasets, adaptadores y herramientas son parte de la cadena de suministro. No asumir que un modelo descargado es seguro por ser popular o de cÃ³digo abierto. Registrar evaluaciones de sesgo, robustez, privacidad y comportamiento adversarial segÃºn el caso de uso.

### 6.3 CI fallida o no disponible

Un workflow fallido es una seÃ±al que requiere diagnÃ³stico, no prueba automÃ¡tica de vulnerabilidad ni de error de cÃ³digo. Si los logs no son recuperables, el resultado correcto es Â«causa no determinadaÂ» hasta conseguir evidencia. Si el proveedor bloquea una ejecuciÃ³n por cuota o facturaciÃ³n, registrar el mensaje exacto del proveedor y no extrapolar a otros workflows.

## 7. Identidad, privacidad y derechos

El diseÃ±o debe aplicar minimizaciÃ³n, finalidad limitada, retenciÃ³n explÃ­cita, controles de acceso, exportaciÃ³n y borrado donde proceda, y separaciÃ³n entre datos pÃºblicos de publicaciÃ³n y datos personales operativos. Las obligaciones legales dependen de jurisdicciÃ³n, papel de la organizaciÃ³n, categorÃ­as de datos, finalidad y transferencias; esta enciclopedia no es asesorÃ­a jurÃ­dica.

### 7.1 Datos comunitarios

Inventariar temas, respuestas, reacciones, reportes, adjuntos, notificaciones, sesiones, consentimiento y logs. Para cada tipo definir: responsable, finalidad, base legal revisada, acceso, retenciÃ³n, exportaciÃ³n, borrado, copias, backups, excepciones de preservaciÃ³n y mecanismo de apelaciÃ³n. Evitar que el ledger de integridad convierta datos personales en permanentes sin evaluaciÃ³n de proporcionalidad.

### 7.2 Identidad y credenciales

Un identificador pÃºblico no es una autenticaciÃ³n. Un correo verificado no prueba credenciales acadÃ©micas. Un perfil ORCID no certifica el contenido de cada obra. Una firma vÃ¡lida prueba control de una clave durante ciertas condiciones, no la identidad civil de quien la controla. Los permisos deben ser verificables en el servidor y comprobarse para cada recurso.

## 8. Ciencia abierta, derechos y sostenibilidad

La apertura debe modelarse por activo. CÃ³digo, documentaciÃ³n, datasets, imÃ¡genes, audio, modelos, metadatos y contenido de usuarios pueden tener licencias distintas. Â«Disponible pÃºblicamenteÂ» no significa Â«libre de derechosÂ». No incorporar material de terceros al corpus completo sin revisar licencia, tÃ©rminos, privacidad, derechos de autor y condiciones de redistribuciÃ³n.

### 8.1 Perfil FAIR+ propuesto

FAIR+ es un perfil conceptual del proyecto, no un estÃ¡ndar reconocido. Las dimensiones adicionales propuestas â€”gobernabilidad, procedencia verificable y retribuciÃ³n transparenteâ€” deben presentarse como hipÃ³tesis de diseÃ±o y evaluarse con indicadores, entrevistas y pruebas.

### 8.2 DistribuciÃ³n 75/25

La distribuciÃ³n de 75 % a productores de conocimiento y 25 % a sostenibilidad de infraestructura debe clasificarse como propuesta econÃ³mica hasta que existan ingresos observados, reglas contables, contratos exigibles, tratamiento fiscal y revisiÃ³n jurÃ­dica en jurisdicciones relevantes. No publicar como resultado ni como garantÃ­a de pago. Debe definirse quÃ© ingresos forman la base, quÃ© costes se descuentan, cÃ³mo se resuelven disputas y cÃ³mo se audita la liquidaciÃ³n.

### 8.3 Licencias

Mantener un manifiesto por archivo o conjunto: titular/autor conocido, fuente, licencia exacta, versiÃ³n, compatibilidad, restricciones, permiso de redistribuciÃ³n y fecha de revisiÃ³n. Apache-2.0 para cÃ³digo y CC BY para documentaciÃ³n no autorizan automÃ¡ticamente marcas, fotografÃ­as, datasets de terceros ni informaciÃ³n personal. Los casos dudosos se excluyen de distribuciÃ³n hasta resolver derechos.

## 9. Accesibilidad, idioma y experiencia de conocimiento

La accesibilidad no es un efecto visual aÃ±adido al final. Aplicar WCAG 2.2 como objetivo verificable: navegaciÃ³n por teclado, foco visible, contraste, alternativas textuales, estructura semÃ¡ntica, subtÃ­tulos/transcripciones, reducciÃ³n de movimiento, formularios con errores accesibles y pruebas con tecnologÃ­as de asistencia.

La sÃ­ntesis de voz del navegador puede complementar lectura accesible; no reemplaza texto, subtÃ­tulos, controles accesibles ni soporte para usuarios que no disponen de voz del sistema. Debe activarse por decisiÃ³n de usuario, detenerse al navegar o cambiar de contexto y no enviar el texto a servicios externos sin consentimiento informado. Documentar compatibilidad y fallback.

La enciclopedia debe priorizar espaÃ±ol claro y mantener traducciones vinculadas a la misma afirmaciÃ³n canÃ³nica. Las traducciones pueden divergir; cada idioma debe llevar versiÃ³n, responsable y estado de revisiÃ³n.

## 10. MÃ©todo de investigaciÃ³n y evaluaciÃ³n

El proyecto encaja como artefacto de investigaciÃ³n de diseÃ±o (Design Science Research, DSR) si declara problema, objetivos, diseÃ±o, demostraciÃ³n, evaluaciÃ³n y comunicaciÃ³n. La descripciÃ³n del artefacto no equivale a evaluaciÃ³n empÃ­rica. Las comparaciones entre plataformas son anÃ¡lisis conceptuales salvo que tengan criterios previos, muestras, procedimiento replicable y resultados documentados.

### 10.1 Protocolo de revisiÃ³n bibliogrÃ¡fica

Para afirmar que existe un vacÃ­o de investigaciÃ³n, registrar antes de concluir:

1. Pregunta y alcance.
2. Bases y catÃ¡logos consultados, fecha, idioma y cobertura.
3. Cadenas de bÃºsqueda exactas por fuente.
4. Criterios de inclusiÃ³n/exclusiÃ³n.
5. DeduplicaciÃ³n y cribado.
6. NÃºmero de registros por etapa y motivos de exclusiÃ³n.
7. EvaluaciÃ³n de calidad y limitaciones de cada fuente.
8. BibliografÃ­a completa con DOI/URL resueltos.
9. Registro de cambios del protocolo.
10. DeclaraciÃ³n de que ausencia de resultados en una bÃºsqueda no prueba ausencia universal de literatura.

### 10.2 MÃ©tricas operativas recomendadas

| Dominio | MÃ©trica | Evidencia mÃ­nima |
|---|---|---|
| Calidad de datos | Porcentaje de afirmaciones con fuente primaria y fecha | Export del registro y muestreo auditado. |
| Procedencia | Porcentaje de objetos con versiÃ³n, hash y licencia | Validador y reporte reproducible. |
| Reproducibilidad | Porcentaje de comandos de verificaciÃ³n que pasan en entorno limpio | CI con versiones fijadas y logs. |
| Seguridad | Casos negativos cubiertos por rol/objeto/tenant | Matriz de autorizaciÃ³n y pruebas. |
| Comunidad | Tiempo a primera respuesta, apelaciones resueltas, reincidencia de abuso | Datos agregados y polÃ­tica de privacidad. |
| Accesibilidad | Criterios WCAG comprobados manual y automÃ¡ticamente | Reporte por versiÃ³n y tecnologÃ­as usadas. |
| PreservaciÃ³n | Restauraciones ensayadas y objetos recuperables | Registro de simulacro y checksums. |
| Sostenibilidad | Coste por servicio, fuentes de ingreso y concentraciÃ³n de proveedores | Datos contables revisados, no proyecciones aisladas. |
| Equidad lingÃ¼Ã­stica | Cobertura y calidad de contenidos por idioma/territorio | Muestreo humano y mÃ©todo pÃºblico. |

No convertir las mÃ©tricas en rankings sin validaciÃ³n. Evitar optimizar un indicador cuando su proxy puede ser manipulado o perjudicar a comunidades con menos recursos.

## 11. Riesgos, contraevidencia y preguntas abiertas

| ID | Riesgo o incertidumbre | ResoluciÃ³n necesaria |
|---|---|---|
| R-01 | Narrativa histÃ³rica sobrepasa lo que implementa el repositorio actual | Matriz claim â†’ fuente â†’ SHA â†’ prueba â†’ estado. |
| R-02 | BibliografÃ­a con metadatos incompletos o DOI no resueltos | ResoluciÃ³n contra editor, Crossref, DOI.org o catÃ¡logo oficial. |
| R-03 | Variantes de MSR/ledger se describen como una Ãºnica implementaciÃ³n | Matriz de conformidad entre versiones y vectores. |
| R-04 | Hash/firmas se interpretan como verdad o inmutabilidad absoluta | Modelo de amenaza y lÃ­mites explÃ­citos. |
| R-05 | Endpoints documentados se confunden con endpoints desplegados | Prueba HTTP fechada y entorno. |
| R-06 | Test local se presenta como producciÃ³n | Etiquetar entorno y artefacto de CI. |
| R-07 | Contenido de terceros se archiva sin derechos suficientes | Manifiesto de licencias y polÃ­tica de captura. |
| R-08 | Datos comunitarios carecen de exportaciÃ³n/borrado coherente | Inventario de ciclo de vida y pruebas por entidad. |
| R-09 | Audio, accesibilidad o traducciones se describen como cobertura total | Matriz de pÃ¡ginas, compatibilidad y pruebas. |
| R-10 | ProyecciÃ³n econÃ³mica se publica como resultado | Separar hipÃ³tesis, observaciÃ³n contable y revisiÃ³n legal. |
| R-11 | Conflictos de interÃ©s del autor no se declaran | DeclaraciÃ³n de autorÃ­a y revisiÃ³n externa cuando sea posible. |
| R-12 | Un Ãºnico porcentaje de Â«avanceÂ» oculta fallas crÃ­ticas | Reportar por mÃ³dulo y puerta de aceptaciÃ³n. |

### 11.1 DeclaraciÃ³n de conflicto de interÃ©s

El autor de la enciclopedia participa en el proyecto descrito. Esta relaciÃ³n debe constar en trabajos acadÃ©micos. Mitigaciones: fuentes primarias enlazadas, registro de afirmaciones, versiones fechadas, preservaciÃ³n de contraevidencia, publicaciÃ³n de limitaciones y revisiÃ³n externa independiente. La asistencia de IA en redacciÃ³n debe declararse conforme a las polÃ­ticas de la revista o instituciÃ³n destinataria.

## 12. Plan de expansiÃ³n por fases

**Fase A â€” Integridad editorial**
- Consolidar Ã­ndice canÃ³nico y evitar duplicados sin eliminar historial.
- Validar links, referencias, anchors, IDs y formatos.
- Publicar registro de afirmaciones y registro de conflictos.
- Resolver las referencias marcadas como pendientes en los manuscritos de investigaciÃ³n.

**Fase B â€” Grafo y datos interoperables**
- Definir JSON Schema/JSON-LD para proyectos, componentes, afirmaciones, fuentes y pruebas.
- Adoptar vocabularios existentes cuando encajen; documentar extensiones TAMV.
- Crear validadores y pruebas negativas.
- Exportar un paquete RO-Crate versionado con cÃ³digo, datos autorizados, mÃ©todos y manifiesto.

**Fase C â€” Evidencia de software**
- Automatizar vÃ­nculo entre commit, CI, tests, release, migraciones y despliegue.
- Emitir reportes de estado por mÃ³dulo.
- Publicar SBOM y procedencia de build donde sea factible.
- AÃ±adir pruebas de navegador para los flujos crÃ­ticos.

**Fase D â€” Comunidad y gobernanza**
- Definir polÃ­ticas de publicaciÃ³n, moderaciÃ³n, notificaciÃ³n y apelaciÃ³n.
- Cubrir privacidad, exportaciÃ³n y borrado.
- Medir tiempos de respuesta y resoluciÃ³n sin perfilar usuarios innecesariamente.
- Realizar pruebas de accesibilidad y revisiÃ³n comunitaria.

**Fase E â€” ValidaciÃ³n independiente**
- Encargar revisiÃ³n externa del modelo de amenazas, esquema semÃ¡ntico y mÃ©todo de evaluaciÃ³n.
- Registrar hallazgos, respuestas y correcciones.
- Ejecutar una rÃ©plica independiente de un conjunto de afirmaciones.
- Publicar las limitaciones y las partes no reproducibles.

## 13. Criterios de aceptaciÃ³n para una ediciÃ³n Â«canÃ³nicaÂ»

Una ediciÃ³n no se etiqueta como canÃ³nica hasta que:

- Cada capÃ­tulo declara versiÃ³n, fecha de corte, autorÃ­a y alcance.
- Cada afirmaciÃ³n operacional importante enlaza a un artefacto y commit.
- Toda cifra tiene definiciÃ³n, denominador, fecha y mÃ©todo.
- Referencias clave tienen tÃ­tulo, autorÃ­a, venue, aÃ±o y DOI/URL comprobados.
- Los estados propuesto/observado/probado/desplegado/revisado estÃ¡n separados.
- Las contradicciones y fuentes no accesibles estÃ¡n registradas.
- Licencias y permisos de los materiales redistribuidos estÃ¡n revisados.
- El validador documental y los tests relacionados pasan en el SHA candidato.
- Existe una copia archivada con checksum y changelog.
- La revisiÃ³n externa se declara como ausente si no se ha realizado.

## 14. BibliografÃ­a y fuentes primarias iniciales

Las siguientes referencias respaldan mÃ©todos y estÃ¡ndares generales. No constituyen una validaciÃ³n de TAMV. Consultar las pÃ¡ginas oficiales para la versiÃ³n vigente y registrar fecha de acceso al incorporarlas al corpus.

1. Wilkinson, M. D. et al. (2016). â€œThe FAIR Guiding Principles for scientific data management and stewardship.â€ *Scientific Data*, 3, 160018. DOI: [10.1038/sdata.2016.18](https://doi.org/10.1038/sdata.2016.18).
2. Chue Hong, N. P. et al. (2021). â€œFAIR Principles for Research Software (FAIR4RS Principles).â€ Research Data Alliance. DOI: [10.15497/RDA00065](https://doi.org/10.15497/RDA00065).
3. Barker, M. et al. (2022). â€œIntroducing the FAIR Principles for research software.â€ *Scientific Data*, 9, 622. DOI: [10.1038/s41597-022-01710-x](https://doi.org/10.1038/s41597-022-01710-x).
4. W3C (2013). [PROV-O: The PROV Ontology](https://www.w3.org/TR/prov-o/). W3C Recommendation.
5. Research Object Crate Community (2025). [RO-Crate Metadata Specification 1.2](https://w3id.org/ro/crate/1.2). DOI: [10.5281/zenodo.13751027](https://doi.org/10.5281/zenodo.13751027).
6. NIST (2023). Tabassi, E. *Artificial Intelligence Risk Management Framework (AI RMF 1.0)*, NIST AI 100-1. DOI: [10.6028/NIST.AI.100-1](https://doi.org/10.6028/NIST.AI.100-1).
7. OWASP Foundation (2026). [Artificial Intelligence Security Verification Standard (AISVS)](https://owasp.org/www-project-artificial-intelligence-security-verification-standard-aisvs/). Consultar versiÃ³n y licencia en el sitio oficial.
8. UNESCO (2021). [Recommendation on Open Science](https://unesdoc.unesco.org/ark:/48223/pf0000379949).
9. UNESCO (2021). [Recommendation on the Ethics of Artificial Intelligence](https://unesdoc.unesco.org/ark:/48223/pf0000381137).
10. European Union (2024). [Regulation (EU) 2024/1689 (Artificial Intelligence Act)](https://eur-lex.europa.eu/eli/reg/2024/1689/oj).
11. FORCE11 (2016). [Software Citation Principles](https://doi.org/10.7717/peerj-cs.86).
12. Carroll, S. R. et al. (2020). â€œThe CARE Principles for Indigenous Data Governance.â€ *Data Science Journal*, 19, 43. DOI: [10.5334/dsj-2020-043](https://doi.org/10.5334/dsj-2020-043).
13. Bilder, G., Lin, J. & Neylon, C. (2015). [Principles for Open Scholarly Infrastructures](https://openscholarlyinfrastructure.org/). DOI de la versiÃ³n depositada: [10.59350/b7mtv-gpn88](https://doi.org/10.59350/b7mtv-gpn88).
14. World Wide Web Consortium. [JSON-LD 1.1](https://www.w3.org/TR/json-ld11/).
15. W3C. [Shapes Constraint Language (SHACL)](https://www.w3.org/TR/shacl/).
16. W3C Web Accessibility Initiative. [Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/).
17. Saltzer, J. H. & Schroeder, M. D. (1975). â€œThe Protection of Information in Computer Systems.â€ *Proceedings of the IEEE*, 63(9), 1278â€“1308. DOI: [10.1109/PROC.1975.9939](https://doi.org/10.1109/PROC.1975.9939).
18. Hevner, A. R., March, S. T., Park, J. & Ram, S. (2004). â€œDesign Science in Information Systems Research.â€ *MIS Quarterly*, 28(1), 75â€“105. DOI: [10.2307/25148625](https://doi.org/10.2307/25148625).
19. Hicks, D. et al. (2015). â€œBibliometrics: The Leiden Manifesto for research metrics.â€ *Nature*, 520, 429â€“431. DOI: [10.1038/520429a](https://doi.org/10.1038/520429a).
20. DORA (2013; current declaration and updates). [San Francisco Declaration on Research Assessment](https://sfdora.org/read/).

**Control bibliogrÃ¡fico â€” revisiÃ³n preliminar del 9 de diciembre de 2026:** una comprobaciÃ³n por tÃ­tulo/DOI con CitedEvidence devolviÃ³ 13 referencias coincidentes, 1 con diferencias de metadatos, 3 posibles coincidencias y 3 no encontradas en ese Ã­ndice. Esta herramienta estÃ¡ orientada a literatura acadÃ©mica y no siempre indexa estÃ¡ndares normativos o pÃ¡ginas institucionales; por eso Â«no encontradaÂ» no significa que el estÃ¡ndar no exista. Se corrigiÃ³ el aÃ±o de FAIR4RS a 2021 y se incorporÃ³ el DOI de la versiÃ³n depositada de POSI. Antes de una presentaciÃ³n acadÃ©mica formal, verificar las referencias restantes en editor, DOI/Crossref o fuente normativa oficial; registrar fecha de consulta, tipo de fuente y estado de revisiÃ³n. Esta lista es un punto de partida, no una revisiÃ³n sistemÃ¡tica concluida.

## 15. Fuentes de proyecto para integrar en el registro canÃ³nico

- [Repositorio principal](https://github.com/OsoPanda1/desarrollo-tamv-online-network).
- [Enciclopedia de conocimiento nativo](README.md) y capÃ­tulos relacionados en este directorio.
- [Base de conocimiento del proyecto](../knowledge-base/tamv-project-encyclopedia.md).
- [Registro de fuentes](../knowledge-base/source-registry.json), [ledger de cobertura](../knowledge-base/coverage-ledger.json) y [registro de conflictos](../knowledge-base/conflict-register.json).
- [Manual de integridad editorial](../governance/manual-integridad-editorial.md).
- Documento histÃ³rico de Dropbox: â€œTAMV Network 4D Metaverse â€” DocumentaciÃ³n TÃ©cnicaâ€ (fecha de emisiÃ³n declarada 2025-06-10; metadato de servidor 2025-07-10). Su contenido se trata como fuente histÃ³rica de visiÃ³n, no como prueba de implementaciÃ³n.

## 16. ConclusiÃ³n editorial

El valor de la enciclopedia no depende de su longitud, de la cantidad de nombres propios ni de la fuerza de su lenguaje. Depende de que cada afirmaciÃ³n pueda localizarse, interpretarse, verificarse y corregirse; de que el conocimiento comunitario se gobierne con legitimidad; y de que la arquitectura conserve sus lÃ­mites visibles.

La contribuciÃ³n mÃ¡s defendible de TAMV, mientras no exista validaciÃ³n externa suficiente, es presentar una propuesta de infraestructura sociotÃ©cnica y documentar honestamente el artefacto, las pruebas, los riesgos y las brechas. La enciclopedia debe aplicar a TAMV los mismos criterios que exige a cualquier tercero.
