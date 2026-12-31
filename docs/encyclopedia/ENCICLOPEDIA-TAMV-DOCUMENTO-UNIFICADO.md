# Enciclopedia TAMV Online Network · Documento unificado

> Documento generado automáticamente a partir de los capítulos canónicos de `docs/encyclopedia/`. No editar a mano: edite el capítulo fuente y regenere. Capítulos: 25 (00 a 24).

## Índice

- [00. Prefacio y metodología](#00)
- [01. Taxonomía general](#01)
- [02. Federaciones y mapas históricos](#02)
- [03. Proyectos y subproyectos](#03)
- [04. Módulos técnicos](#04)
- [05. Gobernanza, identidad y seguridad](#05)
- [06. Ciencia abierta y evidencia](#06)
- [07. Librerías, estándares y plataformas](#07)
- [08. Registro bibliográfico](#08)
- [09. Matriz de trazabilidad](#09)
- [10. Guía de consulta y glosario](#10)
- [11. Inventario y mantenimiento](#11)
- [12. Taxonomías alternativas](#12)
- [13. Investigación externa y protocolo de consolidación](#13)
- [14. Éxodo Brutal — manifiesto latinoamericano](#14)
- [15. Reconciliación, versiones y respaldos](#15)
- [16. Arquitectura multiuniverso de conocimiento abierto](#16)
- [17. HCU: perfiles de grafo, modelo federativo y reproducibilidad](#17)
- [18. Registro de integración y reconciliación](#18)
- [19. Secciones pendientes de integración](#19)
- [20. Citas, referencias y anexos no canónicos](#20)
- [21. Federación, fuentes externas y contratos importados](#21)
- [22. Fusión controlada de repos externos (Lovable/docs) y registro de fuentes](#22)
- [23. KORIMA CODEX y corpus institucional UTAMV (fuentes externas)](#23)
- [24. Gobernanza integral de IA (KORIMA Dominios I y VI)](#24)

---

# 00. Prefacio institucional y metodología de compilación

## 1. Propósito

La Enciclopedia de Conocimiento Nativo organiza el conocimiento documentado del ecosistema TAMV: conceptos institucionales, diseños, contratos, código observable, pruebas, registros técnicos, investigación, citas, normas y decisiones históricas. El criterio editorial principal es que toda afirmación importante pueda asociarse con su fuente, estado y límites.

Esta compilación no sustituye una auditoría jurídica, una revisión por pares, una evaluación de seguridad, una inspección completa de cada repositorio ni un despliegue verificado. Describe lo que se encontró y evita convertir aspiraciones en hechos.

## 2. Corte, corpus y alcance

- **Repositorio principal:** https://github.com/OsoPanda1/desarrollo-tamv-online-network
- **Commit de origen:** d600e3a77b233ac705329af850d347f31dd46fdf
- **Fecha editorial del corte:** 2026-12-01
- **Fuente de estructura:** árbol Git recursivo, con 950 objetos de tipo archivo en el corte consultado.
- **Fuentes semánticas prioritarias:** contrato de federación, reconciliación de federaciones y HCU, contratos de APIs, documentación de MSR/CEV/TPVA, especificaciones LATAMV, inventarios de integración, matriz de módulos, licencias, release gates, package manifest y corpus bibliográfico.
- **Fuentes complementarias:** README y metadatos de repositorios públicos relacionados; normas y documentación oficial externa; dos espacios de investigación Undermind accesibles al editor.

El número de archivos del árbol es una medida de inventario, no una afirmación de lectura completa. Las fuentes externas privadas o no versionadas no se consideran automáticamente parte de Git. Los registros de investigación describen el material accesible y su alcance, no una sincronización ni una revisión exhaustiva.

## 3. Clases de fuente

### 3.1 Fuente interna primaria
Código, pruebas, migraciones, esquemas JSON, OpenAPI, package manifests, registros tipados y datos semilla del propio repositorio. Son evidencia primaria de que esos artefactos estaban presentes en un corte; su semántica y ejecución requieren pruebas apropiadas.

### 3.2 Fuente interna interpretativa
Auditorías fechadas, roadmaps, notas de arquitectura, manuscritos, cuadernos y propuestas. Sirven para reconstruir intención, decisiones y preguntas abiertas. No se elevan a contratos vigentes automáticamente. Los reportes históricos se preservan con fecha, rama o SHA cuando está disponible.

### 3.3 Fuente externa normativa
RFC, estándares, documentos de organismos públicos, especificaciones W3C/NIST y documentos oficiales de APIs. Se citan con emisor, título, identificador, versión o fecha y URL estable. Que una norma figure aquí no prueba conformidad de TAMV con ella.

### 3.4 Fuente académica
Artículos, preprints, actas, informes, datasets y metadatos. Una entrada BibTeX o un DOI es una pista de identificación bibliográfica, no confirmación automática de resolución, autoría, publicación, revisión por pares, licencia o relevancia para una afirmación específica.

### 3.5 Corpus de investigación externo a Git
Los espacios Undermind son entornos complementarios de investigación. Sus resultados de búsqueda ayudan a descubrir bibliografía; los resúmenes basados en abstracts o metadatos no equivalen a lectura completa del artículo. El conteo de resultados de una búsqueda tampoco equivale al tamaño final de una revisión sistemática.

## 4. Escala de madurez y validación

1. **Declarado:** una fuente lo afirma.
2. **Especificado:** existe un contrato o diseño revisable.
3. **Implementado en código:** se inspeccionó una implementación relacionada.
4. **Prueba documentada:** hay test o vector de prueba en el repositorio.
5. **Prueba reproducida:** se ejecutó con SHA, comando, entorno y resultado.
6. **Integración demostrada:** un flujo entre componentes superó pruebas pertinentes.
7. **Despliegue observado:** URL, commit y verificaciones del entorno se documentaron.
8. **Verificación externa:** una entidad independiente evaluó una propiedad acotada.

Los niveles no son intercambiables. Una capacidad puede estar codificada y contar con tests sin que esas pruebas se hayan ejecutado en la rama. Puede existir un servicio público sin que su código coincida con el commit inspeccionado. Una auditoría de una ruta no generaliza a todo el ecosistema.

## 5. Atribución y trazabilidad

Cada afirmación de alto impacto tiene un identificador en el registro de afirmaciones y una fila en el capítulo 09. Un registro completo debe contener: texto de la afirmación; fuente exacta; tipo de fuente; alcance; estado de madurez; limitación o contradicción; y acción necesaria para cerrarla.

Se utiliza **[NO CONSTA EN FUENTES]** cuando no hay soporte suficiente. Se utiliza **EN CONFLICTO** cuando la documentación sostiene atribuciones incompatibles. Una propuesta editorial se etiqueta como tal y nunca se introduce como si fuera una decisión previa del proyecto.

## 6. Reglas de integridad documental

- No presentar un README como verificación independiente.
- No usar una insignia, un DOI, una URL o un porcentaje histórico como prueba autosuficiente.
- No fusionar mapas de federaciones históricas por similitud de nombres.
- No trasladar licencias entre repositorios ni asumir que un activo público es reutilizable.
- No exponer claves, tokens, datos personales o secretos en la matriz pública.
- No describir hash encadenado o árbol Merkle como consenso distribuido o anclaje externo sin evidencia específica.
- No declarar un algoritmo poscuántico operativo porque se mencione en una arquitectura.
- No atribuir control de identidad, ORCID verificado, ROR emitido o DOI de una obra sin comprobar el registro original y su versión.
- No sobreescribir auditorías fechadas para convertir su resultado en una falsa línea base actual.

## 7. Límites de la edición inicial

1. Se inventarió el árbol completo, pero no se leyó semánticamente cada archivo del corte.
2. No se auditó todo el código de cada repo relacionado ni se compararon todas las historias Git.
3. No se ejecutó en este entorno la suite completa de pruebas, typecheck y build.
4. No se verificó el estado de las migraciones en bases de datos de producción.
5. No se demostró despliegue de esta rama en Vercel; el conector informó que el repositorio no tenía proyecto enlazado en el team consultado.
6. No se verificaron individualmente los 364 registros bibliográficos contra los sitios de editoriales.
7. No se resolvió la atribución conflictiva de DOI 10.5281/zenodo.19436662.
8. No se ha definido la correspondencia entre las siete áreas de referencia y los seis dominios HCU históricos.
9. No se completó una auditoría legal de licencias, marcas, contenido académico, imágenes, fuentes tipográficas y assets.

## 8. Criterio de publicación

Antes de declarar la enciclopedia canónica pública deben completarse la revisión de cada capítulo, el saneamiento de referencias, la comprobación legal/licencias y privacidad, la validación automatizada de enlaces y registros, la aprobación editorial humana y un release fijado por SHA. La inclusión en el sitio público o en LITLE es un paso posterior que necesita contrato y evidencia propios.

## 9. Protocolo de promoción y degradación de estados

Los estados de madurez no son una escala decorativa. Cada promoción debe tener un responsable, una evidencia y una fecha. La siguiente tabla fija la condición mínima; ninguna fila se satisface con una declaración verbal o con la existencia de un documento que describa la capacidad.

| Transición | Condición mínima | Evidencia conservada | Aprueba |
|---|---|---|---|
| Propuesto → Especificado | Requisitos, límites y criterios de aceptación revisables | Documento versionado o ADR con identificador | Revisión editorial/técnica |
| Especificado → Implementado | Artefacto localizable en un commit | Ruta, SHA y breve descripción del alcance | Responsable técnico |
| Implementado → Probado | Prueba ejecutada sobre ese commit | Comando, entorno, salida y resultado | Responsable técnico |
| Probado → Desplegado | Entorno accesible sirve el artefacto | URL, commit servido, fecha y comprobaciones | Operación |
| Desplegado → Verificado externamente | Tercero independiente evalúa un alcance delimitado | Informe, evaluador, método y fecha | Owner del gate |
| Cualquiera → Bloqueado | Falta una condición, falla una prueba o cambia el alcance | Motivo, evidencia y fecha de revisión | Responsable del estado |
| Cualquiera → Desactualizado | El commit o entorno cambió sin revalidación | Nuevo SHA/fecha y diferencia respecto del corte | Revisión editorial |

La promoción es **por afirmación y por artefacto**, no por proyecto completo. Que una ruta tenga una prueba reproducida no promueve a todo el módulo; que un módulo esté desplegado no promueve a sus dependencias ni a sus integraciones.

## 10. Ficha mínima de una afirmación

El registro machine-readable y la matriz del capítulo 09 deben describir la misma unidad. Una ficha completa contiene, como mínimo:

```json
{
  "id": "C-000",
  "claim": "Texto atómico, sin conjunciones que oculten varias afirmaciones",
  "subject": "Sistema, módulo o práctica",
  "scope": "Alcance explícito y condición de validez",
  "sourceIds": ["S-000", "R-000"],
  "sourceLocator": "Ruta, sección, URL o registro exacto",
  "observedAt": "2026-12-03",
  "sourceCommit": "SHA del corte",
  "status": "declared | specified | observed_code | tested | deployed | externally_verified | open | conflict",
  "confidence": "razón breve, no una puntuación inventada",
  "limitations": "Qué no permite concluir",
  "contradicts": ["C-000"],
  "review": "Quién revisó, con qué método y cuándo",
  "nextReview": "2027-03-03"
}
```

El texto del capítulo explica el contexto; el JSON permite validar unicidad, resolución de fuentes y conteos. Si ambos divergen, prevalece la fuente primaria y se corrige la representación derivada, no al revés.

## 11. Correcciones, retractaciones y conflicto de interés

- **Errata:** corrige un dato sin cambiar la conclusión; conserva la versión anterior y registra el cambio.
- **Corrección sustantiva:** altera una conclusión, un estado o una atribución; exige explicación, fecha y revisión.
- **Retractación editorial:** retira una afirmación por falta de evidencia, error grave o problema de derechos; el registro histórico no se borra, se marca como retirado.
- **Conflicto de interés:** se declara relación laboral, financiación, afiliación o interés personal que pueda afectar una evaluación. La declaración no invalida automáticamente el trabajo, pero debe ser visible.
- **Derecho de réplica:** una persona u organización afectada por una afirmación debe poder aportar evidencia y solicitar corrección; la respuesta y el resultado se registran.

Ninguna corrección se implementa borrando silenciosamente el texto anterior. La trazabilidad incluye qué cambió, por qué, con qué fuente y quién lo aprobó.

## 12. Checklist de revisión editorial

- [ ] El capítulo declara propósito, alcance y límites.
- [ ] Cada afirmación de alto impacto tiene ID y fuente localizable.
- [ ] Las fuentes externas están fechadas y no se presentan como auditoría del proyecto.
- [ ] Las cifras tienen unidad, periodo, denominador y método.
- [ ] Los estados «verificado», «desplegado» y «validado externamente» tienen evidencia específica.
- [ ] Los conflictos y ausencias se muestran como tales, sin fusionarlos.
- [ ] Los enlaces relativos resuelven a archivos existentes.
- [ ] Los registros JSON son válidos y sus IDs son únicos.
- [ ] Las licencias y derechos de terceros están identificados.
- [ ] No se incluyen secretos, datos personales innecesarios ni material privado.
- [ ] La revisión humana consta con fecha y responsable.
- [ ] El release queda fijado por SHA y sus comprobaciones se conservan.


---

# 01. Taxonomía general del ecosistema TAMV Online Network

## 1. Identidad documental

El nombre principal usado por el repositorio de referencia es **TAMV Online Network**. Las fuentes internas emplean diversas expansiones conceptuales, entre ellas “Tecnología Avanzada Mexicana Versátil” y “Territorio Autónomo de Memoria Viva”. Estas expansiones describen dimensiones distintas de la iniciativa; su condición como denominación jurídica registrada **[NO CONSTA EN FUENTES]**.

El README declara una iniciativa mexicana en evolución que conecta investigación abierta, infraestructura digital, gobernanza de IA, herramientas para creadores y memoria territorial. El archivo CITATION.cff nombra a Edwin Oswaldo Castillo Trejo como autor del repositorio y registra ORCID 0009-0008-5050-1539. El ISNI 0000000531699229 aparece en material interno; su relación exacta con cada obra o entidad debe verificarse en el registro fuente antes de usarlo para una atribución específica. El origen territorial que muestran las fuentes es Mineral del Monte / Real del Monte, Hidalgo, México, como procedencia declarada del proyecto.

## 2. Cinco capas para clasificar el ecosistema

1. **Núcleo de aplicación:** aplicación principal, API, sesiones, persistencia, comunidad, investigación, controles, UI y contratos.
2. **Áreas funcionales:** identidad y confianza; conocimiento e investigación; gobernanza y responsabilidad; inteligencia artificial; aprendizaje y academia; economía y participación; territorio y comunidad.
3. **Módulos y herramientas:** Isabella, LATAMV, CROWN, LGS, HCU, MSR, CEV, TPVA, TAMV Pass, BookPI, UTAMV/Método 4L y utilidades de evidencia.
4. **Sistemas federados externos:** aplicaciones independientes con runtimes, bases de datos, identidades, despliegues y licencias propias.
5. **Corpus de conocimiento:** código, pruebas, especificaciones, datos semilla, auditorías, bibliografía, citas, manuscritos, archivos de referencia y normas externas.

Estas capas son taxonomía editorial. No implican que cada categoría sea un servicio separado ni que las relaciones tengan integración en tiempo de ejecución.

## 3. Mapa de siete áreas del repositorio

La fuente interna de reconciliación declara como mapa elegido para el portado del repositorio las siguientes siete áreas de referencia:

| N.º | Área en español | Nombre inglés de la fuente | Alcance prudente |
|---:|---|---|---|
| 1 | Identidad y confianza | Identity and trust | Identificadores, autenticación, pruebas y límites de confianza. |
| 2 | Conocimiento e investigación | Knowledge and research | Catálogo de investigación, metadatos, bibliografía y evidencia. |
| 3 | Gobernanza y responsabilidad | Governance and accountability | Política, revisión, autoridad, rendición de cuentas y apelación. |
| 4 | Inteligencia artificial | Artificial intelligence | Agentes, rutas de modelo, servicios cognitivos y controles. |
| 5 | Aprendizaje y academia | Learning and academia | UTAMV, Método 4L, recursos educativos y prácticas académicas. |
| 6 | Economía y participación | Economy and participation | Participación, membresías y economía; el área está como placeholder sin átomos cuantificados en el HCU del corte. |
| 7 | Territorio y comunidad | Place and community | Memoria territorial, HCU, proyectos comunitarios y aplicaciones locales. |

Este mapa fue seleccionado como canónico para el portado; la propia nota señala que es distinto de los mapas históricos y que la elección no se hizo porque todos los documentos previos coincidieran. No demuestra que existan siete redes, siete operadores independientes ni siete servicios aislados. Véase el capítulo 02.

## 4. Fronteras de pertenencia y confianza

En el contrato de federación se distinguen niveles de evidencia:
- repositorio catalogado;
- contrato documentado;
- adaptador implementado;
- contrato probado;
- integración verificada en un entorno identificado.

Un catálogo de proyectos no equivale a un sistema federado activo. Un endpoint de metadatos no prueba que el runtime remoto esté saludable. Un identificador con formato correcto no prueba que el registro pertenezca al sujeto declarado. Una URL oficial no prueba el commit servido.

La arquitectura de integración prioriza APIs de solo lectura antes de compartir escrituras o estados. Cada registro sincronizado debería conservar URI y sistema de origen, ID estable, fecha de recuperación, versión de esquema, licencia aplicable, estado de validación, digest cuando corresponda y versión del adaptador. No se deben hacer escrituras dobles directas entre bases de datos independientes sin contrato de reconciliación, idempotencia y recuperación.

## 5. Jerarquía de autoridad

Para conocer el comportamiento en un corte, la fuente de autoridad depende de la pregunta:
1. código y tests del SHA examinado;
2. contrato de API, esquema o migración asociada;
3. runbook y evidencia de operación del entorno;
4. auditoría fechada;
5. roadmap, manuscrito o propuesta.

La documentación de estrategia conserva el propósito y los requisitos; no reemplaza la verificación funcional. Cada capítulo enciclopédico mantiene esa separación.

## 6. Matriz de correspondencia entre capas, áreas y artefactos

La taxonomía sirve para orientar la lectura, no para declarar integración. Esta matriz muestra qué artefacto del repositorio se aproxima a cada área y qué no puede concluirse de su sola presencia.

| Área de referencia | Capa principal | Artefactos observables | Lo que la presencia prueba | Lo que no prueba |
|---|---|---|---|---|
| Identidad y confianza | Núcleo y módulos | `lib/orcid/`, `lib/tamv-pass/`, `app/api/v1/orcid/*`, `app/api/tamv-pass/*` | Existen rutas y contratos de identidad | Que el flujo esté configurado, desplegado o verificado contra el emisor |
| Conocimiento e investigación | Corpus y aplicación | `docs/encyclopedia/`, `app/api/v1/research/*`, `public/research/` | Hay documentación, rutas y corpus | Que el corpus sea exhaustivo o que las propuestas estén aprobadas |
| Gobernanza y responsabilidad | Módulos y documentos | `lib/governance/`, `docs/governance/`, `app/api/v1/governance/*` | Hay contratos, evaluadores y registros | Que toda ruta de riesgo aplique la política |
| Inteligencia artificial | Módulos | `lib/isabella/`, `app/api/v1/isabella/*`, `lib/skills/` | Hay agentes, rutas y habilidades | Que exista un modelo fundacional propio o un despliegue validado |
| Aprendizaje y academia | Contenido y aplicación | `app/utamv/`, `app/api/memberships/*`, material de formación | Hay superficies y progreso formativo | Acreditación externa o entitlements federados |
| Economía y participación | Aplicación y documentos | `lib/billing/`, `app/api/billing/*`, `docs/legal/` | Hay código y documentación de membresías | Cobros productivos, conciliación o aprobaciones legales |
| Territorio y comunidad | Grafo y contenido | `data/seed/hcu-graph.json`, `lib/hcu/`, `app/api/v1/hcu/*` | Hay semilla, endpoints y visualización | Gemelo digital operativo o medición de impacto |

La misma advertencia aplica a la capa de sistemas federados: un repositorio catalogado, un contrato y un adaptador son tres niveles distintos. La tabla no autoriza a fusionar filas ni a contar siete áreas como siete servicios.

## 7. Reglas de nombres y colisiones

El ecosistema reutiliza nombres para funciones diferentes. Para evitar identificadores engañosos, se adoptan estas reglas:

1. **La identidad técnica es la ruta y el commit**, no el nombre comercial. Un mismo nombre puede designar un agente, un repositorio y una página.
2. **Cada entrada del glosario tiene un nombre preferido y alias separados.** Los alias no se usan como prueba de equivalencia.
3. **Las siglas se expanden la primera vez** y se registra la fuente de la expansión. Una expansión repetida en un README no se convierte en denominación legal.
4. **Los nombres de repositorios no se normalizan por ortografía.** `LITLE`, `LITTLE`, `litle-atlas-suite` y `litle-verified-trust` son entradas distintas hasta comparar historia, licencia y código.
5. **Los nombres de producto no sustituyen versiones.** Isabella, TINA, ISA-API, Terminus V6 y el agente del núcleo se documentan por separado.

Colisiones conocidas que requieren desambiguación: Isabella/TINA/Terminus; LITLE/LITTLE; Atlas/Core Kodex/Heptafederate; YUN/CITEMESH/Mesh; RDM Digital/Realito AI/LDTOCS; MD-X4/MD-X5. Ninguna se resuelve por similitud de nombre.

## 8. Ejemplos de clasificación

### Ejemplo A — ORCID introducido a mano frente a ORCID vinculado por OAuth

- **Pregunta:** ¿el perfil de investigación acredita que el ORCID pertenece a la persona?
- **Clasificación:** un ORCID introducido a mano es un dato **declarado**; un vínculo OAuth completado es una **prueba acotada de autorización**.
- **Motivo:** el formato y el dígito de control validan la forma del identificador, no la titularidad. El intercambio OAuth añade una autorización del registro, pero no una afiliación laboral.
- **No concluye:** que el perfil sea «verificado» en el sentido académico amplio ni que todas las obras listadas sean del titular.

### Ejemplo B — Semilla HCU frente a simulación ejecutada

- **Pregunta:** ¿los valores del HCU son mediciones?
- **Clasificación:** la semilla es **datos observados en el repositorio**; los valores X/Y/Z y los escenarios son **hipótesis declaradas**.
- **Motivo:** la fuente advierte que la semilla no se había aplicado a la base del entorno y que faltaba normalización.
- **No concluye:** que el modelo esté calibrado, que prediga el territorio o que la visualización 3D sea un gemelo digital.

### Ejemplo C — Catálogo de ecosistema frente a federación operativa

- **Pregunta:** ¿`GET /api/v1/ecosystem` prueba que los ocho sistemas están integrados?
- **Clasificación:** es un **catálogo implementado**; la federación operativa requiere contrato, identidad, permisos, pruebas y salud por runtime.
- **Motivo:** una respuesta de catálogo puede describir sistemas sin contactarlos.
- **No concluye:** disponibilidad, licencia compatible, sincronización ni soberanía de datos.

## 9. Preguntas de frontera

Antes de asignar un artefacto a un área o llamarlo «sistema», conviene responder:

1. ¿Tiene runtime, base de datos y despliegue propios, o es una ruta del mismo runtime?
2. ¿Su identidad es independiente o comparte sesión, cookies y roles?
3. ¿Qué datos custodia y bajo qué licencia, consentimiento y retención?
4. ¿Qué contrato público ofrece y qué versión está vigente?
5. ¿Qué prueba demuestra que responde y que lo hace con el SHA declarado?
6. ¿Quién es el responsable técnico y quién aprueba cambios?
7. ¿Qué ocurre si el sistema remoto falla: se degrada, se bloquea o se simula?
8. ¿La relación es de lectura, escritura o reconciliación bidireccional?
9. ¿Qué parte es estándar y qué parte es extensión propietaria?
10. ¿Qué afirmación se vuelve falsa si el sistema desaparece mañana?

Si una respuesta es «no consta», la clasificación debe conservar esa ausencia en lugar de rellenarla por analogía.


---

# 02. Federaciones, mapas históricos y correspondencia pendiente

## 1. Dictamen editorial

Las fuentes internas coinciden en el uso del concepto heptafederado, pero documentan mapas distintos para sus siete federaciones. La nota de reconciliación elige uno para el portado del repositorio y transcribe seis variantes históricas. No existe en el corpus revisado una tabla que establezca correspondencias verificadas entre todos los mapas. No deben fusionarse por semejanza de nombres.

## 2. Mapa A: áreas canónicas del portado

Fuente: documento de reconciliación de federaciones, enlazado al arreglo federationAreas del sitio institucional del repositorio.

1. Identidad y confianza.
2. Conocimiento e investigación.
3. Gobernanza y responsabilidad.
4. Inteligencia artificial.
5. Aprendizaje y academia.
6. Economía y participación.
7. Territorio y comunidad.

La fuente señala que es el mapa utilizado en las vistas del hub. Es el mapa canónico **para ese portado**, no una prueba de ejecución federada ni una resolución de todas las discrepancias históricas.

## 3. Seis mapas históricos preservados en la nota de reconciliación

### Mapa histórico 1 — “Ecosistema TAMV - Manifiesto y Estructura Final”, sección II
1. Capa Fundacional (propósito y principios éticos).
2. Capa Estructural (ontología y taxonomías).
3. Capa de Conocimiento (documentación).
4. Capa Narrativa (identidad y territorio).
5. Capa Económica (modelos de negocio y finanzas).
6. Capa Técnica (código, Zero-Trust, orquestación).
7. Capa de Alianza – Isabella (kernel de IA ética y gobernanza).

### Mapa histórico 2 — “MANUAL DOCUMENTAL MAESTRO Y BLUEPRINT INTEGRAL DE ISABELLA VILLASEÑOR AI™ & TAMV ONLINE”, sección 3
1. Mesh / CITEMESH.
2. Identidad.
3. Educación / UTAMV.
4. Transaccional / BookPI.
5. Cognitivo / Isabella + KEC + EOCT.
6. Cultural / DreamSpaces.
7. Logística / Turismo / Comercio.

### Mapa histórico 3 — “Informe Estratégico: Ecosistema TAMV Online y la Arquitectura de Soberanía Digital YUN”, sección 2
1. Comercio local.
2. Turismo y cultura.
3. Academia.
4. Gobierno local.
5. Tecnología.
6. Comunidad.
7. Metaverso / XR.

### Mapa histórico 4 — OSF “TAMV Paradigm & RDM Digital Hub”, sección I.2
1. Identidad.
2. Memoria y Patrimonio.
3. Turismo.
4. Economía.
5. Gemelos Digitales.
6. IA Colectiva / C.R.O.W.N.
7. Resiliencia PQC.

### Mapa histórico 5 — “DOCUMENTO MAESTRO DE AUTORÍA CANÓNICA (ROOT CANON) — TAMV ONLINE NETWORK™”, sección 3
1. Identidad.
2. Mentoría.
3. Economía.
4. Territorio.
5. Criptografía.
6. Ética.
7. Soberanía.

### Mapa histórico 6 — “Soberanía TAMV”, árbol de ISABELLA CERO, sección 8.3
1. Ontológica — ISNI.
2. Constitucional — DOI.
3. Plataforma — PLAT / MD-X4.
4. Económica y Ledger — DATA / BookPI & MSR.
5. Cognitiva — AI / Isabella & TINA.
6. Inmersiva — XR / HyperRender X4 & DreamSpaces.
7. Territorial — SOT / RDM Hub & LITLE.

La fuente dice que el análisis de arquitectura tenía un encabezado “cinco mapas distintos”, aunque enumera seis. Se registra como inconsistencia editorial de la fuente transcrita. Los documentos de origen citados procedían de Drive; sus archivos completos no forman parte del corpus Git inspeccionado aquí. Por ello, esta enciclopedia reproduce la transcripción documentada y no acredita una nueva lectura independiente de esos originales.

## 4. Regla de no equivalencia

La similitud nominal no prueba identidad conceptual ni técnica. “Identidad” puede designar una capa ontológica en un documento, una función de login en otro y un registro de miembro en un tercero. Antes de declarar equivalencia se requiere una decisión versionada que compare propósito, autoridad, objetos, datos, interfaces, responsables y pruebas.

Por tanto:
- las seis variantes se conservan como historia;
- las interfaces deben mencionar qué mapa usan;
- ningún mapeo se completa de forma silenciosa;
- no se declara una “federación” como servicio operacional sin contratos, permisos, separación de fallos, pruebas y despliegue verificable.

## 5. HCU: seis dominios históricos, no un mapa de siete federaciones

La fuente de reconciliación HCU histórico documenta seis dominios en data seed:
1. IA y Cognición: cinco átomos; edu es provisional.
2. Economía Soberana: cinco átomos; trab es provisional.
3. Gobernanza: cuatro átomos.
4. Clima y Biosfera: cuatro átomos.
5. Salud y Vida: cuatro átomos.
6. Seguridad: cuatro átomos.

El registro contiene 26 átomos y 8 hiperaristas. Ω Core es un agregado virtual, no otro dominio. Los valores X/Y/Z, pesos y escenarios son hipótesis declaradas de los prototipos, no mediciones independientes ni predicciones causales calibradas. La semilla explica que no se había aplicado a la base de datos en el entorno documentado. También señala que las etiquetas en inglés no estaban completas.

El área “Economía y participación” del mapa de referencia es un placeholder documental sin átomos cuantificados. No participa en las simulaciones hasta que se definan indicadores revisados.

**Pregunta abierta Q1:** la correspondencia entre los seis dominios HCU históricos y las siete áreas de la gobernanza continúa sin resolución. No se proporciona una tabla de equivalencia en esta enciclopedia.

## 6. Requisitos para resolver la discrepancia

1. Aprobar una versión del mapa de gobernanza y definir sus usos.
2. Determinar si los otros seis mapas son versiones sucesivas, taxonomías de diferentes capas o modelos alternativos.
3. Documentar para cada área propósito, fronteras, owner, objetos y datos bajo custodia, controles, interfaces, indicadores y proceso de apelación.
4. Definir, sólo tras revisión responsable, si el HCU se vincula a las siete áreas; crear esquema, versionado, justificación y pruebas negativas.
5. Publicar la decisión como ADR o contrato nuevo, conservando esta historia y sin reescribir retrospectivamente los mapas anteriores.

## 7. Modelo de datos para registrar mapas y correspondencias

Para que la reconciliación sea verificable, cada mapa debe registrarse como un objeto con identidad propia y no como una lista de nombres. El registro mínimo propuesto es:

```json
{
  "mapId": "map-a-portal",
  "title": "Áreas canónicas del portado",
  "sourceId": "S-002",
  "sourceLocator": "docs/architecture/federation-reconciliation.md",
  "version": "2026-12-01",
  "status": "declared",
  "items": [
    { "order": 1, "label": "Identidad y confianza", "purpose": "…", "owner": null }
  ],
  "boundaries": "Qué incluye y qué excluye",
  "evidence": ["ruta o commit que usa este mapa"],
  "limitations": "Lo que la fuente no permite concluir",
  "supersedes": null,
  "supersededBy": null,
  "reviewedAt": "2026-12-03"
}
```

Una correspondencia entre dos mapas debe ser una relación explícita, con método y estado, no una coincidencia de texto. Cada enlace registra `fromMap`, `fromItem`, `toMap`, `toItem`, `relation` (`equivalent`, `overlaps`, `subsumes`, `disjoint`, `unknown`), `rationale`, `evidence` y `reviewer`. La relación `unknown` es un resultado válido y debe conservarse cuando no hay base para decidir.

## 8. Matriz de conflictos conocidos entre mapas

| Par de mapas | Solapamiento aparente | Diferencia decisiva | Estado de la relación |
|---|---|---|---|
| Mapa A ↔ Mapa histórico 1 | Ambos incluyen identidad, conocimiento y economía | El histórico 1 organiza **capas** (fundacional, estructural, narrativa); el Mapa A organiza **áreas** de portado | `overlaps`, no `equivalent` |
| Mapa histórico 2 ↔ Mapa histórico 3 | Ambos mencionan educación y comercio/turismo | El mapa 2 parte de infraestructura (mesh, identidad, BookPI); el 3 parte de sectores de uso | `overlaps` parcial |
| Mapa histórico 4 ↔ Mapa A | Ambos contienen identidad, economía y territorio | El mapa 4 añade gemelos digitales y resiliencia PQC; el Mapa A no | `overlaps` parcial |
| Mapa histórico 5 ↔ Mapa histórico 6 | Ambos incluyen identidad, economía y territorio | El 5 es doctrinal (ética, soberanía); el 6 es de capas técnicas (ISNI, DOI, MD-X4) | `disjoint` a nivel de unidad |
| HCU histórico (6 dominios) ↔ Mapa A (7 áreas) | Coinciden en gobernanza, economía y seguridad | El HCU mide átomos y dominios temáticos; el Mapa A organiza superficies de producto | `unknown` (Q1 abierta) |

La tabla no crea la correspondencia que declara ausente; sólo hace visible qué preguntas siguen abiertas y qué evidencia falta para cerrarlas.

## 9. Caso de estudio: por qué “YUN” no se fusiona con “CROWN”

Las fuentes usan “YUN” para una arquitectura de soberanía digital y “CROWN” para una familia de políticas y evaluación de decisiones. Comparten el lenguaje de gobernanza, pero no consta que compartan esquema, runtime, autoridad ni datos. Fusionarlas produciría una afirmación más fuerte que la evidencia disponible: sugeriría que existe un único motor de gobernanza cuando lo documentado son artefactos separados.

La regla aplicada es: **misma palabra no implica mismo sistema**. Se mantienen dos entradas, se documenta el posible solapamiento y se exige una decisión versionada —con contratos, tablas y pruebas— antes de unificarlas. Este mismo criterio se aplica a Isabella/TINA/Terminus, LITLE/LITTLE, Atlas/Core Kodex/Heptafederate y RDM Digital/Realito AI/LDTOCS.

## 10. Criterios de cierre de este capítulo

- [ ] Cada mapa tiene `mapId`, fuente y limitaciones registradas.
- [ ] Las correspondencias usan relaciones tipadas y no “equivalencias” implícitas.
- [ ] La pregunta Q1 (HCU ↔ siete áreas) tiene una decisión publicada o permanece marcada como abierta.
- [ ] Ninguna interfaz muestra un mapa sin indicar cuál usa.
- [ ] Los originales de Drive que no se pudieron releer se citan como transcripción, no como fuente primaria reexaminada.
- [ ] La decisión de reconciliación se publica como ADR y no reescribe la historia.


---

# 03. Catálogo de proyectos, subproyectos y superficies

## 1. Regla del catálogo

El contrato de federación versionado en el repositorio enumera ocho proyectos de referencia. No constituye una lista completa de todos los repositorios de la cuenta ni prueba que los ocho runtimes estén integrados. El registro complementario de repositorios públicos relacionados es una exploración de metadatos y marca cada entrada como catalogada, no auditada.

## 2. Ocho repositorios del contrato de federación

| Repositorio | Responsabilidad descrita | Stack indicado por el inventario | Estado y limitaciones |
|---|---|---|---|
| [desarrollo-tamv-online-network](https://github.com/OsoPanda1/desarrollo-tamv-online-network) | Núcleo de comunidad/investigación, propuestas, moderación, HCU y APIs. | Next.js, React, TypeScript, PostgreSQL/Drizzle, Better Auth, pnpm. | Código y contratos presentes; pruebas, estado de migraciones y despliegue se deben verificar por SHA y entorno. |
| [tamvonline-weboficial.com](https://github.com/OsoPanda1/tamvonline-weboficial.com) | Aplicación institucional, TAMV ID, VETRA, perfiles y metadatos de investigación. | Next.js, Auth0/OIDC y Supabase según su README. | Aplicación separada; no se da por probado un SSO entre sistemas ni producción de cada integración. |
| [WEBINSTITUCIONAL-TAMVONLINE](https://github.com/OsoPanda1/WEBINSTITUCIONAL-TAMVONLINE) | Sitio institucional bilingüe estático y registros machine-readable. | HTML/CSS/JavaScript estáticos. | El README lo diferencia de la aplicación institucional Next.js; el ROR record listado es un borrador, no un identificador emitido. |
| [tamv-core-atlas](https://github.com/OsoPanda1/tamv-core-atlas) | Shell Core Kodex y pipeline de ingesta, normalización, clasificación y grafo Atlas. | Vite/TanStack Start, React SSR, TypeScript, workspace de Node según README. | Superposición estructural con Heptafederate Heart; requiere comparación de historial y fuente antes de decidir si existe duplicación. |
| [heptafederate-heart-3f66f855](https://github.com/OsoPanda1/heptafederate-heart-3f66f855) | Shell Heptafederate/Core Kodex y workspace Atlas. | README y organización similares al repo anterior. | No se ha demostrado si es fork, duplicado, snapshot o sistema divergente. No fusionar por similitud de README. |
| [metodo4l](https://github.com/OsoPanda1/metodo4l) | UTAMV Campus y rutas formativas Método 4L. | Turborepo, Next.js 15, React 18, Prisma, Express y Stripe indicados en el inventario. | Programa curricular independiente; no implica acreditación externa ni entitlements federados. |
| [litle-atlas-suite](https://github.com/OsoPanda1/litle-atlas-suite) | Workspace de literatura, metadatos y evidencia para el concepto LITLE. | Vite/TanStack Start, React y dependencias de datos descritas en su README. | Las declaraciones de certificación, DAC o quórum se tratan como diseño del proyecto, salvo que haya contrato y prueba independiente. |
| [litle-verified-trust](https://github.com/OsoPanda1/litle-verified-trust) | Propuesta de capa Trust Layer para evidencia. | Vite/TanStack Start, React, Supabase y AI SDK según el inventario. | La función de confianza requiere contratos, gestión de claves, tests y una raíz de confianza definida. La presencia histórica de un nombre de archivo .env fue un indicador de revisión, no prueba de secreto expuesto. |

## 3. Isabella Villaseñor AI: entidades y versiones diferenciadas

### Agente del repositorio núcleo
La aplicación importa un agente de Isabella en lib/isabella-agent.ts y herramientas de aplicación. Su inferencia depende de la configuración del runtime y de proveedores externos. No equivale a un modelo fundacional entrenado por TAMV.

### Runtime tabular
El documento isabella-native-ml-runtime describe una regresión logística binaria, normalización, descenso de gradiente, regularización L2 y métricas de holdout. Los modelos pasan por un estado de revisión y aprobación. Entre los límites especificados: la referencia de consentimiento del cliente no se verifica por sí sola; no se documenta aislamiento tenant/RLS suficiente en consultas administrativas; la aprobación de aplicación no equivale a firma criptográfica ni decisión CROWN; el componente no genera conversaciones ni aprende automáticamente de ellas.

### Terminus V6
El repositorio público [ISABELLA-VERSION-TERMINUS-V6](https://github.com/OsoPanda1/ISABELLA-VERSION-TERMINUS-V6) identifica su propio estado como borrador generado por motor hasta revisión humana nominal y declara que orquesta LLM externos, no que sea un modelo fundacional entrenado por TAMV. El repo, versión, licencia y ciclo de despliegue son independientes del núcleo.

### TINA y otros nombres
TINA, ISA-API, Isabella V6 y Terminus se mencionan en diferentes documentos con alcances y versiones que no siempre son equivalentes. La unificación completa de sus APIs, autoridades, versiones y datos **[NO CONSTA EN FUENTES]**.

## 4. Gobernanza, confianza y cumplimiento

- **LATAMV v2:** especificación de gobernanza y evaluador local determinista. El alcance de la implementación y sus límites se exponen en el capítulo 05.
- **CROWN:** familia de políticas y evaluación de decisiones. Un contrato no conectado a una ruta no demuestra que la ruta lo aplique.
- **LGS / ClaimGuard:** controles de afirmaciones y estado de evidencia; no equivalen a certificación científica o auditoría independiente.
- **TAMV Pass:** diseño/primera fase para intercambiar una sesión autenticada por JWT RS256 de corta duración bajo audiencia y scopes permitidos. Se documenta desactivado por defecto mientras falten gates.
- **VETRA:** aparece en fuentes institucionales como workflow de revisión/triage; su operación y autoridad deben comprobarse en su repo/entorno específico.

## 5. Evidencia, integridad y conocimiento

- **MSR v2:** recibos, verificadores, políticas, estados, idempotencia local y checkpoints Merkle locales.
- **CEV v1:** comprobante canónico de forma e integridad de payload; no prueba por sí solo autoría, verdad ni tiempo confiable.
- **TPVA Receipt v1:** contrato y verificador offline para recibos de build/artefacto, con verificación Ed25519 bajo las claves aceptadas por la política del verificador.
- **BookPI:** nombre utilizado en el proyecto para registros de eventos, persistencia y causalidad. Las garantías efectivas dependen de la implementación inspeccionada; no debe describirse como consenso distribuido sin nodos y protocolo demostrados.
- **HCU:** grafo y simulador exploratorio; la semilla de valores es una hipótesis declarada y la correspondencia con las siete áreas se mantiene abierta.
- **Atlas / Core Kodex / NextGen:** flujos para descubrimiento, normalización y publicación de snapshots. El código descubierto se considera dato no confiable y no debe ejecutarse automáticamente.
- **RDM Digital / Realito AI / nodo territorial:** visión de turismo, patrimonio y memoria territorial declarada. Gemelo digital en producción, conectividad mesh y mediciones de impacto **[NO CONSTA EN FUENTES]** en el corte principal.

## 6. Educación, literatura, comercio y economía

- **UTAMV / Método 4L:** modelo de aprendizaje que organiza lectura del sistema, lógica de diseño, laboratorio aplicado y legado digital. No equivale a acreditación por autoridad educativa externa.
- **LITLE:** proyecto de infraestructura de literatura y evidencia con aspiraciones de preservación, provenance y evaluación epistemológica. Certificación académica, DAO/DAC, quórum 5/7, firmas y autoridad institucional deben tratarse como declaraciones del README hasta auditar contratos, claves, pruebas y despliegue.
- **Membresías y Stripe:** el repo contiene dependencias, migraciones y runbooks de billing; esto no prueba cobros productivos, webhook configurado, conciliación, reembolsos ni liquidaciones.
- **FairSplit / Economía Fénix 75/25:** concepto económico declarado en los antecedentes. No se dispone aquí de evidencia de liquidaciones reales verificadas.

## 7. Repositorios públicos relacionados no auditados

El inventario machine-readable conserva metadatos de repositorios públicos con nombres relacionados con TAMV. Todos se etiquetan como catalogados, no auditados. Un resultado de búsqueda no basta para afirmar que sea oficial, la versión vigente, compatible, desplegado o licenciado para reutilización.

Los repositorios privados no se incluyen en el índice público ni se copia su contenido. Antes de integrar contenido, código, assets o datos, deben comprobarse autorización, licencia, procedencia y riesgos de privacidad.

## 8. Datos que necesita el catálogo para madurar

Para cada sistema se necesitan: responsable técnico, repo canónico, rama/commit, licencia efectiva, objetos/datos bajo custodia, endpoints, dominio de identidad, versión de esquema, pruebas reproducibles, URL de despliegue verificada, dependencias de operación, límites conocidos y procedimiento de revocación. Donde falte el dato: **[NO CONSTA EN FUENTES]**.

## 9. Ficha mínima por sistema

El catálogo no debe ser una tabla de nombres. Cada entrada requiere una ficha que permita decidir si el sistema puede integrarse, citarse o sólo mencionarse. La ficha propuesta:

```json
{
  "systemId": "core-network",
  "displayName": "TAMV Online Network (núcleo)",
  "canonicalRepo": "OsoPanda1/desarrollo-tamv-online-network",
  "commitInspected": "<SHA>",
  "license": "<identificador SPDX o 'no consta'>",
  "identityDomain": "Better Auth / PostgreSQL",
  "dataCustody": ["perfiles", "contribuciones", "recibos"],
  "exposedApis": ["/api/v1/ecosystem", "/api/v2/msr/receipts/issue", "/api/v2/msr/receipts/verify"],
  "schemaVersion": "<migración máxima aplicada>",
  "testEvidence": ["comando", "fecha", "resultado"],
  "deployment": { "url": null, "servedCommit": null, "verifiedAt": null },
  "operationalOwner": null,
  "knownLimits": ["tenant fijo", "sin dispatcher de outbox"],
  "revocationProcedure": "…",
  "status": "implemented | tested | deployed | catalogued_only"
}
```

Campos ausentes se conservan como `null` o `no consta`; no se rellenan por analogía con otro repositorio.

## 10. Matriz de madurez por repositorio

La madurez se evalúa por evidencia observable, no por el tono del README. La escala usada es: **catalogado** (existe metadato), **inspeccionado** (se leyó código/documento), **probado localmente** (hay salida de pruebas), **desplegado** (entorno sirve el commit) y **verificado externamente** (tercero independiente). En este corte, ninguno de los ocho repositorios alcanza la última columna.

| Repositorio | Catalogado | Inspeccionado | Probado local | Desplegado | Verificado externo |
|---|---|---|---|---|---|
| desarrollo-tamv-online-network | Sí | Sí | Sí (suite local) | Parcial (SHA servido distinto) | No |
| tamvonline-weboficial.com | Sí | Parcial | No consta | No consta | No |
| WEBINSTITUCIONAL-TAMVONLINE | Sí | Parcial | No consta | No consta | No |
| tamv-core-atlas | Sí | Parcial | No consta | No consta | No |
| heptafederate-heart-3f66f855 | Sí | Parcial | No consta | No consta | No |
| metodo4l | Sí | Parcial | No consta | No consta | No |
| litle-atlas-suite | Sí | Parcial | No consta | No consta | No |
| litle-verified-trust | Sí | Parcial | No consta | No consta | No |

“Parcial” en inspección significa que se leyó README/manifiesto, no que se auditó el runtime completo. La columna “Probado local” del núcleo se refiere a la suite del repositorio, no a una prueba de integración con los otros siete.

## 11. Reglas de incorporación de un sistema al catálogo

1. **Procedencia:** enlace al repositorio y commit exacto; si es privado, se registra la existencia sin copiar contenido.
2. **Autoría:** quién mantiene el sistema y con qué relación respecto de TAMV. No se infiere oficialidad por el nombre de usuario.
3. **Licencia:** identificador SPDX o declaración explícita; sin licencia, el estado es “no reutilizable” a efectos del catálogo.
4. **Datos:** qué custodia, con qué base legal/consentimiento y qué retención.
5. **Contrato:** APIs, esquemas y versiones; un endpoint documentado sin prueba no es integración.
6. **Identidad:** dominio de autenticación y si comparte sesión con el núcleo (por defecto, no).
7. **Evidencia:** comando reproducible y salida, asociados a SHA.
8. **Límites:** lo que el sistema no hace, aunque el README lo insinúe.
9. **Revocación:** cómo se retira el acceso, se borran datos o se despublica contenido.
10. **Estado:** uno de los cinco niveles de la matriz, con fecha de revisión.

## 12. Qué no debe hacer este catálogo

- No debe contar ocho repositorios como ocho “federaciones operativas”.
- No debe presentar un fork o snapshot como sistema independiente sin comparar historial.
- No debe usar el número de estrellas, seguidores o commits como prueba de calidad.
- No debe fusionar dos repositorios con README similar sin diff, licencia e historial.
- No debe declarar “producción” un repositorio porque tenga un dominio asociado.
- No debe copiar código de un repositorio sin licencia compatible y autorización.

## 13. Criterios de cierre

- [ ] Los ocho sistemas tienen ficha con commit, licencia y estado.
- [ ] La matriz de madurez se actualiza con cada corte y no se hereda sin revalidar.
- [ ] Los repositorios catalogados pero no inspeccionados se marcan como tales.
- [ ] Las integraciones declaradas tienen contrato y prueba por servicio.
- [ ] Los sistemas privados no se indexan ni se copian.
- [ ] Cada afirmación de “desplegado” enlaza a evidencia de despliegue por SHA.


---

# 04. Módulos técnicos, APIs y límites operativos

## 1. Stack del repositorio central

El `package.json` vigente declara Node.js 24.x (`engines`), pnpm 12.16.1, Next.js 16.5.1, React y React DOM 19.3.1, TypeScript 7.0.2, Better Auth, Drizzle ORM y PostgreSQL por pg. Entre las dependencias de runtime también aparecen AI SDK, @ai-sdk/react, jose, Zod, componentes Base UI/shadcn, Tailwind Merge y utilidades de Vercel Analytics y Speed Insights.

Estas son versiones declaradas por el manifiesto de este corte, no una certificación de que sean las versiones más recientes, estén desplegadas o que las dependencias transitivas sean seguras. Las versiones exactas y el lockfile deben revisarse conjuntamente en la validación de release.

## 2. Organización de código

- **app/**: páginas y endpoints App Router.
- **components/**: interfaz e interacción.
- **lib/**: dominio, autenticación, gobernanza, persistencia y verificación.
- **migrations/**: cambios SQL versionados.
- **scripts/**: preflight, validación, generación de evidencia y operaciones controladas.
- **tests/**: contratos, lógica, regresiones y pruebas locales.
- **docs/**: arquitectura, API, auditorías, operación, seguridad y estrategia.
- **WEBINSTITUCIONAL-TAMVONLINE/**: subárbol estático institucional bilingüe.
- **tamv-msr/** y **govcard_unified/**: herramientas auxiliares con dependencias y ciclos de validación propios.

## 3. Superficies de API observadas/documentadas

| Ruta | Función | Madurez y límites |
|---|---|---|
| GET /api/v1/ecosystem | Catálogo de los ocho sistemas declarados. | Catálogo implementado según el contrato; no prueba salud de runtimes externos. |
| GET /api/v1/ecosystem/metadata | Metadatos públicos acotados de GitHub. | Metadatos disponibles no significa runtime desplegado, licenciado o integrado. |
| POST /api/v1/research/federated | Puente de búsqueda pública hacia una API institucional configurable. | Desactivado con 503 mientras no se configure TAMV_INSTITUTIONAL_RESEARCH_SEARCH_URL. No comparte sesión ni base de datos. |
| POST /api/v1/provenance/validate | Validación sin estado de un sobre de procedencia. | Contrato con límite de cuerpo 64 KiB y errores estructurados; el digest no prueba verdad ni titularidad. |
| POST /api/v1/evidence/receipts/verify | Verificación pública CEV de forma e integridad. | No es prueba de autoría, hora confiable, URL activa o build correcto. |
| POST /api/v2/msr/receipts/issue | Emisión autenticada de recibo MSR. | Contrato fija tenant default, registra estado MANUAL_REVIEW y policy_evaluated false; no se acopla automáticamente a CROWN. |
| GET /api/v2/msr/receipts/:id | Lectura del recibo del propietario. | Identidad de sesión y tenant por defecto; no acredita multitenancy completo. |
| POST /api/v2/msr/receipts/verify | Verificación sin estado contra el manifiesto de claves suministrado. | No constituye fuente autoritativa de identidad o root of trust externo. |
| POST/GET /api/v2/msr/checkpoints | Preparación/listado de checkpoints Merkle locales. | PREPARED indica persistencia local; no envío on-chain, finalidad EVM ni testigo independiente. |
| GET /api/v2/msr/checkpoints/:id/proof | Validación de prueba de inclusión contra checkpoint local. | El root viene del almacenamiento local; no existe evidencia de root externo independiente. |
| POST /api/v1/isabella/ml/train | Solicitud de entrenamiento tabular controlado. | La especificación documenta un runtime ML tabular separado; gates de consentimiento/aislamiento limitan su madurez. |
| POST /api/v1/isabella/ml/models/:id/approve | Aprobación de artefacto ML. | Aprobación de aplicación, no firma criptográfica ni veredicto CROWN automático. |
| POST /api/v1/isabella/ml/predict | Inferencia tabular. | No equivale a generación de texto o a un LLM propio. |

Una ruta documentada no prueba un despliegue real. Para cada endpoint se debe guardar una prueba HTTP del entorno y su correspondencia con SHA.

## 4. Federación e identidad

El contrato de ecosistema mantiene separadas las fronteras de Better Auth/PostgreSQL del núcleo y Auth0/OIDC/Supabase de la aplicación institucional. No deben compartir cookies, credenciales ni roles por inferencia. Un bridge OIDC futuro necesita validar issuer, audience, firma, expiración, nonce/state/PKCE cuando proceda, rotación de claves, revocación y permisos en cada API. La vinculación de identidades debe usar (issuer, sub), no email como clave primaria.

El bridge de búsqueda institucional impone límites de URL/cuerpo/tiempo y rechaza destinos locales, IP y redirecciones según el contrato, pero queda deshabilitado hasta configurar el destino exacto. No hay evidencia de SSO desplegado entre los dominios de identidad.

## 5. HCU y grafo territorial

La reconciliación de HCU distingue el grafo del prototipo HTML de la semilla JSON y del simulador de la aplicación. El modelo del repositorio usa escenarios baseline, conservative y collaborative. La fuente del prototipo usa A/B/C, parámetros gamma/delta/alfa, estados como Latente/Fluye/En error y métricas Omega/Kappa. No son el mismo modelo ni se debe presentar uno como reproducción exacta del otro.

La semilla histórica (`data/seed/hcu-graph.json`) contiene seis dominios, 26 átomos y 8 hiperaristas; el perfil federativo sintético (`data/seed/hcu-federation-model.json`) contiene siete dominios, 21 átomos y 21 relaciones. Los valores X/Y/Z, pesos, escenarios y respuestas simuladas son hipótesis declaradas, no medidas independientes ni predicción causal calibrada. El registro consultado señala que la semilla no se había aplicado a la base de datos del entorno y que faltaba traducir algunos campos a inglés antes de la carga. Economía y participación es un placeholder sin átomos cuantificados.

El componente descrito como canvas 3D usa perspectiva en 2D en el corte documentado; no declarar motor WebGL sólo por el aspecto de la interfaz.

## 6. Isabella y ML nativo

El agente de la app, el runtime tabular ML y el repositorio Terminus V6 son entidades técnicas diferentes. El runtime tabular documenta regresión logística binaria, normalización, descenso de gradiente, regularización L2, evaluación holdout y digest de artefacto. La versión queda en revisión hasta aprobación. La especificación advierte que el consentimiento de entrada no es verificado de forma independiente, que la aprobación de la aplicación no es firma criptográfica ni CROWN, que no se aprende automáticamente de conversaciones y que no se trata de un generador conversacional.

Terminus V6 es un repositorio separado. Su README lo marca como borrador generado por motor pendiente de revisión humana y dice que orquesta LLM externos. No se declara integración total con el agente del repositorio principal.

## 7. MSR v2

La documentación registra componentes para canonicalización, separación de dominio, firmas Ed25519, Merkle, recibos, verificador determinista, política versionada, máquina de estados, idempotencia de un proceso y errores RFC 9457. La existencia del código/test no prueba por sí sola que los tests se reprodujeran en todos los commits.

La capa API transaccional vincula recibo, outbox y respuesta idempotente en una transacción según el contrato. Persisten límites: tenant fijo, retención automática no implementada, dispatcher de outbox y recuperación downstream pendientes, pruebas reales de concurrencia PostgreSQL pendientes, testigos independientes no disponibles, checkpoint signature no demostrado, anclaje RFC 3161 no operativo, consenso distribuido no implementado y acoplamiento total a CROWN no demostrado.

La canonicalización MSR declara un subconjunto de RFC 8785 y no afirma conformidad formal. No publicar “cumple RFC 8785” hasta usar y aprobar una suite de conformidad adecuada.

## 8. CEV y TPVA: no intercambiables

CEV v1 comprueba forma e integridad de un payload canónico. Su SHA no acredita autoría, verdad, tiempo, firma ni URL viva. La especificación indica que la fase sin estado está implementada y otras fases se describen como especificadas; existe una ambigüedad editorial en las listas de aceptación sobre persistencia y migraciones que requiere resolución antes de usarlas como gate.

TPVA Receipt v1 valida recibos de artefactos/build mediante estado, digest canónico y verificación de firma Ed25519 si se aporta firma y clave aceptada. No emite recibos productivos por sí solo, no gestiona claves privadas, no contacta revisores externos y no concede insignias. Mantener ambos contratos separados.

## 9. Migraciones

La secuencia nominal del corte es 0001 a 0015:
- 0001_integrity_indexes.sql
- 0002_public_query_indexes.sql
- 0003_memberships_billing.sql
- 0004_public_rate_limits.sql
- 0005_lgs_audit_events.sql
- 0006_stripe_checkout_ordering.sql
- 0007_hcu_run_reservations.sql
- 0008_collaboration_governance.sql
- 0009_ambiguous_write_recovery.sql
- 0010_account_policy_consents.sql
- 0011_social_relay_publications.sql
- 0012_community_forum.sql
- 0013_msr_v2_transactional.sql
- 0014_isabella_native_ml_registry.sql
- 0015_msr_gasless_checkpoints.sql

La unicidad del identificador en Git no demuestra que se haya aplicado en una base determinada. La documentación de release gates mantiene sin verificación la aplicación de algunas migraciones, entre ellas 0008 y las migraciones MSR. Antes de producción: plan de solo lectura, backup probado, preflight, aplicación en staging, verificación del esquema, ensayo de rollback/restauración y autorización por responsable.

## 10. Pagos, eventos y operación

Dependencias de Stripe, migraciones de billing, tablas outbox y runbooks no demuestran que el cobro esté activo, que webhooks estén instalados, que existan reembolsos probados o que un reparto económico se haya ejecutado. El contrato MSR advierte que los eventos outbox quedan pendientes sin un dispatcher duradero. Cualquier aseveración de operación debe apoyarse en recibos del proveedor, logs sanitizados, base de datos y entorno con fecha y SHA.

## 11. Comandos disponibles, no resultados presumidos

El manifiesto incluye scripts de test, typecheck, build, preflight/migración, integridad, seguridad, auditoría de brechas, readiness, corpus de Isabella, vectores MSR y verificación de despliegue. Esos comandos describen cómo validar; no son resultados de esta edición. La ejecución final debe registrar la salida real y asociarla con el SHA exacto.

En el estado de trabajo observado en el historial inmediato, GitHub CI/CodeQL/SBOM/secret scan reportó fallos sin steps/logs accesibles; el entorno local no disponía de pnpm ni DNS funcional para instalar dependencias. Vercel no mostró un proyecto enlazado para el repositorio núcleo. No se afirma build, test suite completa ni despliegue exitosos para esta edición.

## 12. Anatomía de un endpoint verificable

Una fila de la tabla de APIs no es una integración. Para promover un endpoint a “probado” se requiere:

- **Método y ruta exactos**, con versión (`/api/v1/…`, `/api/v2/…`) y no un alias informal.
- **Autenticación:** sesión, token, firma o público; qué identidad se propaga.
- **Autorización:** scopes, tenant, roles y pruebas negativas (sin sesión, sesión ajena, rol insuficiente).
- **Entrada:** esquema validado, límite de tamaño y rechazo de campos desconocidos cuando aplique.
- **Salida:** forma estable y códigos de estado documentados.
- **Errores:** estructura RFC 9457 (`type`, `title`, `status`, `detail`, `instance`) sin filtrar secretos.
- **Idempotencia:** clave de idempotencia y comportamiento ante repetición, cuando haya escritura.
- **Límite de tasa:** política, cabeceras y respuesta al exceder.
- **Observabilidad:** logs sanitizados y correlación sin datos personales innecesarios.
- **Evidencia:** petición y respuesta reales, fecha, entorno y SHA servido.

Este contrato se aplica a las rutas MSR, de evidencia, de investigación federada, de identidad y de colaboración. Donde el repositorio sólo tenga el handler sin prueba de entorno, el estado máximo es “implementado”.

## 13. Contrato de error y degradación

El proyecto declara errores estructurados inspirados en RFC 9457. Un contrato de error coherente debe distinguir:

| Situación | Código | Qué comunica | Qué no debe hacer |
|---|---|---|---|
| Recurso inexistente | 404 | No existe o no es visible | Revelar si existe para otro tenant |
| No autenticado | 401 | Falta identidad | Distinguir “usuario inexistente” de “contraseña incorrecta” |
| Autenticado sin permiso | 403 | Identidad válida, acción denegada | Filtrar la política interna completa |
| Entrada inválida | 400/422 | Esquema o semántica incorrectos | Devolver el payload con secretos |
| Conflicto de estado | 409 | La operación no aplica en el estado actual | Reintentar escrituras no idempotentes |
| Límite excedido | 429 | Cuota agotada | Prometer cuándo se restablece sin fuente |
| Dependencia caída | 502/503 | Servicio externo o base no disponible | Simular éxito |
| Error interno | 500 | Fallo no clasificado | Incluir stack o rutas internas |

La degradación debe ser explícita. Si la base no responde, `/api/health/ready` debe reportar `not_checked` o error, no “ready”. Si el bridge de investigación no tiene URL configurada, debe devolver 503, no resultados vacíos presentados como búsqueda sin coincidencias.

## 14. Migraciones y estado del esquema

La secuencia nominal llega a `0016_orcid_oauth.sql` en el árbol de trabajo, aunque la lista canónica del capítulo 04 se cortaba en 0015. La existencia del archivo no prueba su aplicación. El estado verificable requiere:

1. consulta de solo lectura a la tabla de migraciones aplicadas;
2. comparación entre archivos del repo y filas de la base;
3. preflight de columnas, índices y constraints esperados;
4. backup probado antes de cambios destructivos;
5. aplicación en staging y verificación de esquema;
6. ensayo de rollback/restauración;
7. aprobación y registro con SHA y fecha.

Sin `DATABASE_URL` en el entorno local y sin acceso al proyecto de producción, el estado de `0016_orcid_oauth.sql` es **no aplicado en este corte**, no “listo”.

## 15. Checklist de revisión de un módulo técnico

- [ ] El módulo tiene ruta y commit identificables.
- [ ] Sus dependencias están en el lockfile y pasan auditoría de producción.
- [ ] Los endpoints declaran autenticación, autorización y límites.
- [ ] Los errores siguen un contrato y no filtran información sensible.
- [ ] Las escrituras críticas son idempotentes o transaccionales.
- [ ] Las migraciones están aplicadas y verificadas en el entorno declarado.
- [ ] Existen pruebas positivas y negativas de autorización.
- [ ] La observabilidad no registra secretos ni datos personales innecesarios.
- [ ] La documentación distingue implementado, probado y desplegado.
- [ ] El release fija el SHA y conserva la evidencia de ejecución.


---

# 05. Gobernanza, identidad, confianza y seguridad

## 1. Principios documentados

La documentación de TAMV destaca separación de identidad, autoridad, política, evidencia y seguridad; privilegio mínimo; límites explícitos; revisión humana en operaciones de mayor riesgo; procedencia; denegación por defecto cuando la política no está disponible; y estados de decisión visibles. Estos son principios de diseño. La aplicación efectiva debe demostrarse por ruta de ejecución y prueba.

## 2. LATAMV v2

Fuente: docs/governance/latamv-v2-specification.md. El documento se identifica como CANON-EOC-TAMV-GOVERNANCE-2026-V2.0, con fecha declarada de emisión 2026-11-25.

El texto propone DEFAULT=DENY y una condición de autorización basada en identidad, autoridad, política, evidencia, seguridad y consenso. La versión del repositorio describe un evaluador local determinista de reglas, con ventanas temporales, denegación por defecto y precedencia de la regla más estricta. La fórmula del contrato incluye consenso; un manuscrito externo usa una fórmula de cinco dimensiones sin consenso. Se conservan como versiones diferentes, no se combinan en una fórmula híbrida.

Límites declarados por las fuentes: no se prueba la firma criptográfica de cada aprobación; metadata de firma puede ser informativa; no se verifica control de claves DID, pruebas ZK ni un registro autenticado completo de stakeholders; el consenso puede reducirse a contar aprobaciones; BookPI no queda demostrado como ledger operativo completo; CDV es parcial; R-DNA figura como catálogo demostrativo; Negotiator no demuestra negociación ejecutada; pasaporte soberano y ZK no se reportan como implementados en el corte.

## 3. CROWN, política y decisiones de agentes

CROWN/Inspector se usa en diferentes documentos para describir un mecanismo de gobierno, evaluación y control con decisiones como permitir, reparar, degradar, rechazar o escalar según la especificación de cada módulo. No se puede afirmar que una ruta quede gobernada por CROWN sin identificar la invocación real, la fuente de política, la versión y las pruebas negativas.

El sobre objetivo de una acción de riesgo debería registrar:
- principal, agente y versión;
- propósito, acción, recurso y destinatario;
- valor o límites, red y contrato cuando aplique;
- ámbito y versión de la política;
- expiración, nonce y referencia de revocación;
- digest canónico del payload exacto;
- firma/key ID y aprobación humana cuando sean obligatorias;
- código de decisión, trace ID y resultado de ejecución.

Si cambia el destinatario, importe, recurso, red o parámetro después de la aprobación, debe invalidarse la autorización. Esto es un requisito de arquitectura y debe comprobarse en cada flujo que lo declare.

## 4. LGS y ClaimGuard

LGS/ClaimGuard se documentan como controles que relacionan las afirmaciones publicadas con fuentes y estados de evidencia. El resultado sólo puede significar que se ejecutó la política concreta configurada; no equivale a certificación científica, auditoría externa o conformidad legal. Las etiquetas de la interfaz deben tener una definición estable y enlazar a la evidencia correspondiente.

## 5. TAMV Pass

docs/security/TAMV-PASS-ARCHITECTURE.md describe una fase inicial de intercambio de sesión Better Auth por JWT RS256 corto (hasta 180 segundos), limitado a audiencia y scopes autorizados, y desactivado por defecto mientras falten gates. Hay que separar:
- autenticación de una cuenta;
- autorización de una operación en un servicio;
- firma de un artefacto;
- prueba de posesión de clave;
- identidad civil o afiliación institucional.

La firma JWT no concede permisos globales. Cada consumidor debe validar issuer, audience, algoritmo, expiración y scope, y seguir aplicando permisos locales, ownership y revocación.

## 6. Identificadores y credenciales

| Instrumento | Uso correcto | No implica por sí solo |
|---|---|---|
| ORCID | Identificador de investigador y flujo de acceso OAuth. | Afiliación laboral, revisión por pares o titularidad automática de cada trabajo. |
| ISNI | Identificador de identidad pública. | Correspondencia verificada con cualquier persona, organización o depósito mencionado. |
| TAMV ID | Registro de identidad local descrito en la aplicación institucional. | Sustitución de ORCID, ISNI, DOI o identidad gubernamental. |
| DOI | Identificador persistente para un objeto registrado. | Calidad, peer review, autoría exacta, titularidad o licencia de reutilización. |
| ROR | Identificador de organización de investigación. | Existencia de un ID para un borrador o registro no emitido. |
| DID / VC | Modelos de identificadores y credenciales verificables. | Veracidad semántica ni despliegue de un resolver o issuer TAMV. |
| Email | Atributo de contacto/autenticación conforme al servicio. | Llave global para unir cuentas de distintos emisores. |

La aplicación institucional describe registros TAMV ID y ORCID OAuth; un ORCID introducido manualmente se clasifica como declarado, no verificado. El sitio estático incluye un ROR record draft, que debe seguir rotulado como borrador hasta confirmación en ROR.

## 7. Conflicto de atribución DOI

Atribución verificada contra el perfil ORCID del autor (`0009-0008-5050-1539`, declarado titular de los DOI de su listado): el identificador 10.5281/zenodo.19436662 corresponde a «Compendium of Technological Sovereignty: The TAMV MD-X4 Heptafederated Kernel» (informe). La evaluación pública de consistencia conceptual de Isabella corresponde a 10.5281/zenodo.20606360, con versión 10.5281/zenodo.20606361. Las atribuciones anteriores a Atlas y a TAMV Paradigm & RDM Digital Hub no coinciden con el perfil y deben corregirse en las fuentes internas. Estado: **RESUELTO por el perfil ORCID; la verificación externa en Zenodo sigue pendiente**.

## 8. Privacidad, consentimiento y derechos

La documentación destaca minimización de datos, perfiles privados por defecto, consentimiento para publicación, límites de exposición y revisión de la retención. Un hash de dato personal no es automáticamente anónimo si permite correlación o ataques de diccionario. Las cadenas de auditoría no deben bloquear derechos de acceso, rectificación o supresión sin análisis de la jurisdicción y del tratamiento.

**[NO CONSTA EN FUENTES]** una auditoría jurídica integral de todos los sistemas, certificación general de cumplimiento, aprobación ética de todos los estudios o una evaluación de impacto de privacidad completa para cada subproyecto.

## 9. Criptografía y clases de garantía

- SHA-256/SHA-512: hash o digest, no firma.
- Ed25519: firma asimétrica referenciada en contratos MSR/TPVA; confianza condicionada por la gestión de claves y la política que valida la clave.
- RSA/RS256: firma de los JWT de TAMV Pass según su especificación.
- Merkle tree y prueba de inclusión: muestran pertenencia a una raíz concreta, no que la raíz esté anclada fuera del sistema.
- RFC 3161: estándar de protocolo de sellado de tiempo; el contrato MSR enumera el anclaje externo como pendiente.
- ML-KEM: encapsulación de claves; no cifra por sí solo un archivo documental.
- ML-DSA y SLH-DSA: estándares de firma poscuántica. Mencionarlos no demuestra integración de producción en TAMV.
- Hash, firma, atestación, provenance de build, auditoría y certificación son clases de evidencia diferentes.

## 10. Supply chain y gates

docs/security/release-gates.md describe condiciones de liberación; la checklist no prueba que branch protection o required checks estén activos. Un SBOM enumera componentes según la capacidad del generador, no prueba ausencia de vulnerabilidades. Provenance conecta fuente, proceso y artefacto, no demuestra que el código sea benigno. La certificación externa requiere organismo, alcance, criterio y vigencia identificables.

El historial inmediato registró fallos de CI/CodeQL/SBOM/secret scan sin pasos ejecutados/logs disponibles, por lo que la causa quedó indeterminada. No se debe atribuir a código ni a infraestructura sin obtener evidencia operativa.

## 11. Riesgos abiertos

- Migración 0008 y webhook/CLA sin aplicación o aceptación verificadas en el corte referido por los gates.
- Migraciones MSR sin prueba de aplicación en el entorno objetivo.
- Integración OIDC completa y aislamiento multi-tenant pendientes.
- Checkpoints locales sin testigos independientes ni anclaje externo.
- Nombre de archivo .env en un repositorio relacionado LITLE visto en inventario anterior: riesgo de revisión, no prueba de que hubiera secretos reales.
- Correspondencia HCU ↔ siete áreas sin resolver.
- Licencias de repositorio, librerías, fuentes, logos y assets no revisadas universalmente.

Cada riesgo sólo cambia de estado cuando exista evidencia reproducible ligada a commit, ambiente y responsable.

## 12. Modelo de amenazas mínimo

La seguridad de TAMV debe evaluarse contra activos y adversarios concretos, no contra una lista genérica de buenas prácticas. Un modelo inicial:

| Activo | Amenaza principal | Control esperado | Evidencia de que existe |
|---|---|---|---|
| Sesión de usuario | Robo de cookie/token, fijación de sesión | Cookies `HttpOnly`/`Secure`/`SameSite`, rotación, expiración, CSRF | Configuración y prueba de sesión |
| Identidad federada | Suplantación de issuer, replay, audiencia incorrecta | Validar issuer, audience, firma, `exp`, `nonce`/`state`, PKCE | Pruebas negativas de token inválido |
| Tokens ORCID | Fuga de refresh/access token | Cifrado en reposo, clave fuera del repo, revocación | Prueba de cifrado y borrado |
| Recibos MSR | Manipulación de payload o reemplazo de clave | Canonicalización, firma Ed25519, política de claves | Verificación con clave no aceptada |
| Checkpoints | Root local presentado como anclaje externo | Etiquetar “local”, testigo independiente cuando exista | Prueba de inclusión y límite declarado |
| Base de datos | Acceso no autorizado, inyección | Consultas parametrizadas, RLS/tenant, mínimo privilegio | Pruebas de aislamiento |
| Secretos | Commit accidental, logs verbosos | `.gitignore`, escaneo, rotación, secret manager | Resultado de escaneo y política |
| Contribuciones | Código malicioso, licencia incompatible | Revisión, sandbox, licencia, provenance | Registro de revisión |
| Contenido de terceros | Derechos, privacidad, datos personales | Revisión de licencia/consentimiento | Ficha de fuente con licencia |

Un control “esperado” no es un control “implementado”. La tabla obliga a llenar la última columna con evidencia, no con intención.

## 13. Clases de identidad y qué autoriza cada una

| Clase | Qué prueba | Qué no prueba | Dónde se usa |
|---|---|---|---|
| Sesión local (Better Auth) | Control de una cuenta en este runtime | Identidad civil ni afiliación | Núcleo comunitario |
| JWT de servicio (TAMV Pass) | Autorización acotada a audiencia/scopes y corta duración | Permisos globales ni posesión de clave privada | Intercambio entre servicios |
| OAuth ORCID | Autorización del titular ante ORCID para `/authenticate` | Empleo, publicación o titularidad de cada obra | Perfil de investigación |
| Firma Ed25519 de recibo | Integridad y origen respecto de una clave aceptada | Verdad del contenido ni competencia del firmante | MSR/TPVA |
| Credencial verificable (VC) | Afirmación firmada por un issuer | Que el issuer sea confiable o la afirmación correcta | Modelo futuro |
| DOI | Registro persistente de un objeto | Calidad, peer review o licencia | Bibliografía |
| ORCID iD manual | Forma válida de un identificador | Titularidad | Perfil declarado |

La regla es: **cada operación declara qué clase de identidad exige** y valida exactamente esa, sin sustituirla por email, nombre o pertenencia a un repositorio.

## 14. Gestión de claves y ciclo de vida

Las firmas y el cifrado sólo valen lo que valen sus claves. El proyecto debe documentar, por cada clave:

1. **Generación:** algoritmo, entropía y entorno; nunca en el repositorio.
2. **Almacenamiento:** gestor de secretos, cifrado en reposo, separación por entorno.
3. **Distribución:** a quién se entrega la clave pública y por qué canal.
4. **Uso:** qué firma/descifra y con qué política.
5. **Rotación:** frecuencia, convivencia de claves y migración.
6. **Revocación:** cómo se invalida y cómo se detectan usos posteriores.
7. **Destrucción:** borrado seguro al retirar una clave.
8. **Auditoría:** registro de uso sin exponer el material secreto.

La clave `ORCID_TOKEN_ENCRYPTION_KEY` es un ejemplo: su valor no se imprime, no se commitea y se configura por entorno. Si se pierde, los tokens cifrados no se pueden descifrar; si se filtra, deben rotarse y revocarse los vínculos afectados.

## 15. Criterios de cierre del capítulo

- [ ] Cada clase de identidad tiene una tabla de qué prueba y qué no.
- [ ] Las rutas de riesgo declaran la identidad y la política que aplican.
- [ ] Las claves tienen procedimiento de generación, rotación y revocación.
- [ ] Los tokens de terceros se cifran en reposo y se borran al revocar.
- [ ] Existen pruebas negativas de autorización, no sólo caminos felices.
- [ ] Los riesgos abiertos tienen responsable, fecha y condición de cierre.
- [ ] Ninguna etiqueta “verificado” se aplica a un identificador introducido a mano.


---

# 06. Ciencia abierta, identidad de investigación y custodia de evidencia

## 1. Principio de apertura responsable

El ecosistema vincula investigación, registro de producción, preservación, identidad, catálogo y evaluación. El patrón más seguro es separar metadatos públicos, contenido de acceso abierto, contenido restringido, datos personales, consentimientos y registros de auditoría. Publicar un metadato no hace pública la obra ni otorga una licencia de reutilización.

Las fuentes del repositorio incluyen catálogos e integraciones declaradas con OpenAlex, Crossref, DataCite, OpenAIRE Graph, PubMed/NCBI, ROR, ORCID, Zenodo, Figshare y OSF. Cada proveedor conserva su esquema, términos y cobertura. Una respuesta de API puede ser incompleta, estar desactualizada o describir un estado de depósito distinto del que el usuario espera.

## 2. Identidad investigadora

### ORCID
La API pública de ORCID permite iniciar sesión con ORCID, obtener iDs validados, leer registros públicos y buscar en el registro público, bajo sus términos de uso. El sitio institucional describe un flujo OAuth; el registro manual de un ORCID no se debe etiquetar como validado sin intercambio OAuth y evidencia registrada.

Referencia oficial: https://info.orcid.org/what-is-orcid/services/public-api/

### ROR
ROR mantiene identificadores de organizaciones de investigación. Un archivo de registro JSON dentro del sitio es un borrador de metadatos, no un ROR ID emitido. La elegibilidad y resolución se comprueban contra ROR. Referencia: https://ror.org/about/faqs/

### DOI y metadatos de publicación
Un DOI apunta a un objeto registrado, pero hay que comprobar título, tipo de recurso, versión, autoría, fecha, editor, licencia, relaciones y destino. La presencia del identificador no demuestra que el objeto esté revisado por pares o que TAMV tenga derechos sobre el contenido.

## 3. Servicios de descubrimiento y repositorios

| Fuente | Función útil de referencia | Límite para TAMV |
|---|---|---|
| Crossref | Descubrir metadata registrada por miembros y consultar DOI. | Depende de qué metadata haya depositado la fuente; no sustituye revisión del objeto. |
| DataCite | Consultar, filtrar y paginar registros DOI; metadatos públicos accesibles por API. | La API pública descrita sólo devuelve DOIs en estado Findable; API/credenciales de miembro son diferentes. |
| OpenAlex | Descubrimiento de obras, autores, venues e instituciones. | No asumir cobertura perfecta ni equivalencia entre fuentes de identidad. |
| OpenAIRE Graph | Consulta de productos de investigación, datasets, software, proyectos, organizaciones y fuentes de datos. | Servicio de descubrimiento con restricciones y límites de consulta; no es la fuente de autoridad de cada repositorio. |
| PubMed / NCBI E-utilities | Búsqueda y recuperación de registros biomédicos según las APIs de NCBI. | Cobertura temática biomédica, términos y límites propios; no es un índice universal. |
| Zenodo | Depósito de resultados de investigación, datos y software con metadatos e identificadores. | No confirma por sí solo que un artefacto esté vinculado al commit que se está describiendo. |
| Figshare | Plataforma de publicación/hosting de outputs científicos y API de metadata/contenido según acceso. | Rights/licensing y alcance varían por depósito/instancia. |
| OSF | Proyectos, archivos, registros, metadata y flujos de OAuth/API. | Un proyecto o registro no prueba validación de método ni peer review. |
| CERN Open Data | Datos, software y documentación para investigación reproducible en dominios CERN, con registros y licencias según objeto. | Su modelo de datos abiertos inspira preservación, no supone interoperabilidad directa o afiliación de TAMV con CERN. |
| Scopus | Índice de literatura y APIs para recursos bibliográficos bajo planes de acceso. | Las prestaciones dependen de credenciales, suscripción/licencia y límites contractuales. |
| Frontiers | Editorial científica con lineamientos, declaraciones y procesos definidos por tipo de artículo. | Una guía de autores no implica aceptación de manuscrito ni conformidad de un envío TAMV. |
| WEF | Publicaciones, iniciativas y material de gobernanza/industria global. | No es organismo certificador del proyecto ni afiliación institucional automática. |
| Microsoft Learn / developer platforms | Documentación de plataformas, SDK, seguridad y prácticas de desarrollo. | No demuestra que TAMV use o esté afiliado con un producto Microsoft. |
| Google for Developers | Documentación de APIs, SDK, guías y herramientas de desarrollo de Google. | La mención en una enciclopedia no supone integración, partner status o aprobación de Google. |
| AVIXA Xchange | Comunidad/recursos profesionales del sector audiovisual según la plataforma de AVIXA. | Su presencia en el catálogo no equivale a integración técnica con TAMV ni afiliación. |

Referencias oficiales de API y guías se registran en el capítulo 07. La plataforma debe conservar proveedor, endpoint/versión, fecha de recuperación, método de búsqueda, licencia y estado de cada resultado. No debe etiquetar el agregado multifuente como “completo” si no existe un análisis de cobertura y deduplicación.

## 4. Corpus bibliográfico del repositorio

La fuente canónica local para la colección temática es public/research/soberania-digital/search-papers.bib, acompañada por data/governance/digital-sovereignty-bibliography.json. El índice JSON declara:
- 364 registros;
- 352 con DOI y 12 sin DOI;
- 359 con año y 5 sin año;
- 335 con revista/venue y 29 sin ese dato;
- 212 entradas en el periodo 2024–2026;
- cobertura de años registrada de 2014 a 2026.

La taxonomía temática se infiere editorialmente de títulos y un mapa de claves. El índice advierte que no se aportaron abstracts ni textos completos para el corpus local, que no se declara exhaustivo, sistemático, representativo ni completamente revisado por pares, y que un DOI no prueba autoría, calidad, estatus de publicación o licencia. El recuento es metadato del corpus local en el corte, no resultado de una revisión bibliográfica sistemática.

## 5. CEV, TPVA, MSR y BookPI como evidencia complementaria

- **CEV:** sobre canónico y comprobación de forma/integridad; un hash no prueba verdad, autoría ni hora.
- **TPVA:** recibo de artefacto/build y verificador offline; la firma Ed25519 sólo valida con la clave y política aceptadas.
- **MSR:** recibos transaccionales, políticas versionadas, pruebas Merkle y checkpoints locales; no se demuestra anclaje externo, worker de outbox, testigo independiente o consenso distribuido.
- **BookPI:** nombre y concepto para registros de evento/causalidad; la garantía efectiva debe corresponder a su código/almacenamiento concretos.

Los cuatro elementos no son equivalentes. El registro de evidencia debe indicar qué se verificó, por quién, con qué método y qué no fue comprobado.

## 6. FAIR, reproducibilidad y preservación

Los principios FAIR (Findable, Accessible, Interoperable, Reusable) son una referencia para mejorar descubribilidad, accesibilidad, interoperabilidad y reutilización. No equivalen a que todos los datos sean abiertos ni a que todo output tenga permiso de reutilización. El proyecto debe documentar metadatos, licencia, acceso, preservación, versión, dependencias, scripts y restricciones de redistribución.

Para cada publicación técnica se recomienda archivar:
- commit y release concretos;
- copia de los scripts e instrucciones;
- lockfile y dependencias;
- dataset/vector y esquema;
- comandos y ambiente;
- resultados positivos y negativos;
- hash del artefacto y licencia;
- relación exacta entre el registro DOI y el repositorio.

La adopción de este checklist es una recomendación editorial, no una declaración de que ya se aplicó a todo el corpus.

## 7. Estados de un identificador y de una obra

Un identificador no tiene un solo estado. Para evitar confundir “el DOI existe” con “la obra está verificada”, se distinguen:

| Estado | Significado | Cómo se comprueba |
|---|---|---|
| Formato válido | La cadena cumple la sintaxis esperada | Validación local del identificador |
| Registro resoluble | El identificador responde en el registro | Consulta a Crossref/DataCite/ORCID/ROR |
| Metadatos coincidentes | Título, autores, año y tipo coinciden | Cotejo campo por campo con la fuente editorial |
| Objeto accesible | El contenido se puede obtener legalmente | URL/DOI con acceso y licencia |
| Contenido revisado | Se leyó el objeto y se evaluó su método | Revisión documentada |
| Relación con TAMV | El objeto cita o es citado por TAMV | Búsqueda en texto/provenance |

“Registro resoluble” no implica “metadatos coincidentes”; un DOI puede resolver a un objeto distinto del que la cita describe. El conflicto `10.5281/zenodo.19436662` del capítulo 05 es un caso donde la resolución y la asignación interna no coinciden y debe prevalecer la comprobación del registro.

## 8. Protocolo de depósito y preservación

Para que un resultado sea preservable y no sólo publicable:

1. **Elegir el repositorio** adecuado al tipo de objeto (texto, dataset, software, imagen) y a su política de preservación.
2. **Completar metadatos** obligatorios: título, autores con identificadores, afiliación, tipo, fecha, licencia, relaciones y financiación cuando aplique.
3. **Versionar** el depósito y distinguir la versión conceptual de las versiones de archivo.
4. **Fijar licencia** explícita y verificar compatibilidad con las fuentes y dependencias.
5. **Registrar relaciones** (sucede a, es parte de, requiere, es supplemento de) sin inventar vínculos.
6. **Conservar el paquete** local: archivos, manifiesto de hashes, instrucciones y entorno.
7. **Citar el DOI de la versión** usada, no sólo el DOI conceptual.
8. **Documentar límites** y qué no se incluye por derechos, privacidad o tamaño.

Un depósito con DOI no garantiza preservación perpetua: depende de la política del repositorio, su financiación y su plan de continuidad. La enciclopedia debe citar el repositorio y su compromiso declarado, no asumirlo.

## 9. Lista de comprobación para citar una obra

- [ ] El identificador tiene formato válido y resuelve.
- [ ] Título, autores y año coinciden con el registro editorial.
- [ ] Se distingue versión publicada, preprint, dataset y software.
- [ ] Se indica la licencia y si permite la cita textual o sólo el enlace.
- [ ] La afirmación que la cita respalda está delimitada y no generaliza de más.
- [ ] Se registra qué parte del objeto se leyó (resumen, método, resultados).
- [ ] Los conflictos de metadatos se anotan y no se ocultan.
- [ ] La fecha de consulta y el estado de revisión constan en el registro.

## 10. Criterios de cierre del capítulo

- [ ] Los estados de identificador y obra se usan de forma consistente.
- [ ] El corpus declara cobertura, exclusiones y fecha de corte.
- [ ] Los depósitos tienen licencia y relaciones verificadas.
- [ ] Las citas del texto resuelven a fuentes registradas.
- [ ] Las obras no leídas se marcan como metadata-only.
- [ ] La preservación se describe como compromiso del repositorio, no como garantía de TAMV.
- [ ] La auditoría de DOI conserva discrepancias y no las normaliza silenciosamente.


---

# 07. Librerías, bibliotecas, estándares, servicios y plataformas

## 1. Dependencias del repositorio núcleo

El `package.json` vigente declara Node.js 24.x (`engines`) y pnpm 12.16.1 (`packageManager`). Las dependencias directas enumeradas son las siguientes; la existencia en package.json no prueba que cada biblioteca se utilice en producción en todas las rutas.

| Paquete | Versión declarada en el corte | Rol nominal |
|---|---|---|
| next | 16.5.1 | Framework de aplicación web. |
| react / react-dom | 19.3.1 / 19.3.1 | UI y rendering. |
| typescript | 7.0.2 | Tipado estático y tooling. |
| better-auth | ^1.7.28 | Sesiones/autenticación del núcleo. |
| drizzle-orm | ^0.45.4 | ORM y consultas PostgreSQL. |
| pg | ^8.23.1 | Cliente de PostgreSQL. |
| ai | ^7.0.181 | SDK para flujos de modelo y herramientas. |
| @ai-sdk/react | ^4.0.186 | Integración UI para AI SDK. |
| jose | 6.2.18 | Herramientas criptográficas/JOSE/JWT. |
| zod | ^4.6.7 | Validación de esquemas de datos. |
| @base-ui/react | ^1.9.0 | Primitivas de interfaz. |
| @shadcn/react | ^0.3.1 | Componentes declarados en el stack visual. |
| class-variance-authority | ^0.7.1 | Variantes tipadas de componentes. |
| clsx | ^2.1.1 | Composición de clases CSS. |
| tailwind-merge | ^3.7.1 | Resolución de clases Tailwind. |
| tw-animate-css | ^1.4.0 | Utilidades de animación CSS. |
| @vercel/analytics | 2.0.1 | Analítica web. |
| @vercel/speed-insights | ^2.1.0 | Métricas de rendimiento declaradas. |
| @tailwindcss/postcss | ^4.3.5 | Integración de Tailwind con PostCSS. |
| tailwindcss | ^4.3.5 | Utilidades CSS. |
| postcss | ^8.5 | Transformación CSS. |
| shadcn | ^4.23.1 | Tooling de componentes. |
| @types/node | ^26 | Tipos de Node.js. |
| @types/pg | ^8.23.1 | Tipos del cliente pg. |
| @types/react / @types/react-dom | ^19 / ^19 | Tipos React. |
| h264-mp4-encoder | ^1.0.12 | Codificación de video según dependencia declarada. |

La tabla se deriva de package.json y debe cotejarse con el lockfile, imports y grafo de dependencia antes de llamarse inventario de uso real. Las dependencias de workspaces y subrepositorios tienen sus propios manifiestos y no se mezclan en esta tabla.

## 2. Estándares y protocolos citados

| Estándar | Qué define | Uso correcto en TAMV |
|---|---|---|
| RFC 8785 — JSON Canonicalization Scheme | Canonicalización JSON interoperable para hash/firma. | MSR declara un subconjunto propio; no afirmar conformidad formal de esa implementación sin pruebas de conformidad. https://www.rfc-editor.org/info/rfc8785/ |
| RFC 9457 — Problem Details for HTTP APIs | Formato de errores HTTP estructurados. | Referencia para respuestas de error; citar el RFC no acredita conformidad automática. https://www.rfc-editor.org/info/rfc9457/ |
| RFC 3161 — Time-Stamp Protocol | Protocolo para autoridad de sellado de tiempo. | El anclaje externo se menciona como capacidad futura en MSR; no constaba como servicio operativo. https://www.rfc-editor.org/info/rfc3161/ |
| W3C DID Core | Modelo de identificadores descentralizados. | Referencia de identidad; no demuestra resolver/DID operativo de TAMV. https://www.w3.org/TR/did/ |
| W3C Verifiable Credentials Data Model 2.0 | Modelo de credenciales verificables. | Referencia de estructura/semántica; no equivale a issuer/verifier desplegado. https://www.w3.org/TR/vc-data-model/ |
| NIST FIPS 203 — ML-KEM | Encapsulación poscuántica de claves. | No es un algoritmo de firma ni un cifrador de archivos por sí solo. https://csrc.nist.gov/pubs/fips/203/final |
| NIST FIPS 204 — ML-DSA | Firma digital poscuántica. | La mención o roadmap no demuestra implementación en producción. https://csrc.nist.gov/pubs/fips/204/final |
| NIST FIPS 205 — SLH-DSA | Firma digital hash-based poscuántica. | No declarar uso operativo sin implementación, pruebas y gestión de claves. https://csrc.nist.gov/pubs/fips/205/final |
| NIST AI RMF | Marco voluntario de gestión del riesgo de IA. | Usar como estructura de gobernanza/evaluación; citarlo no certifica conformidad. https://www.nist.gov/itl/ai-risk-management-framework |
| NIST AI RMF Generative AI Profile | Consideraciones de riesgo específicas de IA generativa. | Referencia de proceso para evaluación y controles; no prueba validación de Isabella. https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence |
| FAIR Guiding Principles | Descubribilidad, accesibilidad, interoperabilidad y reutilización de datos. | Referencia de gestión de datos científicos; no licencia ni obligación de abrir todos los datos. https://doi.org/10.1038/sdata.2016.18 |
| OpenAPI 3.1 | Descripción de interfaces HTTP/API. | Hay contrato OpenAPI público en el repo; su validez y sincronía con rutas deben comprobarse. |
| JSON Schema | Validación de documentos estructurados. | Hay esquemas de procedencia/recibo; la presencia requiere validación de implementación. |
| OAuth 2.0 / OIDC / PKCE | Autorización e identidad federada. | Mantener dominios separados y validar issuer, audience, state/nonce/PKCE, claves, scopes y revocación. |
| Ed25519 | Firma asimétrica. | Su validez requiere clave confiable, verificación de firma, política y rotación. |
| SHA-256 / SHA-512 | Funciones hash. | Integridad/digest, no prueba de verdad, autoría o anclaje. |
| Merkle trees | Resúmenes y pruebas de inclusión sobre una raíz. | Prueban inclusión respecto de una raíz conocida; la confianza en la raíz es cuestión separada. |

## 3. APIs y plataformas de ciencia abierta

Las plataformas se catalogan por función; ninguna se presenta como alianza, acreditación o integración operativa de TAMV salvo evidencia separada.

| Plataforma / organismo | Función externa útil | Fuente oficial |
|---|---|---|
| CERN Open Data | Datos, documentación y software de investigación publicados para reutilización bajo condiciones del objeto. | https://opendata.cern.ch/ y https://opendata.cern/docs/about |
| DataCite | API REST de metadata DOI, filtros, paginación y provenance de metadata. La API pública descrita devuelve DOIs Findable, no drafts. | https://support.datacite.org/docs/rest-api |
| Zenodo | Depósito de artefactos y API de registros/metadata. | https://developers.zenodo.org/ |
| Figshare | API de contenido y metadatos según instancia/permisos. | https://docs.figshare.com/v2/ |
| ORCID | API pública para OAuth/inicio de sesión, ORCID iDs validados, registros y búsqueda. | https://info.orcid.org/what-is-orcid/services/public-api/ |
| OpenAlex | API de descubrimiento de obras, autores, venues e instituciones. | https://help.openalex.org/api/ |
| Crossref | REST API para consultar metadata depositada por miembros. | https://www.crossref.org/documentation/retrieve-metadata/rest-api/ |
| OpenAIRE Graph | API de descubrimiento de productos, datasets, software, proyectos, organizaciones y fuentes. | https://graph.openaire.eu/docs/ |
| OSF | API para proyectos, archivos, registros y metadata. | https://developer.osf.io/ |
| NCBI / PubMed E-utilities | Búsqueda y recuperación programática de información NCBI. | https://www.ncbi.nlm.nih.gov/home/develop/api/ |
| Scopus | APIs bibliográficas y analíticas con acceso dependiente de credenciales/licencia. | https://dev.elsevier.com/sc_apis.html |
| Frontiers | Guías de autores, requisitos editoriales y declaraciones por tipo de artículo. | https://www.frontiersin.org/guidelines/author-guidelines |
| ROR | Identificadores de organizaciones de investigación y resolución de metadata institucional. | https://ror.org/about/faqs/ |
| Microsoft Learn / Developer platforms | Documentación oficial de desarrollo, SDK, APIs y servicios Microsoft. | https://learn.microsoft.com/ |
| Google for Developers | Documentación oficial de APIs, SDK y herramientas de desarrollo Google. | https://developers.google.com/ |
| AVIXA Xchange | Comunidad y recursos profesionales del ámbito audiovisual. | https://www.avixa.org/ |
| World Economic Forum | Publicaciones, análisis e iniciativas de gobernanza e industria. | https://www.weforum.org/ |

La descripción anterior es un catálogo de posibles referencias. La adaptación nativa a TAMV requiere, por cada servicio, caso de uso, contrato API, licencia, rate limits, autorización, procedencia, plan de fallos y prueba de integración. La integración con AVIXA Xchange, WEF, Microsoft Devs o Google Devs **[NO CONSTA EN FUENTES]** en el corte.

## 4. Reglas de selección de tecnología

1. Preferir estándares abiertos versionados cuando sirvan al contrato concreto y existan implementaciones mantenidas.
2. Documentar versión exacta, lockfile, licencia y uso real de cada biblioteca.
3. Diferenciar herramientas de creación, dependencia runtime, proveedor remoto y plataforma de publicación.
4. Mantener pruebas positivas y negativas, así como fallback seguro cuando la fuente externa esté caída.
5. No declarar conformidad normativa sólo porque el nombre de la norma esté en un README o arquitectura.
6. Revisar periódicamente APIs, licencias, términos, rate limits y estados deprecados, siempre fijando fecha de consulta.

## 5. Licencias y compatibilidad

La presencia de una biblioteca no resuelve su licencia. Antes de incorporar una dependencia o un contenido de terceros se comprueba:

| Pregunta | Por qué importa | Dónde se registra |
|---|---|---|
| ¿Cuál es la licencia declarada? | Determina si se puede usar, modificar y distribuir | Manifiesto del paquete o archivo `LICENSE` |
| ¿Es compatible con el uso previsto? | Una licencia copyleft puede exigir publicar derivados | Nota de revisión legal/editorial |
| ¿Cubre todos los archivos? | Assets, fuentes e imágenes pueden tener licencia distinta | Inventario por artefacto |
| ¿Requiere atribución? | Obliga a conservar avisos y créditos | Plantilla de atribución |
| ¿Permite uso comercial? | Afecta a membresías y servicios pagos | Ficha de licencia |
| ¿Incluye patentes? | Algunas licencias no conceden derechos de patente | Revisión específica |
| ¿Es la versión correcta? | Cambios de licencia entre versiones | Versión fijada en lockfile |

Ninguna tabla de licencias reemplaza una revisión jurídica cuando el uso es comercial o cuando hay datos personales. La enciclopedia puede declarar la licencia conocida y marcar “no consta” cuando falta.

## 6. Evaluación de una dependencia antes de adoptarla

1. **Necesidad:** qué problema resuelve y si una alternativa mantenida ya está en el stack.
2. **Mantenimiento:** actividad, issues abiertos, política de versiones y respondedores.
3. **Seguridad:** historial de vulnerabilidades, auditoría y superficie de ataque.
4. **Licencia:** compatibilidad con el proyecto y con el uso comercial.
5. **Tamaño y rendimiento:** impacto en bundle, runtime y despliegue.
6. **Transitivas:** cuántas dependencias añade y si introduce duplicados.
7. **Salida:** facilidad para reemplazarla y formatos de exportación.
8. **Evidencia:** versión fijada, lockfile y prueba de que se usa realmente.

La tabla del apartado 1 lista dependencias declaradas; no todas se usan en cada ruta. Un inventario de uso real requiere análisis de imports y build, no sólo `package.json`.

## 7. Criterios de cierre del capítulo

- [ ] Cada dependencia directa tiene versión fijada y rol declarado.
- [ ] Las licencias se registran por artefacto, no sólo por repositorio.
- [ ] Los estándares citados se distinguen de las implementaciones conformes.
- [ ] Las plataformas externas se presentan como referencia, no como alianza.
- [ ] Las APIs tienen fecha de consulta, versión y límites.
- [ ] La selección de tecnología documenta necesidad, alternativas y salida.
- [ ] Ninguna conformidad normativa se declara sin prueba específica.


---

# 08. Registro bibliográfico y referencias académicas

## 1. Fuente bibliográfica canónica local

El repositorio mantiene una colección BibTeX en public/research/soberania-digital/search-papers.bib y un índice normalizado en data/governance/digital-sovereignty-bibliography.json. Deben tratarse como dos representaciones relacionadas: el BibTeX contiene las referencias; el JSON agrega un esquema, estadísticas y una clasificación temática editorial.

### Cobertura declarada por el índice
- Total de registros: 364.
- Con DOI: 352.
- Sin DOI: 12.
- Con año: 359.
- Sin año: 5.
- Con revista/venue: 335.
- Sin ese dato: 29.
- En el intervalo 2024–2026: 212.
- Años cubiertos según el resumen: 2014–2026.

### Limitaciones explícitas
El índice declara que las etiquetas temáticas son inferencias editoriales basadas en títulos y mapa de claves; no son keywords de los autores ni clasificación de revisión por pares. También declara que los abstracts y textos completos no fueron suministrados para esa generación, que el corpus no se considera exhaustivo/sistemático/representativo ni completamente revisado por pares, y que un DOI no prueba autoría, estado, calidad o licencia. Los datos inciertos e incompletos deben conservar sus flags; no corregirlos en silencio.

No se duplican aquí las 364 entradas. El archivo BibTeX y el JSON asociado son la lista completa del corte y están enlazados desde el registro de fuentes. Si se genera un export público adicional, debe derivarse de una única fuente de verdad y validarse por una prueba de sincronización.

## 2. Referencias seleccionadas para la arquitectura de evidencia y ciencia abierta

Estas referencias se seleccionan por relación temática; la cita no significa que la implementación TAMV sea conforme al artículo o al estándar.

1. Wilkinson, M. D. et al. (2016). “The FAIR Guiding Principles for scientific data management and stewardship”. Scientific Data, 3, 160018. https://doi.org/10.1038/sdata.2016.18  
   Relevancia: gestión de metadatos, encontrabilidad, acceso, interoperabilidad y reutilización. No exige que todos los datos sean abiertos ni sustituye licencia, consentimiento y política de acceso.

2. Augusto, A. et al. (2024). “SoK: Security and Privacy of Blockchain Interoperability”. 2024 IEEE Symposium on Security and Privacy, pp. 3840–3865. https://doi.org/10.1109/SP54263.2024.00255  
   Relevancia: analizar intermediarios, light clients, pruebas, privacidad, vulnerabilidades y límites de seguridad en interoperabilidad. Una topología federada no elimina los límites de confianza.

3. Goes, C. (2020). “The Interblockchain Communication Protocol: An Overview”. arXiv. https://doi.org/10.48550/arXiv.2006.15918  
   Relevancia: mensajes entre ledgers autenticados mediante light clients y estado/proofs. Es una referencia de protocolo, no evidencia de que TAMV implemente IBC.

4. Xie, T. et al. (2022). “zkBridge: Trustless Cross-chain Bridges Made Practical”. Proceedings of ACM CCS. https://doi.org/10.1145/3548606.3560652  
   Relevancia: verificación de pruebas para interoperabilidad; costes, disponibilidad y complejidad siguen siendo parámetros de diseño.

5. Torres-Arias, S. et al. (2019). “in-toto: Providing farm-to-table guarantees for bits and bytes”. USENIX Security Symposium, pp. 1393–1410. https://www.usenix.org/conference/usenixsecurity19/presentation/torres-arias  
   Relevancia: modelar cadena de suministro y provenance entre etapas. No demuestra que el build resultante sea seguro.

6. Newman, Z., Meyers, J. y Torres-Arias, S. (2022). “Sigstore: Software Signing for Everybody”. ACM CCS. https://doi.org/10.1145/3548606.3560596  
   Relevancia: firma y verificación de artefactos y evidencia pública de identidad. Firma válida e identidad del emisor no equivalen a verdad del contenido.

7. Zahan, N. et al. (2022). “OpenSSF Scorecard: On the Path Toward Ecosystem-Wide Automated Security Metrics”. IEEE Security & Privacy. https://doi.org/10.1109/MSEC.2023.3279773  
   Relevancia: métricas automatizadas de prácticas de seguridad como señal de triage, no certificación de ausencia de vulnerabilidades.

8. Bowe, S. et al. (2020). “ZEXE: Enabling Decentralized Private Computation”. 2020 IEEE Symposium on Security and Privacy, pp. 947–964. https://doi.org/10.1109/SP40000.2020.00050  
   Relevancia: computación privada y pruebas; no es evidencia de que TAMV despliegue ZK o ZEXE.

9. Ouadrassi, N. L. et al. (2026). “Toward Quantum-Safe Permissioned Blockchains: Evaluating Hybrid ML-DSA-65/ECDSA Signatures on Hyperledger Fabric”. IEEE Access, pp. 146672–146703. https://doi.org/10.1109/ACCESS.2026.3735938  
   Relevancia: ejemplo de evaluación híbrida poscuántica en un entorno controlado. No implica que cada capa de la arquitectura evaluada sea poscuántica ni que TAMV implemente ML-DSA.

10. NIST. (2024). FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard. https://csrc.nist.gov/pubs/fips/203/final  
    11. NIST. (2024). FIPS 204: Module-Lattice-Based Digital Signature Standard. https://csrc.nist.gov/pubs/fips/204/final  
    12. NIST. (2024). FIPS 205: Stateless Hash-Based Digital Signature Standard. https://csrc.nist.gov/pubs/fips/205/final  
    Relevancia: distinguir encapsulación de claves (ML-KEM) de algoritmos de firma (ML-DSA y SLH-DSA). No inferir adopción de producción por una mención.

13. W3C. (2022). Decentralized Identifiers (DIDs) v1.0. W3C Recommendation. https://www.w3.org/TR/did/  
    14. W3C. (2025). Verifiable Credentials Data Model v2.0. W3C Recommendation. https://www.w3.org/TR/vc-data-model/  
    Relevancia: modelos de identificadores y credenciales. Un estándar no crea por sí mismo un issuer, wallet, resolver o registro confiable.

15. IETF. (2020). RFC 8785: JSON Canonicalization Scheme (JCS). https://www.rfc-editor.org/info/rfc8785/  
    16. IETF. (2023). RFC 9457: Problem Details for HTTP APIs. https://www.rfc-editor.org/info/rfc9457/  
    17. IETF. (2001). RFC 3161: Internet X.509 Public Key Infrastructure Time-Stamp Protocol (TSP). https://www.rfc-editor.org/info/rfc3161/  
    Relevancia: canonicalización de JSON, formato de errores y sellado de tiempo. La referencia RFC en una especificación no demuestra conformidad ni servicio externo activo.

18. NIST. (2023). Artificial Intelligence Risk Management Framework (AI RMF 1.0). https://www.nist.gov/itl/ai-risk-management-framework  
    19. NIST. (2024). Artificial Intelligence Risk Management Framework: Generative Artificial Intelligence Profile, NIST AI 600-1. https://doi.org/10.6028/NIST.AI.600-1  
    Relevancia: estructurar identificación y tratamiento de riesgos de IA. No certifica que Isabella o las rutas de agentes satisfagan todos los controles.

## 3. Política bibliográfica

- Registrar nombre de autor conforme al original, título exacto, año, tipo, revista/editorial/actas, DOI/URL, versión/estado, licencia y fecha de consulta.
- Comprobar DOI en la agencia correspondiente (por ejemplo, Crossref o DataCite), no sólo por formato.
- Separar artículos revisados por pares, preprints, documentación técnica, normas, posts de producto y material institucional.
- No sumar métricas de fuentes diferentes sin metodología; número de citas no es calidad o verdad.
- No inferir licencias de artículo o dataset por encontrarse en acceso abierto.
- No marcar el corpus como revisión sistemática: no constan un protocolo registrado, criterios exhaustivos de inclusión/exclusión, deduplicación completa con revisión manual y doble cribado independiente.

## 4. Referencias cuyo uso precisa cautela

- DOI 10.5281/zenodo.19436662: atribución incompatible entre documentos internos; estado EN CONFLICTO.
- Zenodo, Figshare, OSF y otros identificadores se deben vincular a la versión exacta del objeto. No usar una referencia global como prueba de otra obra.
- La literatura obtenida de búsquedas Undermind se maneja como descubrimiento bibliográfico complementario; los resúmenes no leídos en texto completo no deben citarse como si se hubiera revisado el artículo completo.

## 5. Método de auditoría de una referencia

Auditar una referencia no es comprobar que “el DOI abre”. El procedimiento mínimo:

1. **Capturar** la cita tal como aparece en el texto, sin corregirla de memoria.
2. **Normalizar** sólo espacios y formato; conservar el título literal para detectar discrepancias.
3. **Resolver** el identificador en la agencia correspondiente (Crossref, DataCite, ORCID, ROR) y guardar la respuesta.
4. **Comparar** título, autores, año, tipo, venue y versión campo por campo.
5. **Clasificar** como `coincide`, `difiere`, `no resuelve`, `ambiguo` o `no comprobado`.
6. **Registrar** la decisión y el efecto sobre la afirmación que la cita respalda.
7. **Corregir** el texto y el registro, conservando la versión anterior cuando el cambio sea sustantivo.

La auditoría de 50 cadenas documentada en el registro de evidencia encontró coincidencias, alertas de diferencia DOI/título y cadenas sin coincidencia. Esos resultados deben conservarse como tales: una alerta no se convierte en “verificada” por repetición de la búsqueda.

## 6. Duplicados, versiones y relaciones

Un mismo trabajo puede aparecer como preprint, versión de congreso, artículo de revista, dataset y software. No son duplicados automáticos ni entradas independientes sin relación. El registro debe modelar:

- `sameWorkAs`: misma obra intelectual en otra forma.
- `preprintOf`: versión previa a revisión.
- `versionOf`: versión posterior o corregida.
- `datasetFor`: datos asociados a una publicación.
- `softwareFor`: código asociado a un resultado.
- `erratumOf`: corrección editorial.
- `retractedBy`: retractación.

Deduplicar por título normalizado sin comparar autores y año produce falsos positivos. Fusionar dos obras distintas por DOI compartido produce falsos negativos. La regla es conservar ambas entradas y registrar la relación, no borrar una.

## 7. Referencias de la expansión multiuniverso

Las siguientes obras fundamentan el capítulo 16 y se incorporan al registro de fuentes como referencias externas. Su inclusión no implica que TAMV las implemente ni que hayan revisado el proyecto.

20. Carroll, S. R., Herczog, E., Hudson, M., Russell, K., & Stall, S. (2021). Operationalizing the CARE and FAIR Principles for Indigenous data futures. *Scientific Data, 8*, 108. https://doi.org/10.1038/s41597-021-00892-0 — Complementa FAIR con autoridad comunitaria, beneficio colectivo y responsabilidad.
21. Soiland-Reyes, S. et al. (2021). Packaging research artefacts with RO-Crate. *Data Science, 4*(2), 97–138. https://doi.org/10.3233/DS-210053 — Modelo de paquete de investigación con metadatos y relaciones; no garantiza reproducibilidad por sí solo.
22. Lin, D. et al. (2020). The TRUST Principles for digital repositories. *Scientific Data, 7*, 144. https://doi.org/10.1038/s41597-020-0486-7 — Transparencia, responsabilidad, enfoque de usuario, sostenibilidad y tecnología para repositorios.
23. Collins, A. J., Koehler, M., & Lynch, C. J. (2024). Methods That Support the Validation of Agent-Based Models: An Overview and Discussion. *Journal of Artificial Societies and Social Simulation, 27*(1), 11. https://doi.org/10.18564/jasss.5258 — Métodos de validación; ningún método único prueba un modelo para todo uso.
24. Page, M. J. et al. (2021). The PRISMA 2020 statement: an updated guideline for reporting systematic reviews. *BMJ, 372*, n71. https://doi.org/10.1136/bmj.n71 — Guía de reporte de revisiones sistemáticas; su cita no convierte el corpus local en una revisión sistemática.

Estas referencias se registran con `status: reference_only` y `role` específico. No se presentan como aval de TAMV.

El capítulo 16 incluye una bibliografía semilla complementaria para el grafo de conocimiento, la estructura afirmación-evidencia, la cita de software y la sostenibilidad de infraestructuras abiertas. Estas referencias seleccionadas no se suman automáticamente a los 364 registros normalizados del corpus temático de soberanía digital; deben incorporarse mediante el flujo de normalización y reconciliación de BibTeX si se decide ampliar ese corpus. La cantidad de 364 sigue siendo el recuento del índice temático, no el número total de referencias citadas en todos los capítulos.

## 8. Criterios de cierre del capítulo

- [ ] Cada referencia citada tiene ID, fuente y estado de comprobación.
- [ ] Las discrepancias DOI/título se conservan y no se normalizan en silencio.
- [ ] Las versiones y relaciones entre obras están modeladas.
- [ ] Las referencias nuevas del capítulo 16 están en el registro de fuentes.
- [ ] El corpus de 364 entradas sigue siendo la fuente canónica y no se duplica a mano.
- [ ] Ninguna cita se presenta como revisión por pares del proyecto.
- [ ] La fecha de consulta y la licencia conocida constan por referencia.


---

# 09. Matriz de trazabilidad de afirmaciones y evidencias

## 1. Cómo interpretar la matriz

Cada fila identifica una afirmación delimitada, no una garantía universal. La fuente primaria enlazada es el lugar donde el dato aparece. “Código observado” significa que se localizó código relacionado en el corte, no que se haya ejecutado. “Verificado” se reserva para pruebas reproducidas con SHA, entorno y resultado. Los estados históricos no se promocionan automáticamente al corte nuevo.

Los IDs corresponden al registro claims-register.json, que contiene las mismas filas en formato machine-readable.

## 2. Matriz principal

| ID | Afirmación delimitada | Fuente primaria | Evidencia/estado | Límites o acción pendiente |
|---|---|---|---|---|
| C-001 | El portado usa siete áreas de referencia: identidad; conocimiento; gobernanza; IA; academia; economía/participación; territorio/comunidad. | docs/architecture/federation-reconciliation.md; components/tamv-institutional-site.tsx | Declarado/especificado | Mapa canónico del portado, no prueba de siete redes independientes. |
| C-002 | El informe de reconciliación transcribe seis mapas históricos incompatibles. | docs/architecture/federation-reconciliation.md | Declarado por el informe | Los originales de Drive no se releen en este corte. |
| C-003 | El HCU histórico documenta seis dominios, 26 átomos y ocho hiperaristas en la semilla. | docs/architecture/hcu-reconciliation.md; data/seed/hcu-graph.json | Datos observados, sin ejecución integral reproducida | Los valores X/Y/Z son hipótesis; semilla no aplicada según nota de origen. |
| C-004 | No hay correspondencia aprobada entre siete áreas y seis dominios HCU históricos. | federation-reconciliation.md; hcu-reconciliation.md | Pendiente explícito | No inventar equivalencia; requiere decisión versionada y pruebas. |
| C-005 | El contrato de federación enumera ocho repositorios separados. | docs/architecture/ecosystem-federation-v1.md | Especificado | La federación entre runtimes no está verificada de forma general. |
| C-006 | Un catálogo público o adaptador de metadatos no prueba salud de un runtime remoto. | ecosystem-federation-v1.md; contrato OpenAPI | Especificado/código descrito | Requiere test HTTP y entorno por runtime. |
| C-007 | Better Auth/PostgreSQL y Auth0/OIDC/Supabase son dominios de identidad diferentes. | docs/architecture/federation-contract.md | Especificado | SSO federado completo [NO CONSTA EN FUENTES]. |
| C-008 | El bridge de búsqueda institucional queda deshabilitado si no se configura el destino. | docs/architecture/institutional-research-federation-v1.md | Especificado/código descrito | Requiere preview y smoke test con URL exacta. |
| C-009 | LATAMV v2 documenta un evaluador local determinista y DEFAULT=DENY. | docs/governance/latamv-v2-specification.md | Especificado | No acredita quorum distribuido, firmas de aprobaciones o stakeholders autenticados. |
| C-010 | CROWN no está demostrado como guardrail obligatorio en todas las rutas. | docs/governance/evolution-program.md; roadmap de stack | Pendiente/limitado | Verificar invocación y tests por ruta de riesgo. |
| C-011 | TAMV Pass se documenta como fase inicial desactivada por defecto. | docs/security/TAMV-PASS-ARCHITECTURE.md | Especificado/primera fase descrita | No es SSO universal. |
| C-012 | El runtime ML nativo descrito es tabular y no generador conversacional. | docs/architecture/isabella-native-ml-runtime.md | Especificado/código relacionado | Revisar consentimiento, aislamiento y aprobación. |
| C-013 | Terminus V6 es repositorio separado, declarado draft/engine-generated hasta revisión humana. | README de ISABELLA-VERSION-TERMINUS-V6 | Declarado por el propio proyecto | No prueba integración con el núcleo ni despliegue. |
| C-014 | MSR v2 tiene componentes de recibos, políticas, firmas y Merkle descritos en código/docs. | docs/architecture/msr-v2.md; msr-v2-transactional-api.md | Implementación parcial documentada | CI completo e integración PostgreSQL no reproducidos para el corte. |
| C-015 | PREPARED en un checkpoint MSR indica persistencia local, no anclaje externo o consenso. | docs/architecture/msr-v2-transactional-api.md | Especificado explícitamente | Testigos, timestamping externo, firma del checkpoint y consenso no constan como operativos. |
| C-016 | La canonicalización MSR declara ser subconjunto de RFC 8785. | msr-v2-transactional-api.md; lib/msr/v2/canonical.ts | Código observado/límite declarado | No afirmar conformidad formal sin suite de conformidad. |
| C-017 | CEV se centra en forma e integridad de payload, no autoría, verdad o tiempo. | docs/architecture/evidence-receipt-v1.md | Especificado | Aclarar las inconsistencias internas sobre fases y persistencia. |
| C-018 | TPVA especifica un verificador offline de recibos y no emite credenciales productivas por sí solo. | docs/specs/tpva-receipt-v1.md; tests y vectores asociados | Especificado/prueba documentada | El resultado de tests debe ligarse a SHA y ejecución real. |
| C-019 | Los archivos de migración versionados cubren 0001–0017 sin secuencias duplicadas; 0017 crea el corpus privado de la enciclopedia. | migrations/; docs/database/migrations.md | Inventario estático | No demuestra que 0017 esté aplicado en staging/producción ni que las restricciones hayan sido probadas contra la DB real. |
| C-020 | El corpus local contiene 364 entradas según el índice JSON. | search-papers.bib; digital-sovereignty-bibliography.json | Metadatos del corpus | No es revisión sistemática ni validación completa de referencias. |
| C-021 | Los temas del índice son inferencias editoriales basadas en títulos y mapa de claves. | data/governance/digital-sovereignty-bibliography.json | Declarado por el manifiesto | No son keywords de autor ni lectura completa. |
| C-022 | DOI 10.5281/zenodo.19436662 tiene atribuciones incompatibles en fuentes internas. | app/utamv/page.tsx y reconciliaciones documentales | En conflicto | Verificar metadata, título, versión, autoría y relación exacta. |
| C-023 | El sitio estático contiene un registro ROR en borrador, no una emisión confirmada. | WEBINSTITUCIONAL-TAMVONLINE/web/ror-record-draft.json; README del sitio | Declarado por la fuente | Comprobar el registro directamente en ROR. |
| C-024 | CITATION.cff declara al autor Edwin Oswaldo Castillo Trejo y ORCID 0009-0008-5050-1539. | CITATION.cff | Metadato interno | No acredita afiliación legal o titularidad de todo activo. |
| C-025 | Las licencias varían por repositorio y activo. | LICENSE, LICENSE-DOCS, LICENSES.md, inventario legal | Documentado | Revisión archivo por archivo antes de reutilización/fusión. |
| C-026 | La presencia de scripts y workflows no demuestra que se hayan ejecutado. | package.json; .github/workflows; release gates | Configuración observada | Adjuntar resultados reales con SHA/logs. |
| C-027 | En el historial de trabajo, CI/CodeQL/SBOM/secret scan fallaron sin pasos/logs accesibles. | evolution-program.md y estado del PR de ese corte | Evidencia operativa histórica | Reconsultar para decisión actual; causa indeterminada. |
| C-028 | No se halló proyecto Vercel enlazado al repositorio núcleo en el equipo consultado. | Contexto Vercel y consulta de preview del corte previo | Observación de conector | No inventar URL ni reutilizar despliegue de Isabella. |
| C-029 | No consta auditoría externa integral del ecosistema. | release gates, auditorías y límites de metodología | [NO CONSTA EN FUENTES] | Se requiere evaluación independiente de alcance definido. |
| C-030 | No consta integración automática de la enciclopedia con LITLE. | Contratos de ecosistema y registro de fuentes | [NO CONSTA EN FUENTES] | Definir API, derechos, versionado, provenance y tests de sync. |

## 3. Acciones de cierre

| Prioridad | Acción | Evidencia de cierre requerida |
|---|---|---|
| P0 | Reproducir CI, typecheck, tests y build en SHA candidato. | Run IDs, SHA, entorno, logs y resultados. |
| P0 | Resolver la atribución DOI en conflicto. | Metadata del registrador y decisión editorial. |
| P0 | Revisar licencias de los activos que se publicarán. | Inventario, licencia, titular/procedencia y aprobación. |
| P1 | Resolver mapa institucional y relación HCU. | ADR, esquema versionado, revisión y tests. |
| P1 | Probar bridge y endpoints federados en preview. | URL, commit, requests/responses sanitizados y resultados. |
| P1 | Verificar migraciones 0008, 0013 y 0015 en entorno desechable/staging. | Preflight, plan, aplicación, esquema, backup/rollback. |
| P1 | Definir contrato de sincronización LITLE-enciclopedia. | Contrato, licencia, versiones y pruebas de consumidor. |
| P2 | Revisar bibliografía DOI a DOI y deduplicar con reglas explícitas. | Informe de metadata, decisión por registro y corpus versionado. |
| P2 | Comparar historia de repositorios Atlas similares. | Diferencia de contenido, ownership, licencia y decisión. |
| P2 | Validar enlaces y JSON de todos los capítulos. | Resultado reproducible asociado al commit. |

Cada nueva afirmación debe incluir ID, fuente exacta, fecha/commit, tipo de fuente, nivel de madurez, alcance, limitación, prueba asociada, responsable y siguiente revisión. No usar porcentajes sin denominador reproducible.

## 4. Afirmaciones incorporadas en la edición 0.5.0

La ampliación documental añade afirmaciones nuevas al registro machine-readable. Su estado refleja lo que se puede sostener en este corte, no una promoción.

| ID | Afirmación delimitada | Fuente primaria | Evidencia/estado | Límites o acción pendiente |
|---|---|---|---|---|
| C-038 | La edición 0.5.0 incorpora el capítulo 16 como propuesta de arquitectura multiuniverso, no como despliegue validado. | anexo 20.13 de docs/encyclopedia/20-anexos-no-canonicos-y-referencias.md (origen 16-arquitectura-multiuniverso.md); README de la enciclopedia | Declarado/propuesta | Requiere implementación, pruebas, despliegue y revisión externa por capa. |
| C-039 | El discovery de ORCID no anuncia PKCE; se envía como defensa y el `state_hash` local queda ligado al verificador. | docs/architecture/orcid-oauth-config.md | Especificado/código relacionado | ORCID podría ignorar PKCE; no se declara conformidad del emisor. |
| C-040 | Completar OAuth de ORCID no cambia `researcherProfiles.verificationStatus`; la acreditación es específica de la conexión. | docs/architecture/orcid-oauth-config.md; migrations/0016_orcid_oauth.sql | Especificado | No acredita empleo, afiliación ni titularidad de cada obra. |
| C-041 | `0016_orcid_oauth.sql` existe en el árbol de trabajo pero no se aplicó en este entorno por falta de `DATABASE_URL`. | migrations/0016_orcid_oauth.sql; docs/production/live-gates-runbook.md | Estático/bloqueado | Requiere preflight, backup, aplicación en staging y verificación de esquema. |
| C-042 | GitHub Actions se mantiene bloqueado por facturación; los runs se crean sin pasos ejecutados. | docs/production/live-gates-runbook.md; observación del historial de CI | Evidencia operativa del corte | Reconsultar el estado de facturación y conservar run IDs cuando se desbloquee. |
| C-043 | El capítulo 16 se apoya en CARE, RO-Crate, TRUST, validación de modelos basados en agentes y PRISMA; ninguna de esas fuentes avala a TAMV. | anexo 20.13 de docs/encyclopedia/20-anexos-no-canonicos-y-referencias.md (origen 16-arquitectura-multiuniverso.md); R-037 a R-041 | Referencia externa | Son marcos metodológicos; no certifican implementación ni calidad del proyecto. |

Estas filas no alteran las afirmaciones anteriores ni el marcador de readiness. La expansión documental no convierte un `declared` en `verified`.

## 5. Regla de no inflación del marcador

El porcentaje de readiness se calcula con el rubric existente y no con el volumen de documentación. Añadir capítulos, tablas o referencias:

- no crea CI pagado;
- no provisiona base de datos de producción;
- no acredita staging;
- no demuestra backup ni restauración;
- no instala alertas;
- no obtiene aprobaciones legales;
- no verifica el despliegue del nuevo SHA.

Por tanto, la edición 0.5.0 mantiene el marcador verificado y declara explícitamente que el techo sigue limitado por gates vivos. Cualquier cambio futuro del porcentaje exige evidencia en el rubric, no una edición editorial.

## 6. Criterios de cierre de la matriz

- [ ] Cada fila de la matriz existe en `claims-register.json` con el mismo ID.
- [ ] Cada `sourceId` resuelve a una fuente registrada.
- [ ] Las afirmaciones nuevas declaran su limitación.
- [ ] Las afirmaciones históricas no se promocionan sin nueva evidencia.
- [ ] Los totales de claims coinciden con `claimCount`.
- [ ] Ninguna afirmación de despliegue carece de SHA y entorno.
- [ ] El marcador se recalcula sólo con evidencia de gates, no con documentación.


---

# 10. Guía de consulta y glosario

## 1. Rutas recomendadas por perfil

### Usuario final
Comenzar por los capítulos 00 y 01 para conocer propósito, alcance y límites; consultar el catálogo del capítulo 03 y después la ayuda de la aplicación que se quiera utilizar. No deducir acceso, disponibilidad o garantías a partir de esta enciclopedia.

### Creador o colaborador
Leer los capítulos 03, 06 y 11 junto con CONTRIBUTING.md, CODE_OF_CONDUCT.md y las reglas de contribución del sistema de destino. Antes de subir un activo, comprobar derechos, licencia, datos personales, consentimiento y autorización de publicación.

### Investigador
Consultar 00, 06, 08 y 09. Distinguir artículo revisado por pares, preprint, norma, documentación del proyecto, informe de proveedor y declaración del autor. Validar DOI, versión, tipo de publicación, licencia y fecha de consulta. El corpus de 364 entradas es una base bibliográfica, no una revisión sistemática.

### Desarrollador
Comenzar por README.md, docs/README.md, capítulos 04 y 07 y luego los contratos de API, esquemas y pruebas. Fijar las versiones, el lockfile, SHA y entorno. No aplicar migraciones o desplegar por la mera presencia de una instrucción.

### Arquitecto o revisor de seguridad
Leer 02, 04, 05 y 09 junto con docs/security/release-gates.md. Revisar identidad, autorización, secretos, persistencia, dominios de fallo, idempotencia, supply chain, rollback, recuperación y evidencia independiente. Un contrato no sustituye análisis de amenazas.

### Curador de LITLE
Usar los capítulos 06–09 y los registros de fuentes y afirmaciones. Exigir URI de origen, hash/versión, licencia, fecha de captura, responsable de fuente, nivel de evidencia y límites. La integración automática con LITLE [NO CONSTA EN FUENTES] para el corte.

## 2. Preguntas frecuentes

### ¿TAMV tiene siete federaciones operativas?
Las fuentes usan un modelo heptafederado y definen siete áreas de referencia para el portado. También preservan seis mapas históricos distintos. Esto no demuestra siete redes de ejecución independientes. La integración de runtimes se debe verificar con contratos, permisos, pruebas y evidencia de despliegue.

### ¿El HCU es el mismo sistema que las federaciones?
No. La semilla histórica del HCU documenta seis dominios, 26 átomos y ocho hiperaristas. La correspondencia con las siete áreas permanece abierta.

### ¿Isabella es un modelo fundacional entrenado por TAMV?
El README de Terminus V6 dice que el runtime orquesta LLM externos, no un modelo fundacional propio. El runtime nativo ML documentado en el núcleo es tabular y no genera conversaciones.

### ¿Un recibo o una firma hace verdadera una afirmación?
No. El digest puede revelar diferencias contra bytes de referencia. La firma valida una relación criptográfica bajo una clave/política. La prueba Merkle muestra inclusión respecto de una raíz. Ninguno prueba por sí solo verdad semántica, legitimidad de autoridad o calidad científica.

### ¿La enciclopedia garantiza que el proyecto está desplegado?
No. Es una fuente documental versionada. Un despliegue requiere evidencia asociada al commit y al entorno.

### ¿Las 364 referencias forman una revisión sistemática?
No. La colección es un corpus BibTeX normalizado. Su manifiesto advierte que la taxonomía temática es editorial y que no se declara exhaustiva, sistemática o representativa.

### ¿TAMV tiene un ROR ID emitido?
El sitio estático contiene un registro en borrador. Un ID emitido queda [NO CONSTA EN FUENTES] en este corte.

### ¿Puede reutilizarse cualquier contenido de los repositorios?
No. Las licencias difieren por repositorio, código, documentación, datos, fuentes tipográficas y activos. Cada elemento requiere revisión de licencia, procedencia, derechos y compatibilidad.

### ¿Esta enciclopedia ya está conectada automáticamente con LITLE?
[NO CONSTA EN FUENTES]. Su integración debe definirse y probarse con un contrato de procedencia, derechos, versionado, actualización y auditoría.

## 3. Glosario controlado

| Término | Definición de trabajo | Límite |
|---|---|---|
| TAMV Online Network | Nombre principal de la iniciativa y del repositorio de referencia. | No establece por sí solo personalidad jurídica. |
| Heptafederado | Modelo conceptual/organizativo de siete áreas o federaciones. | No implica siete servicios desplegados. |
| HCU | Universo Cognitivo Hiperdimensional; grafo/simulador exploratorio documentado. | Su mapa histórico de seis dominios no es el de siete áreas. |
| Isabella / Terminus / TINA | Familia de nombres de agentes, runtime y módulos de IA en fuentes diferentes. | No equivale a una única versión o producto integrado. |
| LATAMV | Marco de gobernanza descrito en especificaciones del proyecto. | Evaluador local no significa consenso institucional distribuido. |
| CROWN | Nombre asociado a reglas, inspector y gobernanza de decisiones. | Aplicación obligatoria debe verificarse por ruta y prueba. |
| LGS / ClaimGuard | Controles relacionados con afirmaciones y evidencia. | No son acreditación ni auditoría externa por el nombre. |
| BookPI | Sistema/concepto de registro de eventos y procedencia mencionado por el proyecto. | No equivale automáticamente a blockchain o consenso distribuido. |
| MSR | Recibos, estado, política y evidencia según las especificaciones MSR v2. | Checkpoint local no implica anclaje externo. |
| CEV | Comprobante de Evidencia TAMV centrado en forma/integridad de payload. | Hash no es firma ni verdad. |
| TPVA | Recibo/validación de artefactos y evidencia de build según su contrato. | No es certificación externa por sí mismo. |
| Merkle tree | Estructura de hashes para compromiso y pruebas de inclusión. | La confianza en la raíz se decide por separado. |
| Ed25519 | Esquema de firma digital citado en contratos MSR/TPVA. | Firma válida depende de clave confiable y política. |
| ML-KEM | Mecanismo de encapsulación poscuántica de claves normalizado por NIST. | No es firma digital. |
| ML-DSA | Firma poscuántica normalizada por NIST FIPS 204. | Roadmap no demuestra implementación. |
| SLH-DSA | Firma hash-based poscuántica normalizada por NIST FIPS 205. | Mención no implica uso productivo. |
| DID | Identificador descentralizado según W3C DID Core. | No prueba identidad civil. |
| VC | Credencial verificable según modelo W3C. | Validar formato/emisor no demuestra verdad por sí solo. |
| ORCID | Identificador persistente de investigador. | Ingreso manual no equivale a OAuth verificado. |
| DOI | Identificador persistente de un objeto. | No prueba peer review, calidad ni derechos. |
| ROR | Identificador de organización de investigación. | Un borrador no es ID emitido. |
| FAIR | Findable, Accessible, Interoperable, Reusable. | No significa abrir todos los datos o renunciar a derechos. |
| Provenance | Registro del origen y proceso de producción/transformación. | No certifica seguridad o verdad del resultado. |
| SBOM | Inventario de componentes de software. | No garantiza integridad completa ni ausencia de vulnerabilidades. |
| RDM Digital | Iniciativa/hub territorial descrito en materiales del proyecto. | Gemelo digital en producción [NO CONSTA EN FUENTES]. |
| UTAMV / Método 4L | Ruta formativa documentada por el proyecto. | No implica acreditación educativa externa. |
| LITLE | Proyecto de literatura, preservación y evidencia en repositorios relacionados. | Certificación y trust layer operativos requieren auditoría propia. |
| ROR record draft | Borrador machine-readable de perfil de organización. | No equivale a reconocimiento de ROR. |

## 4. Cómo leer una etiqueta de evidencia

Las etiquetas se usan de forma restrictiva. Una misma palabra puede significar cosas distintas en dos documentos, por lo que la enciclopedia fija esta interpretación:

| Etiqueta | Qué permite afirmar | Qué prohíbe afirmar |
|---|---|---|
| Declarado | Una fuente del proyecto lo afirma | Que se haya implementado o probado |
| Especificado | Existe contrato, esquema o requisito | Que el código lo cumpla |
| Código observado | Se localizó implementación en el corte | Que se haya ejecutado |
| Probado | Hay prueba reproducida con salida | Que funcione en producción |
| Desplegado | Un entorno sirve el commit | Que esté validado externamente |
| Verificado externamente | Un tercero evaluó un alcance definido | Que todo el proyecto esté certificado |
| En conflicto | Las fuentes discrepan | Elegir una sin evidencia |
| No consta | No se encontró evidencia en el corte | Que la capacidad no exista |
| Bloqueado | Falta una condición para avanzar | Que sea imposible para siempre |

La etiqueta acompaña a la afirmación, no al capítulo completo. Un capítulo puede contener filas en estados distintos y no se promociona por su extensión.

## 5. Preguntas frecuentes adicionales

### ¿Qué significa “multiuniverso” en esta enciclopedia?
Designa una propuesta de sistema federado de espacios de conocimiento, datos, modelos y comunidades conectados por contratos verificables. No afirma universos físicos, computación cuántica real ni una simulación completa de la realidad. El capítulo 16 lo desarrolla como arquitectura objetivo.

### ¿El capítulo 16 está implementado?
No. Se declara como propuesta e implementación incremental. Cada capa de su tabla tiene un estado y una brecha; ninguna se promociona a producción sin contrato, pruebas, despliegue y revisión.

### ¿Qué diferencia hay entre CARE y FAIR?
FAIR organiza encontrabilidad, accesibilidad, interoperabilidad y reutilización. CARE añade beneficio colectivo, autoridad para controlar, responsabilidad y ética, con especial atención a datos indígenas y comunitarios. Se complementan; ninguna autoriza a publicar sin consentimiento.

### ¿RO-Crate hace reproducible un experimento?
No por sí solo. Empaqueta metadatos y relaciones, pero la reproducibilidad exige datos, código, entorno, dependencias, instrucciones y resultados comparables.

### ¿Un gemelo digital es lo mismo que una visualización 3D?
No. Un gemelo digital operativo requiere vínculo medido y continuo con el sistema real, sincronización y validación para un propósito. Una visualización inmersiva puede ser sólo una representación.

### ¿Por qué el marcador no sube si la enciclopedia crece?
Porque el marcador mide gates verificables —CI, base de datos, staging, backup, alertas, aprobaciones— no volumen documental. Añadir texto no satisface esos gates.

### ¿Puedo citar esta enciclopedia como fuente académica?
Puedes citarla como documento del proyecto con versión y SHA. No sustituye una publicación revisada por pares ni una auditoría independiente.

## 6. Criterios de cierre

- [ ] Cada etiqueta tiene una definición única y visible.
- [ ] Las FAQ remiten a capítulos y no crean afirmaciones nuevas.
- [ ] El glosario distingue nombres, funciones y estados.
- [ ] “No consta” se usa cuando falta evidencia y no como sinónimo de “falso”.
- [ ] Las respuestas sobre despliegue exigen SHA y entorno.
- [ ] La guía no promete capacidades que el repositorio no demuestra.


---

# 11. Inventario, actualización y mantenimiento de la enciclopedia

## 1. Fuente de verdad por tipo de información

| Tipo | Fuente primaria preferente | Regla de mantenimiento |
|---|---|---|
| Comportamiento del software | Código, tests y SHA del repositorio | No inferir ejecución desde documentación. |
| Contrato API | OpenAPI, esquema, handler y tests | Versionar contrato y verificar sincronía con implementación. |
| Estado de despliegue | Evidencia del mismo SHA en el entorno | No reutilizar observación antigua como estado actual. |
| Migraciones | Archivo SQL y registro del entorno | Lo aplicado no se reescribe; cualquier reconciliación se documenta. |
| Bibliografía | BibTeX e índice JSON asociado | Un origen canónico y prueba de sincronización. |
| Identidad investigadora | Registro externo original y snapshot fechado | Separar declaración manual de OAuth/API observado. |
| Licencias | LICENSE/NOTICE y licencia efectiva por archivo/activo | No asumir que la licencia raíz cubre todo. |
| Mapas de federaciones | ADR/mapa versionado, variantes históricas preservadas | No fusionar mapas por similitud de nombres. |
| Estado académico | Editorial, DOI y versión concreta | Distinguir preprint, artículo, norma y documentación. |
| Metadata de repositorios externos | API oficial y snapshot fechado | Búsqueda equivale a descubrimiento, no a auditoría. |

## 2. Proceso para cada versión

1. Congelar commit de origen y generar manifiesto del árbol.
2. Registrar fecha de corte, repositorios, ramas y SHA por sistema.
3. Actualizar registro de fuentes y de afirmaciones.
4. Revisar conflictos y ausencias de evidencia.
5. Validar JSON, enlaces Markdown y registros BibTeX.
6. Ejecutar tests, typecheck y build con versiones controladas; guardar logs sanitizados ligados al SHA.
7. Comprobar migraciones en base de datos de ensayo; nunca operar producción sin backup probado y autorización.
8. Revisar licencias de texto, código, imágenes, logos, fuentes, bibliografía y datasets.
9. Hacer revisión editorial y de seguridad con cambios y responsables registrados.
10. Publicar release inmutable con SHA, fecha, changelog, licencias y límites.
11. Confirmar URL pública y que la versión servida corresponde al commit.
12. Si se integra a LITLE, registrar provenance, licencia, snapshot ID, método de sincronización y test del consumidor.

## 3. Inclusión de repositorios relacionados

El inventario de repositorios públicos relacionados es un snapshot de metadatos etiquetado como catalogado, no auditado. No se incluyen repositorios privados. Para elevar un proyecto a integración, se necesita:
- inspección de código, dependencias y licencia;
- revisión de secretos con acceso autorizado;
- compatibilidad de runtime, esquema e identidad;
- contrato de integración de sólo lectura;
- tests de payload, timeout, auth, rate limits y errores;
- evidencia de ejecución en un entorno identificable;
- responsable técnico y proceso de desactivación.

## 4. Gestión de conflictos

Los conflictos se registran con ID, fuentes, diferencias, impacto, decisión temporal, responsable y fecha de revisión. No se borran documentos históricos para eliminar contradicciones; se crea una decisión nueva y se cita la evidencia que la sustenta.

Conflictos iniciales:
- seis mapas de federación históricos y un mapa canónico de portado;
- seis dominios HCU históricos frente a siete áreas de referencia;
- DOI 10.5281/zenodo.19436662 atribuido a más de un objeto;
- nomenclatura/autoridad variable entre Isabella, TINA y Terminus;
- inconsistencias de fases en la especificación CEV;
- diferencias entre madurez declarada e integración demostrada;
- licencias diferentes entre repositorios y activos.

## 5. Control de cambios

Todo cambio editorial debe identificar capítulo/claim IDs, fuente nueva o fuente actualizada, commit/fecha, modificación exacta, motivo, revisión de derechos/privacidad, pruebas ejecutadas y siguiente revisión. Ningún cambio generativo sin fuente debe pasar a un registro de afirmaciones.

## 6. Criterios de aceptación

- Los capítulos y registros tienen enlaces internos funcionales.
- Cada fuente importante tiene ID estable y ruta o URL.
- Las afirmaciones clave aparecen en la matriz y llevan etiqueta de madurez.
- Conflictos y ausencias de evidencia están visibles.
- Las 364 referencias siguen en sus ficheros fuente, sin copia manual duplicada.
- El inventario de dependencias cita el manifiesto y distingue bibliotecas de plataformas externas.
- Los mapas históricos no se mezclan ni asignan al HCU por semejanza.
- No se declara test, build o deployment si no se ejecutó en el SHA registrado.

## 7. Plantilla de bitácora por versión

Cada edición editorial debe producir una entrada como la siguiente, aunque no se publique como release:

```text
Versión: 0.6.0
Fecha de corte: 2026-12-03
Commit base: <SHA>
Cambios: capítulos 00–16 ampliados; capítulo 16 nuevo; registros actualizados
Fuentes nuevas: S-033…S-035; R-037…R-041
Afirmaciones nuevas: C-038…C-043
Pruebas ejecutadas: <comando> → <resultado>
Pruebas no ejecutadas: CI remoto (bloqueado por facturación)
Despliegue: no verificado para este SHA
Licencias revisadas: <alcance>
Conflictos abiertos: DOI 10.5281/zenodo.19436662; HCU ↔ siete áreas
Siguiente revisión: 2027-03-03
```

La bitácora no reemplaza el changelog de release ni la evidencia de despliegue. Sirve para que un lector sepa qué cambió y qué sigue pendiente.

## 8. Programa de revisión periódica

| Frecuencia | Qué se revisa | Salida esperada |
|---|---|---|
| Cada commit documental | Enlaces, JSON, IDs, claims | Suite `docs:encyclopedia:check` |
| Cada release | Tests, typecheck, build, evidencia por SHA | Bitácora y artefactos |
| Mensual | Dependencias, avisos de seguridad, DOI en conflicto | Informe de cambios y riesgos |
| Trimestral | Fuentes externas, licencias, APIs y rate limits | Registro de fuentes actualizado |
| Semestral | Mapas de federación, HCU, taxonomías y glosario | ADR o decisión editorial |
| Anual | Sostenibilidad, costes, preservación y revisión externa | Informe de sostenibilidad |

Una revisión que no produce evidencia no cuenta como revisión. Si un ítem no se pudo revisar, se registra como pendiente con motivo.

## 9. Criterios de cierre del capítulo

- [ ] Toda versión tiene bitácora con SHA, cambios y pruebas.
- [ ] La fuente de verdad por tipo de información está declarada.
- [ ] Los conflictos tienen ID, impacto y fecha de revisión.
- [ ] El programa de revisión tiene responsables y salidas.
- [ ] Las pruebas no ejecutadas se registran como tales.
- [ ] La publicación distingue edición editorial de release de producción.
- [ ] El inventario de repositorios no se confunde con una auditoría.


---

# 12. Taxonomías alternativas, manuscritos y propuestas no canónicas

## 1. Por qué se separan los modelos

Los materiales del proyecto incluyen hojas de ruta, manuscritos y síntesis de investigación que proponen arquitecturas de siete dominios distintas del mapa de siete áreas usado por el portado de la aplicación. Esta diferencia no se corrige por edición narrativa: cada modelo necesita un ID, fuente, fecha/versión, propósito y estado.

## 2. Taxonomía propuesta en el manuscrito de investigación externa

Un manuscrito de trabajo de TAMV Frontiers, almacenado en un workspace de investigación externo a Git, propone para el análisis conceptual siete dominios:
1. Atlas / representación territorial.
2. LATAMV / gobernanza.
3. Observabilidad y telemetría.
4. Investigación abierta y registro de publicaciones.
5. Educación y accesibilidad.
6. Economía soberana.
7. Identidad y custodia.

**Estado:** propuesta conceptual para investigación y diseño, no mapa canónico del código del repositorio principal. El manuscrito se declara un estudio técnico-documental, no un experimento con resultados empíricos. Su metodología no se presenta como revisión sistemática PRISMA y sus afirmaciones deben remitirse a las fuentes citadas. No se utiliza esta propuesta para reemplazar el mapa canónico del capítulo 02.

**Fuente y limitación:** manuscrito TAMV Frontiers Vol. II, versiones ES v0.1.0 y EN v0.1.1 en un workspace Undermind consultado. Los archivos no forman parte del árbol Git de este corte. No se copia su contenido completo a este repositorio por el mero hecho de poder consultarlo.

## 3. Otras taxonomías y términos encontrados

En la documentación y repositorios relacionados aparecen varios conceptos que se deben clasificar por función, no asumir como federaciones:
- **MD-X4 / MD-X5:** especificación de arquitectura/renderizado y evolución proyectada. El seed del hub declara MD-X5 como evolución prevista 2026–2027, no como kernel existente.
- **YUN / CITEMESH / Mesh:** nombres de bus, conectividad o estructura en mapas históricos; sus equivalencias entre documentos no están normalizadas.
- **RDM Digital / LDTOCS / Realito AI:** conceptos de territorio, memoria, turismo y servicios locales. El alcance productivo completo no está probado en el corte.
- **KEC / EOCT / R-DNA / CDV:** siglas aparecen en ciertos documentos de estrategia, manuscritos o repositorios. Definición única, autoridad y contratos integrados [NO CONSTA EN FUENTES] cuando no existe una especificación primaria contrastada.
- **HyperRender X4 / DreamSpaces:** elementos del mapa histórico 6. El render o despliegue operacional correspondiente [NO CONSTA EN FUENTES] en el corte del núcleo.
- **Quantum Lab / AEGIS-KINETA / Quantum Bridge:** términos de una arquitectura objetivo de seguridad/ejecución controlada. Sus especificaciones son criterios de diseño, no prueba de ejecución de algoritmos cuánticos o poscuánticos en producción.
- **LITTLE/LITLE / Atlas / Core Kodex / Heptafederate:** espacios y nombres de repositorios con posible solapamiento. Se mantienen separados hasta comparar historia Git, licencias, rutas de importación y contratos.

Esta lista no es una nueva arquitectura ni una recomendación para añadir nombres a las siete áreas. Es una lista de colisiones taxonómicas que la revisión de conocimiento debe resolver por evidencia.

## 4. Reglas para incorporar una propuesta como nuevo modelo

Una propuesta nueva debe definir:
- ID/versión y autoría tal como aparece en la fuente;
- fecha de emisión y estado: borrador, propuesta, aceptada, obsoleta;
- objetivo, usuarios y límites de dominio;
- relación explícita (si existe) con los mapas previos;
- objetos y responsabilidades que administra;
- interfaces, políticas, datos y fuentes;
- cambios requeridos en código/tests/documentación;
- justificación de adopción y quién la aprueba;
- tratamiento del modelo anterior: mantener, deprecar o versionar.

Una propuesta no se convierte en arquitectura vigente porque esté en un manuscrito más reciente, tenga una denominación más atractiva o aparezca en un repositorio de gran tamaño. Se necesita decisión explícita y evidencia de implementación.

## 5. Prioridad de reconciliación

1. Resolver primero el mapa institucional y sus límites.
2. Registrar formalmente los modelos alternativos como propuestas o versiones históricas.
3. Decidir si Atlas, HCU y las siete áreas son taxonomías diferentes que se conectan mediante relaciones muchos-a-muchos, o si existe un mapeo de dominio específico.
4. No migrar datos ni cambiar IDs de entidad hasta aprobar el esquema de correspondencia.
5. Conservar el rastro de origen para cada decisión y publicar qué fue aceptado, rechazado o aplazado.

## 6. Del manuscrito al repositorio: checklist de conversión

Convertir una propuesta en artefacto del repositorio exige más que copiar un documento. La secuencia mínima:

1. **Derechos:** confirmar autoría, licencia y permiso para publicar el texto, no sólo para consultarlo.
2. **Identidad:** asignar `proposalId`, versión, fecha y autor.
3. **Alcance:** declarar qué problema resuelve y qué queda fuera.
4. **Relación:** indicar si reemplaza, complementa o contradice un modelo vigente.
5. **Contrato:** traducir la propuesta a esquema, API o requisito verificable cuando aspire a implementarse.
6. **Impacto:** enumerar rutas, datos, migraciones y pruebas afectadas.
7. **Decisión:** registrar aceptación, rechazo o aplazamiento con responsable.
8. **Implementación:** sólo después, crear código y pruebas; la propuesta no es el código.
9. **Estado:** mantener “propuesta” hasta que exista evidencia de implementación y prueba.

Copiar el manuscrito sin derechos, o presentarlo como arquitectura vigente, son dos errores distintos: el primero es legal, el segundo es de evidencia.

## 7. Casos de taxonomías que no deben fusionarse

- **MD-X4 y MD-X5:** una especificación y su evolución proyectada. MD-X5 no es un kernel existente por aparecer en el seed.
- **YUN, CITEMESH y Mesh:** nombres de conectividad o bus en mapas históricos; su equivalencia no está normalizada.
- **RDM Digital, LDTOCS y Realito AI:** concepto territorial, capa de datos y agente, respectivamente, sin contrato único demostrado.
- **KEC, EOCT, R-DNA y CDV:** siglas de estrategia con definición y autoridad no contrastadas.
- **HyperRender X4 y DreamSpaces:** componentes de un mapa histórico, no despliegues operativos demostrados.
- **Quantum Lab, AEGIS-KINETA y Quantum Bridge:** criterios de diseño de seguridad; no prueban ejecución cuántica o poscuántica.
- **LITLE, LITTLE, Atlas, Core Kodex y Heptafederate:** repositorios con posible solapamiento; se mantienen separados hasta comparar historia, licencia y contratos.

La regla común: **un nombre nuevo no crea una capa nueva**, y una capa nueva no se declara operativa por aparecer en un documento.

## 8. Criterios de cierre del capítulo

- [ ] Cada propuesta tiene ID, versión, autor y estado.
- [ ] La relación con modelos previos es explícita.
- [ ] Los derechos de publicación están verificados antes de copiar texto.
- [ ] Las propuestas no se presentan como arquitectura vigente.
- [ ] Las taxonomías en colisión se mantienen separadas hasta decisión.
- [ ] Toda adopción tiene ADR, impacto y pruebas.
- [ ] Lo rechazado o aplazado también queda registrado.


---

# 13. Investigación externa, procedencia y protocolo de consolidación

**Fecha de corte de investigación:** 2026-12-01  
**Rama de trabajo:** `docs/encyclopedia-native-knowledge-2026-12`  
**Naturaleza:** informe de descubrimiento y metodología; no es una auditoría independiente del ecosistema completo ni una revisión sistemática publicada.

## 1. Objetivo y regla de lectura

Este capítulo conecta la documentación interna de TAMV con fuentes externas, estándares, registros bibliográficos y literatura técnica. No convierte la presencia de una publicación, perfil, DOI o repositorio en prueba de que una capacidad de software funcione. La unidad de análisis es la afirmación delimitada y su evidencia.

La investigación se separa en cuatro capas:

1. **Identidad y procedencia:** quién publica, en qué registro, con qué identificador y en qué fecha.
2. **Estado documental:** qué se declara o especifica en una fuente del proyecto.
3. **Estado técnico:** qué código existe, qué pruebas se ejecutaron y sobre qué SHA.
4. **Validación externa:** qué evaluó un tercero, con qué método, alcance y resultado.

La evidencia pública encontrada permite documentar perfiles y narrativas públicas del fundador, así como referencias institucionales pertinentes. No demuestra por sí misma afiliación institucional, revisión por pares, certificación, adopción de estándares ni operación integral de los sistemas descritos.

## 2. Hallazgos públicos iniciales sobre TAMV y su autoría

### 2.1 Perfiles y publicaciones identificables

- **AI Lounge — perfil `@tamvonline`.** La página indexada identifica a Edwin Oswaldo Castillo Trejo, fundador de TAMV Online Network, y contiene proyectos y publicaciones sobre Isabella TERMINUS-V6 y TAMV Creator Intelligence. Es evidencia de una presencia pública y de declaraciones del autor; las descripciones de “production-grade”, “verifiable” o capacidades criptográficas siguen siendo afirmaciones de la publicación, no validaciones independientes. Fuente: https://ai.lounge.ai/%40tamvonline
- **AI Lounge — artículo de origen y propósito.** “TAMV Online Network: Building a bridge for Latin American talent, ideas, and AI innovation” describe el proyecto como iniciativa originada en Real del Monte, Hidalgo, y formula su propósito de conectar talento, documentar procedencia y crear oportunidades de colaboración. Es una fuente primaria para la motivación declarada, no para medir el impacto social. Fuente: https://ai.lounge.ai/p/tamv-online-network-building-a-bridge-for-latin-american-nov-20-2026
- **LinkedIn — perfil profesional.** Se encontró un perfil con el nombre Edwin Oswaldo Castillo Trejo, asociado a TAMV Online Network. Otro resultado separado usa “Edwin Oswaldo Castillo aka Anubis Villaseñor”. Los perfiles son fuentes de declaraciones autobiográficas; la coincidencia nominal no debe usarse como sustituto de un registro de identidad legal o de una validación de credenciales. Fuentes: https://mx.linkedin.com/in/teamanubismodelos y https://mx.linkedin.com/in/edwin-oswaldo-castillo-aka-anubis-villasenor-69a847376
- **AVIXA Xchange.** Se localizaron publicaciones atribuidas a Edwin Oswaldo Castillo Trejo sobre TAMV, Isabella AI y experiencias AV/XR, incluida una entrada del 15 de febrero de 2026. Esto acredita publicaciones en la comunidad, no aprobación de AVIXA, certificación técnica ni revisión por pares. Fuentes: https://xchange.avixa.org/posts/tamv-2026-modelo-de-plataforma-civilizatoria-para-experiencias-av-inmersivas y https://xchange.avixa.org/posts/isabella-villasenor-ai
- **Google Developers en LinkedIn.** Un resultado de una publicación de Google for Developers contiene un comentario de una cuenta que usa el nombre “Edwin Oswaldo Castillo aka Anubis Villaseñor”. Es una interacción pública atribuida por la plataforma, no una afiliación laboral con Google. Fuente: https://www.linkedin.com/ (resultado indexado: actividad de Google Developers; confirmar la URL canónica antes de citarla en una edición final).
- **ORCID.** El identificador proporcionado por el proyecto es https://orcid.org/0009-0008-5050-1539. En esta pasada, la búsqueda web no devolvió un registro de obras verificable que permitiera cotejar títulos, fechas, DOI y contribuciones uno por uno. El identificador debe revisarse directamente en ORCID o mediante su API pública antes de declarar una bibliografía ORCID reconciliada.
- **GitHub.** La búsqueda autenticada de repositorios identificó repositorios públicos en las cuentas OsoPanda1 y AnubisVillasenor1, incluidos `AnubisVillasenor1/ISABELLA-VERSION-TERMINUS-V6` y `AnubisVillasenor1/tamv-creator-intelligence`. La búsqueda de repositorios es un inventario de descubrimiento: no es una auditoría de cada rama, commit, licencia, workflow o despliegue. Fuentes: https://github.com/OsoPanda1 y https://github.com/AnubisVillasenor1
- **Repositorios persistentes y otros perfiles.** Se mantienen como destinos de verificación directa Zenodo/CERN, Figshare, DataCite, OpenAIRE, OSF, ISNI, ResearchGate, Frontiers, WEF, Microsoft Developer Community/Learn, OpenAI Forum y Loops. La búsqueda inicial no produjo una coincidencia verificable suficiente para afirmar que cada plataforma aloje una obra o perfil atribuible. “No encontrado en esta pasada” no equivale a “no existe”.

### 2.2 Registro de afirmaciones públicas

Las descripciones públicas pueden demostrar que el autor publicó una declaración en una fecha y plataforma. No bastan para demostrar:
- que la aplicación anunciada sea reproducible desde el repositorio;
- que el despliegue corresponda al SHA descrito;
- que SHA-512 y Ed25519 se apliquen correctamente a todos los artefactos y ejecuciones;
- que una política fail-closed esté aplicada en todas las rutas de ejecución;
- que exista revisión por pares, certificación, adopción institucional o uso por terceros;
- que las cifras de horas, usuarios, habilidades, módulos, pruebas o impacto social hayan sido auditadas.

Estas afirmaciones requieren evidencias específicas y deben conservarse en el registro de afirmaciones con estado y limitación.

## 3. Fuentes institucionales y estándares relevantes

### 3.1 Gobernanza y riesgos de IA

**NIST AI RMF 1.0 y perfil de IA generativa.** El perfil NIST AI 600-1, publicado en 2024, acompaña al marco de gestión de riesgos y propone acciones para gestionar riesgos de IA generativa. Es una referencia normativa/técnica voluntaria, no una certificación automática. DOI: https://doi.org/10.6028/NIST.AI.600-1. Fuentes oficiales: https://www.nist.gov/itl/ai-risk-management-framework y https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence.

Para TAMV, la comparación debe hacerse por función: gobernar, mapear, medir y gestionar riesgos con responsables y evidencias. Nombrar CROWN, LATAMV o “zero trust” no demuestra conformidad con NIST ni con un estándar ISO.

### 3.2 Innovación latinoamericana

**OMPI, Global Innovation Index 2025.** El informe cubre 139 economías; en la clasificación regional de América Latina y el Caribe, Chile figura en el puesto global 51, Brasil 52 y México 58. La OMPI describe una brecha persistente entre insumos y resultados de innovación y señala la necesidad de mejorar vínculos institucionales, financiación y conexiones entre investigación y sector privado. Estos indicadores respaldan un contexto regional complejo, pero no prueban que Latinoamérica sea “incapaz” ni que un proyecto individual resuelva por sí solo las brechas. Fuente oficial: https://www.wipo.int/web-publications/global-innovation-index-2025/en/gii-2025-results.html y ficha editorial: https://www.wipo.int/publications/en/details.jsp?id=4808.

Las estadísticas de inversión en I+D deben obtenerse de una serie oficial concreta, con año, cobertura geográfica, unidad, denominador y metodología. No mezclar una cifra CEPAL con otra del Banco Mundial o la OCDE sin declarar diferencias.

### 3.3 Identidad, credenciales y procedencia

Estándares de referencia para evaluar conceptos y contratos:
- W3C, **Decentralized Identifiers (DIDs) v1.0**: https://www.w3.org/TR/did-core/
- W3C, **Verifiable Credentials Data Model v2.0**: https://www.w3.org/TR/vc-data-model-2.0/
- W3C, **PROV-O: The PROV Ontology**: https://www.w3.org/TR/prov-o/
- DataCite Metadata Schema: https://schema.datacite.org/
- ORCID Public API: https://info.orcid.org/documentation/features/public-api/

Estos estándares ofrecen modelos de interoperabilidad y procedencia. No certifican automáticamente que un identificador propietario sea un DID conforme, que una credencial esté respaldada por una entidad confiable ni que una cadena de hashes pruebe la veracidad del contenido. En particular, un identificador con forma `did:tamv:...` no debe llamarse método DID estandarizado sin un método publicado, especificación y registro conforme a DID Core.

### 3.4 Software seguro y procedencia de artefactos

- OpenSSF, **SLSA**: https://slsa.dev/ — modelo de niveles y requisitos para procedencia de artefactos de software.
- NIST, **Secure Software Development Framework (SSDF), SP 800-218**: https://csrc.nist.gov/pubs/sp/800/218/final
- NIST, **FIPS 186-5 Digital Signature Standard**: https://csrc.nist.gov/pubs/fips/186-5/final
- NIST, **FIPS 203 ML-KEM**: https://csrc.nist.gov/pubs/fips/203/final
- NIST, **FIPS 204 ML-DSA**: https://csrc.nist.gov/pubs/fips/204/final
- Sigstore: https://docs.sigstore.dev/

Las etiquetas comerciales o internas “Dilithium”, “Kyber”, “post-cuántico”, “firma” o “provenance” deben contrastarse con algoritmos, parámetros, bibliotecas y versiones efectivamente usados. ML-DSA y ML-KEM son nombres normalizados por NIST para los estándares finales respectivos; no asumir que una etiqueta interna equivale a una implementación conforme.

### 3.5 Datos FAIR, metadatos y preservación

Los principios FAIR orientan la localización, accesibilidad, interoperabilidad y reutilización de datos; no significan que todos los datos deban ser abiertos ni que el contenido sea verdadero. Para la enciclopedia, aplicarlos implica identificadores persistentes, metadatos explícitos, formatos reutilizables, licencias visibles, versiones, restricciones de acceso y procedencia documentada.

Referencias:
- Wilkinson et al. (2016), “The FAIR Guiding Principles for scientific data management and stewardship”, *Scientific Data*. DOI: https://doi.org/10.1038/sdata.2016.18.
- DataCite Metadata Schema: https://schema.datacite.org/
- Zenodo, documentación de depósito y DOI: https://help.zenodo.org/
- OpenAIRE, servicios y guía de interoperabilidad: https://www.openaire.eu/

Un DOI identifica un objeto registrado; por sí solo no garantiza calidad, revisión por pares, autoría correcta, licencia abierta o correspondencia entre el objeto y todas las afirmaciones que lo citan.

## 4. Literatura académica recuperada para orientar el análisis

Las siguientes referencias fueron devueltas por la búsqueda bibliográfica de CitedEvidence en esta sesión. Antes de publicarlas en un manuscrito formal, deben cotejarse con el editor o registro DOI y revisarse a texto completo cuando la afirmación dependa de detalles metodológicos.

1. **Wilkinson, M. D., et al. (2016).** “The FAIR Guiding Principles for scientific data management and stewardship.” *Scientific Data*. DOI: https://doi.org/10.1038/sdata.2016.18. Tipo: artículo de principios. Uso: marco de gestión de datos y metadatos. Límite: no valida automáticamente la calidad ni veracidad de un conjunto de datos.
2. **Kleinwaks, H., Batchelor, A., & Bradley, T. H. (2023).** “Technical debt in systems engineering—a systematic literature review.” *Systems Engineering*. DOI: https://doi.org/10.1002/sys.21681. Tipo: revisión sistemática. Uso: ampliar el concepto de deuda técnica a decisiones y sistemas complejos. Límite: no sustituye un inventario medido de deuda en el repositorio TAMV.
3. **Melo, A., Fagundes, R., Lenarduzzi, V., & Santos, W. B. (2022).** “Identification and measurement of Requirements Technical Debt in software development: A systematic literature review.” *Journal of Systems and Software*. DOI: https://doi.org/10.1016/j.jss.2022.111483. Tipo: revisión sistemática. Uso: tratar deuda de requisitos como distancia entre especificación y sistema realizado. Límite: aplicar sus categorías exige evidencia del proceso y del producto.
4. **Schindler, S., Dembska, M., Bonnarel, F., Lacy, M., Johnson, M., et al. (2024).** “Data Documentation Beyond Provenance: Metadata, Research Data Management, FAIR Principles.” *Astrophysics and Space Science Library*. DOI: https://doi.org/10.1007/978-3-031-58468-8_14. Tipo: capítulo de libro. Uso: relacionar procedencia, documentación y gestión de datos. Límite: revisar el capítulo completo para extraer recomendaciones específicas.
5. **Barzaghi, S., Bordignon, A., Gualandi, B., Heibi, I., Massari, A., et al. (2024).** “A Proposal for a FAIR Management of 3D Data in Cultural Heritage: The Aldrovandi Digital Twin Case.” *Data Intelligence*. DOI: https://doi.org/10.3724/2096-7004.di.2024.0061. Tipo: artículo sobre datos 3D y patrimonio. Uso: referencia comparativa para gemelos digitales culturales. Límite: caso de patrimonio específico; no prueba validez de un gemelo territorial TAMV.
6. **Autio, C., Schwartz, R., Dunietz, J., Jain, S., Stanley, M., Tabassi, E., Hall, P., & Roberts, K. (2024).** *Artificial Intelligence Risk Management Framework: Generative Artificial Intelligence Profile*. NIST AI 600-1. DOI: https://doi.org/10.6028/NIST.AI.600-1. Tipo: documento técnico institucional. Uso: gestión de riesgos de IA generativa. Límite: guía voluntaria y no certificación.
7. **WIPO (2025).** *Global Innovation Index 2025*. Fuente institucional: https://www.wipo.int/web-publications/global-innovation-index-2025/en/gii-2025-results.html. Tipo: informe internacional de indicadores. Uso: contextualizar el entorno de innovación. Límite: un ranking agregado no explica causalmente la situación de cada región o proyecto.

## 5. Registro inicial de identificadores del ecosistema: conflictos y límites

Se han mencionado en documentos del proyecto los siguientes identificadores: Zenodo `10.5281/zenodo.19436662`, `10.5281/zenodo.20606361`, `10.5281/zenodo.24259962`; Figshare `10.6084/m9.figshare.32098846`; OSF `10.17605/OSF.IO/P68BC` y `10.17605/OSF.IO/T3WMY`; ORCID `0009-0008-5050-1539`; ISNI `0000-0005-3169-9229`.

**Estado en este corte:** son identificadores declarados en materiales del proyecto o proporcionados por el autor. No se da por validado el contenido, la autoría, la fecha, el estado editorial ni la relación entre cada DOI y cada módulo. En particular, el repositorio ya registra atribuciones incompatibles para `10.5281/zenodo.19436662`; debe resolverse consultando directamente los metadatos actuales del registrador, el historial de versiones y el contenido depositado. No se debe asignar un DOI a un módulo por similitud de nombre.

El registro machine-readable asociado a este capítulo conserva por separado hallazgos positivos, destinos por verificar y límites. No registra como “ausencia confirmada” las búsquedas web sin resultado.

## 6. Protocolo de evaluación de afirmaciones

### 6.1 Estados mutuamente distinguibles

| Estado | Evidencia mínima | No permite concluir |
|---|---|---|
| DECLARADO | Fuente atribuible, fecha y cita exacta | Que el hecho sea cierto |
| ESPECIFICADO | Contrato, diseño, esquema o ADR versionado | Que exista implementación |
| CÓDIGO OBSERVADO | Ruta y SHA del código | Que compile o se ejecute |
| PRUEBA DEFINIDA | Test o vector localizado | Que haya pasado |
| PRUEBA REPRODUCIDA | Comando, entorno, SHA, salida y resultado conservados | Que cubra todas las rutas |
| INTEGRACIÓN DEMOSTRADA | Prueba de extremo a extremo y dependencias identificadas | Que esté desplegado en producción |
| DESPLIEGUE OBSERVADO | URL/entorno, commit y fecha verificables | Que sea seguro, estable o conforme |
| VERIFICACIÓN EXTERNA | Evaluador, alcance, método, fecha y hallazgo | Que la validación cubra más allá del alcance |
| EN CONFLICTO | Fuentes incompatibles identificadas | Que una de ellas sea correcta sin resolverlo |
| NO CONSTA | Búsqueda delimitada sin evidencia suficiente | Que la afirmación sea falsa o inexistente |

### 6.2 Campos obligatorios por afirmación

Cada registro debe tener: ID estable; texto atómico de la afirmación; sujeto y alcance; clase (identidad, bibliografía, arquitectura, código, seguridad, métrica, impacto); fuente primaria; URL/DOI; fecha de publicación y consulta; versión/commit; extracto o localizador; método de verificación; estado; confianza razonada; limitaciones; fuentes contradictorias; responsable de revisión; fecha de próxima revisión.

Evitar afirmaciones compuestas como “TAMV es soberano, seguro, federado y post-cuántico”. Separarlas en afirmaciones verificables distintas. Los valores cuantitativos requieren denominador, periodo, unidad, fuente y método.

### 6.3 Revisión bibliográfica reproducible

1. Definir pregunta, alcance, bases, periodo, idioma y criterios de inclusión/exclusión.
2. Registrar las consultas exactas, fecha, herramienta/base, resultados y duplicados.
3. Separar estándares, artículos revisados por pares, preprints, informes, posts personales y documentación de producto.
4. Validar DOI, título, autores, año, venue y estado editorial en el registrador/editor.
5. Leer texto completo para cualquier afirmación sustantiva; el abstract sirve para cribado, no siempre para atribución detallada.
6. Registrar exclusiones y motivos; no llamar “revisión sistemática” a una búsqueda exploratoria.
7. Publicar una versión congelada del corpus con licencia y metadatos; conservar el log de cambios y revalidar enlaces periódicamente.

### 6.4 Niveles de calidad de evidencia

- **E0 — Sin fuente:** afirmación sin respaldo identificable.
- **E1 — Autodeclaración:** post, README, presentación o perfil del propio proyecto.
- **E2 — Artefacto primario:** código, contrato, registro oficial, commit o documento original.
- **E3 — Reproducible:** prueba o análisis repetible, con entrada, entorno, SHA y resultado.
- **E4 — Corroboración independiente:** fuente externa independiente o evaluación externa delimitada.
- **E5 — Síntesis robusta:** evidencia convergente, métodos transparentes y limitaciones discutidas.

Estos niveles describen la evidencia de una afirmación, no el valor global de TAMV ni una puntuación de calidad de personas.

## 7. Estructura recomendada para la enciclopedia

Mantener los capítulos de arquitectura y de historia; añadir una capa transversal de evidencia:
- Registro de fuentes primarias y snapshots fechados.
- Registro de afirmaciones atómicas, con relaciones entre afirmaciones, fuentes y commits.
- Registro de identificadores persistentes y conflictos DOI.
- Cronología de hitos, publicaciones, releases y cambios de taxonomía.
- Mapa de sistemas que diferencia contratos, repositorios, servicios y despliegues.
- Matriz de estado: declarado → especificado → código observado → prueba reproducida → integración → despliegue → evaluación externa.
- Bibliografía normalizada (BibTeX/RIS/CSL JSON), con un único origen canónico y prueba de sincronización.
- Registro de decisiones (ADR) para cualquier reconciliación de taxonomías o cambios de significado.
- Archivo histórico inmutable para testimonios y manifiestos, separados de capítulos técnicos evaluables.

## 8. Acciones prioritarias de consolidación

1. **Resolver la atribución DOI en conflicto** con metadatos directos de Zenodo/DataCite y el objeto depositado; conservar la discrepancia en el historial.
2. **Reconciliar ORCID** con el registro público, export de obras y metadatos DOI; distinguir obras importadas manualmente y relaciones confirmadas por el registrador.
3. **Auditar la bibliografía local de 364 entradas** por lotes, sin reescribir registros dudosos hasta comparar metadatos editoriales.
4. **Crear un inventario externo de repositorios** con cuenta, URL, visibilidad, fecha de consulta, default branch, SHA, licencia y propósito; separar repositorios relevantes de homónimos y proyectos ajenos.
5. **Convertir las afirmaciones de seguridad/criptografía en controles comprobables**: algoritmos exactos, versiones, formato de firma, gestión de claves, tests negativos, vectores, verificación independiente y amenaza considerada.
6. **Registrar CI y despliegue por SHA.** Un check fallido por cuota, runner o configuración no equivale a un test fallido de código, pero tampoco es aprobación.
7. **Etiquetar toda cifra histórica** con fuente, fecha y método; si solo aparece en una narración del proyecto, marcarla DECLARADO.
8. **No proclamar publicación canónica** hasta consolidar PRs en una estructura única, resolver conflictos críticos, validar referencias y ejecutar los controles documentales y técnicos disponibles.

## 9. Limitaciones del corte

Esta pasada es una investigación exploratoria asistida por búsqueda web, repositorios y bases bibliográficas. No se inspeccionaron exhaustivamente todos los resultados de todos los registradores nombrados; algunos sitios restringen indexación o requieren consulta API directa. Los perfiles sociales y artículos de autor son fuentes primarias para declaraciones públicas, no pruebas independientes. La literatura listada requiere verificación bibliográfica final antes de publicación formal. El informe de búsqueda profunda de Undermind continúa como trabajo asíncrono; sus resultados deben incorporarse tras terminar y revisar las fuentes, no anticiparse como hallazgos concluidos.

**Conclusión editorial:** la enciclopedia debe evolucionar de un catálogo de sistemas a un registro de conocimiento versionado y refutable: cada afirmación con procedencia, cada estado técnico con evidencia ligada a un corte, cada conflicto preservado y cada referencia externa limitada a lo que realmente demuestra.


## 10. Auditoría editorial preliminar del corpus bibliográfico

En una comprobación estática de la rama de trabajo, el archivo `public/research/soberania-digital/search-papers.bib` contiene 364 entradas y mide 99.957 caracteres. La herramienta de validación local de BibTeX señaló **34 incidencias de metadatos** en esta pasada, principalmente campos `journal` y `year` ausentes. Este resultado es un hallazgo de calidad de registro, no una comprobación de que las referencias sean inexistentes o falsas.

La revisión automatizada es un filtro estructural: algunos registros válidos pueden usar tipos BibTeX que no requieren `journal`; por ello, cada incidencia debe evaluarse según el tipo de entrada, la fuente editorial y el esquema objetivo (BibTeX clásico, BibLaTeX o CSL JSON). No se deben rellenar campos por conjetura ni cambiar la fuente canónica sin registrar el metadato de origen.

**Acción propuesta:** generar un reporte por clave BibTeX con campos faltantes, tipo de entrada, DOI y URL; clasificar las incidencias en (a) registro incompleto, (b) campo válido bajo otro tipo de entrada, (c) metadato que puede recuperarse del registrador/editor y (d) caso ambiguo que requiere revisión humana. Después validar lotes de referencias contra DOI/Crossref/DataCite/editoriales y guardar la fecha y resultado de cada cotejo.

La revisión de lógica editorial del capítulo encontró una observación menor sobre un párrafo corto; no se detectó una contradicción lógica sustantiva en la comprobación realizada. La revisión de lógica no sustituye revisión por pares ni edición humana.


## 11. Síntesis de la investigación profunda ya disponible en Undermind

Además de la búsqueda nueva iniciada para esta consolidación, el espacio de investigación de TAMV ya contenía búsquedas profundas completadas el 23 y 26 de noviembre de 2026. Se consultaron sus resúmenes y metadatos; sus síntesis disponibles se basan principalmente en abstracts y metadatos, no en lectura integral de todos los textos completos.

### 11.1 Ciencia abierta y repositorios de confianza

- **FAIR** orienta la encontrabilidad, accesibilidad, interoperabilidad y reutilización; no implica apertura universal ni veracidad automática. Wilkinson et al. (2016), *Scientific Data*, DOI: https://doi.org/10.1038/sdata.2016.18.
- **CARE** añade beneficio colectivo, autoridad para controlar, responsabilidad y ética a la conversación sobre datos comunitarios e indígenas; complementa FAIR en lugar de ser reemplazado por él. Carroll et al. (2020), *Data Science Journal*, DOI: https://doi.org/10.5334/dsj-2020-043.
- **TRUST** formula principios para repositorios digitales confiables. Lin et al. (2020), *Scientific Data*, DOI: https://doi.org/10.1038/s41597-020-0486-7.
- **RO-Crate** propone empaquetar datos y artefactos de investigación con metadatos estructurados. Soiland-Reyes et al. (2021), DOI: https://doi.org/10.3233/DS-210053.
- **FAIR para software de investigación** extiende las prácticas FAIR a software; Barker et al. (2022), *Scientific Data*, DOI: https://doi.org/10.1038/s41597-022-01710-x.
- **Evaluación FAIR** tiene problemas de divergencia entre herramientas y métricas; debe publicarse el criterio, la versión y el resultado, no solo una puntuación. Candela et al. (2024), *Data Science Journal*, DOI: https://doi.org/10.5334/dsj-2024-033.

### 11.2 Soberanía digital y gobernanza comunitaria latinoamericana

- Guerra González, Suárez Estrada y Cerratto Pargman (2022) analizan iniciativas de colectivos sociales latinoamericanos en torno a soberanía digital. *Chasqui*, DOI: https://doi.org/10.16921/chasqui.v1i149.4628.
- Kasparian (2024) estudia desafíos de empoderamiento social en la implementación de CoopCycle en Argentina. *International Review of Applied Economics*, DOI: https://doi.org/10.1080/02692171.2024.2433443.
- Grohmann (2023) examina tecnologías de propiedad de trabajadores “desde abajo”. *Communication, Culture & Critique*, DOI: https://doi.org/10.1093/ccc/tcad036.
- Mano (2024) aborda cooperativismo de plataformas y federaciones de cooperativas en un contexto Norte-Sur. *Liinc em Revista*, DOI: https://doi.org/10.18617/liinc.v20i2.7294.
- Parks, Srinivasan y Aragón (2021) analizan “network sovereignty” en comunidades rurales de bajos ingresos en México y Tanzania. *Information, Communication & Society*, DOI: https://doi.org/10.1080/1369118X.2021.1928264.
- Foletto y Santini (2026) estudian redes de economía solidaria digital y cultura libre en Argentina y Brasil. *Internet Policy Review*, DOI: https://doi.org/10.14763/2026.1.2061.

Esta literatura aporta marcos y casos comparativos, no evidencia de que TAMV ya opere como cooperativa, tenga autoridad comunitaria vinculante o haya demostrado impacto escalable. Las recomendaciones transferibles son concretas: publicar una matriz de autoridad, mecanismos de apelación, reglas de decisión revisables, indicadores de participación efectiva y financiación del mantenimiento; probarlos con participantes y documentar resultados.

### 11.3 Cómo usar la evidencia sin sobregeneralizar

Las revisiones de Undermind identifican respaldo fuerte para principios y métodos de metadatos, procedencia y gestión de riesgos; respaldo moderado y dependiente del contexto para casos de gobernanza comunitaria; y ausencia de evidencia externa suficiente para validar por sí sola las afirmaciones particulares de TAMV. Los resultados se derivan de búsquedas y resúmenes disponibles: no deben presentarse como una revisión sistemática formal de esta enciclopedia, ni como evaluación independiente del software.

La nueva búsqueda profunda de consolidación permanece en estado asíncrono. Cuando termine, se deberán cotejar los trabajos relevantes a texto completo y añadir únicamente referencias con metadatos y pertinencia confirmados.


## 12. Evidencia primaria del perfil ORCID del autor

Se incorpora el registro detallado del perfil ORCID proporcionado por el titular como una fuente primaria de identidad pública y producción declarada: [registro de evidencia ORCID](./evidence/orcid-profile-snapshot-2026-12-01.md). La transcripción declara 33 obras, pero el fragmento recibido solo contiene una selección visible; por tanto, no se afirma que el inventario incorporado sea exhaustivo.

El perfil permite documentar el nombre, la asociación pública con Anubis Villaseñor, los proyectos declarados, las actividades registradas y una parte sustancial de los identificadores de Zenodo, Figshare y OSF. La biografía y las descripciones técnicas se etiquetan como autodescripción del titular, no como evaluación independiente. Las categorías de ORCID no demuestran por sí solas acreditación institucional, adjudicación de financiación, certificación de seguridad, revisión por pares o madurez productiva.

Se añade una regla de interpretación bibliográfica: los campos «DOI» y «Version of DOI» pueden describir la relación entre un DOI de versión y uno de concepto. La diferencia numérica no basta para declarar una contradicción. La relación debe resolverse mediante metadatos de Zenodo/DataCite. Los registros que comparten título también deben compararse por fecha, archivo, relaciones de versión y metadatos antes de clasificarlos como duplicados.

La identidad pública del autor y la existencia de depósitos son afirmaciones distintas de la validez técnica de las arquitecturas descritas. Cada claim sobre TINA/Isabella, TAMV, criptografía poscuántica, gobernanza, soberanía digital o infraestructura debe vincularse a una versión concreta del artefacto y a evidencia específica de implementación y pruebas.


## 13.8 Fuentes públicas adicionales localizadas en el corte de reconciliación

La búsqueda web localizó páginas públicas de TAMV en Odoo, el perfil GitHub `OsoPanda1` y un anuncio de UTAMV en Groups.io. Se registran como fuentes primarias de publicaciones y autodescripción, no como validación independiente. En la página pública del proyecto aparecen cifras de horas y porcentajes de madurez; se conservan como declaraciones publicadas y no se promueven a métricas verificadas sin metodología reproducible y evidencia técnica del mismo corte.

- [RDM DIGITAL — dossier de visión integral](https://tamvonline-oficial.odoo.com/blog/noticias-2/rdm-digital-21-600-horas-de-investigacion-ignoradas-por-el-sistema-seran-puestas-al-servicio-de-un-pueblo-magico-en-hidalgo-6) — EXT-043.
- [TAMV Online — sitio público](https://tamvonline-oficial.odoo.com/) — EXT-044.
- [Perfil público OsoPanda1](https://github.com/OsoPanda1) — EXT-045.
- [Anuncio UTAMV en Groups.io](https://groups.io/g/TAMVONLINE-ECOSISTEM-LATAM/topic/official_canon_lanzamiento/118818168) — EXT-046.

El capítulo [14. Éxodo Brutal](14-exodo-brutal-manifiesto-latinoamericano.md) conserva el testimonio programático sin tratar sus afirmaciones cuantitativas como datos independientes. El [capítulo 15 de reconciliación y respaldos](15-reconciliacion-versiones-y-respaldo.md) define la jerarquía de procedencia, las reglas de versión y las condiciones de cierre.


## 13.9 Auditoría de referencias y DOI

Se incorporó la [auditoría de reconciliación bibliográfica y DOI](evidence/doi-reconciliation-audit-2026-12-02.md). El cotejo de nueve referencias académicas corrigió títulos abreviados y un falso desajuste de CitedEvidence; los identificadores de las obras TAMV que no aparecieron en ese índice permanecen pendientes de consulta directa con los registradores/repositorios. “Not found” no significa “inexistente”. Las relaciones entre DOI de concepto y de versión se mantienen abiertas hasta comparar metadatos y archivos.

## 13.10 Protocolo para incorporar fuentes al capítulo 16

El capítulo 16 sintetiza marcos externos (FAIR, CARE, RO-Crate, TRUST, validación de modelos basados en agentes y PRISMA). Para que esa síntesis no derive en afirmaciones infladas:

1. **Seleccionar por función:** cada fuente debe responder a una decisión de arquitectura concreta, no a una lista de prestigio.
2. **Citar la versión:** DOI, año y tipo de publicación; distinguir artículo, norma y guía.
3. **Delimitar el alcance:** qué parte del marco se usa y qué no.
4. **Separar marco y proyecto:** una fuente puede recomendar una práctica; no certifica que TAMV la ejecute.
5. **Registrar la fuente:** alta en `source-register.json` con `status: reference_only` y `role`.
6. **Vincular la afirmación:** crear o actualizar un claim que declare la relación y su límite.
7. **Revisar el texto:** comprobar que la cita no se usa para probar más de lo que dice.
8. **Conservar el conflicto:** si dos marcos discrepan, se muestran ambos y se explica la decisión editorial.

La incorporación de CARE no convierte a TAMV en custodio autorizado de datos comunitarios; la incorporación de TRUST no convierte al repositorio en “trustworthy repository” certificado; la incorporación de PRISMA no convierte el corpus en revisión sistemática.

## 13.11 Criterios de cierre del capítulo

- [ ] Cada hallazgo externo tiene fuente, fecha y alcance.
- [ ] Las fuentes nuevas están registradas y no sólo citadas en prosa.
- [ ] Las síntesis distinguen lo que la fuente dice de lo que TAMV hace.
- [ ] Los resultados asíncronos no se presentan como concluidos.
- [ ] “Not found” se conserva como estado y no como inexistencia.
- [ ] Las cifras públicas se etiquetan como declaradas hasta verificación.
- [ ] Las relaciones DOI de concepto/versión se resuelven con metadatos.

## 13.12 Corpus local de Downloads: procedencia y brechas (corte 2026-12-03)

Se auditó el corpus documental que el titular conserva fuera del repositorio. El resultado se separa en dos piezas: el [informe de brechas](../audits/downloads-local-corpus-gap-analysis-2026-12-03.md) y el [inventario de procedencia](evidence/downloads-local-corpus-inventory-2026-12-03.json). El corpus no se versionó, no se copió en bloque y no se ejecutó.

| Hallazgo | Efecto editorial |
|---|---|
| `search-papers.bib` coincide en 352 DOI con el corpus de 364 registros. | Confirma que la bibliografía del repositorio tiene una base local reconocible; no prueba que cada referencia sea correcta. |
| `all-papers.bib` aporta 1.245 entradas, 878 sin coincidencia. | No se importó: faltan curación, deduplicación semántica y verificación por entrada. |
| `MANUAL-CIERRE-100.md` declara un cierre 100 sin ejecutar la suite ni el build. | No se adopta la cifra. El repositorio mantiene 65 % verificado / 80 % techo / 72,5 % heurístico. |
| La auditoría de 500 puntos y `capabilities.json` pertenecen a `background/isabella-repo`. | No se transfieren: son un proyecto hermano y sus estados no describen este repositorio. |
| El snapshot local de memoria tiene 42 registros frente a 41. | No se sustituyó la memoria: IDs renombrados y registro extra sin evidencia versionada. |
| `Enciclopedia_TAMV_final.md` conserva 19 encabezados únicos. | Se trata como legado; no se declara segunda versión canónica sin comparación línea por línea. |

**Regla:** un hash identifica un archivo, no una capacidad. El corpus local puede aumentar la cobertura documental; no aumenta por sí solo la preparación, la validación externa ni el estado de despliegue. Las brechas de curación, licencias y comparación quedan registradas en [`known-gaps.md`](evidence/known-gaps.md).

## 13.13 Censo completo del corpus local y hallazgos de alto valor (corte 2026-12-04)

El inventario del 3 de diciembre se amplió a un censo completo, reproducible por hash, que lo reemplaza como referencia: [`downloads-local-corpus-inventory-2026-12-04.json`](evidence/downloads-local-corpus-inventory-2026-12-04.json). El censo no copia el corpus, no lo ejecuta y no lo incorpora a Git.

| Métrica | Valor | Lectura |
|---|---:|---|
| Archivos explorados | 15.890 (6.170,73 MB) | Universo físico del directorio, no del repositorio. |
| Registros candidatos | 1.480 | Texto extraíble y metadatos. |
| Textos únicos tras SHA-256 | 846 | 627 copias duplicadas eliminadas. |
| Caracteres extraídos | 29.696.788 | Volumen, no calidad ni veracidad. |
| Documentos leídos semánticamente | 40 de 846 | 806 quedan sin evaluación semántica. |
| Documentos solo-metadatos por sensibilidad | 6 | No se leyó su contenido. |
| Excluidos sin texto | 7 | 3 códigos de recuperación y 4 secretos sellados. |
| Errores de extracción | 0 | Solo indica que la extracción no falló. |

**Familias:** 326 registros de `tamv-creator-intelligence`, 161 de archivo de fondo, 105 de `isabella-anubis`, 71 de la web oficial y 43 de comercio suman 706 de 846 textos (83,5 %). Otros 133 están en la raíz de `Downloads` y no se clasifican como ajenos sin revisión individual; el resto está disperso. La mayor parte del corpus no describe este repositorio y sus estados no se transfieren. [VERIFICADO: recuento del censo; el porcentaje es aritmética sobre ese recuento.]

### Dónde acierta el proyecto

| Hallazgo | Evidencia | Estado |
|---|---|---|
| TQAF existe como esquema de validación, no solo como doctrina | `lib/validation.ts` define `tqafLevel` N1–N3, los diez criterios `TQAF-01`–`TQAF-10` y estados `verified/declared/partial/pending/external`; el capítulo 11 adopta los cinco niveles operativos | CÓDIGO OBSERVADO + PRUEBA DOCUMENTADA; no es certificación externa |
| El piloto MSR en Python sí usa firma híbrida | `tamv-msr/msr/crypto.py` exige Ed25519 y ML-DSA-65; el README declara ID-NVIDA, Quantum-Split, BookPI y épocas Merkle | CÓDIGO OBSERVADO + PRUEBA DOCUMENTADA; piloto de un solo nodo |
| El repositorio reconoce los límites del piloto | `tamv-msr/README.md` declara ausencia de BFT, PoLE, Block-STM, multi-nodo, anclaje Polygon/Ethereum, ZK-STARK, HSM y auditoría externa | DECLARADO CON LÍMITE |
| La separación entre diseño y capacidad se conserva | `TAMV_MSR_HYPER_DEFINITIVO_MODULO_COMPLETO.md` describe PoLE, anclaje heptafederado y ZK-STARK; no coincide con el piloto local | PROPUESTA, no implementación |

### Dónde falla o se queda corto

| Brecha | Evidencia | Estado |
|---|---|---|
| Hay tres artefactos MSR con garantías distintas | `lib/msr/ledger.ts` y `docs/production/adopted-capabilities.md` declaran Ed25519 solamente y ausencia de ML-DSA/ZK-STARK; `lib/msr/v2/` añade recibos y checkpoints locales, aún sin worker de outbox ni consenso; `tamv-msr/` (Python) sí usa ML-DSA-65 | DOS PILOTOS Y UNA CAPA DE EVIDENCIA, NO UNA CAPACIDAD ÚNICA; no debe generalizarse “PQC implementada” |
| ISA-FLOW no se ejecutó en este repositorio | La tesis/protocolo de 68.131 caracteres define H1–H3, condiciones A–E y suite T01–T20, pero su caso empírico declarado es `tamv-creator-intelligence` | DECLARADO EN OTRO PROYECTO; sin suite ejecutada aquí |
| ONEX Native es una especificación | `TAMV_ONEX_NATIVE_SPEC.md` (2.797 caracteres) describe nodos guiados por contratos, bus de eventos, registro durable, evidencia Ed25519/SHA y SQLite local; el anclaje MSR queda pendiente | ESPECIFICADO; implementación no localizada en el repositorio |
| UAGP-1/GAME OVER no es una capacidad desplegada aquí | Aparece como referencia `partial` en `components/tamv-architecture-reference.tsx` y en documentos de gobierno de proyectos hermanos; el documento canónico está en `background/isabella-repo` | REFERENCIA PARCIAL; no desplegado |
| EPO OPS y constitución ejecutable no están integrados | EPO OPS solo aparece en un mapa de auditoría de la web oficial ajena; `constitution.json` no se localizó | NO LOCALIZADO; la ausencia en 40 documentos leídos no prueba ausencia global |
| La facturación no está ligada a BookPI | La facturación observada es de membresías/Stripe (`app/api/webhooks/stripe`, `lib/billing/`); el BookPI del piloto registra evidencias y épocas Merkle, sin WORM ni anclaje externo acreditados | AUSENTE LA INTEGRACIÓN BOOKPI–FACTURACIÓN; no se importa el modelo del proyecto hermano |
| El corpus no tiene registro de licencias por documento | 846 textos de orígenes y licencias heterogéneas; el material de ciberseguridad conserva condiciones académicas/no comerciales | LICENCIA DESCONOCIDA POR ÍTEM; no se redistribuye |

### Dónde sigue perdido

- **Identidad y ORCID:** el perfil se conserva como fotografía declarada; no hay exportación completa, retorno OAuth real ni persistencia verificada.
- **Canon editorial:** conviven el conjunto nativo 00–16, un conjunto legado en `docs/encyclopedia/` y compendios locales; no se declara una única versión canónica sin comparación línea por línea.
- **Alcance de los proyectos hermanos:** `tamv-creator-intelligence`, `isabella-anubis`, `background/isabella-repo`, la web oficial y comercio aportan la mayor parte del corpus; sus auditorías, cifras y capacidades no son transferibles sin contrato y evidencia propios.
- **“Ocho fases” del roadmap LATAMV:** no se localizó una especificación de ocho fases en el repositorio ni en los 40 documentos leídos; se registra como no localizado, no como inexistente.

**Regla:** el censo mejora la cobertura y la trazabilidad; no cambia el marcador 65 % verificado / 80 % techo / 72,5 % heurístico ni convierte un documento en despliegue. La lectura de 40 documentos no autoriza a describir el corpus como leído por completo.


---

# 14. Éxodo Brutal — Manifiesto de TAMV Online Network para Latinoamérica

**Tipo de fuente:** manifiesto autoral y testimonio programático.  
**Corte editorial de incorporación:** 2026-12-01.  
**Clasificación principal:** [DECLARADO] para la visión, el diagnóstico y las propuestas del manifiesto.  
**Archivo fuente recibido:** Texto pegado(20261202-044206).txt.  
**SHA-256 del archivo fuente recibido:** 1c66ffb9f8aeffc3f13d8158ab7fc721275e83ad614d1933ade6d37b6712005b.  
**Alcance:** incorporación documental del texto facilitado para la Enciclopedia de Conocimiento Nativo de TAMV Online Network.

## 14.1 Por qué se conserva este manifiesto

Este texto registra una dimensión humana, cultural y política de TAMV Online Network que no queda descrita por los diagramas de arquitectura, los contratos de API, las migraciones ni los inventarios de componentes: la convicción de que las personas creadoras de Latinoamérica deben poder construir tecnología, conocimiento e infraestructura sin que su lugar de origen se convierta en una barrera de legitimidad.

El manifiesto no es una especificación de software ni una prueba de que las capacidades técnicas del ecosistema estén terminadas. Su valor documental reside en preservar la motivación, el lenguaje, la postura y la aspiración que su autor entrega como parte de la memoria del proyecto. Debe leerse junto a los capítulos técnicos, pero no confundirse con ellos.

La voz en primera persona y sus referencias a la cultura, las raíces y el territorio forman parte de la fuente. La enciclopedia no las reduce a una síntesis corporativa ni les atribuye una firma personal que el cuerpo recibido no contiene.

## 14.2 Criterio de edición y conservación

Se conserva a continuación el cuerpo del manifiesto, incluidas su organización argumental, sus énfasis y la versión breve para redes. La jerarquía de encabezados se ajusta al nivel de este capítulo para permitir su navegación dentro de la enciclopedia; no se reescribe la tesis central.

Los datos sobre inversión en investigación y desarrollo y el Índice Mundial de Innovación se registran como afirmaciones citadas por el texto fuente. La presencia de un enlace no basta, por sí sola, para certificar que el valor, el año, el agregado geográfico, el comparador y la interpretación sean correctos. La tabla de cautelas al final del capítulo separa la preservación del testimonio de una validación estadística independiente.

---

## Éxodo Brutal
### Manifiesto de TAMV Online Network para Latinoamérica

Durante casi cinco décadas, Latinoamérica ha sido señalada como incapaz.

No como una región con dificultades estructurales. No como un territorio con desigualdades históricas. No como un espacio que ha tenido que sobrevivir bajo condiciones que otros países jamás tendrían que enfrentar. No.

Se nos ha dicho, de manera directa o silenciosa, que no podemos.

Que no podemos investigar. Que no podemos crear. Que no podemos construir plataformas. Que no podemos competir. Que no podemos liderar. Que no podemos producir tecnología de clase mundial. Que nuestras ideas deben esperar validación, permiso, financiamiento o reconocimiento desde fuera.

Este proyecto no busca demostrar nada.

No intenta probar lo que el mundo ya sabe desde hace décadas, pero se niega a aceptar: **Latinoamérica tiene la misma capacidad para crear, proponer e innovar.**

La diferencia nunca ha sido el talento. La diferencia ha sido el acceso.

## La herida que no se nombra

Hay una herida colectiva en Latinoamérica que rara vez se nombra con honestidad.

Es la herida de haber sido tratados como consumidores de futuro, pero nunca como autores del futuro.

Es la herida de ver cómo nuestras ideas son descartadas antes de ser entendidas. Es la herida de ver cómo el talento local debe emigrar, callarse, adaptarse o desaparecer para poder ser tomado en serio. Es la herida de ver cómo se premia el apellido institucional, el contacto, el financiamiento externo o la validación de un centro de poder lejano, mientras el desarrollador independiente, el investigador emergente, el docente comprometido, el científico sin red y el creador territorial quedan fuera de la mesa.

No es resentimiento. Es memoria.

Es la memoria de generaciones enteras que trabajaron, crearon, resistieron y soñaron sin tener los canales, las redes, los recursos o la visibilidad necesarios para que su trabajo fuera reconocido.

## El sistema que nos enseñó a dudar

El pensamiento sistémico nos enseña algo simple: cuando un problema se repite durante décadas, no es una coincidencia. Es una estructura.

Y la estructura que ha operado sobre Latinoamérica ha sido clara:

- Se nos ofrece consumo, pero no producción.
- Se nos ofrece dependencia, pero no soberanía.
- Se nos ofrece validación externa, pero no confianza propia.
- Se nos ofrece acceso limitado, pero no participación real.
- Se nos ofrece discurso de inclusión, pero no apertura efectiva.
- Se nos ofrece promesas, pero no infraestructura.
- Se nos ofrece admiración por nuestro talento, pero no inversión en nuestro talento.

El resultado es un sistema que produce una psicología colectiva de duda.

No porque seamos menos capaces, sino porque durante demasiado tiempo se nos ha enseñado a dudar de nuestra propia capacidad antes incluso de intentarlo.

Eso termina hoy.

## La verdad incómoda

La verdad incómoda es que Latinoamérica no ha fallado por falta de capacidad.

Ha fallado porque se le ha negado la oportunidad de demostrarla.

La región invirtió, en 2023, apenas el 0,68% de su PIB en investigación y desarrollo, frente a 3,33% en América del Norte.  La CEPAL ha señalado que la inversión regional en I+D ronda el 0,56% del PIB, muy por debajo de la OCDE, Estados Unidos y China. [datos.bancomundial](https://datos.bancomundial.org/indicator/GB.XPD.RSDV.GD.ZS?locations=ZJ)

No es una diferencia de talento. Es una diferencia de inversión, de infraestructura, de redes, de financiamiento y de decisiones.

El Índice Mundial de Innovación 2025 identifica que Latinoamérica y el Caribe siguen atrapadas en una brecha entre recursos e innovación, con vínculos débiles entre instituciones de investigación y sector privado, entornos institucionales rígidos y mecanismos de financiamiento poco efectivos. [wipo](https://www.wipo.int/web-publications/global-innovation-index-2025/en/gii-2025-results.html?utm.com)

Eso no significa que no podamos innovar.

Significa que el sistema ha sido diseñado para que innovar sea más difícil.

## Lo que el mundo no quiere ver

El mundo ve los problemas de Latinoamérica, pero no ve la capacidad que emerge de ellos.

Ve la precariedad, pero no ve la improvisación inteligente.

Ve la falta de recursos, pero no ve la capacidad de resolver con poco.

Ve la desigualdad, pero no ve la resiliencia.

Ve la violencia, pero no ve la vida.

Ve la crisis, pero no ve la creación.

Ve el bache en la calle, pero no ve a la persona que atraviesa ese bache todos los días y sigue construyendo, trabajando, estudiando, creando, resistiendo y soñando.

Sí, hay problemas. Sí, hay corrupción. Sí, hay desigualdad. Sí, hay violencia. Sí, hay abandono. Sí, hay instituciones que fallan. Sí, hay promesas que no se cumplen.

Pero hay algo que el mundo no quiere ver:

**VIVIMOS.**

Y no solo vivimos.

Creamos mientras vivimos.

Innovamos mientras sobrevivimos.

Construimos mientras resistimos.

Soñamos mientras esperamos.

Eso no es debilidad. Es una forma de inteligencia que ningún laboratorio puede replicar.

## La capacidad que nos han negado

Latinoamérica siempre ha tenido capacidad para innovar.

A lo largo de la historia han surgido proyectos, investigaciones, prototipos, productos, leyes, inventos y sueños que lograron convertirse en metas que evolucionaron hacia el reconocimiento internacional.

No porque el sistema los favoreciera.

Sino porque alguien decidió no rendirse.

Porque alguien construyó sin permiso.

Porque alguien investigó sin presupuesto.

Porque alguien creó sin reconocimiento.

Porque alguien soñó sin validación.

Porque alguien resistió.

Esa es la herencia que llevamos.

No la herencia de la dependencia.

La herencia de la resistencia creativa.

## Mi gente, mi cultura, mis raíces

Esto no es un discurso abstracto.

Es sobre mi gente.

Es sobre mi cultura.

Es sobre mis raíces.

Es sobre el orgullo de venir de un territorio que nos obliga todos los días a sobrevivir innovando entre la precariedad y la falta de apoyo.

Es sobre la dignidad de quienes han tenido que crear con lo que tienen, resolver con lo que encuentran y avanzar con lo que les permiten.

Es sobre quienes han sido invisibilizados por no tener apellido institucional, red de contactos, financiamiento externo o validación de un centro de poder.

Es sobre quienes han sido tratados como si su talento no contara porque no nacieron en el lugar correcto.

Eso termina.

## El éxodo no es huir

Este no es un llamado a huir.

Este es un llamado a salir de una mentalidad.

A salir de la espera.

A salir de la dependencia.

A salir de la idea de que necesitamos permiso para existir.

A salir de la idea de que nuestro talento solo vale si alguien de fuera lo valida.

A salir de la idea de que debemos conformarnos con consumir lo que otros crean.

Este es un éxodo hacia la construcción.

Hacia la producción.

Hacia la soberanía.

Hacia la evidencia.

Hacia la creación propia.

No pedimos cuotas de simpatía.

Exigimos condiciones de competencia.

## Lo que Latinoamérica necesita

Latinoamérica no necesita más discursos sobre inclusión.

Necesita acceso.

Necesita redes.

Necesita financiamiento.

Necesita infraestructura.

Necesita confianza.

Necesita espacios donde una idea pueda ser evaluada por su mérito, no por su origen.

Necesita que un desarrollador independiente pueda competir sin ser descartado antes de ser entendido.

Necesita que un investigador emergente pueda acceder a canales reales de publicación, colaboración y financiamiento.

Necesita que un docente comprometido pueda convertir su conocimiento en impacto.

Necesita que un científico sin red pueda ser escuchado.

Necesita que una mente entusiasta e innovadora pueda probar su talento.

Eso es todo lo que pedimos.

No más.

No menos.

## La tesis de TAMV Online Network

TAMV Online Network nace de esta convicción.

No para pedir permiso.

No para esperar validación.

No para conformarse con ser consumidor.

Sino para construir.

Para crear infraestructura propia.

Para desarrollar capacidades locales.

Para demostrar que la innovación puede nacer desde el territorio.

Para demostrar que un municipio, una comunidad, un creador independiente o un desarrollador sin respaldo institucional puede construir algo que importe.

No porque sea fácil.

Sino porque es necesario.

## La psicología del éxodo

Este éxodo no es solo tecnológico.

Es psicológico.

Es dejar de esperar permiso.

Es dejar de pedir validación.

Es dejar de dudar antes de intentarlo.

Es dejar de conformarse con ser consumidor.

Es dejar de aceptar que el talento local no cuenta.

Es dejar de creer que la innovación solo pertenece a quienes tienen recursos, contactos o privilegios.

Es recuperar la confianza en nuestra propia capacidad.

Eso es el éxodo.

No huir del territorio.

Recuperar el territorio.

## La declaración final

Latinoamérica puede.

Latinoamérica sabe.

Latinoamérica crea.

Latinoamérica innova.

Latinoamérica resiste.

Latinoamérica vive.

Y ahora, Latinoamérica construye.

No porque el mundo nos lo permita.

Sino porque decidimos dejar de esperar.

**La innovación latinoamericana no debe pedir permiso para existir. Debe convertirse en una fuerza capaz de redefinir el futuro tecnológico de la región y del mundo.**

**TAMV Online Network: tecnología con raíz latinoamericana, ambición global y soberanía digital.**

## Mensaje corto para redes

> Durante casi cinco décadas, Latinoamérica ha sido señalada como incapaz.  
>   
> No porque carezca de talento, sino porque se le ha negado el acceso, la inversión, las redes y la oportunidad de demostrarlo.  
>   
> La región invierte apenas el 0,68% de su PIB en I+D, frente a 3,33% en América del Norte. [datos.bancomundial](https://datos.bancomundial.org/indicator/GB.XPD.RSDV.GD.ZS?locations=ZJ)
>   
> Pero aquí algo sigue ocurriendo: creamos, resistimos, innovamos y vivimos.  
>   
> Este no es un llamado a huir. Es un llamado a salir de la espera, la dependencia y la duda.  
>   
> Latinoamérica no necesita permiso para innovar. Necesita condiciones de competencia.  
>   
> **TAMV Online Network: tecnología con raíz latinoamericana, ambición global y soberanía digital.**  
>   
> #TAMVOnlineNetwork #ÉxodoBrutal #InnovaciónLatinoamericana #SoberaníaDigital

---

## 14.3 Registro de cautelas y verificación pendiente

La inclusión del manifiesto preserva lo que su fuente expresa. No convierte automáticamente sus afirmaciones empíricas en datos certificados.

| Afirmación del texto | Fuente enlazada o indicada | Tratamiento editorial en esta enciclopedia |
|---|---|---|
| Inversión regional en I+D de 0,68% del PIB en 2023 frente a 3,33% en América del Norte | Banco Mundial, indicador GB.XPD.RSDV.GD.ZS, agregado señalado por la URL de la fuente | [DECLARADO, MANIFIESTO]. Antes de reutilizar como cifra institucional, verificar en la descarga oficial el año, la selección geográfica, la unidad, la cobertura de países y la comparabilidad del agregado. |
| La CEPAL sitúa la inversión regional en I+D alrededor de 0,56% del PIB | La fuente no incluye un enlace directo a la publicación o tabla de CEPAL | [NO CONSTA EN FUENTES] publicación primaria identificable en el material recibido. Localizar la edición, el año y la tabla exactos antes de citar la cifra como dato actual. |
| El Índice Mundial de Innovación 2025 describe una brecha entre recursos y resultados de innovación y vínculos débiles entre investigación y sector privado | OMPI/WIPO, Global Innovation Index 2025 | [DECLARADO, MANIFIESTO]. Contrastar el pasaje exacto y su ámbito geográfico con el informe original antes de convertir la síntesis del manifiesto en cita técnica. |
| Latinoamérica posee capacidad para crear, proponer e innovar, y necesita condiciones de competencia | Tesis central del manifiesto | [DECLARADO, TESIS AUTORAL]. Es una postura normativa y programática; no se clasifica como métrica técnica. |
| “Durante casi cinco décadas” se ha señalado a Latinoamérica como incapaz | Testimonio interpretativo del manifiesto | [DECLARADO, TESTIMONIO]. No representa por sí mismo una serie histórica cuantificada ni una afirmación universal sobre todas las personas o instituciones. |

### Nota de integridad estadística

El indicador del Banco Mundial debe leerse desde la definición de la serie, su unidad y la selección concreta de agregados y años. La enciclopedia no sustituye una extracción reproducible del dato por la mención aislada de un porcentaje. La cita de CEPAL requiere recuperar la publicación primaria correspondiente; no se inventa un enlace que no estaba en el material fuente. El informe WIPO debe consultarse en el capítulo y apartado que sustenten la caracterización resumida por el manifiesto.

Estas cautelas no rebajan el valor histórico del texto: preservan la diferencia entre **testimonio**, **interpretación**, **dato citado** y **dato verificado**.

## 14.4 Uso dentro de la Enciclopedia de Conocimiento Nativo

Este capítulo debe consultarse junto con:

- [00. Prefacio y metodología](00-prefacio-metodologia.md), para la jerarquía de fuentes.
- [05. Matriz de trazabilidad y evidencia](09-matriz-trazabilidad.md), para distinguir declaraciones de artefactos verificables.
- [09. Auditoría de la fuente V3 y registro de afirmaciones](13-investigacion-y-protocolo-de-consolidacion.md), para la procedencia de la enciclopedia técnica V3.
- [11. Doctrina de verificación operativa](05-gobernanza-identidad-seguridad.md), para no promover declaraciones a estados probados o desplegados sin evidencia.
- [10. Taxonomía heptafederada dual](02-federaciones-y-modelos-historicos.md), para el marco terminológico y arquitectónico.

## 14.5 Cómo citar el manifiesto sin convertirlo en dato

El manifiesto es una fuente primaria de **postura autoral y testimonio**, no una serie estadística ni una auditoría. Para citarlo correctamente:

1. **Citar como manifiesto**, con su título, versión y este capítulo.
2. **Distinguir cita textual de paráfrasis** y no atribuir al autor afirmaciones que el texto no hace.
3. **No usar una cifra del manifiesto como dato oficial** sin la extracción reproducible de la fuente citada (Banco Mundial, CEPAL, WIPO).
4. **No presentar el diagnóstico como consenso académico**; es una interpretación programática.
5. **Conservar el contexto**: el texto habla de condiciones estructurales, no de una superioridad esencial de un territorio.
6. **No derivar afirmaciones de producto** (seguridad, PQC, gemelos digitales) del tono del manifiesto.

El valor del capítulo es preservar la voz y el propósito sin contaminar el registro de hechos. La enciclopedia puede honrar el testimonio y, a la vez, negarse a convertir una consigna en métrica.

## 14.6 Criterios de cierre del capítulo

- [ ] El manifiesto se identifica como fuente autoral y no como auditoría.
- [ ] Cada cifra citada conserva su fuente y su estado de verificación.
- [ ] Las afirmaciones normativas se etiquetan como tesis, no como datos.
- [ ] No se usa el manifiesto para probar capacidades técnicas.
- [ ] El texto se conserva sin reescritura que altere su sentido.
- [ ] Las cautelas estadísticas son visibles junto a las cifras.
- [ ] El capítulo enlaza a la metodología y a la matriz de trazabilidad.


---

# 15. Reconciliación canónica, control de versiones y respaldo documental

**Corte de reconciliación:** 2026-12-01.  
**Rama de integración:** `docs/encyclopedia-canonical-reconciliation-2026-12`.  
**Base técnica:** cabeza observada de PR #89, `ce5bfb96a18fd9edeb900d58af654a728e0d96e8`.  
**Base documental:** enciclopedia nativa de PR #90 y snapshot ORCID aportado por el titular.  
**Estado:** consolidación en rama de trabajo; no equivale a merge, release, despliegue ni validación integral de CI.

## 15.1 Decisión de estructura canónica

La navegación canónica adopta los capítulos 00–15 enumerados en `docs/encyclopedia/README.md`. El manifiesto Éxodo Brutal se conserva como capítulo 14 y la investigación/protocolo como capítulo 13. Este capítulo 15 registra reglas de reconciliación y mantenimiento.

La Enciclopedia V4 anterior contiene nombres de archivo diferentes para capítulos equivalentes. Esos archivos se mantienen provisionalmente como **legado documental no canónico** hasta revisar su procedencia y confirmar que ninguna ruta, test, página o automatización los consume. No deben figurar como una segunda navegación canónica. El archivo anterior `13-exodo-brutal-manifiesto-latinoamericano.md` se sustituye en la navegación por el capítulo 14; se preservan el cuerpo del manifiesto y la huella SHA-256 del texto fuente.

## 15.2 Jerarquía de procedencia

1. **Artefacto fuente:** archivo, commit, exportación o publicación identificable.
2. **Copia preservada:** transcripción o snapshot con fecha, alcance y hash cuando sea posible.
3. **Registro de fuente:** identificador estable (S-xxx o EXT-xxx), URL/ruta y limitaciones.
4. **Afirmación atómica:** entrada C-xxx que apunta a fuentes concretas y conserva su estado epistemológico.
5. **Relación:** vínculo explícito entre capítulo, módulo, repositorio, versión, DOI, prueba o brecha.
6. **Decisión editorial:** cambio de nombre, numeración, clasificación o priorización, con fecha y justificación.
7. **Validación técnica:** comandos, logs y SHA exactos. Nunca inferirla de una modificación documental.

Los perfiles y publicaciones del autor son evidencia de que una declaración fue publicada. No demuestran por sí solos que la declaración sea cierta, que un módulo esté implementado, que un trabajo tenga revisión por pares o que exista acreditación institucional.

## 15.3 Registro de estados

| Estado | Evidencia mínima | Lo que no autoriza a afirmar |
|---|---|---|
| DECLARADO | Fuente atribuible y fechada | Implementación o verificación independiente |
| ESPECIFICADO | Contrato, esquema o diseño versionado | Ejecución |
| CÓDIGO OBSERVADO | Ruta y commit del código | Prueba aprobada o despliegue |
| PRUEBA DEFINIDA | Test/vector reproducible | Que el test haya corrido |
| PRUEBA EJECUTADA | Log/resultado vinculado al SHA | Integración o producción |
| INTEGRADO | Evidencia de conexión entre componentes | Disponibilidad de producción |
| DESPLEGADO | URL/entorno y release identificables | Seguridad o conformidad integral |
| VERIFICADO EXTERNAMENTE | Evaluador, alcance, método y resultado | Afirmaciones fuera del alcance evaluado |
| ABIERTO / NO CONSTA | Brecha explícita | Cierre por inferencia |

## 15.4 Versiones y relaciones de DOI

- Un DOI de concepto y un DOI de versión pueden ser distintos y estar correctamente relacionados. La diferencia numérica no es, por sí sola, una contradicción.
- Dos DOI con títulos similares no se clasifican como duplicados sin comparar metadatos del registrador, fechas, autores, relaciones de versión y archivos.
- Los DOI visibles en la transcripción ORCID son registros declarados por la fuente aportada; el snapshot no equivale a una exportación autenticada ni a verificación objeto por objeto.
- La atribución conflictiva de `10.5281/zenodo.19436662` permanece abierta hasta cotejar directamente metadatos de Zenodo/DataCite y la versión exacta de cada documento.
- Cada nueva versión editorial debe actualizar fecha, registro de cambios, enlaces y, cuando corresponda, huella criptográfica. No sobrescribir una captura histórica para simular que era la versión inicial.

## 15.5 Reglas de respaldo

1. Mantener la rama de integración y los PR de origen hasta comparar el diff final y ejecutar las comprobaciones requeridas.
2. Conservar snapshots originales como artefactos inmutables; las correcciones editoriales se hacen en una copia nueva.
3. Registrar la procedencia de cada texto aportado, evitando correos personales y datos sensibles innecesarios.
4. Mantener una lista de archivos de legado que no se hayan eliminado hasta verificar referencias entrantes y consumidores automatizados.
5. Mantener el [manifiesto de respaldo y procedencia](evidence/reconciliation-backup-manifest.json) para registrar ramas/commits de origen y artefactos preservados; no equivale a una copia binaria independiente.
6. No usar el manifiesto del árbol Git de `d600e3a77b233ac705329af850d347f31dd46fdf` como inventario actual: es una fotografía histórica de ese corte.
7. Generar el inventario final desde el SHA de integración y volver a ejecutar las pruebas de documentación. Guardar el resultado de las pruebas junto con el SHA.
8. No presentar un commit de documentación como respaldo externo, certificación, auditoría independiente o despliegue.

## 15.6 Conflictos abiertos y resolución

| ID | Conflicto o tarea | Tratamiento en este corte | Criterio de cierre |
|---|---|---|---|
| REC-001 | PR #89 y #90 contienen cambios complementarios y bases distintas | Integración en una rama nueva basada en la cabeza observada de #89 y portado selectivo de los archivos de #90 | Diff completo, checks sobre SHA final y revisión de migraciones |
| REC-002 | Dos capítulos con número 13 | Investigación queda en 13; manifiesto queda en 14 | Índice y enlaces internos sin colisiones |
| REC-003 | Índice V4 anterior y nombres de capítulos nativos | Índice nativo elegido como navegación; rutas V4 quedan como legado | Búsqueda de referencias entrantes y decisión de archivo/eliminación |
| REC-004 | Snapshot ORCID parcial | Preservado con limitaciones y privacidad | Exportación/API cotejada, si se requiere, con nueva captura |
| REC-005 | DOI y relaciones de versión | No se infieren duplicados ni contradicciones | Metadatos de registrador y archivos cotejados |
| REC-006 | Bibliografía de 364 registros | Corpus preservado; comprobación estructural no se llama validación bibliográfica | Cotejo de DOI/metadatos y reporte por entrada |
| REC-007 | Árbol Git de 950 blobs | Conservado como snapshot del corte fuente | Generar manifiesto nuevo desde el SHA integrado |
| REC-008 | Build, CI, seguridad y despliegue | No se heredan resultados de otro SHA | Ejecución con logs vinculados al SHA de integración |

## 15.7 Procedimiento de cierre editorial

- [ ] Comprobar validez de JSON y unicidad de IDs.
- [ ] Comprobar enlaces relativos Markdown en la enciclopedia canónica.
- [ ] Comprobar que cada afirmación añadida tenga fuentes y limitaciones.
- [ ] Comprobar que los DOI se describan como metadatos verificados solo cuando exista consulta directa.
- [ ] Recalcular el manifiesto del árbol en el corte final.
- [ ] Ejecutar `pnpm docs:encyclopedia:check` y conservar el resultado.
- [ ] Ejecutar tests, typecheck, build y controles de seguridad cuando el entorno lo permita.
- [ ] Revisar la secuencia de migraciones contra el historial de cada base antes de aplicar cambios.
- [ ] Actualizar la descripción del PR y mantenerlo sin merge hasta tener evidencia suficiente.

## 15.8 Límite de este registro

Este capítulo describe el procedimiento de reconciliación y los cambios documentales realizados en esta rama. No afirma que los PR de origen estén fusionados, que los DOI hayan sido cotejados exhaustivamente, ni que la aplicación esté desplegada o certificada.

## 15.9 Edición 0.5.0: cambios y estado

La edición 0.5.0 conserva la estructura canónica 00–15 y añade el capítulo 16 como propuesta. Los cambios son editoriales y documentales: no modifican código de producción, esquema de base de datos ni configuración de despliegue.

| Área | Cambio | Evidencia | Estado |
|---|---|---|---|
| Navegación | Se añade el capítulo 16 al índice y se actualiza la versión editorial a 0.5.0 | `docs/encyclopedia/README.md` | Documentado |
| Contenido | Se amplían 00–15 y acceso público con secciones de método, límites y cierre | Capítulos del directorio | Documentado |
| Registros | Se añaden fuentes S-033…S-035, referencias R-037…R-041 y claims C-038…C-043 | `evidence/source-register.json`; `evidence/claims-register.json` | Documentado |
| Pruebas | Se ejecutan las puertas documentales locales | Salida de comandos | A registrar por SHA |
| Despliegue | No se verifica el nuevo SHA en producción | Evidencia de despliegue existente | Pendiente |
| CI remoto | Sigue bloqueado por facturación | Runbook de gates vivos | Bloqueado |

La edición no cambia el marcador de readiness ni el estado de release. Un lector debe poder distinguir “la enciclopedia creció” de “el sistema mejoró”; este capítulo mantiene esa separación.

## 15.10 Reglas de respaldo y restauración documental

El respaldo no es una copia suelta. Para que sea verificable:

1. **Fuente:** registrar el commit y el árbol respaldado.
2. **Alcance:** enumerar archivos y excluir secretos, datos personales y binarios innecesarios.
3. **Integridad:** guardar hashes o manifiesto y verificar después de copiar.
4. **Almacenamiento:** al menos una copia fuera del entorno de trabajo.
5. **Restauración:** probar que se puede recuperar y comparar con el manifiesto.
6. **Retención:** definir cuánto se conserva y qué se elimina.
7. **Acceso:** limitar quién puede leer y restaurar.
8. **Registro:** anotar fecha, responsable y resultado de la prueba.

Un respaldo que nunca se restauró es una hipótesis. La prueba de restauración es la evidencia.

## 15.11 Criterios de cierre de la edición

- [ ] El índice enlaza todos los capítulos canónicos y el nuevo capítulo 16.
- [ ] Los registros JSON son válidos y sus IDs son únicos.
- [ ] Cada claim nuevo resuelve a fuentes registradas.
- [ ] Los enlaces relativos del directorio resuelven.
- [ ] Las puertas documentales locales se ejecutaron y su salida consta.
- [ ] El SHA de la edición se registra y no se confunde con el SHA desplegado.
- [ ] El marcador de readiness no se modificó por la expansión.
- [ ] Los conflictos abiertos siguen visibles y con criterio de cierre.
- [ ] El respaldo incluye manifiesto y prueba de restauración.
- [ ] La edición no se declara publicación canónica ni release de producción.


---

# 16. Arquitectura multiuniverso de conocimiento abierto y verificable

**Versión:** 1.0.0  
**Fecha de corte de investigación:** 2026-12-03  
**Estado:** propuesta de arquitectura e implementación incremental; no constituye evidencia de que todas las capas estén desplegadas.  
**Ámbito:** TAMV Online Network, Enciclopedia, HCU, Isabella, BookPI/MSR, LATAMV/CROWN, RDM Digital y repositorios federados relacionados.

## Resumen ejecutivo

TAMV puede evolucionar hacia un **multiuniverso digital operativo** si el término describe un sistema federado de espacios de conocimiento, modelos, comunidades, datos y simulaciones que se conectan mediante contratos verificables. No debe confundirse con una afirmación sobre universos físicos, computación cuántica real o una simulación completa de la realidad. La arquitectura defendible es un **sistema multicapa, multigrafo y federado**, con límites de confianza explícitos, procedencia, control de acceso, interoperabilidad y evaluación empírica.

La unidad central no es una promesa de capacidad, sino una afirmación o artefacto trazable: qué se afirma, quién lo declara, qué fuente lo respalda, qué transformación se aplicó, qué licencia rige su uso, qué pruebas se ejecutaron, qué incertidumbre permanece y qué revisión permitiría cambiar su estado.

La meta pública es que el conocimiento sea localizable, comprensible, reutilizable y cuestionable por investigadores, estudiantes, comunidades y desarrolladores. La apertura debe respetar derechos, consentimiento, privacidad, licencias y autoridad comunitaria; no significa publicar secretos, datos personales ni patrimonio sensible sin permiso.

## 1. Qué significa «multiuniverso» en términos técnicos

En esta propuesta, cada «universo» es un espacio delimitado por un propósito, un modelo de datos, una política de confianza y una comunidad o sistema custodio. Ejemplos:

- **Universo documental:** enciclopedia, publicaciones, fuentes, notas de investigación y decisiones editoriales.
- **Universo técnico:** repositorios, módulos, dependencias, APIs, versiones, pruebas, artefactos y despliegues.
- **Universo de evidencia:** afirmaciones, citas, datasets, procedencia, revisiones, incertidumbre y conflictos.
- **Universo de gobernanza:** políticas, roles, decisiones, apelaciones, controles y cambios de reglas.
- **Universo territorial:** datos geográficos y comunitarios de Real del Monte y otros territorios, con custodias y licencias específicas.
- **Universo de simulación:** escenarios, parámetros, agentes, ejecuciones, salidas, sensibilidad e intervalos de incertidumbre.
- **Universo federado:** sistemas externos con identidad, APIs, licencias, contratos y niveles de confianza independientes.

La interoperabilidad conecta esos espacios sin borrar sus diferencias. Un grafo común no convierte automáticamente todas las fuentes en confiables, ni un identificador común concede permisos, ni una firma demuestra que el contenido firmado sea científicamente correcto.

## 2. Fundamentos de investigación y decisiones derivadas

### 2.1 FAIR, acceso abierto y reutilización responsable

Wilkinson et al. (2016) definen principios para que los datos y metadatos sean encontrables, accesibles, interoperables y reutilizables. FAIR no exige acceso irrestricto al contenido: contempla autenticación y autorización, y permite que los metadatos sigan disponibles cuando un dato debe restringirse. Por ello, TAMV debe separar **descubrimiento público**, **condiciones de acceso** y **derecho de reutilización**.

**Aplicación:** cada recurso debe tener identificador estable cuando proceda, metadatos ricos, licencia explícita, relaciones tipadas, procedencia y una ruta de acceso documentada. Si el contenido no es público, deben seguir siendo visibles sus metadatos permitidos y el procedimiento legítimo para solicitar acceso.

Referencia: [Wilkinson et al. (2016), The FAIR Guiding Principles](https://doi.org/10.1038/sdata.2016.18).

### 2.2 CARE y autoridad comunitaria

Carroll et al. (2021) explican que CARE complementa FAIR al atender beneficio colectivo, autoridad para controlar, responsabilidad y ética. Una infraestructura latinoamericana no debe convertir la apertura técnica en apropiación automática de conocimiento comunitario o indígena.

**Aplicación:** documentar quién tiene autoridad para autorizar la publicación, qué consentimiento existe, qué restricciones culturales aplican, cómo se comparte el beneficio y cómo se solicita corrección o retiro. La comunidad debe poder limitar usos secundarios legítimamente, incluso si un recurso tiene metadatos públicos.

Referencia: [Carroll et al. (2021), Operationalizing the CARE and FAIR Principles](https://doi.org/10.1038/s41597-021-00892-0).

### 2.3 Paquetes de investigación y procedencia

RO-Crate ofrece un modelo práctico para describir un paquete de investigación mediante metadatos JSON-LD y relaciones entre archivos, personas, organizaciones, licencias, workflows y resultados. El formato facilita intercambio y descubrimiento, pero no vuelve reproducible un experimento si faltan datos, dependencias, instrucciones o el entorno necesario.

**Aplicación:** publicar paquetes de investigación que incluyan fuente, versión, datos permitidos, código, dependencias, instrucciones, resultados y manifiesto de hashes. Asociar cada ejecución con el commit, configuración y artefactos usados; ejecutar el paquete en un entorno limpio cuando sea viable.

Referencia: [Soiland-Reyes et al. (2022), Packaging research artefacts with RO-Crate](https://doi.org/10.3233/DS-210053).

### 2.4 Validación de simulaciones

Collins et al. (2024) describen métodos de apoyo a la validación de modelos basados en agentes, incluidos análisis de datos, comparación con datos empíricos, muestreo, análisis de sensibilidad, visualización, trazas causales y revisión por personas. No existe un único método que pruebe la validez de todo modelo para todo uso.

**Aplicación:** cada simulación HCU debe declarar propósito, sistema representado, límites, supuestos, variables, fuente de datos, calibración, métodos de validación, sensibilidad, versión del código y resultados. La geometría 3D y la apariencia inmersiva son formas de visualización; no son evidencia de causalidad ni de capacidad predictiva.

Referencia: [Collins et al. (2024), Methods That Support the Validation of Agent-Based Models](https://doi.org/10.18564/jasss.5258).

### 2.5 Repositorios confiables y sostenibilidad

Los principios TRUST para repositorios (Lin et al., 2020) subrayan transparencia, responsabilidad, enfoque de usuario, sostenibilidad y tecnología. La sostenibilidad requiere mantenimiento, preservación, documentación, gestión de costes y responsabilidades claras; no se deduce del volumen de información ni de una suscripción.

Referencia: [Lin et al. (2020), The TRUST Principles for digital repositories](https://doi.org/10.1038/s41597-020-0486-7).

## 2.6 Interoperabilidad de grafos, workflows FAIR y reproducibilidad

La literatura sobre grafos de ciencia abierta muestra que la interoperabilidad no se consigue solo exponiendo JSON o una API. Los grafos de investigación varían en entidades, granularidad, identificadores, licencias, esquemas y formas de enriquecimiento; se recomienda un núcleo de intercambio flexible, mapeos explícitos y adaptadores para formatos/APIs distintos, preservando la autonomía de cada fuente. [Aryani et al. (2020), *Open Science Graphs Must Interoperate!*](https://doi.org/10.1007/978-3-030-55814-7_16).

Los workflows computacionales también deben tratarse como artefactos científicos versionados: sus identificadores, parámetros, dependencias, herramientas, entorno, entradas, salidas y procedencia deben quedar registrados para que otra persona pueda evaluar qué se ejecutó. La propuesta FAIR para workflows enfatiza versiones fijas, dependencias explícitas, parámetros validados y registro de ejecución; el metadato no sustituye el entorno necesario para repetir el resultado. [Goble et al. (2019), *FAIR Computational Workflows*](https://doi.org/10.1162/dint_a_00033).

RO-Crate y Workflow Run RO-Crate pueden describir los recursos y acciones que componen una ejecución. Sin embargo, la cobertura de la procedencia puede ser parcial: detalles del entorno, recursos consumidos, motores de ejecución o parámetros internos pueden faltar. Por tanto, TAMV debe validar la integridad del paquete y la posibilidad de reejecutarlo por separado; no basta con que exista un archivo JSON-LD. [Leo et al. (2024), *Recording provenance of workflow runs with RO-Crate*](https://doi.org/10.1371/journal.pone.0309210).

Los estudios empíricos de Trišović et al. (2022) documentan fricción real en la ejecución de código de investigación. Convertir “se publicó” en “es reproducible” requiere una prueba repetida con entorno, dependencias y outputs preservados; TAMV debe distinguir reproducción exacta, replicación aproximada y reutilización para un propósito distinto. [DOI del estudio](https://doi.org/10.1038/s41597-022-01143-6).

El estudio de Samuel & Mietchen (2024) analiza la reproducibilidad computacional de notebooks biomédicos publicados y refuerza la necesidad de separar disponibilidad del artefacto, resultado de ejecución y comparación de outputs. [DOI del estudio](https://doi.org/10.1093/gigascience/giad113).

La literatura de gemelos digitales aporta una advertencia adicional: un modelo probabilístico puede conectar estado del sistema, observaciones, actualización del modelo y decisiones, pero esa estructura no demuestra por sí sola que el gemelo esté validado en operación. Kapteyn et al. presentan un marco para gemelos predictivos y un caso con calibración experimental seguido de una fase operativa simulada; la validación en el sistema real requiere evidencia adicional para el uso declarado. [Kapteyn et al. (2021)](https://doi.org/10.1038/s43588-021-00069-0).

Finalmente, los identificadores descentralizados y las credenciales verificables son mecanismos de identidad y presentación de afirmaciones, no sustitutos de las políticas de aceptación del verificador. El diseño de TAMV debe verificar emisor, contexto, revocación cuando aplique y criterios de aceptación por recurso; no debe asumir que usar una credencial o blockchain vuelve verdadera la afirmación que contiene. [Mazzocca et al. (2025), survey sobre DIDs y VCs](https://doi.org/10.1109/COMST.2025.3543197).

## 3. Arquitectura lógica propuesta

La arquitectura se compone de capas con contratos explícitos. La implementación real debe declarar por capa qué existe, qué está probado y qué continúa pendiente.

| Capa | Objetos principales | Contrato verificable | Estado de partida / límite |
|---|---|---|---|
| 1. Publicación | páginas, capítulos, datasets, medios, traducciones | URI estable, licencia, metadatos, versión y enlaces de fuente | La enciclopedia y varias superficies públicas existen en el repositorio; su publicación en producción requiere verificar el despliegue. |
| 2. Evidencia | afirmaciones, citas, documentos, observaciones, revisiones | fuente, fecha, custodio, estado, alcance y limitaciones | Hay registros documentales; deben reconciliarse con cada commit y ampliarse con fuentes nuevas. |
| 3. Grafo HCU | dominios, átomos, aristas, relaciones y filtros | esquema versionado, tipos de relación, procedencia y reglas de consulta | Existe visualización y modelo de grafo; la correspondencia entre taxonomías y la validez de hipótesis requiere decisiones y pruebas. |
| 4. Artefactos reproducibles | código, datos permitidos, entorno, ejecución y salida | paquete exportable, hash, versiones, instrucciones y resultado repetible | Propuesta de expansión; no asumir que todos los experimentos tienen paquetes reproducibles. |
| 5. Gobernanza | políticas, decisiones, roles, aprobaciones, apelaciones | identidad del actor, política versionada, decisión y registro auditable | Contratos y módulos parciales documentados; aplicación universal y despliegue deben probarse. |
| 6. Federación | repositorios, APIs, identidades, catálogos remotos | contrato por servicio, scopes, límites, timeout y evidencia de salud | El inventario de repositorios no prueba que sus runtimes estén integrados. |
| 7. Simulación y gemelos digitales | estado, agentes, parámetros, escenarios y resultados | validación para propósito, sensibilidad, incertidumbre y reproducción | Solo debe denominarse gemelo digital operacional cuando exista vínculo medido con el sistema real, sincronización y validación. |
| 8. Participación y sostenibilidad | contribuciones, membresías, costes, decisiones y beneficios | reglas públicas, privacidad, costes medidos y métricas de servicio | La propuesta de membresías no prueba ingresos ni sostenibilidad conseguida. |

### 3.1 Modelo mínimo de conocimiento

Todo objeto debe tener, según corresponda, los siguientes campos para que las relaciones sean consultables, comparables y auditables; el perfil de cada tipo determina cuáles son obligatorios:

- `id`: identificador estable o URI.
- `type`: tipo controlado (afirmación, fuente, artefacto, dataset, ejecución, política, entidad o relación).
- `title`, `description`, `language`: metadatos legibles.
- `createdAt`, `updatedAt`, `version`: fechas y versión.
- `license` y `accessPolicy`: licencia de reutilización y reglas de acceso separadas.
- `provenance`: fuente, creador declarado, proceso de transformación y artefactos antecesores.
- `evidenceStatus`: estado de evidencia delimitado y explicación.
- `integrity`: digest del contenido canónico y algoritmo.
- `relations`: relaciones tipadas con otros objetos.
- `review`: revisores, método, alcance, fecha y resultado, si existen.
- `limitations`: incertidumbres, datos ausentes y condiciones de validez.

No todos los objetos deben tener todos los campos; el perfil de cada tipo define cuáles son obligatorios. No se debe rellenar información desconocida con inferencias presentadas como hechos.

### 3.2 Relaciones tipadas del grafo

Evitar enlaces genéricos cuando se conoce la semántica. El esquema inicial debe distinguir, al menos:

- `cites`: una publicación cita una fuente.
- `derivedFrom`: un artefacto se obtuvo de otro mediante un proceso.
- `implements`: un módulo implementa un requisito o contrato.
- `testedBy`: un requisito o artefacto cuenta con una prueba identificable.
- `deployedAs`: un commit se asocia a un despliegue con evidencia.
- `contradicts`: una afirmación contradice otra bajo un alcance explícito.
- `supersedes`: una versión reemplaza formalmente a otra.
- `governedBy`: un objeto está sujeto a una política.
- `derivedInRun`: un resultado se produjo en una ejecución concreta.
- `authorizedBy`: una publicación o reutilización fue autorizada por una entidad con autoridad documentada.

Las relaciones necesitan fuente y fecha cuando se trate de afirmaciones de conocimiento. Un enlace no debe crear confianza transitiva automática: si A cita B y B cita C, eso no significa que A haya verificado C.

## 4. Regla de estado de evidencia

TAMV debe conservar la distinción explícita entre visión, documentación, código, prueba, despliegue y validación externa. Una máquina de estados mínima:

1. **Propuesto:** idea, objetivo o hipótesis sin contrato aprobado.
2. **Especificado:** requisitos y comportamiento esperados documentados.
3. **Implementado:** código o contenido existe en un commit identificable.
4. **Probado:** pruebas concretas se ejecutaron y su resultado se conservó.
5. **Desplegado:** un entorno accesible sirve el commit o artefacto identificado.
6. **Validado externamente:** una entidad independiente evaluó un alcance, método y resultado definidos.

La progresión no es automática. Una prueba puede fallar; un despliegue puede quedar obsoleto; una revisión externa puede tener alcance limitado. Un estado debe poder regresar a “bloqueado”, “fallido”, “desactualizado” o “retirado” sin borrar el historial.

## 5. Integridad criptográfica: qué prueba y qué no

Una función hash permite detectar cambios respecto de un digest de referencia bajo sus supuestos criptográficos. Una firma puede vincular una clave a un mensaje firmado; un árbol de Merkle puede demostrar inclusión respecto de una raíz. Ninguna de estas técnicas demuestra por sí sola que una afirmación sea verdadera, que el autor tenga competencia, que la fecha sea confiable o que un experimento sea reproducible.

Por tanto, el ledger de eventos debe conservar el evento canónico, actor/identidad verificada, versión de política, digest, relación con el evento anterior, resultado de la operación y referencias a las pruebas. Los checkpoints deben ser verificables de forma independiente. El sistema debe probar manipulación, repetición, pérdida de conexión, reintentos, duplicados, restauración y discrepancias entre el ledger y el estado de negocio.

No desplegar una blockchain solo por usar la palabra «multiuniverso». Primero demostrar la necesidad frente a una base de datos transaccional, registro append-only, controles de acceso y checkpoints firmados. Añadir consenso distribuido solo si existe una amenaza y una gobernanza que lo requieran.

## 6. Privacidad, acceso y publicación mundial

El principio editorial recomendado es **máxima apertura compatible con derechos y seguridad**:

- Público por defecto para documentación propia aprobada, software con licencia compatible, metadatos y resultados no sensibles.
- Acceso condicionado para datos personales, material comunitario sensible, expedientes sujetos a consentimiento o recursos con restricciones legales.
- Privado para secretos, credenciales, datos de autenticación, información de seguridad explotable y borradores cuya publicación no esté autorizada.
- Cada contribución externa debe registrar licencia, atribución, condiciones de redistribución y si el autor autorizó publicar el texto completo.
- Los resúmenes de obras ajenas no deben reemplazar el texto protegido; publicar enlaces, metadatos permitidos y síntesis originales con citas.
- Mantener mecanismo de corrección, solicitud de retiro y revisión de derechos, con preservación del registro de que una versión existió cuando sea legal y éticamente apropiado.

La membresía puede financiar hosting, curaduría, traducción, revisión, soporte y herramientas avanzadas; no debe convertirse en un mecanismo para ocultar el corpus público que ya se declara abierto. La privacidad y los derechos no se compran ni se anulan con un plan de pago.

## 7. Incorporación de información externa

Para que la incorporación sea auditable y no convierta automáticamente resultados de búsqueda en conocimiento validado, la ingesta debe seguir un pipeline controlado:

1. **Descubrir:** localizar literatura, normas, datasets, repositorios y casos de uso.
2. **Identificar:** resolver DOI, URL canónica, autores, fecha, versión y licencia.
3. **Deduplicar:** comparar DOI, título normalizado, autores, versión y contenido; conservar los alias y conflictos.
4. **Examinar derechos:** determinar si puede publicarse el texto, solo sus metadatos, un resumen o un enlace.
5. **Extraer:** separar citas literales, síntesis, resultados, método, limitaciones y preguntas no resueltas.
6. **Evaluar:** registrar diseño del estudio, contexto, calidad pertinente, sesgos y límites de generalización.
7. **Relacionar:** vincular fuentes a afirmaciones, componentes, requisitos, decisiones y pruebas.
8. **Proponer integración:** cada hallazgo genera una recomendación con prioridad, impacto, coste, riesgo, responsable y criterio de aceptación.
9. **Revisar:** revisión editorial/técnica y, cuando corresponda, revisión comunitaria.
10. **Publicar y versionar:** conservar el paquete de fuentes y el commit de la edición; no afirmar que el hallazgo está implementado hasta enlazar código y pruebas.

### Registro de una fuente

Cada fuente debe conservar título original, autores según el registro editorial, año, venue, DOI/URL, fecha de consulta, disponibilidad de texto completo, licencia conocida, tipo de publicación, método, resultado relevante, limitaciones, tema TAMV, afirmaciones relacionadas y estado de revisión. Un resultado de búsqueda automática es una pista, no una fuente validada.

## 8. Plan de implementación por fases

### Fase 0 — Inventario y preservación

- Reconciliar la enciclopedia, registros JSON, bibliografía local, artefactos Zenodo/Figshare/OSF, repositorios relacionados y resultados de investigación.
- Mantener manifiestos de archivos y procedencia; no copiar repositorios completos a ciegas ni duplicar secretos, binarios innecesarios o contenido de terceros.
- Revisar licencias por artefacto, incluyendo código, datos, imágenes, vídeos, fuentes y dependencias.
- Resultado de aceptación: inventario con estado, responsable, licencia, versión, enlace, relación con TAMV y brechas.

### Fase 1 — Portal público de conocimiento

- Mantener el lector de enciclopedia, navegación por capítulos, búsqueda y enlaces de fuente.
- Publicar metadatos de las fuentes, metodología de revisión, fecha de corte, limitaciones y registro de cambios.
- Añadir exportaciones abiertas derivadas de una fuente canónica: JSON, BibTeX/RIS y paquetes de investigación cuando proceda.
- Resultado de aceptación: prueba automatizada de enlaces, esquemas, referencias, licencias declaradas y correspondencia de capítulos.

### Fase 2 — Grafo de evidencia navegable

- Modelar nodos y relaciones tipadas; incluir afirmaciones contradictorias y fuentes que no se pudieron verificar.
- Cada nodo muestra procedencia, estado, licencia y relaciones; el usuario puede recorrer “afirmación → fuente → requisito → código → prueba → despliegue”.
- Resultado de aceptación: API/consulta reproducible, exportación, pruebas de integridad y límites de acceso.
- No confundir el HCU visual con un grafo de conocimiento completo hasta que su esquema y persistencia se hayan implementado.

### Fase 3 — Laboratorio de experimentos reproducibles

- Versionar datasets permitidos, código, entorno, semillas aleatorias, parámetros, outputs y método.
- Generar paquetes RO-Crate o perfil equivalente y asociarlos a commit/digest.
- Ejecutar pruebas limpias en CI y publicar resultados con límites y archivos de salida.
- Resultado de aceptación: un tercero puede repetir un experimento con instrucciones publicadas y comparar outputs bajo tolerancias explícitas.

### Fase 4 — Simulación HCU y gemelos digitales

- Definir qué sistema real representa cada modelo, quién custodia los datos, frecuencia de actualización y finalidad.
- Añadir calibración, validación empírica cuando sea posible, análisis de sensibilidad, escenarios extremos y cuantificación de incertidumbre.
- Etiquetar claramente datos observados, hipótesis, valores sintéticos y simulaciones.
- Resultado de aceptación: informe de validación reproducible y decisión de aptitud para un propósito acotado.
- Si no hay enlace medido y continuo con el sistema real, denominarlo modelo/simulador, no gemelo digital operativo.

### Fase 5 — Federación gradual

- Empezar con catálogos y adaptadores de solo lectura.
- Definir contratos OpenAPI/versiones, identidad de emisor, scopes, timeout, idempotencia, límites de tasa, errores y observabilidad.
- Verificar cada runtime remoto de forma independiente; un registro de repositorios no demuestra salud del servicio.
- Resultado de aceptación: pruebas de contrato y smoke tests por entorno, con registros por commit y endpoints reales.

### Fase 6 — Gobernanza comunitaria y sostenibilidad

- Definir quién propone, revisa, aprueba, ejecuta, apela y audita; publicar el proceso y sus conflictos de interés.
- Medir coste de infraestructura, mantenimiento, moderación, traducción, curaduría y soporte antes de fijar metas de sostenibilidad.
- Publicar métricas de uso y calidad con denominadores, ventanas temporales y metodología.
- Resultado de aceptación: costes medidos, políticas públicas, mecanismo de apelación y reporte de sostenibilidad sin prometer ingresos no realizados.

## 9. Métricas verificables

| Área | Indicador | Definición exigida |
|---|---|---|
| Cobertura de procedencia | Porcentaje de afirmaciones públicas con fuente trazable | Numerador, denominador, exclusiones y corte temporal publicados. |
| Reutilización | Porcentaje de artefactos con licencia clara | No contar como reutilizable un recurso con licencia ausente o ambigua. |
| Reproducibilidad | Experimentos repetidos con éxito | Identificar versión, entorno, tolerancia y logs de cada repetición. |
| Calidad bibliográfica | Referencias cotejadas con registro primario | Separar DOI verificado, metadatos discrepantes y no encontrado. |
| Interoperabilidad | Integraciones con pruebas de contrato pasando | Medir servicios probados, no repositorios catalogados. |
| Seguridad | Hallazgos por severidad y tiempo de resolución | Incluir alcance de escaneo, falsos positivos y estado de cada hallazgo. |
| Accesibilidad | Flujos críticos conformes con criterios definidos | Registrar herramientas, pruebas manuales y excepciones. |
| Participación | Contribuciones con revisión y respuesta | Publicar definición de contribución y ventana temporal. |
| Sostenibilidad | Coste mensual medido por servicio | Distinguir coste real, proyección e ingreso efectivamente cobrado. |
| Impacto | Uso/beneficio documentado con método | No atribuir causalidad a visitas, seguidores o descargas sin diseño de evaluación. |

No asignar un porcentaje global de avance al «multiuniverso» sin definir componentes, ponderaciones, evidencia y fecha de corte. Los estados de cada componente deben poder inspeccionarse por separado.

## 10. Riesgos y mitigaciones

- **Sobrecarga conceptual:** demasiados nombres para la misma función. Mitigación: glosario, taxonomía canónica y ADR para cambios.
- **Duplicación de fuentes:** copias divergentes. Mitigación: fuente canónica, manifiestos y pruebas de sincronización.
- **Falsa confianza criptográfica:** asumir que una firma prueba la verdad. Mitigación: mostrar por separado autenticidad, integridad, procedencia y calidad de evidencia.
- **Apertura perjudicial:** publicar datos sin consentimiento o licencia. Mitigación: revisión de derechos, CARE, controles de acceso y mecanismo de retiro.
- **Simulación persuasiva pero inválida:** visualizaciones inmersivas que sugieren causalidad. Mitigación: exponer supuestos, datos, incertidumbre y validación.
- **Federación nominal:** lista de repositorios presentada como red operativa. Mitigación: contratos y pruebas por servicio.
- **Dependencia de proveedores:** herramientas externas sin exportación. Mitigación: formatos abiertos, copias versionadas y plan de salida.
- **Crecimiento sin mantenimiento:** volumen de información sin curaduría. Mitigación: propietarios de módulos, política de revisión y presupuesto.
- **Afirmaciones infladas:** confundir propuesto con producción. Mitigación: máquina de estados de evidencia y gates de liberación.

## 11. Criterios de aceptación para la siguiente etapa

La arquitectura no debe declararse operacional hasta que existan evidencias de implementación, pruebas reproducibles y resultados de entorno para, como mínimo, los siguientes criterios de aceptación:

- [ ] Un esquema versionado para recursos y relaciones de evidencia.
- [ ] Un inventario deduplicado de repositorios y artefactos con licencias y estado.
- [ ] Una exportación pública verificable del catálogo y metadatos permitidos.
- [ ] Pruebas que validen las relaciones entre fuentes, afirmaciones, capítulos y rutas.
- [ ] Una demostración reproducible que incluya código, datos permitidos, entorno, instrucciones y salida.
- [ ] Un modelo de amenazas y pruebas negativas de autorización para recursos protegidos.
- [ ] Un informe de validación del simulador HCU, con incertidumbre y propósito delimitado.
- [ ] Pruebas de contrato por cada integración federada activa.
- [ ] Evidencia de despliegue ligada a commit, fecha y entorno.
- [ ] Revisión editorial de citas y licencias, más revisión comunitaria cuando corresponda.

## 12. Bibliografía semilla

- Carroll, S. R. et al. (2020). The CARE Principles for Indigenous Data Governance. *Data Science Journal, 19*(1), 43. https://doi.org/10.5334/dsj-2020-043
- Carroll, S. R., Herczog, E., Hudson, M., Russell, K., & Stall, S. (2021). Operationalizing the CARE and FAIR Principles for Indigenous data futures. *Scientific Data, 8*, 108. https://doi.org/10.1038/s41597-021-00892-0
- Collins, A. J., Koehler, M., & Lynch, C. J. (2024). Methods That Support the Validation of Agent-Based Models: An Overview and Discussion. *Journal of Artificial Societies and Social Simulation, 27*(1), 11. https://doi.org/10.18564/jasss.5258
- Lin, D. et al. (2020). The TRUST Principles for digital repositories. *Scientific Data, 7*, 144. https://doi.org/10.1038/s41597-020-0486-7
- Soiland-Reyes, S. et al. (2022). Packaging research artefacts with RO-Crate. *Data Science, 4*(2), 97–138. https://doi.org/10.3233/DS-210053
- Wilkinson, M. D. et al. (2016). The FAIR Guiding Principles for scientific data management and stewardship. *Scientific Data, 3*, 160018. https://doi.org/10.1038/sdata.2016.18
- Page, M. J. et al. (2021). The PRISMA 2020 statement: an updated guideline for reporting systematic reviews. *BMJ, 372*, n71. https://doi.org/10.1136/bmj.n71


- Aryani, A., Fenner, M., Manghi, P., Mannocci, A., & Stocker, M. (2020). Open Science Graphs Must Interoperate! *Communications in Computer and Information Science*. https://doi.org/10.1007/978-3-030-55814-7_16
- Goble, C. et al. (2019). FAIR Computational Workflows. *Data Intelligence*. https://doi.org/10.1162/dint_a_00033
- Kapteyn, M. G., Pretorius, J. V. R., & Willcox, K. (2021). A probabilistic graphical model foundation for enabling predictive digital twins at scale. *Nature Computational Science*. https://doi.org/10.1038/s43588-021-00069-0
- Leo, S. et al. (2024). Recording provenance of workflow runs with RO-Crate. *PLOS ONE*. https://doi.org/10.1371/journal.pone.0309210
- Mazzocca, C. et al. (2025). A Survey on Decentralized Identifiers and Verifiable Credentials. *IEEE Communications Surveys & Tutorials*. https://doi.org/10.1109/COMST.2025.3543197
- Samuel, S., & Mietchen, D. (2024). Computational reproducibility of Jupyter notebooks from biomedical publications. *GigaScience*. https://doi.org/10.1093/gigascience/giad113
- Trišović, A. et al. (2022). A large-scale study on research code quality and execution. *Scientific Data*. https://doi.org/10.1038/s41597-022-01143-6

La bibliografía es una selección inicial, no una revisión sistemática ni un aval a TAMV. Antes de una publicación académica formal deben verificarse metadatos editoriales, licencias, citas en el texto y pertinencia de cada fuente.

## 13. Estado de esta propuesta

Este capítulo integra evidencia de investigación externa con requisitos de arquitectura y pruebas futuras. No afirma que TAMV ya tenga un grafo federado universal, un gemelo digital validado, una plataforma de experimentos reproducibles, una identidad federada completa ni una red de consenso distribuida. Cada capacidad debe acreditarse por código, pruebas, despliegue y, cuando corresponda, evaluación independiente.


## 14. Primera superficie de conocimiento legible por máquinas

Se añadió al repositorio un endpoint de solo lectura en `GET /api/public/knowledge-graph`, que proyecta a JSON-LD los registros públicos de afirmaciones, fuentes, referencias externas, catálogo de repositorios, descubrimiento de fuentes, bibliografía y dos semillas HCU. La vista incorpora los 364 registros bibliográficos y 51 entradas de descubrimiento, y conserva separados el modelo HCU federado de siete dominios/21 átomos/21 relaciones sintéticas y la semilla histórica de seis dominios/26 átomos/ocho hiperaristas no aplicada a la base de datos. Las relaciones conectan afirmaciones con fuentes, recursos con sus catálogos, átomos con dominios y las hiperaristas con sus átomos de origen/destino.

El endpoint usa una proyección de campos permitidos, JSON-LD, caché HTTP y ETag SHA-256; no devuelve textos completos de publicaciones ni resultados privados del catálogo. La ruta `/multiverso` ofrece una interfaz de consulta sobre la misma API con búsqueda, filtros, inspector y recorrido de relaciones registradas. Su contrato está documentado en [API pública de grafo de conocimiento v1](../api/public-knowledge-graph-v1.md).

**Estado:** código y pruebas de regresión incorporados al repositorio. La ejecución real de tests, typecheck, build y despliegue asociado al SHA debe verificarse antes de declarar el endpoint operativo en producción. El ETag detecta cambios de representación; no demuestra verdad científica ni independencia de la fuente.


## 15. Grafo de conocimiento, afirmaciones y referencias de software

La literatura sobre el Open Research Knowledge Graph (ORKG) muestra un precedente para representar contribuciones científicas como conocimiento estructurado y comparable, en lugar de limitar la investigación a documentos enlazados. El modelo de TAMV debe mantener la referencia al artículo original y distinguir el resumen estructurado de la fuente primaria; un registro del grafo no sustituye el artículo ni valida automáticamente sus conclusiones. Véase Auer et al. (2023), [Organizing Scholarly Knowledge in the Open Research Knowledge Graph](https://doi.org/10.52825/cordi.v1i.272).

El modelo de *micropublications* de Clark, Ciccarese y Goble describe relaciones semánticas entre afirmaciones, evidencia, argumentos y anotaciones. Como decisión de diseño para TAMV, cada afirmación relevante debería enlazar explícitamente:
- la fuente que la apoya, contradice o contextualiza;
- el fragmento o localizador que respalda la interpretación, cuando los derechos permitan conservarlo;
- la fecha, versión, autoría declarada y método de evaluación;
- las incertidumbres, excepciones y conflictos que continúen abiertos;
- el estado de evidencia y la razón de cualquier cambio de estado.

Referencia: Clark, T., Ciccarese, P., & Goble, C. (2014). *Micropublications: a semantic model for claims, evidence, arguments and annotations in biomedical communications*. *Journal of Biomedical Semantics, 5*, 28. [https://doi.org/10.1186/2041-1480-5-28](https://doi.org/10.1186/2041-1480-5-28).

### 15.1 Versionado y cita de código

La cita de software no debe reducirse a la URL de un repositorio que cambia con el tiempo. Di Cosmo, Gruenpeter y Zacchiroli explican por qué la identificación persistente de artefactos de código es una preocupación distinta, pero complementaria, de la cita académica. Para TAMV, cada informe reproducible debería fijar commit, release, artefactos, dependencias y entorno; los identificadores de Software Heritage pueden complementar la cita de la versión publicada cuando estén disponibles y se compruebe el registro.

Referencia: Di Cosmo, R., Gruenpeter, M., & Zacchiroli, S. (2020). *Referencing Source Code Artifacts: A Separate Concern in Software Citation*. *Computing in Science & Engineering*. [https://doi.org/10.1109/MCSE.2019.2963148](https://doi.org/10.1109/MCSE.2019.2963148).

### 15.2 Sostenibilidad de la infraestructura de conocimiento

Los *Principles for Open Scholarly Infrastructures* proponen evaluar gobernanza, apertura, financiación, seguros de continuidad y control de la infraestructura. Para TAMV, eso se traduce en decisiones explícitas sobre titularidad del servicio, exportación de datos, copias, costes, sucesión operativa, publicación de cambios y salida de proveedores. Son criterios de diseño; no implican que exista financiación estable o gobernanza institucional externa.

Referencia: Bilder, G., Lin, J., & Neylon, C. (2015). *Principles for Open Scholarly Infrastructures v1*. [https://doi.org/10.6084/m9.figshare.1314859.v1](https://doi.org/10.6084/m9.figshare.1314859.v1).

### 15.3 Validación requerida antes de declarar el grafo científico operativo

La API pública de TAMV ya proyecta registros tipados, pero la incorporación de ontologías de procedencia y reglas de validación es una fase posterior. Antes de publicar un release académico del grafo, se deben añadir o demostrar:

1. Validación de esquema y relaciones (por ejemplo, JSON Schema y SHACL) en CI.
2. Detección de referencias rotas, identificadores duplicados y DOI que resuelvan a metadatos discordantes.
3. Registro de afirmaciones sin fuente, fuentes no utilizadas, contradicciones y citas que no respaldan directamente la afirmación.
4. Exportación versionada con fecha de corte, commit de origen, licencia, manifiesto de integridad y changelog.
5. Prueba de reconstrucción en entorno limpio del paquete de investigación, cuando existan código, datos legalmente reutilizables e instrucciones suficientes.
6. Revisión humana de derechos, consentimiento y autoridad comunitaria antes de publicar datos territoriales o culturalmente sensibles.

**Límite:** estos puntos son requisitos de evolución, no una declaración de que SHACL, PROV-O, Software Heritage o reconstrucción de experimentos estén integrados en producción. La evidencia de cada puerta debe adjuntarse a un commit y a una ejecución reproducible.


---

# 17. HCU: perfiles de grafo, modelo sintético federativo y reproducibilidad

**Corte documental:** 2026-12-01  
**Contrato fuente principal:** `docs/architecture/hcu-reconciliation.md`  
**Implementación de perfil federativo:** `data/seed/hcu-federation-model.json`, `lib/hcu/federation-model.ts`  
**API de grafo:** `app/api/v1/hcu/graph/route.ts`  
**API de simulación autenticada:** `app/api/v1/hcu/simulate/route.ts`  
**Motor:** `lib/hcu/model.ts`

## 12.1 Modelo de dos perfiles

HCU mantiene dos perfiles con propósitos y procedencias distintas:

| Perfil | Origen | Uso | Límite |
|---|---|---|---|
| `public-graph-v1` | Grafo público consultado desde el repositorio; la simulación autenticada puede usar el grafo privado del usuario | Explorar el grafo disponible y conservar compatibilidad de API | La composición depende de filas disponibles, usuario y entorno |
| `federations-v1` | Seed versionado incluido en el código | Ejercitar la cobertura de las siete áreas canónicas aunque no exista una semilla relacional aplicada | Los valores son sintéticos y provisionales; no prueba integración productiva |

La interfaz HCU selecciona inicialmente `federations-v1`. Para conservar compatibilidad, las solicitudes API de simulación que omiten `modelProfile` usan por defecto `public-graph-v1`. La ruta de grafo distingue el perfil mediante `?profile=federations-v1` o `?profile=public-graph-v1`.

## 12.2 Modelo histórico preservado

La semilla histórica `data/seed/hcu-graph.json` mantiene seis dominios, 26 átomos y ocho hiperaristas del hub de origen, incluidos sus IDs y límites documentados. El nodo agregado Ω Core no debe confundirse con una fila de dominio o un átomo. Sus valores son hipótesis del prototipo, no mediciones independientes.

La nueva cobertura federativa no reescribe esta semilla ni asigna automáticamente cada dominio histórico a una federación actual.

## 12.3 Esquema de dominios en `federations-v1`

| Orden | ID estable | Nombre canónico |
|---:|---|---|
| 1 | `hcu-fed-identity-trust` | Identidad y confianza |
| 2 | `hcu-fed-knowledge-research` | Conocimiento e investigación |
| 3 | `hcu-fed-governance-accountability` | Gobernanza y responsabilidad |
| 4 | `hcu-fed-artificial-intelligence` | Inteligencia artificial |
| 5 | `hcu-fed-learning-academia` | Aprendizaje y academia |
| 6 | `hcu-fed-economy-participation` | Economía y participación |
| 7 | `hcu-fed-place-community` | Territorio y comunidad |

Cada dominio dispone de tres átomos provisionales. El seed contiene 21 átomos y 21 relaciones: 14 internas (dos por dominio) y siete inter-federación. Las siete conexiones inter-federación alcanzan todos los dominios. Estos recuentos son invariantes protegidas por el módulo de perfil.

## 12.4 F6 — Economía y participación

| ID | Función representada | Límite |
|---|---|---|
| `fed-economy-participation-channels` | Canales de participación económica | No mide transacciones ni conversión reales |
| `fed-economy-value-distribution` | Distribución trazable de valor | No prueba que FairSplit o la distribución de pagos esté activa |
| `fed-economy-contribution-sustainability` | Continuidad sostenible de aportaciones | No es una previsión financiera ni un indicador contable |

F6 es el ámbito funcional que estaba ausente de la simulación anterior. Su presencia elimina el hueco de cobertura **en el perfil sintético**; no valida billing, membresías, Nubiwallet ni TAMV Credits en producción.

## 12.5 Semántica de parámetros

| Parámetro | Semántica documentada | Rango | Naturaleza |
|---|---|---:|---|
| X / `influenceX` | Entrada relativa de influencia | 0–100 | Sintética |
| Y / `riskY` | Entrada relativa de riesgo | 0–100 | Sintética |
| Z / `evidenceZ` | Entrada sintética de evidencia; no es un puntaje de calidad validado | 0–100 | Sintética |
| `weight` | Acoplamiento hipotético de una relación | 0–1 | Sintética |
| `sign` | Dirección algebraica del aporte de la relación | −1 o +1 | Hipótesis del modelo |
| `delayYears` | Rezago de propagación | Entero positivo, acotado por el validador | Hipótesis del modelo |

Los valores X/Y/Z y los pesos no se deben presentar como resultado empírico. P10/mediana/P90 de las corridas reflejan sensibilidad interna al muestreo paramétrico, no intervalos de confianza poblacionales.

## 12.6 Validaciones del seed

El módulo `lib/hcu/federation-model.ts` rechaza datos que incumplen estas invariantes:

- siete dominios exactos, con nombre y orden canónicos;
- 21 átomos exactos, IDs únicos, tres por dominio;
- parámetros X/Y/Z finitos y dentro de 0–100;
- todos los átomos marcados como provisionales;
- 21 relaciones exactas, IDs únicos y extremos que pertenecen al conjunto de átomos;
- peso finito dentro de 0–1, signo −1/+1 y rezago entero positivo;
- relaciones etiquetadas como hipótesis sintéticas;
- exactamente dos relaciones internas por dominio;
- exactamente siete relaciones inter-federación, con participación de las siete áreas.

El hash del grafo incorpora el nombre del perfil y su versión. El hash identifica el contenido serializado; no demuestra validez empírica, autoría, firma, anclaje externo ni integridad del entorno.

## 12.7 Reproducibilidad y límites del motor

El motor actual se identifica como `tamv-hcu-exploratory-v3`. Los escenarios `baseline`, `conservative` y `collaborative` usan factores de ganancia 1,00; 0,75; y 1,10. Se muestrean además decaimiento base, amplificación de riesgo, pesos y rezagos. Estos perfiles no son equivalentes a los escenarios históricos A/B/C del hub.

Para repetir una simulación hay que conservar al menos: perfil y versión del grafo, `sourceGraphHash`, versión del motor, entrada normalizada, semilla, número de corridas Monte Carlo, horizonte, choques, cuarentenas, `inputHash`, `outputHash` y SHA de código. Si falta alguno, se debe declarar qué parte no puede reproducirse con fidelidad.

## 12.8 API y estado del perfil

- `GET /api/v1/hcu/graph?profile=federations-v1`: solicita el grafo federativo sintético.
- `GET /api/v1/hcu/graph?profile=public-graph-v1`: solicita el grafo público disponible.
- `POST /api/v1/hcu/simulate`: simula con perfil explícito; requiere sesión según el contrato actual.
- La UI de `/hcu` muestra los siete dominios y relaciones entre federaciones, con advertencia de parámetros sintéticos.

La estructura del seed se comprobó estáticamente contra el código de la rama. La ejecución integral de la suite, typecheck, build y smoke test real de API deben registrarse por separado; no se infieren de esta inspección.

## 12.9 Estado del trabajo y puertas pendientes

| Puerta | Estado |
|---|---|
| Cubrir los siete dominios en el seed | Implementado en código |
| Validar cardinalidades y referencias | Validador implementado; repetir suite en ejecución verificable |
| Visualizar las siete áreas y sus relaciones | Componente implementado en rama |
| Endpoint JSON por perfil | Implementado en código; prueba HTTP de entorno pendiente |
| Simular con el perfil seleccionado | Ruta y estado de UI conectados; build y prueba E2E pendientes |
| Aplicar perfil a PostgreSQL | No realizado |
| Calibrar X/Y/Z y pesos | Pendiente de método y datos empíricos |
| Correspondencia semántica de los seis dominios históricos con las siete áreas | Pendiente; no se fuerza |
| Despliegue productivo | No verificado |

**Conclusión:** el déficit de cobertura del mapa canónico se resuelve en el perfil de simulación. El modelo histórico y el nuevo perfil conservan su identidad documental y epistemológica.


---

# 18. Registro de integración y reconciliación

> Este capítulo registra cómo se pasó de la estructura heredada a la estructura canónica. Es el único lugar donde se documentan decisiones de fusión, numeración y conflictos.

## 18.1 Reglas aplicadas

- **Capítulos canónicos:** 00 a 17 (dieciocho capítulos del cuerpo). El capítulo 17 es el perfil HCU, asignado porque el número 12 ya pertenece a Taxonomías alternativas.
- **Capítulo 19:** secciones heredadas sin integrar. Sale de este capítulo solo tras revisión.
- **Capítulo 20:** citas, referencias y anexos heredados como material no canónico.
- **Número más alto:** ante discrepancias de conteo o numeración se usa el valor más alto y se registra la decisión.
- **Calificación HCU:** la semilla histórica (6 dominios) y el perfil federativo sintético (7 dominios) se nombran siempre por separado.

## 18.2 Archivos heredados fusionados en el capítulo 20

| Archivo original | Anexo | Secciones pendientes en capítulo 19 |
|---|---|---|
| `00-prefacio-y-metodologia.md` | 20.1 | 28 |
| `01-taxonomia-ecosistema.md` | 20.2 | 17 |
| `02-arquitectura-heptafederada-y-variantes.md` | 20.3 | 17 |
| `03-entidades-modulos-subproyectos.md` | 20.4 | 19 |
| `04-librerias-estandares-referencias.md` | 20.5 | 13 |
| `05-matriz-trazabilidad-evidencia.md` | 20.6 | 15 |
| `06-guia-consulta-usuarios.md` | 20.7 | 11 |
| `07-estado-madurez-y-glosario.md` | 20.8 | 16 |
| `08-inventario-fisico-corpus.md` | 20.9 | 8 |
| `09-auditoria-fuente-v3-y-registro-afirmaciones.md` | 20.10 | 11 |
| `10-taxonomia-heptafederada-y-matriz-correspondencia.md` | 20.11 | 8 |
| `11-doctrina-verificacion-operativa.md` | 20.12 | 12 |
| `16-arquitectura-multiuniverso.md` | 20.13 | 2 |

Recuperación: los archivos originales están en la etiqueta git `archivo-enciclopedia-antes-unificacion-2026-12-05`.

## 18.3 Conflictos abiertos que no se resuelven aquí

- **C-022 (resuelto en su atribución el 2026-12-05):** DOI `10.5281/zenodo.19436662` corresponde al informe «Compendium of Technological Sovereignty» según el perfil ORCID del titular. La evaluación de Isabella es `10.5281/zenodo.20606360` (versión `20606361`). Pendiente: verificación externa en Zenodo y corrección de fuentes internas.
- **C-049:** declaración de cierre "100 %" no ejecutada.
- **C-051 (resuelto el 2026-12-05):** `data/operations/memory.json` tiene 41 registros con IDs únicos, verificado con conteo directo. El snapshot local de 42 no se adopta, según la decisión del análisis de brecha de 2026-12-03.

## 18.4 Decisiones pendientes del propietario

- Confirmar que el capítulo 18 es el registro de integración (interpretación de la instrucción de fusión).
- Aprobar o ajustar los destinos propuestos del capítulo 19.


---

# 19. Secciones pendientes de integración

> **Estado:** pendiente. Cada sección aquí proviene de un archivo heredado y **no aparece** en los capítulos canónicos 00–17. Ninguna está verificada todavía. Una sección sale de este capítulo solo tras revisión contra `evidence/source-register.json` y `evidence/claims-register.json`: si no contradice nada verificado, se incorpora a su capítulo destino; si contradice, se documenta el conflicto en el capítulo 18.

Destino propuesto es una orientación por palabras clave, no una decisión.

Total de secciones pendientes: **177**.

| Archivo heredado | Sección | Destino propuesto | Estado |
|---|---|---|---|
| `00-prefacio-y-metodologia.md` | 0.1 Propósito | 19 (sin destino claro) | pendiente |
| `00-prefacio-y-metodologia.md` | 0.2 Corpus auditado | 19 (sin destino claro) | pendiente |
| `00-prefacio-y-metodologia.md` | 0.3 Fuente V3 incorporada en esta edición | 09 | pendiente |
| `00-prefacio-y-metodologia.md` | 0.4 Fuentes internas utilizadas | 19 (sin destino claro) | pendiente |
| `00-prefacio-y-metodologia.md` | I-01 — README | 19 (sin destino claro) | pendiente |
| `00-prefacio-y-metodologia.md` | I-02 — Índice documental | 19 (sin destino claro) | pendiente |
| `00-prefacio-y-metodologia.md` | I-03 — Reconciliación de federaciones | 02 | pendiente |
| `00-prefacio-y-metodologia.md` | I-04 — Contrato de federación del ecosistema | 02 | pendiente |
| `00-prefacio-y-metodologia.md` | I-05 — Referencia técnica | 08 | pendiente |
| `00-prefacio-y-metodologia.md` | I-06 — Reconciliación HCU | 04 o 12/17 | pendiente |
| `00-prefacio-y-metodologia.md` | I-07 — Unificación operacional | 19 (sin destino claro) | pendiente |
| `00-prefacio-y-metodologia.md` | I-08 — Capacidades adoptadas | 19 (sin destino claro) | pendiente |
| `00-prefacio-y-metodologia.md` | I-09 — Readiness | 19 (sin destino claro) | pendiente |
| `00-prefacio-y-metodologia.md` | I-10 — Investigaciones abiertas | 19 (sin destino claro) | pendiente |
| `00-prefacio-y-metodologia.md` | I-11 — Inventario de compatibilidad | 19 (sin destino claro) | pendiente |
| `00-prefacio-y-metodologia.md` | I-12 — Manifest del runtime web | 19 (sin destino claro) | pendiente |
| `00-prefacio-y-metodologia.md` | I-13 — Runtime Python auxiliar | 19 (sin destino claro) | pendiente |
| `00-prefacio-y-metodologia.md` | I-14 — Evidencia editorial | 19 (sin destino claro) | pendiente |
| `00-prefacio-y-metodologia.md` | I-15 — Piloto de colaboración | 19 (sin destino claro) | pendiente |
| `00-prefacio-y-metodologia.md` | I-16 — Migraciones | 19 (sin destino claro) | pendiente |
| `00-prefacio-y-metodologia.md` | I-17 — Registro de ecosistema | 19 (sin destino claro) | pendiente |
| `00-prefacio-y-metodologia.md` | I-19 — Isabella | 04 | pendiente |
| `00-prefacio-y-metodologia.md` | I-20 — Gobernanza | 05 | pendiente |
| `00-prefacio-y-metodologia.md` | I-22 — Superficie soberana | 19 (sin destino claro) | pendiente |
| `00-prefacio-y-metodologia.md` | 0.4 Fuentes externas y académicas | 19 (sin destino claro) | pendiente |
| `00-prefacio-y-metodologia.md` | 0.5 Convención de atribución | 19 (sin destino claro) | pendiente |
| `00-prefacio-y-metodologia.md` | 0.6 Regla de ausencia | 19 (sin destino claro) | pendiente |
| `00-prefacio-y-metodologia.md` | Memoria autoral e histórica | 19 (sin destino claro) | pendiente |
| `01-taxonomia-ecosistema.md` | 1.1 Definición operativa | 19 (sin destino claro) | pendiente |
| `01-taxonomia-ecosistema.md` | 1.2 Arquitectura tripartita declarada por la fuente V3 | 09 | pendiente |
| `01-taxonomia-ecosistema.md` | 1.3 Taxonomía funcional | 19 (sin destino claro) | pendiente |
| `01-taxonomia-ecosistema.md` | Límite importante | 19 (sin destino claro) | pendiente |
| `01-taxonomia-ecosistema.md` | 1.3 Capas de conocimiento | 19 (sin destino claro) | pendiente |
| `01-taxonomia-ecosistema.md` | Capa A — Fuente primaria de proyecto | 19 (sin destino claro) | pendiente |
| `01-taxonomia-ecosistema.md` | Capa B — Documentación normativa interna | 19 (sin destino claro) | pendiente |
| `01-taxonomia-ecosistema.md` | Capa C — Registro histórico | 19 (sin destino claro) | pendiente |
| `01-taxonomia-ecosistema.md` | Capa D — Investigación externa | 19 (sin destino claro) | pendiente |
| `01-taxonomia-ecosistema.md` | Capa E — Declaración/roadmap | 19 (sin destino claro) | pendiente |
| `01-taxonomia-ecosistema.md` | 1.4 Relación núcleo ↔ subproyecto | 19 (sin destino claro) | pendiente |
| `01-taxonomia-ecosistema.md` | 1.5 Soberanía digital como línea conceptual | 19 (sin destino claro) | pendiente |
| `01-taxonomia-ecosistema.md` | 1.6 Territorio | 02 | pendiente |
| `01-taxonomia-ecosistema.md` | 1.7 Investigación y ciencia abierta | 19 (sin destino claro) | pendiente |
| `01-taxonomia-ecosistema.md` | 1.8 Gobernanza | 05 | pendiente |
| `01-taxonomia-ecosistema.md` | 1.9 Metadatos y descubrimiento | 19 (sin destino claro) | pendiente |
| `01-taxonomia-ecosistema.md` | 1.10 Taxonomía de afirmaciones | 19 (sin destino claro) | pendiente |
| `02-arquitectura-heptafederada-y-variantes.md` | 2.1 El modelo heptafederado | 02 | pendiente |
| `02-arquitectura-heptafederada-y-variantes.md` | 2.2 Mapa canónico vigente del repositorio | 19 (sin destino claro) | pendiente |
| `02-arquitectura-heptafederada-y-variantes.md` | Condición de canonicidad | 19 (sin destino claro) | pendiente |
| `02-arquitectura-heptafederada-y-variantes.md` | 2.3 Seis mapas históricos conservados | 19 (sin destino claro) | pendiente |
| `02-arquitectura-heptafederada-y-variantes.md` | Variante histórica 1 — Manifiesto de estructura final | 19 (sin destino claro) | pendiente |
| `02-arquitectura-heptafederada-y-variantes.md` | Variante histórica 2 — Manual Maestro | 19 (sin destino claro) | pendiente |
| `02-arquitectura-heptafederada-y-variantes.md` | Variante histórica 3 — Informe YUN | 19 (sin destino claro) | pendiente |
| `02-arquitectura-heptafederada-y-variantes.md` | Variante histórica 4 — OSF / RDM Digital Hub | 19 (sin destino claro) | pendiente |
| `02-arquitectura-heptafederada-y-variantes.md` | Variante histórica 5 — ROOT CANON | 19 (sin destino claro) | pendiente |
| `02-arquitectura-heptafederada-y-variantes.md` | Variante histórica 6 — Soberanía TAMV / árbol de ISABELLA CERO | 04 | pendiente |
| `02-arquitectura-heptafederada-y-variantes.md` | 2.4 Decisión de reconciliación | 19 (sin destino claro) | pendiente |
| `02-arquitectura-heptafederada-y-variantes.md` | 2.5 HCU: seis dominios históricos y cobertura de siete federaciones | 04 o 12/17 | pendiente |
| `02-arquitectura-heptafederada-y-variantes.md` | 2.6 Modelos HCU y estados epistemológicos | 04 o 12/17 | pendiente |
| `02-arquitectura-heptafederada-y-variantes.md` | 2.7 MD-X4, BookPI, Isabella y RDM | 04 | pendiente |
| `02-arquitectura-heptafederada-y-variantes.md` | 2.8 Heptafederate Heart | 19 (sin destino claro) | pendiente |
| `02-arquitectura-heptafederada-y-variantes.md` | 2.9 C.R.O.W.N. y YUN | 19 (sin destino claro) | pendiente |
| `02-arquitectura-heptafederada-y-variantes.md` | 2.10 Regla editorial | 19 (sin destino claro) | pendiente |
| `03-entidades-modulos-subproyectos.md` | 3.1 Núcleo de aplicación | 19 (sin destino claro) | pendiente |
| `03-entidades-modulos-subproyectos.md` | TAMV Online Network — aplicación principal | 19 (sin destino claro) | pendiente |
| `03-entidades-modulos-subproyectos.md` | 3.2 Módulos funcionales internos | 19 (sin destino claro) | pendiente |
| `03-entidades-modulos-subproyectos.md` | 3.3 Superficies web principales | 19 (sin destino claro) | pendiente |
| `03-entidades-modulos-subproyectos.md` | 3.4 Isabella | 04 | pendiente |
| `03-entidades-modulos-subproyectos.md` | Capacidades documentadas | 19 (sin destino claro) | pendiente |
| `03-entidades-modulos-subproyectos.md` | MSR piloto | 19 (sin destino claro) | pendiente |
| `03-entidades-modulos-subproyectos.md` | 3.7 Gobernanza y runtime de agentes | 05 | pendiente |
| `03-entidades-modulos-subproyectos.md` | 3.8 LATAMV | 05 | pendiente |
| `03-entidades-modulos-subproyectos.md` | 3.9 TAMV Pass | 19 (sin destino claro) | pendiente |
| `03-entidades-modulos-subproyectos.md` | 3.11 Skills | 19 (sin destino claro) | pendiente |
| `03-entidades-modulos-subproyectos.md` | 3.12 Billing y membresías | 19 (sin destino claro) | pendiente |
| `03-entidades-modulos-subproyectos.md` | 3.13 Collaboration | 19 (sin destino claro) | pendiente |
| `03-entidades-modulos-subproyectos.md` | 3.14 Ecosystem Federation | 19 (sin destino claro) | pendiente |
| `03-entidades-modulos-subproyectos.md` | 3.15 Iniciativas y proyectos documentales | 19 (sin destino claro) | pendiente |
| `03-entidades-modulos-subproyectos.md` | Active — etiquetas del snapshot, no certificaciones externas | 19 (sin destino claro) | pendiente |
| `03-entidades-modulos-subproyectos.md` | Alpha — etiquetas del snapshot | 19 (sin destino claro) | pendiente |
| `03-entidades-modulos-subproyectos.md` | 3.16 Proyectos de colaboración | 19 (sin destino claro) | pendiente |
| `03-entidades-modulos-subproyectos.md` | 3.17 Iniciativas que no deben confundirse | 19 (sin destino claro) | pendiente |
| `04-librerias-estandares-referencias.md` | 4.1 Dependencias JavaScript/TypeScript declaradas | 07 | pendiente |
| `04-librerias-estandares-referencias.md` | 4.2 Dependencias Python auxiliares | 07 | pendiente |
| `04-librerias-estandares-referencias.md` | 4.3 Frameworks y estándares técnicos | 07 | pendiente |
| `04-librerias-estandares-referencias.md` | Versiones externas verificadas al 2026-12-01 | 19 (sin destino claro) | pendiente |
| `04-librerias-estandares-referencias.md` | 4.4 Distinción crítica: estándar ≠ cumplimiento | 07 | pendiente |
| `04-librerias-estandares-referencias.md` | 4.5 Bibliografía académica prioritaria | 08 | pendiente |
| `04-librerias-estandares-referencias.md` | Ciencia abierta, repositorios y procedencia | 19 (sin destino claro) | pendiente |
| `04-librerias-estandares-referencias.md` | Gobernanza digital latinoamericana | 05 | pendiente |
| `04-librerias-estandares-referencias.md` | IA y seguridad de agentes | 19 (sin destino claro) | pendiente |
| `04-librerias-estandares-referencias.md` | Web3, metaverso y datos indígenas | 19 (sin destino claro) | pendiente |
| `04-librerias-estandares-referencias.md` | Licenciamiento y propiedad intelectual | 19 (sin destino claro) | pendiente |
| `04-librerias-estandares-referencias.md` | 4.6 Fuentes primarias del proyecto | 19 (sin destino claro) | pendiente |
| `04-librerias-estandares-referencias.md` | 4.7 Reglas de reutilización | 19 (sin destino claro) | pendiente |
| `05-matriz-trazabilidad-evidencia.md` | 5.1 Modelo de trazabilidad | 19 (sin destino claro) | pendiente |
| `05-matriz-trazabilidad-evidencia.md` | 5.2 Matriz principal | 19 (sin destino claro) | pendiente |
| `05-matriz-trazabilidad-evidencia.md` | 5.3 Estado del catálogo de integraciones | 19 (sin destino claro) | pendiente |
| `05-matriz-trazabilidad-evidencia.md` | 5.4 Evidencia que no debe confundirse | 19 (sin destino claro) | pendiente |
| `05-matriz-trazabilidad-evidencia.md` | Digest / hash | 19 (sin destino claro) | pendiente |
| `05-matriz-trazabilidad-evidencia.md` | Merkle root | 19 (sin destino claro) | pendiente |
| `05-matriz-trazabilidad-evidencia.md` | 5.5 Evidence ladder | 19 (sin destino claro) | pendiente |
| `05-matriz-trazabilidad-evidencia.md` | 5.6 Registro de contradicciones | 19 (sin destino claro) | pendiente |
| `05-matriz-trazabilidad-evidencia.md` | C-01 — Mapa de siete federaciones | 02 | pendiente |
| `05-matriz-trazabilidad-evidencia.md` | C-02 — HCU histórico de 6 dominios vs 7 federaciones | 04 o 12/17 | pendiente |
| `05-matriz-trazabilidad-evidencia.md` | C-03 — EOCT | 19 (sin destino claro) | pendiente |
| `05-matriz-trazabilidad-evidencia.md` | C-04 — TIME-UP | 19 (sin destino claro) | pendiente |
| `05-matriz-trazabilidad-evidencia.md` | C-05 — Integración federada externa | 19 (sin destino claro) | pendiente |
| `05-matriz-trazabilidad-evidencia.md` | C-06 — Peso de fuentes tipográficas IBM Plex Sans | 19 (sin destino claro) | pendiente |
| `05-matriz-trazabilidad-evidencia.md` | 5.7 Validación académica | 19 (sin destino claro) | pendiente |
| `06-guia-consulta-usuarios.md` | 6.1 Usuario general | 19 (sin destino claro) | pendiente |
| `06-guia-consulta-usuarios.md` | 6.2 Creador / autor | 19 (sin destino claro) | pendiente |
| `06-guia-consulta-usuarios.md` | 6.3 Investigador | 19 (sin destino claro) | pendiente |
| `06-guia-consulta-usuarios.md` | Pregunta metodológica central | 19 (sin destino claro) | pendiente |
| `06-guia-consulta-usuarios.md` | 6.4 Desarrollador | 19 (sin destino claro) | pendiente |
| `06-guia-consulta-usuarios.md` | 6.5 Integrador externo | 19 (sin destino claro) | pendiente |
| `06-guia-consulta-usuarios.md` | 6.6 Responsable de gobernanza | 05 | pendiente |
| `06-guia-consulta-usuarios.md` | 6.7 Responsable de producto / operaciones | 19 (sin destino claro) | pendiente |
| `06-guia-consulta-usuarios.md` | 6.8 Protocolo de actualización de esta enciclopedia | 19 (sin destino claro) | pendiente |
| `06-guia-consulta-usuarios.md` | 6.9 Regla de navegación para usuarios | 19 (sin destino claro) | pendiente |
| `06-guia-consulta-usuarios.md` | 6.10 Criterios de actualización continua | 19 (sin destino claro) | pendiente |
| `07-estado-madurez-y-glosario.md` | 7.1 Estados de madurez | 19 (sin destino claro) | pendiente |
| `07-estado-madurez-y-glosario.md` | EXTERNO-VERIFICADO | 19 (sin destino claro) | pendiente |
| `07-estado-madurez-y-glosario.md` | 7.2.1 Vocabulario de la integración V3/HCU | 04 o 12/17 | pendiente |
| `07-estado-madurez-y-glosario.md` | Correspondencia candidata | 19 (sin destino claro) | pendiente |
| `07-estado-madurez-y-glosario.md` | Heptafederación declarativa V3 | 09 | pendiente |
| `07-estado-madurez-y-glosario.md` | Perfil HCU `federations-v1` | 04 o 12/17 | pendiente |
| `07-estado-madurez-y-glosario.md` | Nivel de verificación operativa | 19 (sin destino claro) | pendiente |
| `07-estado-madurez-y-glosario.md` | 7.3 Términos maestros | 19 (sin destino claro) | pendiente |
| `07-estado-madurez-y-glosario.md` | METAVERSO TAMV | 19 (sin destino claro) | pendiente |
| `07-estado-madurez-y-glosario.md` | 7.3 Límite jurídico | 19 (sin destino claro) | pendiente |
| `07-estado-madurez-y-glosario.md` | 7.4 Límite científico | 19 (sin destino claro) | pendiente |
| `07-estado-madurez-y-glosario.md` | 7.5 Límite de producción | 19 (sin destino claro) | pendiente |
| `07-estado-madurez-y-glosario.md` | 7.6 Límite de independencia | 07 | pendiente |
| `07-estado-madurez-y-glosario.md` | 7.7 Límite de interoperabilidad | 19 (sin destino claro) | pendiente |
| `07-estado-madurez-y-glosario.md` | 7.8 Glosario editorial de estados | 19 (sin destino claro) | pendiente |
| `07-estado-madurez-y-glosario.md` | 7.9 Regla final de la enciclopedia | 19 (sin destino claro) | pendiente |
| `08-inventario-fisico-corpus.md` | 8.1 Inventario cuantitativo | 19 (sin destino claro) | pendiente |
| `08-inventario-fisico-corpus.md` | 8.2 Recuentos de ruta reproducibles en el árbol reciente | 19 (sin destino claro) | pendiente |
| `08-inventario-fisico-corpus.md` | 8.3 Fuentes documentales del repositorio | 19 (sin destino claro) | pendiente |
| `08-inventario-fisico-corpus.md` | 8.3 Bibliografía estructurada | 08 | pendiente |
| `08-inventario-fisico-corpus.md` | 8.4 Regla para citas académicas | 19 (sin destino claro) | pendiente |
| `08-inventario-fisico-corpus.md` | 8.5 Fuentes no documentales | 19 (sin destino claro) | pendiente |
| `08-inventario-fisico-corpus.md` | 8.6 Regla de exhaustividad | 19 (sin destino claro) | pendiente |
| `08-inventario-fisico-corpus.md` | 8.7 Elementos deliberadamente no fusionados | 19 (sin destino claro) | pendiente |
| `09-auditoria-fuente-v3-y-registro-afirmaciones.md` | 9.1 Propósito y regla de preservación | 19 (sin destino claro) | pendiente |
| `09-auditoria-fuente-v3-y-registro-afirmaciones.md` | 9.2 Metadatos y procedencia | 19 (sin destino claro) | pendiente |
| `09-auditoria-fuente-v3-y-registro-afirmaciones.md` | 9.3 Registro de métricas declaradas en V3 | 09 | pendiente |
| `09-auditoria-fuente-v3-y-registro-afirmaciones.md` | 9.4 Stack tecnológico declarado y contraste requerido | 19 (sin destino claro) | pendiente |
| `09-auditoria-fuente-v3-y-registro-afirmaciones.md` | 9.5 Arquitectura tripartita declarada por V3 | 09 | pendiente |
| `09-auditoria-fuente-v3-y-registro-afirmaciones.md` | 9.6 Afirmaciones funcionales y tratamiento requerido | 19 (sin destino claro) | pendiente |
| `09-auditoria-fuente-v3-y-registro-afirmaciones.md` | 9.7 Registros persistentes y publicaciones citadas por V3 | 09 | pendiente |
| `09-auditoria-fuente-v3-y-registro-afirmaciones.md` | 9.8 Marcos normativos y científicos | 19 (sin destino claro) | pendiente |
| `09-auditoria-fuente-v3-y-registro-afirmaciones.md` | 9.9 Deslinde de nomenclatura | 19 (sin destino claro) | pendiente |
| `09-auditoria-fuente-v3-y-registro-afirmaciones.md` | 9.10 Registro de discrepancias V3 ↔ repositorio | 09 | pendiente |
| `09-auditoria-fuente-v3-y-registro-afirmaciones.md` | 9.11 Política de citas para uso académico | 19 (sin destino claro) | pendiente |
| `10-taxonomia-heptafederada-y-matriz-correspondencia.md` | 10.1 Por qué existen dos mapas | 19 (sin destino claro) | pendiente |
| `10-taxonomia-heptafederada-y-matriz-correspondencia.md` | 10.2 Taxonomía declarativa de la fuente V3 | 09 | pendiente |
| `10-taxonomia-heptafederada-y-matriz-correspondencia.md` | 10.3 Mapa de referencia canónico del repositorio | 08 | pendiente |
| `10-taxonomia-heptafederada-y-matriz-correspondencia.md` | 10.4 Matriz de correspondencia candidata | 19 (sin destino claro) | pendiente |
| `10-taxonomia-heptafederada-y-matriz-correspondencia.md` | 10.5 Por qué F07 no puede asignarse automáticamente a R5 | 19 (sin destino claro) | pendiente |
| `10-taxonomia-heptafederada-y-matriz-correspondencia.md` | 10.6 Procedimiento para convertir candidatas en decisiones aprobadas | 19 (sin destino claro) | pendiente |
| `10-taxonomia-heptafederada-y-matriz-correspondencia.md` | 10.7 Relación con HCU | 04 o 12/17 | pendiente |
| `10-taxonomia-heptafederada-y-matriz-correspondencia.md` | 10.8 Registro de decisión | 19 (sin destino claro) | pendiente |
| `11-doctrina-verificacion-operativa.md` | 11.1 Objeto y principio | 19 (sin destino claro) | pendiente |
| `11-doctrina-verificacion-operativa.md` | 11.2 Cinco niveles de verificación operativa | 19 (sin destino claro) | pendiente |
| `11-doctrina-verificacion-operativa.md` | 11.3 Ejes técnicos complementarios | 19 (sin destino claro) | pendiente |
| `11-doctrina-verificacion-operativa.md` | Estado del artefacto | 19 (sin destino claro) | pendiente |
| `11-doctrina-verificacion-operativa.md` | Estado de federación externa | 02 | pendiente |
| `11-doctrina-verificacion-operativa.md` | Estado epistemológico de datos | 19 (sin destino claro) | pendiente |
| `11-doctrina-verificacion-operativa.md` | 11.4 Contrato de promoción de nivel | 19 (sin destino claro) | pendiente |
| `11-doctrina-verificacion-operativa.md` | Reglas obligatorias | 19 (sin destino claro) | pendiente |
| `11-doctrina-verificacion-operativa.md` | 11.5 Matriz mínima de evidencias exigibles | 19 (sin destino claro) | pendiente |
| `11-doctrina-verificacion-operativa.md` | 11.6 Estado observado del PR de enciclopedia | 19 (sin destino claro) | pendiente |
| `11-doctrina-verificacion-operativa.md` | 11.7 Defensa ante revisión de pares | 19 (sin destino claro) | pendiente |
| `11-doctrina-verificacion-operativa.md` | 11.8 Texto institucional recomendado | 19 (sin destino claro) | pendiente |
| `16-arquitectura-multiuniverso.md` | 16.14 Aplicación al repositorio actual | 19 (sin destino claro) | pendiente |
| `16-arquitectura-multiuniverso.md` | 16.15 Regla de promoción de esta arquitectura | 19 (sin destino claro) | pendiente |


---

# 20. Citas, referencias y anexos de investigación no canónicos

> **Estado:** no canónico. Este capítulo reúne material de investigación heredado, íntegro, para trazabilidad. Ninguna afirmación aquí es canónica salvo que se integre en un capítulo 00–17 tras revisión contra el registro de evidencia.

## 20.0 Índice de anexos

- [20.1](#20-1) `00-prefacio-y-metodologia.md`
- [20.2](#20-2) `01-taxonomia-ecosistema.md`
- [20.3](#20-3) `02-arquitectura-heptafederada-y-variantes.md`
- [20.4](#20-4) `03-entidades-modulos-subproyectos.md`
- [20.5](#20-5) `04-librerias-estandares-referencias.md`
- [20.6](#20-6) `05-matriz-trazabilidad-evidencia.md`
- [20.7](#20-7) `06-guia-consulta-usuarios.md`
- [20.8](#20-8) `07-estado-madurez-y-glosario.md`
- [20.9](#20-9) `08-inventario-fisico-corpus.md`
- [20.10](#20-10) `09-auditoria-fuente-v3-y-registro-afirmaciones.md`
- [20.11](#20-11) `10-taxonomia-heptafederada-y-matriz-correspondencia.md`
- [20.12](#20-12) `11-doctrina-verificacion-operativa.md`
- [20.13](#20-13) `16-arquitectura-multiuniverso.md`

## 20.1 Anexo heredado: `00-prefacio-y-metodologia.md`

> Material no canónico conservado íntegro. Los encabezados se desplazaron dos niveles para anidarlo.

### 00. Prefacio institucional y metodología de compilación

#### 0.1 Propósito

La **Enciclopedia de Conocimiento Nativo de TAMV Online Network** convierte un corpus fragmentado de especificaciones, arquitectura, código, auditorías, investigación, librerías y registros de desarrollo en una estructura de consulta común.

El objetivo no es crear una narrativa publicitaria. El objetivo es permitir que una persona usuaria, investigadora, desarrolladora o evaluadora pueda responder:

- qué es TAMV según las fuentes;
- qué componentes existen realmente en el repositorio;
- qué partes son arquitectura o propuesta;
- qué partes están implementadas;
- qué partes han sido validadas;
- qué integraciones siguen siendo solo catalogadas;
- qué afirmaciones tienen respaldo externo;
- qué contradicciones siguen abiertas.

#### 0.2 Corpus auditado

El corte anterior consignó 960 archivos y 136 bajo `docs/`. Tras añadir los capítulos de procedencia V3, taxonomía paralela, doctrina de verificación y HCU, el árbol Git consultado en la rama de trabajo contiene **969 archivos**, **140 paths bajo `docs/`** y **14 documentos en `docs/encyclopedia/`**. Estos números son recuentos de path en un SHA concreto; no representan madurez, cobertura ni calidad. [INTERNO]

Conteo de rutas del árbol Git más reciente consultado (snapshot `17de2e3e9c0848762a18487c4a0342c9d5076005`):

- `app/`: 152 archivos;
- `lib/`: 157;
- `components/`: 110;
- `docs/`: 140;
- `tests/`: 111;
- `public/`: 90;
- `WEBINSTITUCIONAL-TAMVONLINE/`: 77;
- `scripts/`: 28;
- `tamv-msr/`: 23;
- `govcard_unified/`: 16;
- `migrations/`: 15 archivos SQL;
- `docs/encyclopedia/`: 14 archivos.

Estos conteos son propiedades del árbol auditado, no indicadores de calidad ni de madurez. [INTERNO]

#### 0.3 Fuente V3 incorporada en esta edición

Se incorporó el archivo aportado `Enciclopedia_Conocimiento_Nativo_TAMV_Online_Network_V3_Canonica.docx`, 15 páginas, versión declarada V3.0, diciembre de 2026. SHA-256 del archivo recibido: `d6318c4bc3c8a4849512802a98af9f8937a529df15b95ae74acd9b34fe076284`. El commit de origen del DOCX [NO CONSTA EN FUENTES]. Sus métricas de ingeniería, pruebas y migraciones se conservan en `09-auditoria-fuente-v3-y-registro-afirmaciones.md` como declaraciones históricas hasta que se localice el corte que las generó.

La fuente contiene una taxonomía de federaciones distinta del mapa canónico local. Ambas se conservan; la matriz candidata del capítulo 10 no se considera decisión de mapeo aprobada.

#### 0.4 Fuentes internas utilizadas

##### I-01 — README
`README.md`: entrada del repositorio, límites de estado, mapa de código y enlaces a contratos principales.

##### I-02 — Índice documental
`docs/README.md`: jerarquía de autoridad y convenciones de mantenimiento.

##### I-03 — Reconciliación de federaciones
`docs/architecture/federation-reconciliation.md`: mapa heptafederado vigente del portado y seis variantes históricas.

##### I-04 — Contrato de federación del ecosistema
`docs/architecture/ecosystem-federation-v1.md`: inventario de repositorios relacionados, estados de integración y reglas de interoperabilidad.

##### I-05 — Referencia técnica
`docs/overview/technical-reference.md`: módulos, arquitectura, APIs, seguridad, operaciones y limitaciones.

##### I-06 — Reconciliación HCU
`docs/architecture/hcu-reconciliation.md`: relación entre el hub HCU histórico y el modelo HCU del repositorio.

##### I-07 — Unificación operacional
`docs/governance/operational-unification.md`: decisiones sobre evidencia, no interoperabilidad automática y estado de capacidades.

##### I-08 — Capacidades adoptadas
`docs/production/adopted-capabilities.md`: qué capacidades fueron trasladadas desde materiales analizados y qué fue rechazado.

##### I-09 — Readiness
`docs/production/readiness-scorecard.md`: marcador reproducible de preparación; no sustituye la evidencia de ejecución.

##### I-10 — Investigaciones abiertas
`docs/research/open-investigations-register.md`: protocolo G0–G6, estados de madurez y reglas de no sobreafirmación.

##### I-11 — Inventario de compatibilidad
`docs/research/TAMV-REPOSITORY-COMPATIBILITY-INVENTORY-v1.md`: repositorios vinculados, compatibilidad, licencias y límites de integración.

##### I-12 — Manifest del runtime web
`package.json`: versión, package manager, runtime y dependencias JS/TS declaradas.

##### I-13 — Runtime Python auxiliar
`tamv-msr/requirements.txt` y `requirements-dev.txt`: dependencias de la implementación Python auxiliar.

##### I-14 — Evidencia editorial
`docs/research/SECTION_EVIDENCE_AND_CITATIONS.md`: reglas de procedencia editorial y referencias externas.

##### I-15 — Piloto de colaboración
`docs/collaboration/piloto.md`: estados declarados de proyectos del seed de colaboración.

##### I-16 — Migraciones
`migrations/*.sql` y `docs/database/migrations.md`: esquema versionado y límites sobre aplicación de cambios.

##### I-17 — Registro de ecosistema
`lib/ecosystem/registry.ts`: catálogo programático y estados `catalogued`, `contracted`, `adapter_implemented`, `verified`.

##### I-18 — MSR
`lib/msr/`, `lib/msr/v2/`, `docs/architecture/msr-v2.md` y `tamv-msr/`: recibos, ledger, pruebas Merkle y rutas auxiliares.

##### I-19 — Isabella
`lib/isabella/`, `lib/isabella-agent.ts`, `docs/architecture/isabella-native-ml-runtime.md`: runtime Isabella, modelos, herramientas y límites.

##### I-20 — Gobernanza
`lib/governance/`, `docs/governance/`: runtime gobernado, políticas, decisiones y evidencia.

##### I-21 — HCU
`lib/hcu/`, `data/seed/hcu-graph.json`, `components/hcu/`: modelo y semilla HCU.

##### I-22 — Superficie soberana
`components/tamv-sovereign-console.tsx`: representación pública del corazón heptafederado y advertencias explícitas de integración.

#### 0.4 Fuentes externas y académicas

El corpus incluye literatura y documentación externa localizada mediante Undermind y mantenida además en `public/research/soberania-digital/search-papers.bib`.

Referencias de base utilizadas para esta enciclopedia:

- Wilkinson et al., FAIR: https://doi.org/10.1038/sdata.2016.18 [EXTERNO]
- Carroll et al., CARE: https://doi.org/10.5334/dsj-2020-043 [EXTERNO]
- Lin et al., TRUST: https://doi.org/10.1038/s41597-020-0486-7 [EXTERNO]
- Soiland-Reyes et al., RO-Crate: https://doi.org/10.3233/DS-210053 [EXTERNO]
- Abdelnabi et al., indirect prompt injection: https://doi.org/10.1145/3605764.3623985 [EXTERNO]
- Debenedetti et al., prompt injection by design: https://doi.org/10.1109/SaTML68715.2026.00040 [EXTERNO]
- Kasparian, platform cooperativism in Argentina: https://doi.org/10.1080/02692171.2024.2433443 [EXTERNO]
- Guerra González et al., soberanía digital latinoamericana: https://doi.org/10.16921/chasqui.v1i149.4628 [EXTERNO]
- Välimäki, dual licensing: https://doi.org/10.2139/SSRN.1261644 [EXTERNO]
- Chestek, trademarks in FOSS: https://doi.org/10.1093/JIPLP/JPR197 [EXTERNO]
- Engelhardt, contributor agreements: https://doi.org/10.2966/SCRIP.100213.149 [EXTERNO]
- Dobson & Fernandez, Indigenous data/Web3: https://doi.org/10.3389/frma.2023.1160566 [EXTERNO]
- Al-kfairy et al., metaverse ethics: https://doi.org/10.1109/ACCESS.2025.3564498 [EXTERNO]
- Kim et al., LLM agents acting on-chain: https://doi.org/10.1016/j.icte.2026.09.014 [EXTERNO]
- Sanches et al., social technology in Latin America: https://doi.org/10.1111/isj.12566 [EXTERNO]

NIST AI RMF 1.0: https://www.nist.gov/itl/ai-risk-management-framework [EXTERNO]. WCAG 2.2: https://www.w3.org/TR/WCAG22/ [EXTERNO]. OpenAPI: https://spec.openapis.org/oas/latest.html [EXTERNO]. W3C PROV: https://www.w3.org/TR/prov-overview/ [EXTERNO]. SLSA: https://slsa.dev/spec/ [EXTERNO]. Verifiable Credentials: https://www.w3.org/TR/vc-data-model/ [EXTERNO].

#### 0.5 Convención de atribución

Cada afirmación relevante debe poder reducirse a esta forma:

**Afirmación → fuente → clase de fuente → estado de madurez → limitación.**

Ejemplo:

> “El repositorio usa un modelo heptafederado.”  
> **Fuente:** `docs/architecture/federation-reconciliation.md` + código de interfaz pública.  
> **Clase:** [INTERNO]/[DECLARADO].  
> **Estado:** ESPECIFICADO e IMPLEMENTADO como representación pública.  
> **Limitación:** el mapa fue elegido como canónico para el portado y no demuestra que sea el único mapa histórico de TAMV.

#### 0.6 Regla de ausencia

Cuando el corpus no permite sostener una afirmación, la enciclopedia no debe rellenar el hueco con conocimiento general.

Usar literalmente:

**[NO CONSTA EN FUENTES]**

Esto aplica especialmente a:

- certificaciones;
- despliegues productivos;
- legalidad o constitución jurídica;
- propiedad de contribuciones;
- firmas o testigos independientes;
- sincronización de repositorios;
- funcionamiento de sensores o gemelos territoriales;
- resultados experimentales;
- métricas de impacto;
- equivalencia entre términos históricos;
- acreditación académica.



#### Memoria autoral e histórica

La enciclopedia incorpora el capítulo [13. Éxodo Brutal — Manifiesto de TAMV Online Network para Latinoamérica](14-exodo-brutal-manifiesto-latinoamericano.md) para preservar la motivación humana, cultural y latinoamericana del proyecto. El texto se clasifica como testimonio y declaración programática: su valor histórico no sustituye la evidencia técnica y sus cifras citadas requieren verificación primaria independiente. La procedencia del archivo recibido queda registrada en el propio capítulo mediante SHA-256.

---

## 20.2 Anexo heredado: `01-taxonomia-ecosistema.md`

> Material no canónico conservado íntegro. Los encabezados se desplazaron dos niveles para anidarlo.

### 01. Taxonomía general del ecosistema TAMV Online Network

#### 1.1 Definición operativa

En el corpus actual, **TAMV Online Network** se presenta como una plataforma en evolución para investigación, colaboración, gobernanza y preservación de evidencia digital. [INTERNO, I-01]

La enciclopedia utiliza “ecosistema TAMV” para designar el conjunto formado por:

1. la aplicación principal de este repositorio;
2. sus módulos y runtimes internos;
3. los artefactos auxiliares `tamv-msr` y `govcard_unified`;
4. la superficie institucional estática `WEBINSTITUCIONAL-TAMVONLINE`;
5. repositorios externos catalogados mediante el contrato de federación;
6. documentación, investigación y evidencia asociada.

La existencia de una relación en el catálogo no implica integración de runtime. [INTERNO, I-04, I-17]

#### 1.2 Arquitectura tripartita declarada por la fuente V3

La fuente V3 formula el ecosistema en tres planos conceptuales: (1) discurso e investigación/ciencia abierta; (2) infraestructura criptográfica; (3) metaverso XR y economía territorial. Esta tripartición es un marco de organización declarado por la fuente, no una afirmación de que cada plano esté conectado o desplegado como unidad operativa. Los componentes y sus límites verificables se registran individualmente en los capítulos 03, 09 y 12.

#### 1.3 Taxonomía funcional

| Dominio | Núcleo actual | Responsabilidad documentada |
|---|---|---|
| Identidad y confianza | auth, identifiers, tamv-pass, LGS | identidad, acceso, referencias y controles |
| Conocimiento e investigación | research, evidence, standard, fuentes públicas | investigación, procedencia, publicación y evaluación |
| Gobernanza y responsabilidad | governance, LATAMV, decision log, runtime gobernado | políticas, decisiones, límites y control |
| Inteligencia artificial | Isabella, intent router, model gateway, native ML | orquestación IA y capacidades cognitivas |
| Aprendizaje y academia | UTAMV, Método 4L catalogado, learning lab | formación, rutas de aprendizaje y academia |
| Economía y participación | billing, memberships, collaboration, community | membresías, participación y cooperación |
| Territorio y comunidad | HCU, RDM Digital como iniciativa catalogada, comunidad | territorio, memoria, visualización y comunidad |

**Origen:** mapa canónico de siete áreas de referencia adoptado en el portado del hub y expuesto por las superficies públicas. [INTERNO, I-03, I-14]

##### Límite importante

Este mapa es el **mapa canónico del repositorio para el portado actual**, no una prueba de que todos los documentos históricos de TAMV hayan utilizado las mismas siete categorías. El propio registro de reconciliación conserva seis mapas históricos incompatibles. [INTERNO, I-03]

#### 1.3 Capas de conocimiento

El ecosistema se organiza en cinco capas epistemológicas:

##### Capa A — Fuente primaria de proyecto

Código, pruebas, migraciones, OpenAPI, esquemas, archivos de datos y contratos.

**Valor:** mayor prioridad para determinar comportamiento actual.

##### Capa B — Documentación normativa interna

Contratos, políticas, runbooks, arquitectura y reglas de liberación.

**Valor:** define intención y límites, pero no sustituye evidencia de ejecución.

##### Capa C — Registro histórico

Auditorías fechadas, snapshots, informes de portado y documentación de ramas antiguas.

**Valor:** conserva trazabilidad temporal.

##### Capa D — Investigación externa

Artículos, marcos, normas, bibliotecas y estándares.

**Valor:** fundamenta conceptos, no prueba automáticamente el cumplimiento de TAMV.

##### Capa E — Declaración/roadmap

Propuestas, objetivos, experimentos, roadmaps y catálogos de ideas.

**Valor:** evidencia de intención; no de disponibilidad.

#### 1.4 Relación núcleo ↔ subproyecto

La relación correcta es:

**catálogo → contrato → adaptador → prueba de integración → despliegue verificado**

El registro de ecosistema define estos estados. [INTERNO, I-17]

No debe transformarse una línea directa en:

**catálogo → integración automática**

#### 1.5 Soberanía digital como línea conceptual

La investigación interna relaciona TAMV con soberanía digital, infraestructura comunitaria, ciencia abierta, gobernanza territorial y autonomía tecnológica. [INTERNO, I-14]

La literatura localizada sostiene que soberanía digital no equivale simplemente a poseer infraestructura; también involucra autoridad, datos, gobernanza y relaciones de dependencia. [EXTERNO: https://doi.org/10.16921/chasqui.v1i149.4628; https://doi.org/10.1038/s41597-020-0486-7]

Por tanto:

> “TAMV es soberano” no debe presentarse como un hecho externo certificado.

La formulación admisible es:

> “TAMV define una línea de trabajo orientada a soberanía digital, con mecanismos documentados de gobernanza, procedencia y aislamiento; el grado de soberanía operativa debe evaluarse por entorno y evidencia.”

#### 1.6 Territorio

Las fuentes del proyecto sitúan el ecosistema en Real del Monte / Mineral del Monte, Hidalgo, México, y describen RDM Digital como una línea territorial. [INTERNO, I-14, I-03]

**[NO CONSTA EN FUENTES]** una sincronización en tiempo real de sensores, cámaras o un gemelo 4D operativo conectado al repositorio principal.

La interfaz de soberanía declara explícitamente que no existe un feed público BookPI conectado y que el catálogo no certifica servicios conectados. [INTERNO, I-24]

#### 1.7 Investigación y ciencia abierta

El repositorio trata la procedencia y los identificadores persistentes como elementos de publicación y trazabilidad. La evidencia editorial interna recomienda usar DOI, ORCID, ROR, FAIR, CARE, TRUST y procedencia reproducible como marcos complementarios. [INTERNO, I-14]

La literatura externa respalda FAIR como principios de gestión y reutilización de datos, CARE como marco de gobierno de datos indígenas y TRUST como principios para repositorios confiables. Ninguno de ellos certifica la implementación de TAMV. [EXTERNO]

#### 1.8 Gobernanza

La gobernanza interna se expresa mediante:

- políticas deterministas;
- registros de decisión;
- runtime de herramientas gobernadas;
- control de capacidades;
- kill switch;
- redacción de datos;
- presupuestos;
- rutas de recuperación;
- estados de evidencia.

[INTERNO, I-05, I-20]

La arquitectura no debe describirse como “autónoma” en el sentido de autoridad irrestricta: el diseño documentado favorece la autoridad determinista externa al modelo. [INTERNO, I-20; EXTERNO: https://doi.org/10.1145/3605764.3623985]

#### 1.9 Metadatos y descubrimiento

El contrato de federación define un catálogo de repositorios y una superficie de metadatos públicos de solo lectura. El adaptador de GitHub valida identidad del repositorio, tamaño de respuesta, tiempo de espera y esquema. [INTERNO, I-04]

Un resultado `metadata_available` solo prueba que GitHub devolvió metadatos públicos para el repositorio esperado. No prueba:

- despliegue;
- build correcto;
- sesión compartida;
- sincronización de datos;
- licencia para reutilización;
- equivalencia de código;
- identidad federada.

[INTERNO, I-04]

#### 1.10 Taxonomía de afirmaciones

| Etiqueta | Uso |
|---|---|
| [HECHO-REPO] | visible en el commit inspeccionado |
| [CONTRATO] | previsto por un contrato o especificación |
| [PRUEBA] | cubierto por una prueba concreta |
| [HISTÓRICO] | válido para un corte/commit anterior |
| [DECLARADO] | dicho por el propio proyecto |
| [PROPUESTA] | roadmap o diseño |
| [EXTERNO] | fundamentado en fuente externa |
| [NO CONSTA EN FUENTES] | no sustentado por el corpus |

---

## 20.3 Anexo heredado: `02-arquitectura-heptafederada-y-variantes.md`

> Material no canónico conservado íntegro. Los encabezados se desplazaron dos niveles para anidarlo.

### 02. Arquitectura heptafederada, genealogía de mapas y reconciliación

#### 2.1 El modelo heptafederado

El corpus coincide en una propiedad general: TAMV se describe como **heptafederado**, es decir, organizado alrededor de siete federaciones o áreas. [INTERNO, I-03]

Sin embargo, el mismo corpus demuestra que **los nombres y significados de esas siete federaciones no han sido estables históricamente**.

Esto es una contradicción documental real y debe preservarse como tal.

#### 2.2 Mapa canónico vigente del repositorio

El mapa adoptado para el portado actual es:

| # | Área de referencia | Lectura |
|---|---|---|
| 1 | Identidad y confianza | identidad, confianza, PIDs y acceso |
| 2 | Conocimiento e investigación | investigación, fuentes, evidencia y metadatos |
| 3 | Gobernanza y responsabilidad | políticas, autoridad, auditoría y responsabilidad |
| 4 | Inteligencia artificial | Isabella, agentes y capacidades cognitivas |
| 5 | Aprendizaje y academia | formación, UTAMV y desarrollo de capacidades |
| 6 | Economía y participación | membresías, cooperación, billing y participación |
| 7 | Territorio y comunidad | HCU, memoria territorial y comunidad |

**Fuente primaria:** `docs/architecture/federation-reconciliation.md`, que atribuye este mapa a `federationAreas` de `components/tamv-institutional-site.tsx`. [INTERNO]

##### Condición de canonicidad

La documentación declara que este mapa fue elegido como canónico **por decisión de portado**, no porque sea el único mapa respaldado por todos los documentos históricos. [INTERNO]

#### 2.3 Seis mapas históricos conservados

##### Variante histórica 1 — Manifiesto de estructura final

1. Capa Fundacional
2. Capa Estructural
3. Capa de Conocimiento
4. Capa Narrativa
5. Capa Económica
6. Capa Técnica
7. Capa de Alianza — Isabella

[INTERNO, I-03]

##### Variante histórica 2 — Manual Maestro

1. Mesh / CITEMESH
2. Identidad
3. Educación / UTAMV
4. Transaccional / BookPI
5. Cognitivo / Isabella + KEC + EOCT
6. Cultural / DreamSpaces
7. Logística / Turismo / Comercio

[INTERNO, I-03]

##### Variante histórica 3 — Informe YUN

1. Comercio local
2. Turismo y cultura
3. Academia
4. Gobierno local
5. Tecnología
6. Comunidad
7. Metaverso / XR

[INTERNO, I-03]

##### Variante histórica 4 — OSF / RDM Digital Hub

1. Identidad
2. Memoria y Patrimonio
3. Turismo
4. Economía
5. Gemelos Digitales
6. IA Colectiva / C.R.O.W.N.
7. Resiliencia PQC

[INTERNO, I-03]

##### Variante histórica 5 — ROOT CANON

1. Identidad
2. Mentoría
3. Economía
4. Territorio
5. Criptografía
6. Ética
7. Soberanía

[INTERNO, I-03]

##### Variante histórica 6 — Soberanía TAMV / árbol de ISABELLA CERO

| # | Federación | Capa técnica asociada |
|---|---|---|
| 1 | Ontológica | ISNI |
| 2 | Constitucional | DOI |
| 3 | Plataforma | PLAT / MD-X4 |
| 4 | Económica y Ledger | DATA / BookPI & MSR |
| 5 | Cognitiva | AI / Isabella & TINA |
| 6 | Inmersiva | XR / HyperRender X4 & DreamSpaces |
| 7 | Territorial | SOT / RDM Hub & LITLE |

[INTERNO, I-03]

#### 2.4 Decisión de reconciliación

La documentación prohíbe inferir equivalencias solo por similitud semántica.

Ejemplo incorrecto:

> “Identidad” del mapa histórico = “Identidad y confianza” del mapa actual.

No es admisible salvo que exista una decisión de mapeo versionada, justificada y atribuida.

#### 2.5 HCU: seis dominios históricos y cobertura de siete federaciones

El HCU del hub histórico conserva **seis dominios**, 26 átomos y ocho hiperaristas, más el nodo agregado Ω Core. La semilla original `data/seed/hcu-graph.json` permanece separada y no ha sido reescrita.

Para que ninguna federación canónica quede fuera de la simulación, el repositorio incorpora un perfil independiente `federations-v1` en `data/seed/hcu-federation-model.json`: **siete dominios, 21 átomos provisionales y 21 relaciones sintéticas**. El dominio F6, **Economía y participación**, ya dispone de tres átomos de modelo —canales de participación económica, distribución trazable de valor y sostenibilidad de aportaciones— y relaciones internas e inter-federación.

Esto resuelve la **cobertura de simulación** de las siete áreas canónicas; no resuelve ni inventa una equivalencia uno a uno entre los seis dominios históricos y las siete federaciones.

**6 dominios históricos HCU ≠ 7 federaciones TAMV; perfil separado de simulación = 7 dominios canónicos.**

Los 21 átomos y 21 relaciones son parámetros sintéticos y provisionales, no mediciones independientes, indicadores empíricos ni prueba de integración federada en producción. El perfil no se ha aplicado a la base de datos. [INTERNO, I-06; `docs/architecture/hcu-reconciliation.md`]

#### 2.6 Modelos HCU y estados epistemológicos

El hub histórico define fórmulas por nodo para incertidumbre, potencial, coherencia, tensión y estados dinámicos. El motor actual del repositorio está versionado como `tamv-hcu-exploratory-v3`; admite `federations-v1` y `public-graph-v1` como perfiles de grafo separados, calcula resúmenes agregados de incertidumbre/potencial/coherencia y no reproduce íntegramente la dinámica por nodo ni las reglas de estado de error del hub histórico.

La reconciliación documenta expresamente que:

- los valores del hub histórico son hipótesis declaradas de prototipos;
- los valores X/Y/Z del nuevo perfil son parámetros sintéticos y todos los átomos están marcados provisionales;
- los escenarios históricos A/B/C y `baseline` / `conservative` / `collaborative` del motor actual no son equivalentes numéricamente ni semánticamente.

[INTERNO, I-06]

#### 2.7 MD-X4, BookPI, Isabella y RDM

Las fuentes históricas vinculan:

- MD-X4 con el kernel/plataforma;
- BookPI con ledger/procedencia;
- Isabella/TINA con la capa cognitiva;
- RDM Hub con la capa territorial;
- LITLE con la trazabilidad/literatura según el documento histórico.

[INTERNO, I-03]

Estas relaciones son **genealogía documental**. No deben transformarse en afirmaciones de despliegue integrado si el registro actual de integración no lo demuestra.

#### 2.8 Heptafederate Heart

El registro de ecosistema cataloga `heptafederate-heart-3f66f855` como “Core Kodex/Heptafederate application shell and Atlas workspace”.

Estado actual del core:

**catalogued**

No existe evidencia en el contrato de federación de una fusión de código ni de una interoperabilidad total validada.

[INTERNO, I-04, I-17]

#### 2.9 C.R.O.W.N. y YUN

C.R.O.W.N. y YUN aparecen en la documentación de gobernanza y en material histórico como conceptos de control/gobernanza.

La enciclopedia no los trata como servicios independientes desplegados.

**[NO CONSTA EN FUENTES]** una evidencia suficiente para afirmar un servicio productivo separado llamado “C.R.O.W.N.” o “YUN” dentro del entorno de producción actual.

#### 2.10 Regla editorial

Toda futura documentación que cambie el nombre de una federación debe:

1. indicar la fuente;
2. declarar el corte temporal;
3. indicar si reemplaza o coexiste con un mapa anterior;
4. actualizar el registro de reconciliación;
5. no borrar el mapa histórico.

---

## 20.4 Anexo heredado: `03-entidades-modulos-subproyectos.md`

> Material no canónico conservado íntegro. Los encabezados se desplazaron dos niveles para anidarlo.

### 03. Entidades, módulos y subproyectos

#### 3.1 Núcleo de aplicación

##### TAMV Online Network — aplicación principal

**Función:** plataforma web Next.js con APIs, componentes visuales, persistencia PostgreSQL/Drizzle, autenticación Better Auth, investigación, gobernanza, comunidad, membresías y superficies HCU.

**Fuentes:** `README.md`, `package.json`, `docs/overview/technical-reference.md`.

**Estado:** IMPLEMENTADO en código.

**No demostrado por esta entrada:** producción activa, disponibilidad continua o equivalencia con todos los servicios externos.

#### 3.2 Módulos funcionales internos

| Módulo | Responsabilidad documentada | Estado de código |
|---|---|---|
| `lib/auth*` | autenticación, sesiones y configuración | IMPLEMENTADO |
| `lib/identifiers` | manejo de identificadores | IMPLEMENTADO |
| `lib/governance` | políticas, decisiones, runtime gobernado, recuperación | IMPLEMENTADO |
| `lib/isabella` | runtime Isabella, modelos, native ML y API | IMPLEMENTADO |
| `lib/isabella-agent.ts` | agente web/configuración de modelo y tools | IMPLEMENTADO |
| `lib/msr` | ledger y MSR piloto | IMPLEMENTADO |
| `lib/msr/v2` | recibos, checkpoints, Merkle, verificación y estado | IMPLEMENTADO |
| `lib/evidence` | recibos y evidencia | IMPLEMENTADO |
| `lib/research` | consultas, procedencia, revisión y workflow | IMPLEMENTADO |
| `lib/standard` | canonización, evaluación y taxonomía del estándar | IMPLEMENTADO |
| `lib/hcu` | modelo, presupuesto y semilla HCU | IMPLEMENTADO |
| `lib/lgs` | acceso, auditoría, ciclo de vida, Merkle y riesgo | IMPLEMENTADO |
| `lib/skills` | contratos, registry, output gates y packs | IMPLEMENTADO |
| `lib/tamv-pass` | emisión/verificación de tokens TAMV Pass | IMPLEMENTADO / desactivable |
| `lib/billing` | planes, entitlement, Stripe y orden de eventos | IMPLEMENTADO |
| `lib/collaboration` | CLA, contribuciones, OAuth, GitHub y workflows | IMPLEMENTADO en código; piloto externo no demostrado |
| `lib/ecosystem` | catálogo e integración federada | IMPLEMENTADO como catálogo/adaptadores; integración depende del estado |
| `lib/rate-limit` | límites de uso | IMPLEMENTADO |
| `lib/social-relay*` | relay social y publicación | IMPLEMENTADO |
| `lib/visuals` | catálogo visual y superficies | IMPLEMENTADO |
| `lib/architecture/quantum-readiness.ts` | frontera de preparación cuántica | IMPLEMENTADO como evaluación/contrato, no como hardware cuántico |
| `lib/huggingface` | snapshots de evidencia/datasets | IMPLEMENTADO como integración documental |
| `lib/account-policy` | políticas de cuenta y consentimiento | IMPLEMENTADO |
| `lib/operations` | funciones de operación | IMPLEMENTADO |

**Fuentes:** árbol Git, `docs/overview/technical-reference.md`, `docs/README.md`.

#### 3.3 Superficies web principales

El App Router contiene, entre otras, las siguientes superficies:

`/origenes`, `/quienes-somos`, `/arquitectura`, `/atlas`, `/hcu`, `/isabella`, `/gobernanza`, `/investigacion`, `/investigadores`, `/fuentes`, `/desarrolladores`, `/ecosistema`, `/portal`, `/auditoria-creator`, `/membresias`, `/apoyar`, `/institucionalizacion`, `/utamv`, `/excelencia`, `/comunidad`, `/foro`, `/proyectos`, `/soberania-digital`, `/guia` y rutas de autenticación.

[INTERNO]

La existencia de una ruta no demuestra que todas sus dependencias externas estén configuradas.

#### 3.4 Isabella

##### Definición

Isabella es el subsistema de IA/orquestación de TAMV documentado en `lib/isabella` y `lib/isabella-agent.ts`.

##### Capacidades documentadas

- configuración de modelo vía `TAMV_ISABELLA_MODEL`;
- integración con Vercel AI Gateway;
- tools de lectura;
- runtime de modelo;
- módulos `argus`, `kernel`, `lumen`, `mnemos`, `orion`, `sophia`;
- native ML experimental.

[INTERNO]

##### Native ML

La documentación declara un primer conjunto de aprendizaje binario con gates de aprobación, revisión y seguridad. También declara como pendientes:

- aislamiento completo por tenant;
- evaluación CROWN autenticada;
- persistencia de eventos de entrenamiento y aprobaciones en un ledger auditado;
- benchmarks reproducibles;
- evaluación de fuga de datos y adversarialidad;
- federación real de entrenamiento;
- integración productiva del router.

[INTERNO, I-19]

**Conclusión:** native ML está en fase de diseño/implementación temprana; no debe describirse como ML federado de producción.

#### 3.5 MSR

##### MSR piloto

`lib/msr/ledger.ts` y el paquete `tamv-msr/` implementan un ledger y API auxiliares con conceptos de firmas Ed25519, guard rules, reparación y BookPI.

##### MSR v2

`lib/msr/v2/` implementa:

- receipts;
- canonicalización;
- idempotencia;
- policy;
- estado;
- checkpointing;
- Merkle;
- verificación.

##### Checkpoints

El helper de checkpoints usa un máximo de 500 hojas y árboles Merkle deterministas. [INTERNO]

El checkpoint local **no** implica:

- firma externa;
- testigo independiente;
- anclaje RFC3161;
- transacción EVM;
- ERC-4337 paymaster;
- consenso distribuido.

[INTERNO, I-18]

#### 3.6 HCU

El HCU es un observatorio y simulador exploratorio con perfiles de grafo separados:

- `public-graph-v1`: grafo público leído desde la base de datos y, en simulación autenticada, el modelo privado del usuario;
- `federations-v1`: perfil de código `data/seed/hcu-federation-model.json`, validado por `lib/hcu/federation-model.ts`, con los siete dominios canónicos, 21 átomos provisionales y 21 relaciones sintéticas;
- `data/seed/hcu-graph.json`: snapshot histórico independiente de seis dominios, 26 átomos y ocho hiperaristas.

La federación **Economía y participación** tiene tres átomos de simulación dedicados: canales de participación económica, distribución trazable de valor y sostenibilidad de aportaciones. Las relaciones, X/Y/Z y los coeficientes del perfil nuevo son supuestos sintéticos de instrumentación, no valores observados, métricas financieras, calibración científica ni prueba de integración operativa.

El perfil `federations-v1` puede seleccionarse en el simulador y consultarse mediante `/api/v1/hcu/graph?profile=federations-v1`. La entrada del modelo y la huella del grafo identifican el perfil. El archivo es de solo lectura y **no se ha aplicado a la base de datos** mediante este cambio.

La correspondencia semántica entre los seis dominios históricos y las siete federaciones sigue abierta; no se realiza una falsa expansión de la semilla histórica. HCU no es un sistema de predicción causal validado.

[INTERNO, I-06; `docs/architecture/hcu-reconciliation.md`]

#### 3.7 Gobernanza y runtime de agentes

El runtime de `lib/governance/agent-runtime` contiene:

- budget meter;
- capability contract;
- credential broker;
- governed tool runner;
- intent router;
- kill switch;
- redaction;
- estado de procedencia.

La investigación interna recomienda mantener la autoridad determinista fuera del modelo y aplicar mínimo privilegio y fail-closed. [INTERNO, I-20; EXTERNO: https://doi.org/10.1145/3605764.3623985]

#### 3.8 LATAMV

`lib/governance/latamv-v2.ts` implementa un evaluador local de políticas y un catálogo de reglas.

El código y la documentación lo presentan como política local; no constituye por sí mismo una autoridad regulatoria.

[INTERNO]

#### 3.9 TAMV Pass

TAMV Pass implementa un intercambio de sesión por token con JWT RS256 y JWKS público configurado.

La documentación declara que el protocolo es propio y no OIDC.

[INTERNO]

No debe describirse como “estándar OIDC de TAMV”.

#### 3.10 LGS

El módulo `lib/lgs` contiene controles de acceso, cadena de auditoría, ciclo de vida, Merkle y motor de riesgo.

Existe también documentación de preparación para producción.

El componente visual duplicado `components/lgs/lgs-private-spec.tsx` fue eliminado en el saneamiento por ausencia de referencias; la especificación vigente se encuentra en la variante `lgs-private-specification.tsx`. [INTERNO]

#### 3.11 Skills

El registry de skills y sus packs de evidence, Isabella, presentation, readiness y secret-boundary forman una capa de conocimiento/contratos reutilizable.

Su existencia no certifica que todas las skills estén activas en producción.

#### 3.12 Billing y membresías

El repositorio contiene:

- planes;
- checkout;
- entitlements;
- firmas;
- integración Stripe;
- componentes de membership.

La documentación exige distinguir rutas de checkout de transacciones reales y configuración real del proveedor.

**Estado:** IMPLEMENTADO en código; **EN PRODUCCIÓN:** [NO CONSTA EN FUENTES].

#### 3.13 Collaboration

El módulo de colaboración incluye:

- OAuth GitHub con PKCE;
- contribuciones;
- CLA;
- repositorios;
- webhooks;
- revisiones;
- promoción.

El seed de migración 0008 declara un proyecto Isabella en `pilot` y ocho proyectos `paused`, pero la propia documentación indica que el piloto no se considera iniciado mientras la migración, webhook y aceptaciones reales no estén verificadas.

[INTERNO, I-15, I-16]

#### 3.14 Ecosystem Federation

El registro contiene estos repositorios catalogados:

| Entidad | Rol | Estado de integración |
|---|---|---|
| `tamvonline-weboficial.com` | portal institucional, identidad y metadata | catalogued |
| `WEBINSTITUCIONAL-TAMVONLINE` | sitio institucional estático | catalogued |
| `tamv-core-atlas` | Atlas de discovery/normalización | catalogued |
| `heptafederate-heart-3f66f855` | shell heptafederado / Core Kodex | catalogued |
| `metodo4l` | currículo UTAMV | catalogued |
| `litle-atlas-suite` | literatura/evidencia | catalogued |
| `litle-verified-trust` | propuesta de capa de confianza | catalogued |

[INTERNO, I-04, I-17]

#### 3.15 Iniciativas y proyectos documentales

Un snapshot histórico del hub presenta once fichas:

##### Core
- MD-X4 / MD-X5
- BookPI

##### Active — etiquetas del snapshot, no certificaciones externas
- Isabella Villaseñor AI
- TAMV OS
- UTAMV Campus Online
- RDM Digital Hub
- TAMV Creator Intelligence
- Play & Go

##### Alpha — etiquetas del snapshot
- Atlas Transcendence
- LITLE
- Xclusive

[INTERNO, I-03]

La nomenclatura debe conservarse como snapshot histórico y no confundirse con `integrationState`.

#### 3.16 Proyectos de colaboración

El seed de colaboración contempla nueve proyectos:

- Isabella Terminus V6;
- Método 4L;
- Aegis;
- RDM Digital;
- Atlas TAMV;
- Litle;
- Xclusive;
- TAMV Intelligence Creator;
- Play and Go.

La tabla de pilotaje define Isabella como `pilot` y los demás como `paused`, pero la documentación aclara que este estado procede de la siembra y que el piloto no está iniciado sin evidencia adicional.

[INTERNO, I-15]

#### 3.17 Iniciativas que no deben confundirse

- **RDM Digital**: iniciativa territorial catalogada; no equivale a un gemelo 4D conectado.
- **Método 4L**: método documentado; no constituye por sí mismo acreditación legal o académica.
- **VETRA**: aparece como parte del ecosistema institucional catalogado; [NO CONSTA EN FUENTES] evidencia suficiente de una federación VETRA productiva en este repositorio.
- **LITLE Verified Trust**: registrado como capa propuesta; no debe presentarse como trust fabric validada.
- **Heptafederate Heart**: repo catalogado; no fusionado ni demostrado como integración total.
- **MD-X4**: referencia arquitectónica histórica y funcional; no usar su sola mención como prueba de despliegue.
- **C.R.O.W.N. / YUN**: términos de gobernanza; no afirmar servicios independientes de producción sin evidencia.

---

## 20.5 Anexo heredado: `04-librerias-estandares-referencias.md`

> Material no canónico conservado íntegro. Los encabezados se desplazaron dos niveles para anidarlo.

### 04. Catálogo de librerías, bibliotecas, estándares y referencias

#### 4.1 Dependencias JavaScript/TypeScript declaradas

Fuente primaria: `package.json`. [INTERNO]

| Dependencia | Versión declarada | Rol enciclopédico |
|---|---:|---|
| `next` | 16.4.6 | framework web/App Router |
| `react` | 19.3.1 | UI/runtime React |
| `react-dom` | 19.3.1 | renderizado React para web |
| `ai` | ^7.0.181 | SDK de IA/orquestación |
| `@ai-sdk/react` | ^4.0.186 | integración React con AI SDK |
| `better-auth` | ^1.7.28 | autenticación |
| `drizzle-orm` | ^0.45.4 | acceso ORM a PostgreSQL |
| `pg` | ^8.23.1 | cliente PostgreSQL |
| `jose` | 6.2.18 | JOSE/JWT/JWK/firmas |
| `zod` | ^4.6.7 | validación de esquemas |
| `lucide-react` | ^1.79.0 | iconografía |
| `clsx` | ^2.1.1 | composición de clases |
| `tailwind-merge` | ^3.7.1 | resolución de clases Tailwind |
| `class-variance-authority` | ^0.7.1 | variantes de componentes |
| `@base-ui/react` | ^1.9.0 | primitives UI |
| `@shadcn/react` | ^0.3.1 | componentes/primitives |
| `@vercel/analytics` | 2.0.1 | analítica |
| `@vercel/speed-insights` | ^2.1.0 | métricas de rendimiento |
| `tailwindcss` | ^4.3.5 | estilos |
| `@tailwindcss/postcss` | ^4.3.5 | integración Tailwind/PostCSS |
| `typescript` | 7.0.2 | compilación estática |
| `postcss` | ^8.5 | procesamiento CSS |
| `shadcn` | ^4.23.1 | tooling de componentes |
| `h264-mp4-encoder` | ^1.0.12 | codificación de vídeo auxiliar |

El catálogo distingue **dependencia declarada** de **uso observado exhaustivamente**. No se considera esta tabla una prueba de que cada paquete sea usado por todas las rutas ni de que esté configurado para producción.

#### 4.2 Dependencias Python auxiliares

Fuente: `tamv-msr/requirements.txt` y `requirements-dev.txt`. [INTERNO]

| Paquete | Versión | Rol |
|---|---:|---|
| cryptography | 50.0.1 | primitives criptográficas |
| starlette | 1.7.0 | servidor web ASGI |
| uvicorn | 0.54.0 | servidor ASGI |
| pytest | 9.1.1 | pruebas |
| httpx | sin pin | cliente HTTP para pruebas |

#### 4.3 Frameworks y estándares técnicos

| OpenAPI | contrato de API pública | estándar externo + archivo local |
| W3C PROV | procedencia | marco externo |
| RO-Crate | empaquetado de artefactos de investigación | literatura/estándar abierto |
| SLSA | procedencia de builds | SLSA 1.2 es la especificación aprobada consultada en el corte |
| W3C Verifiable Credentials | modelo de credenciales verificables | W3C Recommendation, VC Data Model 2.0 |
| WCAG 2.2 | accesibilidad web | W3C Recommendation |
| NIST AI RMF | gestión de riesgo de IA | marco externo; NIST indica que AI RMF 1.0 está en revisión |
| FAIR | datos interoperables/reutilizables | principios externos |
| CARE | gobierno comunitario/indígena de datos | principios externos |
| TRUST | custodia de repositorios | principios externos |
| SPDX | licenciamiento/SBOM | estándar externo |
| OWASP API Security | riesgos de API | guía externa |
| OpenSSF | seguridad de software | herramientas/marcos externos |

##### Versiones externas verificadas al 2026-12-01

- **OpenAPI Specification 3.2.1**, publicada el 10 de septiembre de 2026. (fuente oficial: https://spec.openapis.org/oas/latest.html)
- **W3C Verifiable Credentials Data Model 2.0**, Recommendation del 15 de mayo de 2025. (fuente oficial: https://www.w3.org/TR/vc-data-model/)
- **WCAG 2.2**, Recommendation; la publicación oficial mantiene el historial de actualizaciones y recomienda 2.2 como objetivo de conformidad vigente. (fuente oficial: https://www.w3.org/TR/wcag/)
- **SLSA 1.2**, especificación aprobada. (fuente oficial: https://slsa.dev/spec/v1.2/)
- **NIST AI RMF 1.0** continúa vigente mientras NIST informa que está siendo revisado; NIST también publicó en 2026 una nota conceptual para un perfil de IA confiable en infraestructura crítica. (fuente oficial: https://www.nist.gov/itl/ai-risk-management-framework)

Estas versiones describen el estado de las fuentes externas consultadas; no implican conformidad de TAMV con ninguna de ellas.

#### 4.4 Distinción crítica: estándar ≠ cumplimiento

El repositorio puede citar un estándar, implementar una parte del mismo o usarlo como guía sin cumplirlo integralmente.

Ejemplos:

- una referencia a SLSA no demuestra un nivel SLSA;
- una API OpenAPI no demuestra seguridad suficiente;
- una arquitectura con VC no demuestra confianza jurídica;
- una UI compatible con una pauta WCAG no demuestra conformidad completa;
- un runtime de IA inspirado en AI RMF no demuestra certificación NIST.

[INTERNO, I-14]

#### 4.5 Bibliografía académica prioritaria

##### Ciencia abierta, repositorios y procedencia

- Wilkinson et al. (2016), FAIR. https://doi.org/10.1038/sdata.2016.18
- Carroll et al. (2020), CARE. https://doi.org/10.5334/dsj-2020-043
- Lin et al. (2020), TRUST. https://doi.org/10.1038/s41597-020-0486-7
- Soiland-Reyes et al. (2021), RO-Crate. https://doi.org/10.3233/DS-210053

##### Gobernanza digital latinoamericana

- Guerra González, Suárez Estrada & Cerratto Pargman (2022). https://doi.org/10.16921/chasqui.v1i149.4628
- Kasparian (2024). https://doi.org/10.1080/02692171.2024.2433443

##### IA y seguridad de agentes

- Abdelnabi et al. (2023). https://doi.org/10.1145/3605764.3623985
- Debenedetti et al. (2025/2026 conference publication). https://doi.org/10.1109/SaTML68715.2026.00040
- NIST AI RMF 1.0. https://www.nist.gov/itl/ai-risk-management-framework

##### Web3, metaverso y datos indígenas

- Dobson & Fernandez (2023). https://doi.org/10.3389/frma.2023.1160566
- Al-kfairy et al. (2025). https://doi.org/10.1109/ACCESS.2025.3564498
- Kim et al. (2026). https://doi.org/10.1016/j.icte.2026.09.014

##### Licenciamiento y propiedad intelectual

- Välimäki (2002). https://doi.org/10.2139/SSRN.1261644
- Chestek (2012). https://doi.org/10.1093/JIPLP/JPR197
- Engelhardt (2013). https://doi.org/10.2966/SCRIP.100213.149

#### 4.6 Fuentes primarias del proyecto

El repositorio incluye además:

- `public/research/soberania-digital/search-papers.bib`;
- `CITATION.cff`;
- licencias `LICENSE`, `LICENSE-DOCS`, `LICENSES.md`;
- `LICENSES/CC-BY-4.0.md`;
- `LICENSES/ODbL-1.0.md`;
- borradores de licencia privada y política de marcas.

Estos materiales deben leerse según su naturaleza jurídica/documental. Una nota de trabajo o borrador de licencia no equivale a un contrato jurídico vigente.

#### 4.7 Reglas de reutilización

La investigación de licenciamiento mantenida en el corpus concluye que una arquitectura de licencias híbridas requiere cadena de titularidad y autoridad de relicenciamiento por contribución.

Por tanto:

- un repositorio público no implica permiso para copiar;
- un DCO no debe interpretarse automáticamente como concesión de relicenciamiento comercial;
- las marcas requieren control separado;
- las dependencias deben conservar sus propias licencias y avisos;
- la documentación puede tener una licencia distinta al código.

[INTERNO, I-14; EXTERNO: https://doi.org/10.2139/SSRN.1261644; https://doi.org/10.1093/JIPLP/JPR197]

---

## 20.6 Anexo heredado: `05-matriz-trazabilidad-evidencia.md`

> Material no canónico conservado íntegro. Los encabezados se desplazaron dos niveles para anidarlo.

### 05. Matriz de trazabilidad y evidencia

#### 5.1 Modelo de trazabilidad

Cada entidad debe poder recorrer la cadena:

**concepto → documento → código → prueba → entorno → evidencia**

Una cadena incompleta no debe presentarse como validación completa.

#### 5.2 Matriz principal

| Entidad / afirmación | Fuente interna principal | Código asociado | Prueba/evidencia | Estado máximo sustentado |
|---|---|---|---|---|
| Modelo heptafederado | `docs/architecture/federation-reconciliation.md` | componentes de atlas/sovereign console | contratos de UI | IMPLEMENTADO como modelo documental/visual |
| HCU histórico + perfil federativo | `docs/architecture/hcu-reconciliation.md` | `lib/hcu/model.ts`, `lib/hcu/federation-model.ts`, `data/seed/hcu-graph.json`, `data/seed/hcu-federation-model.json`, `/api/v1/hcu/graph?profile=federations-v1` | `tests/hcu-federation-model.test.mjs` y pruebas HCU | Cobertura de 7 dominios protegida por contratos; parámetros sintéticos, no calibración científica |
| Isabella | `docs/architecture/isabella-native-ml-runtime.md` | `lib/isabella` | tests Isabella | IMPLEMENTADO; producción depende de entorno |
| Isabella Gateway | `docs/development/ai-gateway-coding-agents.md` | `lib/isabella-agent.ts` | contrato de configuración | IMPLEMENTADO en código |
| MSR v2 | `docs/architecture/msr-v2.md` | `lib/msr/v2` | tests MSR | IMPLEMENTADO + validación acotada |
| Checkpoints Merkle | `docs/architecture/msr-v2-transactional-api.md` | `lib/msr/v2/checkpoints.ts` | tests Merkle | VALIDADO por las pruebas disponibles |
| TPVA | `docs/specs/tpva-receipt-v1.md` | `lib/standard`, `lib/evidence` | `tests/tpva-*` | IMPLEMENTADO/VALIDADO según contrato |
| TAMV Pass | `docs/security/TAMV-PASS-ARCHITECTURE.md` | `lib/tamv-pass` + rutas API | tests token/verifier | IMPLEMENTADO; activación depende de configuración |
| Gobernanza agéntica | `docs/governance/agent-governance-notebook.md` | `lib/governance/agent-runtime` | tests de contracts | IMPLEMENTADO en código |
| LATAMV | `docs/governance/latamv-v2-specification.md` | `lib/governance/latamv-v2.ts` | tests policy | IMPLEMENTADO como evaluación local |
| Ecosystem federation | `docs/architecture/ecosystem-federation-v1.md` | `lib/ecosystem` | tests de adaptadores | IMPLEMENTADO como catálogo/adaptador |
| Billing | `docs/production/membership-billing-runbook.md` | `lib/billing` | tests billing | IMPLEMENTADO en código; transacciones reales [NO CONSTA EN FUENTES] |
| Collaboration | `docs/collaboration/*` | `lib/collaboration` | tests OAuth/contract | IMPLEMENTADO; piloto real no demostrado |
| RDM Digital | `docs/architecture/federation-reconciliation.md`, docs de hub | componentes/rutas de proyectos | [NO CONSTA] integración territorial operativa | DECLARADO/CATALOGADO |
| Método 4L | `app/excelencia/page.tsx`, docs colaboración | catálogo externo | [NO CONSTA] acreditación | DECLARADO/CATALOGADO |
| LITLE | `lib/ecosystem/registry.ts`, docs de ecosistema | enlaces/catálogo | integración no verificada | CATALOGUED |
| VETRA | docs de ecosistema institucional | [NO CONSTA] implementación local equivalente | [NO CONSTA] | CATALOGUED/DECLARADO |
| MD-X4 | datos/arquitectura histórica | componentes/documentación | [NO CONSTA] despliegue independiente | DECLARADO/HISTÓRICO |
| C.R.O.W.N. | gobernanza + superficies | componentes de gobernanza | [NO CONSTA] servicio separado | DECLARADO/CONCEPTUAL |
| YUN | gobernanza + material histórico | [NO CONSTA] runtime separado | [NO CONSTA] | CONCEPTUAL/DECLARADO |

#### 5.3 Estado del catálogo de integraciones

El registro programático `lib/ecosystem/registry.ts` define:

| Estado | Significado |
|---|---|
| `catalogued` | se documenta el repositorio y su rol |
| `contracted` | existe interfaz versionada y propiedad de datos acordada |
| `adapter_implemented` | existe adaptador de código |
| `verified` | la integración pasó comprobaciones end-to-end registradas |

La enciclopedia conserva estos términos literalmente porque son más precisos que palabras genéricas como “integrado”. [INTERNO]

#### 5.4 Evidencia que no debe confundirse

##### Digest / hash

Demuestra relación de contenido con una huella.

No demuestra por sí solo:

- autoría;
- autenticidad jurídica;
- calidad;
- momento real de creación;
- aprobación de tercero.

##### Firma digital

Demuestra verificación criptográfica frente a una clave pública bajo un modelo de confianza.

No demuestra por sí sola que el contenido sea verdadero.

##### Merkle root

Demuestra inclusión/integridad relativa a un conjunto ordenado bajo la construcción concreta.

No equivale a:

- firma;
- timestamp externo;
- anclaje blockchain;
- consenso distribuido.

##### CI verde

Demuestra que el check concreto pasó.

No demuestra:

- seguridad absoluta;
- producción;
- funcionamiento externo;
- ausencia de deuda.

##### Catálogo

Demuestra que existe un registro descriptivo.

No demuestra conectividad.

#### 5.5 Evidence ladder

| Nivel | Evidencia mínima | Lectura |
|---|---|---|
| E0 | mención | idea o referencia |
| E1 | documento | especificación |
| E2 | código | implementación |
| E3 | prueba | validación acotada |
| E4 | integración | comportamiento entre sistemas |
| E5 | despliegue | entorno objetivo verificable |
| E6 | operación | observabilidad/uso sostenido |
| E7 | evaluación externa | revisión independiente |

El repositorio actual contiene múltiples E1–E3 y algunos puentes de E4 en forma de adaptadores, pero no debe etiquetar automáticamente el ecosistema completo como E5–E7.

#### 5.6 Registro de contradicciones

##### C-01 — Mapa de siete federaciones

**Estado:** RESUELTO SOLO PARA EL REPOSITORIO ACTUAL.

Se adopta el mapa de siete áreas de referencia como canónico del portado, conservando seis mapas históricos incompatibles.

##### C-02 — HCU histórico de 6 dominios vs 7 federaciones

**Estado:** PARCIALMENTE RESUELTO, CON ALCANCE DELIMITADO.

La cobertura del mapa canónico de siete federaciones queda implementada para simulación mediante `federations-v1`: 7 dominios, 21 átomos provisionales y 21 relaciones sintéticas en `data/seed/hcu-federation-model.json`. La federación F6 **Economía y participación** ya tiene estructura simulable.

**Sigue ABIERTO:** el mapeo semántico entre los seis dominios históricos de `data/seed/hcu-graph.json` y las siete federaciones. No se ha declarado equivalencia uno a uno ni aplicado ninguna de las dos semillas a la base de datos. Los nuevos valores son hipotéticos y no constituyen calibración empírica.

##### C-03 — EOCT

La página de gobernanza registra tres definiciones no reconciliadas.

**Estado:** ABIERTO.

##### C-04 — TIME-UP

La página de gobernanza registra dos definiciones no reconciliadas.

**Estado:** ABIERTO.

##### C-05 — Integración federada externa

Los repositorios relacionados están catalogados, pero el estado global es `catalogued`.

**Estado:** ABIERTO.

##### C-06 — Peso de fuentes tipográficas IBM Plex Sans

Los tres pesos WOFF2 identificados en `WEBINSTITUCIONAL-TAMVONLINE` comparten el mismo blob Git en el corte auditado, mientras CSS los declara como 400/500/600.

**Estado:** ABIERTO; requiere corrección de activos/licencias y validación visual.

[INTERNO, auditoría de saneamiento 2026-12-01]

#### 5.7 Validación académica

El corpus Undermind contiene búsquedas completas sobre:

- gobernanza comunitaria;
- procedencia y ciencia abierta;
- seguridad de agentes;
- interoperabilidad federada;
- soberanía digital latinoamericana;
- ética metaverso/Web3;
- licenciamiento híbrido.

Los resultados son útiles para fundamentación, pero cada búsqueda se declara en sus propios registros como síntesis basada en abstracts/metadatos cuando el texto completo no fue leído.

Por ello:

**bibliografía localizada ≠ revisión sistemática final**

---

## 20.7 Anexo heredado: `06-guia-consulta-usuarios.md`

> Material no canónico conservado íntegro. Los encabezados se desplazaron dos niveles para anidarlo.

### 06. Guía de consulta y uso

#### 6.1 Usuario general

##### Preguntas frecuentes

**¿Qué es TAMV Online Network?**

Una plataforma en evolución orientada a investigación, colaboración, gobernanza y preservación de evidencia digital. [INTERNO]

**¿TAMV es ya una infraestructura federada entre todos sus repositorios?**

No consta. El catálogo registra repositorios externos y establece estados de integración; la mayor parte del ecosistema externo se mantiene en `catalogued`. [INTERNO]

**¿Qué son las siete federaciones?**

Son el mapa de referencia actualmente utilizado por el repositorio: Identidad y confianza; Conocimiento e investigación; Gobernanza y responsabilidad; Inteligencia artificial; Aprendizaje y academia; Economía y participación; Territorio y comunidad.

**¿Ese mapa siempre fue igual?**

No. El corpus conserva seis variantes históricas diferentes.

**¿Isabella es una IA en producción?**

El repositorio contiene implementación y contratos de Isabella. El estado de producción de cualquier instancia concreta depende del entorno y de la evidencia de despliegue.

**¿Las federaciones F01–F07 de la enciclopedia V3 son las mismas que R1–R7 del repositorio?**

No se debe asumir equivalencia. La fuente V3 y el repositorio contienen mapas heptafederados diferentes. La enciclopedia registra una matriz candidata en el capítulo 10; ninguna fila se considera equivalencia aprobada hasta que exista una decisión arquitectónica versionada.

**¿El HCU es una predicción científica?**

No. La documentación lo presenta como un modelo exploratorio y conserva hipótesis y límites.

**¿El simulador HCU ya cubre las siete federaciones?**

Sí, mediante el perfil seleccionable `federations-v1`, con siete dominios, 21 átomos provisionales y 21 relaciones sintéticas. La federación F6 es Economía y participación. Estos valores permiten probar el motor y no son datos observados ni calibrados. La semilla histórica del hub conserva sus seis dominios y no se reescribe ni se fuerza a corresponder uno a uno con el mapa federativo. El perfil nuevo no se ha aplicado a la base de datos.

**¿MSR elimina el gas de blockchain?**

No. MSR v2 permite trabajo local/checkpointing y documenta límites explícitos; no equivale a un relayer/paymaster EVM activo.

#### 6.2 Creador / autor

Ruta recomendada:

`/origenes` → `/proyectos` → `/investigacion` → `/fuentes` → `/auditoria-creator`.

Consultar además:

- TPVA;
- OpenAPI;
- licencias;
- identificadores;
- evidencia de procedencia.

Regla: un DOI/ORCID/Zenodo/OSF demuestra un identificador o registro; no demuestra automáticamente peer review, impacto, legalidad, seguridad o producción.

#### 6.3 Investigador

Ruta recomendada:

1. `docs/encyclopedia/04-librerias-estandares-referencias.md`;
2. `docs/research/SECTION_EVIDENCE_AND_CITATIONS.md`;
3. `public/research/soberania-digital/search-papers.bib`;
4. registros Undermind correspondientes.

##### Pregunta metodológica central

Antes de citar un resultado, distinguir:

- fuente primaria;
- síntesis;
- metadato;
- hipótesis de proyecto;
- evidencia experimental;
- evaluación de tercero.

#### 6.4 Desarrollador

Ruta recomendada:

`README` → `docs/README.md` → referencia técnica → contrato específico → tests → runbook operativo.

Áreas prioritarias:

- API/OpenAPI;
- auth;
- governance;
- Isabella;
- MSR;
- HCU;
- ecosystem federation;
- migrations;
- release gates.

##### Regla

No modificar una API, migración o contrato suponiendo que el documento es la única fuente de verdad.

Comparar siempre con:

- código;
- schema;
- pruebas;
- migración;
- configuración.

#### 6.5 Integrador externo

Leer primero:

`docs/architecture/ecosystem-federation-v1.md`.

El flujo recomendado es:

1. catalogar;
2. acordar contrato;
3. definir ownership;
4. implementar adaptador;
5. probar integración;
6. verificar despliegue;
7. elevar estado.

No copiar repositorios ni compartir secretos antes de la revisión de compatibilidad y licencia.

#### 6.6 Responsable de gobernanza

Consultar:

- `docs/governance/`;
- `docs/security/`;
- `docs/research/open-investigations-register.md`;
- matriz de evidencia de esta enciclopedia.

Para agentes, verificar:

- identidad;
- capabilities;
- presupuesto;
- credenciales;
- herramienta;
- procedencia;
- kill switch;
- auditoría.

La literatura de seguridad de agentes recomienda controlar las autorizaciones fuera del modelo y no confiar exclusivamente en prompts o filtros textuales. [EXTERNO: https://doi.org/10.1145/3605764.3623985]

#### 6.7 Responsable de producto / operaciones

Consultar:

- readiness scorecard;
- release gates;
- deployment verification;
- membership billing;
- migration runbook;
- verificación Vercel.

Nunca leer un porcentaje histórico como estado actual sin comprobar:

- SHA;
- fecha;
- ejecución;
- entorno;
- logs.

#### 6.8 Protocolo de actualización de esta enciclopedia

Un cambio debe crear una actualización con:

**1. Identificación**

- fecha;
- commit;
- branch;
- autor/editor.

**2. Cambio conceptual**

- término;
- definición anterior;
- definición nueva;
- razón;
- fuentes.

**3. Cambio técnico**

- archivos;
- tests;
- migraciones;
- despliegue.

**4. Cambio epistemológico**

- pasa de propuesta → implementación;
- implementación → validación;
- validación → producción;
- o retrocede si la evidencia deja de estar disponible.

#### 6.9 Regla de navegación para usuarios

Las superficies públicas pueden presentar el ecosistema de forma intuitiva, pero la enciclopedia debe permanecer como referencia de alta precisión.

Cuando una interfaz simplifique una idea compleja, el lector debe poder llegar al documento primario en un máximo de dos saltos.

#### 6.10 Criterios de actualización continua

Una entrada debe revisarse cuando:

- cambia el contrato;
- cambia la nomenclatura;
- se elimina un módulo;
- cambia el estado de integración;
- se añade una migración;
- aparece nueva evidencia;
- una investigación contradice una afirmación;
- un proveedor cambia de versión relevante;
- una ley/estándar externo cambia.

No debe actualizarse solo por estética.

---

## 20.8 Anexo heredado: `07-estado-madurez-y-glosario.md`

> Material no canónico conservado íntegro. Los encabezados se desplazaron dos niveles para anidarlo.

### 07. Estado de madurez, límites y glosario maestro

#### 7.1 Estados de madurez

##### ESPECIFICADO

Existe una definición clara en un contrato o especificación.

##### IMPLEMENTADO

Existe una implementación en el commit auditado.

##### VALIDADO

Existe evidencia de una prueba, comprobación o ejecución para el alcance indicado.

##### INTEGRADO

Existe comunicación entre dos componentes/sistemas bajo un contrato verificable.

##### EN PRODUCCIÓN

Existe despliegue comprobado en el entorno objetivo.

##### EXTERNO-VERIFICADO

Existe revisión o evidencia independiente atribuible a un tercero.

Estos estados no son acumulativos automáticamente: una implementación puede no estar integrada; una integración puede no estar desplegada; un despliegue puede no tener evaluación externa.

#### 7.2.1 Vocabulario de la integración V3/HCU

##### Correspondencia candidata

Relación funcional propuesta entre términos de taxonomías diferentes. No debe usarse como equivalencia canónica ni integrarse a contratos sin decisión versionada y aprobada.

##### Heptafederación declarativa V3

Taxonomía F01–F07 presentada en el DOCX V3 (identidad, memoria, economía, XR, gobernanza/DAO, cognición, educación/PQC). Se conserva como fuente distinta al mapa canónico del repositorio.

##### Perfil HCU `federations-v1`

Modelo sintético con siete dominios, 21 átomos provisionales y 21 relaciones sintéticas. Permite probar cobertura de las siete áreas de referencia, pero no constituye correspondencia validada con los seis dominios del hub histórico ni implica siembra en la base de datos.

##### Nivel de verificación operativa

Uno de cinco niveles definidos en el capítulo 11: declarado, implementado, probado, desplegado y verificado externamente. Debe asignarse a una afirmación y alcance concretos, no al proyecto en bloque.

#### 7.3 Términos maestros

##### TAMV Online Network

Nombre del ecosistema/repositorio principal objeto de esta enciclopedia.

##### METAVERSO TAMV

Nombre histórico/identitario usado en materiales del ecosistema.

**Uso recomendado:** tratarlo como denominación conceptual/identitaria, no como prueba de un mundo virtual plenamente desplegado.

##### Heptafederado

Arquitectura de siete áreas/federaciones. Los nombres dependen del mapa temporal.

##### MD-X4

Referencia histórica y arquitectónica al núcleo/kernel/plataforma de TAMV.

##### MD-X5

Aparece junto a MD-X4 en el inventario histórico del hub.

##### BookPI

Ledger/registro de evidencia transaccional y procedencia dentro del vocabulario TAMV.

##### MSR

Módulo de recibos, ledger y gobernanza de eventos. El repositorio contiene una versión piloto y MSR v2.

##### Isabella

Subsistema de IA/orquestación y runtime de modelos de TAMV.

##### TINA

Nombre usado en el material histórico para una variante/entorno de Isabella.

##### C.R.O.W.N.

Término de gobernanza/control utilizado en materiales TAMV.

**Límite:** no asumir que equivale a un único servicio autónomo desplegado.

##### YUN

Marco/término histórico de gobernanza y soberanía.

**Límite:** [NO CONSTA EN FUENTES] evidencia de un servicio separado desplegado en el core actual.

##### LATAMV

Catálogo/política de gobernanza y evaluación orientado al contexto latinoamericano.

##### HCU

Modelo/observatorio de capacidades, relaciones y simulación exploratoria.

##### RDM Digital

Iniciativa territorial vinculada a Real del Monte / Mineral del Monte.

##### UTAMV

Línea educativa/académica del ecosistema.

##### Método 4L

Método documentado asociado a UTAMV; no debe presentarse automáticamente como acreditación académica o jurídica.

##### LITLE

Conjunto de referencias de literatura/evidencia y, en `litle-verified-trust`, una propuesta de capa de confianza.

##### VETRA

Nombre presente en el ecosistema institucional/catalogado.

**Límite:** la evidencia del core auditado no demuestra un runtime productivo VETRA.

##### Heptafederate Heart

Repositorio catalogado como shell/core workspace heptafederado.

##### TAMV Pass

Protocolo propio de intercambio de sesión/token con JWT/JWKS.

##### TPVA

Estándar interno de recibos/evidencia con canonicalización y verificación.

##### TQAF

Vocabulario interno de evaluación/rigor utilizado por la documentación.

##### TRI-E

Mecanismo de arbitraje/revisión mencionado por la documentación de excelencia.

##### EOCT

Término con tres definiciones no reconciliadas en la documentación actual.

**Estado:** ABIERTO.

##### TIME-UP

Término con dos definiciones no reconciliadas.

**Estado:** ABIERTO.

##### FAIR

Principios de datos encontrables, accesibles, interoperables y reutilizables.

##### CARE

Principios de gobernanza de datos con énfasis en beneficio colectivo, autoridad, responsabilidad y ética.

##### TRUST

Principios para repositorios digitales confiables.

##### PROV

Familia W3C de especificaciones para representar procedencia.

##### RO-Crate

Especificación para empaquetar datos, software y contexto de investigación.

##### SLSA

Marco para procedencia y niveles de seguridad de la cadena de software.

##### VC

Modelo W3C de credenciales verificables.

#### 7.3 Límite jurídico

La enciclopedia no es opinión legal.

Las fuentes de licenciamiento internas insisten en:

- cadena de titularidad;
- derechos de contribuyentes;
- políticas de marcas;
- revisión de dependencias;
- diferenciación entre código/documentación/datos;
- revisión jurídica por jurisdicción.

No debe utilizarse esta enciclopedia para afirmar constitución jurídica, propiedad exclusiva o licencias comerciales sin documentos vigentes que lo respalden.

#### 7.4 Límite científico

Una simulación, un hash, una prueba de software o un benchmark no convierten automáticamente una hipótesis en evidencia científica.

En HCU, la semilla histórica de seis dominios conserva valores declarados como hipótesis. El nuevo perfil `federations-v1` cubre en simulación las siete federaciones canónicas con 21 átomos provisionales y 21 relaciones sintéticas, sin aplicarse a la base de datos. La correspondencia semántica uno a uno entre los seis dominios históricos y las siete federaciones permanece abierta; cobertura operativa del nuevo perfil no significa equivalencia entre modelos.

#### 7.5 Límite de producción

La enciclopedia debe preferir:

> “implementado en el commit X”

frente a:

> “operativo en producción”

cuando no exista evidencia de despliegue.

#### 7.6 Límite de independencia

Una prueba del propio repositorio es evidencia interna.

No debe llamarse:

- auditoría independiente;
- certificación;
- certificación externa;
- evaluación de tercero

si fue ejecutada por el propio proyecto.

#### 7.7 Límite de interoperabilidad

Un repositorio catalogado no comparte por defecto:

- base de datos;
- sesión;
- secretos;
- permisos;
- identidad;
- eventos;
- estado de salud;
- transacciones.

La federación requiere contratos y evidencia.

#### 7.8 Glosario editorial de estados

| Término | Debe significar |
|---|---|
| catalogued | registro documental; sin conectividad implícita |
| contracted | interfaz y ownership definidos |
| adapter_implemented | adaptador en código |
| contract_tested | contrato probado |
| verified | integración verificada para el alcance declarado |
| prototype | diseño o implementación temprana |
| pilot | entorno de prueba controlado, no producción |
| paused | desarrollo/colaboración pausada |
| unverified | evidencia insuficiente |
| not-integrated | ruta existente sin integración activa |
| declared | declaración del proyecto |
| historical | válido solo para el corte correspondiente |

#### 7.9 Regla final de la enciclopedia

Una afirmación fuerte requiere evidencia fuerte.

Cuando la evidencia no alcanza:

**[NO CONSTA EN FUENTES]**

Cuando hay contradicción:

**[CONFLICTO DOCUMENTAL ABIERTO]**

Cuando un valor procede del proyecto:

**[DECLARADO POR EL PROYECTO]**

Cuando un resultado es histórico:

**[HISTÓRICO — NO PROYECTAR AL HEAD ACTUAL]**

---

## 20.9 Anexo heredado: `08-inventario-fisico-corpus.md`

> Material no canónico conservado íntegro. Los encabezados se desplazaron dos niveles para anidarlo.

### 08. Inventario físico del corpus documental y bibliográfico

**Corte histórico anterior:** `ecb94a013d954b6f6de5172cc940d9c004f9c181`  
**Corte de árbol más reciente consultado para esta edición:** `a5810684824a6c854c8716e3a77894f2404eb0a3`

Este capítulo no sustituye el contenido de los documentos. Su objetivo es demostrar que la consolidación de la enciclopedia parte de un inventario explícito y reproducible del corpus.

#### 8.1 Inventario cuantitativo

- Archivos totales del árbol Git más reciente consultado: **969**.
- Artefactos documentales por extensión/nombre en el inventario anterior: **131**; el recuento debe regenerarse desde el nuevo árbol para actualizar esa categoría sin ambigüedad.
- Archivos bajo `docs/`: **140**.
- Entradas bibliográficas detectadas en `public/research/soberania-digital/search-papers.bib`: **364**.
- Entradas con campo DOI detectado en ese BibTeX: **352**.

[INTERNO]

Las categorías se solapan deliberadamente: un archivo puede pertenecer simultáneamente al conjunto de documentación, configuración, evidencia o código.

#### 8.2 Recuentos de ruta reproducibles en el árbol reciente

Consulta del árbol Git recursivo del commit `a5810684824a6c854c8716e3a77894f2404eb0a3`, contando objetos de tipo `blob` y rutas por prefijo/patrón:

| Recuento de rutas | Resultado | Interpretación |
|---|---:|---|
| Todos los blobs del árbol | 969 | Archivos registrados en Git, no archivos generados en ejecución |
| Paths bajo `docs/` | 140 | Incluye documentación, auditorías, especificaciones y subcarpetas |
| Paths bajo `docs/encyclopedia/` | 14 | Doce capítulos, índice README y los capítulos de procedencia/taxonomía/doctrina/HCU incluidos en este corte |
| Archivos SQL bajo `migrations/` | 15 | Numeración del directorio llega a `0015`; verificar historial de cada base antes de aplicar migraciones |
| Archivos `app/api/**/route.*` | 87 | Conteo de archivos handler, no número contractual de operaciones HTTP |
| Archivos `app/**/page.*` | 52 | Conteo de archivos de página, no necesariamente número de rutas públicas únicas |

Estos conteos reemplazan el snapshot anterior para describir el árbol de la rama de trabajo, pero no convierten el branch en producción ni sustituyen una nueva ejecución de tests. El SHA consignado corresponde al momento de consulta y debe actualizarse si el árbol cambia.

#### 8.3 Fuentes documentales del repositorio

La siguiente lista es el inventario de archivos textuales/documentales localizado por extensión durante el corte. Se conserva como índice físico, no como clasificación de autoridad.

1. `.github/PULL_REQUEST_TEMPLATE.md`
2. `AGENTS.md`
3. `CODE_OF_CONDUCT.md`
4. `CONTRIBUTING.md`
5. `LICENSES.md`
6. `LICENSES/CC-BY-4.0.md`
7. `LICENSES/ODbL-1.0.md`
8. `LICENSES/README.md`
9. `LICENSES/TAMV-PRIVATE-LICENSE-DRAFT.md`
10. `LICENSES/TRADEMARK-AND-AFFILIATION-POLICY-DRAFT.md`
11. `README.md`
12. `SECURITY.md`
13. `UNIFICACION-HUB.md`
14. `WEBINSTITUCIONAL-TAMVONLINE/README.md`
15. `WEBINSTITUCIONAL-TAMVONLINE/i18n/glossary.md`
16. `WEBINSTITUCIONAL-TAMVONLINE/i18n/residue-allow.txt`
17. `WEBINSTITUCIONAL-TAMVONLINE/web/robots.txt`
18. `docs/LGS-PRODUCTION-READINESS.md`
19. `docs/OPERATIONS-0004-PUBLIC-RATE-LIMITS.md`
20. `docs/README.md`
21. `docs/api/public-api-quickstart.md`
22. `docs/architecture/ecosystem-federation-v1.md`
23. `docs/architecture/evidence-receipt-v1.md`
24. `docs/architecture/federation-contract.md`
25. `docs/architecture/federation-reconciliation.md`
26. `docs/architecture/github-public-metadata-adapter-v1.md`
27. `docs/architecture/hcu-observatory-v2.md`
28. `docs/architecture/hcu-reconciliation.md`
29. `docs/architecture/institutional-research-federation-v1.md`
30. `docs/architecture/isabella-native-ml-runtime.md`
31. `docs/architecture/msr-local-first-gasless.md`
32. `docs/architecture/msr-v2-http-verification.md`
33. `docs/architecture/msr-v2-transactional-api.md`
34. `docs/architecture/msr-v2.md`
35. `docs/architecture/tamv-unified-stack-functional-roadmap-2026-11-28.md`
36. `docs/audit/2026-11-23-production-deployment-memberships-audit.md`
37. `docs/audit/2026-11-23-tamv-html-hub-audit.md`
38. `docs/audit/2026-11-26-total-project-audit.md`
39. `docs/audit/2026-11-28-admin-bootstrap-rate-limit.md`
40. `docs/audit/2026-11-28-auth-abuse-rate-limiting.md`
41. `docs/audit/2026-11-28-founder-profile-and-release-readiness.md`
42. `docs/audit/2026-11-28-quality-gates-and-http-hardening.md`
43. `docs/audit/2026-11-28-release-readiness-assessment.md`
44. `docs/audit/2026-11-28-research-first-visual-system.md`
45. `docs/audit/2026-11-28-secret-boundary-and-assets-audit.md`
46. `docs/audit/2026-11-baseline.md`
47. `docs/audit/hub-images-mapping.md`
48. `docs/audits/repository-audit-2026-12-01.md`
49. `docs/collaboration/README.md`
50. `docs/collaboration/api.md`
51. `docs/collaboration/arquitectura.md`
52. `docs/collaboration/canonical-evidence-2026-11-29.md`
53. `docs/collaboration/operacion.md`
54. `docs/collaboration/piloto.md`
55. `docs/collaboration/seguridad.md`
56. `docs/database/migrations.md`
57. `docs/development/ai-gateway-coding-agents.md`
58. `docs/encyclopedia/00-prefacio-y-metodologia.md`
59. `docs/encyclopedia/01-taxonomia-ecosistema.md`
60. `docs/encyclopedia/02-arquitectura-heptafederada-y-variantes.md`
61. `docs/encyclopedia/03-entidades-modulos-subproyectos.md`
62. `docs/encyclopedia/04-librerias-estandares-referencias.md`
63. `docs/encyclopedia/05-matriz-trazabilidad-evidencia.md`
64. `docs/encyclopedia/06-guia-consulta-usuarios.md`
65. `docs/encyclopedia/07-estado-madurez-y-glosario.md`
66. `docs/encyclopedia/README.md`
67. `docs/evidence/README.md`
68. `docs/governance/agent-governance-notebook.md`
69. `docs/governance/ambiguous-write-recovery-v1.md`
70. `docs/governance/audit-2026-11-30-response.md`
71. `docs/governance/evolution-program.md`
72. `docs/governance/latamv-v2-specification.md`
73. `docs/governance/licensing-status.md`
74. `docs/governance/operational-unification.md`
75. `docs/history/unificacion-hub-2026-11-23.md`
76. `docs/institutional/charter-and-cooperation.md`
77. `docs/integration/identity-federation-contract.md`
78. `docs/integrations/chat-sdk-with-vercel-connect.md`
79. `docs/integrations/msr-api-proxy.md`
80. `docs/integrations/tamv-isabella-smoke-test.md`
81. `docs/integrations/vercel-connect-sdk.md`
82. `docs/legal/LICENSING-IMPLEMENTATION-PLAN.md`
83. `docs/legal/LICENSING-VALIDATION-TRACKER.md`
84. `docs/legal/RESEARCH-SYNTHESIS-HYBRID-LICENSING.md`
85. `docs/operations/vercel-connect-cost-optimization.md`
86. `docs/overview/technical-reference.md`
87. `docs/presentation/tamv-executive-brief.md`
88. `docs/production/adopted-capabilities.md`
89. `docs/production/deployment-verification.md`
90. `docs/production/membership-billing-runbook.md`
91. `docs/production/pnpm-lockfile-repair.md`
92. `docs/production/readiness-scorecard.md`
93. `docs/qa/METICULOUS-INTEGRATION.md`
94. `docs/research/MEDIA_DISTRIBUTION_AUDIT_V1.md`
95. `docs/research/MIND_MAPS_IMPLEMENTATION_V1.md`
96. `docs/research/SECTION_EVIDENCE_AND_CITATIONS.md`
97. `docs/research/TAMV-REPOSITORY-COMPATIBILITY-INVENTORY-v1.md`
98. `docs/research/TAMV-RESEARCH-TO-ENGINEERING-ROADMAP-v1.md`
99. `docs/research/open-investigations-register.md`
100. `docs/research/proof-drop-method-analysis-v1.md`
101. `docs/research/review-record-contract.md`
102. `docs/roadmap/README.md`
103. `docs/roadmap/module-completion-matrix-2026-11.md`
104. `docs/roadmap/phase-0-closure-runbook.md`
105. `docs/security-review/TPVA_MASTER_BLUEPRINT.md`
106. `docs/security/TAMV-PASS-ARCHITECTURE.md`
107. `docs/security/release-gates.md`
108. `docs/security/release-readiness.md`
109. `docs/security/triple-hardening-controls.md`
110. `docs/security/triple-hardening.md`
111. `docs/social-relay/README.md`
112. `docs/specs/tpva-receipt-v1.md`
113. `docs/specs/tpva-test-vectors/README.md`
114. `docs/standards/etia-v1.md`
115. `docs/strategy/developer-adoption-latam.md`
116. `docs/strategy/evidence-driven-research-to-production.md`
117. `docs/strategy/experience-growth-architecture.md`
118. `docs/strategy/institutional-legalization-and-ror-roadmap.md`
119. `docs/strategy/obsidian-operating-system-v1.md`
120. `docs/strategy/tamv-platform-excellence-roadmap.md`
121. `govcard_unified/README.md`
122. `public/.well-known/security.txt`
123. `public/research/soberania-digital/search-papers.bib`
124. `tamv-msr/README.md`
125. `tamv-msr/requirements-dev.txt`
126. `tamv-msr/requirements.txt`

#### 8.3 Bibliografía estructurada

La bibliografía académica del proyecto se mantiene en:

`public/research/soberania-digital/search-papers.bib`

El archivo BibTeX debe considerarse el registro estructurado de referencia para ese corpus. La enciclopedia no duplica todas sus fichas bibliográficas para evitar divergencia entre dos fuentes de citación.

En el momento del corte se detectaron **364 cite keys**:

`Cos24`, `Fil24`, `Rob24`, `Leh24`, `Cou19`, `Gue22`, `Fil23`, `Gro25`, `Sil25b`, `Gro25e`, `Ram26c`, `Mar26b`, `Tay25`, `Fra24c`, `Png22`, `Gro25b`, `Zam21`, `Viv25`, `Gro26`, `Gro25f`, `Cor25`, `Cou25`, `San25b`, `Par21b`, `Sri24`, `Poh20`, `Ric22`, `Est26`, `Mug24`, `Fel26`, `Rep25`, `Joh24b`, `Mon23`, `Val24`, `Vea23`, `Mor25b`, `Sch20b`, `Fra24b`, `Mar26c`, `Poh22`, `Yew26`, `Flo20`, `Sil25c`, `Poh24`, `Gar21b`, `Moh20`, `Ish26`, `Mus22`, `Cha25b`, `Arg26`, `Fis22`, `Ha26`, `Luc25b`, `Jia24`, `Seo21b`, `Avi22`, `Nan24`, `Ver21`, `Her25`, `Err26`, `Fel25`, `Bel26`, `Alf26`, `Yey25`, `Fil22b`, `Sav26`, `Mul23`, `Tre21`, `Sil25d`, `Wey25`, `Dan26b`, `Cas25d`, `Luc25`, `Bec21`, `Ver21b`, `Hao26`, `Leh24b`, `Adl24`, `Eke25`, `Car20`, `Mar25b`, `Sch25c`, `Cac26`, `And26`, `Jua26`, `Tre21b`, `Erm22`, `Set25`, `Gur20`, `Bec24`, `Hoe24`, `Rei20`, `Mic20b`, `Cas26`, `Scr20`, `Bal21`, `Lam24`, `Cos25`, `Var21`, `Rad21`, `And26b`, `Viv00`, `Fol26`, `Ruv25`, `Hum21`, `Gla22`, `Sil25e`, `Alv26`, `Fil23b`, `Bor24`, `Hum25`, `Gro25d`, `Ric23b`, `Tay20`, `Ish25c`, `Pen25b`, `Est22`, `Gro23b`, `Ric19`, `Biz23`, `Cou21`, `Pol24`, `Dig23`, `Gar24`, `Fra25`, `Val24b`, `Lem24`, `Mol26b`, `Dig26b`, `Ron24`, `Viv26`, `Sam21b`, `Bra24`, `Mal26`, `Kak20`, `Pur26`, `Set24`, `Med24`, `Sou25`, `Cal22`, `Agu21b`, `Yik21`, `Rib26`, `Onu26`, `Rob21`, `Tou25`, `Dut25`, `Rot25`, `Mil24`, `Set23`, `Vip25`, `Gua00`, `Ruh26`, `Su25`, `Bar21b`, `Aya24`, `Ish25b`, `Pap23b`, `Lan23`, `Tru26`, `Far22`, `Mun25`, `Mie25`, `Nem26`, `Wan26f`, `Her25b`, `Col24`, `Cha21`, `Bir20`, `Cha21b`, `Jan20`, `Seo21`, `Mon22b`, `Abr26`, `Gar26b`, `Tra26b`, `Sau26`, `Abi25`, `Mon20`, `Viv00b`, `Gal26`, `Far25b`, `Dje22`, `Pie25`, `Man20b`, `Bel22b`, `Gad26`, `Llo23`, `Ber26`, `Ada21`, `Alb26`, `Ado19`, `Car24`, `Eff25`, `Flo26`, `Mil19`, `Dut26`, `Cal25`, `Sua23`, `Cas26b`, `Sch26b`, `Her22b`, `Vie26`, `Mol24`, `Cor25b`, `Edw25`, `Sei25b`, `Egb26`, `Mur26`, `Agu21`, `Sob25`, `Hel23b`, `Lyn20b`, `Thu21`, `Kal22b`, `Leh22`, `She22`, `Chu26`, `Ros21`, `Kwa25`, `Rac16`, `Man26`, `Rad25`, `Wal20`, `Dun25`, `Din26`, `Cav25`, `Sil22`, `Gue22b`, `Gur23`, `Cab20`, `Tan22`, `Sam26b`, `Mon22`, `Aru19`, `Sil25`, `Bar24b`, `Hel23`, `Yey26`, `Leh22b`, `Hac14`, `Rob22b`, `Sou24`, `Mer25b`, `Isa23`, `Aze24`, `Boj25`, `Kum23`, `Pra22`, `Bro25`, `Can23`, `Tay17`, `Cur26`, `And22`, `Pas20`, `Mad00`, `Lef25`, `Can25`, `Mat21`, `Tir25`, `Oke26`, `Sal24`, `Oli24`, `Hud23`, `Nor22`, `Say25`, `Bed26`, `Car22`, `Var25`, `Fer26`, `Wal24`, `Smu21`, `Pau22`, `Por26`, `Vol21`, `Bad25b`, `Lui25c`, `Str22`, `Man22`, `Ban21b`, `Gen25`, `Sap26`, `Wor26`, `Mis25`, `Anw26`, `Hee18`, `Zha26f`, `Agu25`, `Yeu20`, `Mor23`, `Her26b`, `Sch22`, `Mil21`, `Roc25`, `Mel25`, `Med26b`, `Kal21`, `Kha24`, `Tor25`, `Sue26`, `Lop24`, `Hut24`, `Sua24`, `Oli26`, `Jia25`, `Gho25`, `Mir26`, `Bat26`, `Gal26b`, `Tso19`, `Kuk00`, `Has22`, `Fre26`, `Sin25`, `Gup25b`, `Yan26b`, `War26`, `Tim19`, `Lyn23`, `Zay26`, `Ver23`, `Pei24`, `Tre22`, `Amr20`, `Bos24`, `Ham25`, `Amr22`, `Cha25`, `Bel24`, `And25`, `Web23`, `Ver23b`, `Uru23`, `Lis21`, `Law23`, `Ism25`, `Gro16`, `Abu23`, `Rob22`, `Ali14`, `Bel22`, `Mur26b`, `Qad26`, `Con20`, `Avi25`, `Sha22`, `Hab22`, `Alv20`, `Men25`, `Cal17`, `Mil17`, `Ros24b`, `Maf23`, `Sch25b`, `Cou20b`, `O24`, `Ilb24`, `Val20`, `Gro25c`, `Lon24d`, `Por19`, `Can22`, `Qui25`, `Obr19`

#### 8.4 Regla para citas académicas

Antes de usar una referencia en una publicación:

1. localizar el `cite key`;
2. comprobar título, autoría, año y DOI/URL;
3. comprobar si el texto completo fue leído o si solo existe abstract/metadato;
4. clasificar el tipo de fuente;
5. declarar las limitaciones pertinentes;
6. evitar presentar una revisión de literatura localizada como revisión sistemática final.

#### 8.5 Fuentes no documentales

También forman parte del corpus de conocimiento:

- `package.json`;
- `pnpm-lock.yaml`;
- `migrations/*.sql`;
- `data/**/*.json`;
- `scripts/*.mjs`;
- `tests/*.test.mjs`;
- `CITATION.cff`;
- licencias;
- OpenAPI;
- activos estáticos y multimedia;
- configuraciones de tooling.

Estas fuentes deben ser consultadas cuando la afirmación dependa de comportamiento, versiones, compatibilidad, licenciamiento, estructura de datos o ejecución.

#### 8.6 Regla de exhaustividad

La enciclopedia no interpreta “documentación” como “solo Markdown”.

Una afirmación arquitectónica puede depender de:

**documento + código + fixture + prueba + migración + configuración**

Por ello, una revisión completa debe mantener el índice físico junto con el mapa semántico.

#### 8.7 Elementos deliberadamente no fusionados

No se consideran duplicados por simple similitud:

- auditorías fechadas;
- snapshots históricos;
- variantes de federaciones;
- documentos de diseño de versiones diferentes;
- fuente editable y copia pública;
- configuraciones MCP para consumidores distintos.

La deduplicación se aplica solamente cuando la función es redundante y la eliminación no destruye procedencia.

---

## 20.10 Anexo heredado: `09-auditoria-fuente-v3-y-registro-afirmaciones.md`

> Material no canónico conservado íntegro. Los encabezados se desplazaron dos niveles para anidarlo.

### 09. Auditoría de la fuente V3 y registro de afirmaciones

**Edición integrada:** Enciclopedia de Conocimiento Nativo V4.0  
**Corte editorial:** 2026-12-01 (America/Mexico_City)  
**Fuente primaria analizada:** `Enciclopedia_Conocimiento_Nativo_TAMV_Online_Network_V3_Canonica.docx`  
**SHA-256 del archivo recibido:** `d6318c4bc3c8a4849512802a98af9f8937a529df15b95ae74acd9b34fe076284`  
**Extensión fuente:** 15 páginas; versión impresa en cubierta: V3.0, diciembre de 2026.  
**Commit que originó el DOCX:** [NO CONSTA EN FUENTES].  
**Resultado de auditoría:** fuente incorporada; cifras y afirmaciones sujetas a su procedencia, no promovidas automáticamente a hechos actuales.

#### 9.1 Propósito y regla de preservación

Este capítulo conserva la fuente V3 como un testimonio documental de lo que el proyecto comunicó en esa edición. La integración a la enciclopedia añade trazabilidad y límites; no reescribe silenciosamente la fuente ni convierte sus declaraciones en evidencia independiente.

Se distinguen cuatro objetos:

1. **Afirmación de V3:** lo que el documento dice.
2. **Artefacto interno:** código, configuración, contrato, test o documento local que puede respaldarla.
3. **Estado de revisión:** lo observado al contrastar V3 con el repositorio en el corte declarado.
4. **Verificación externa:** registro, publicación o evaluación de un tercero consultado con alcance identificable.

Una frase puede estar correctamente transcrita de V3 y, aun así, no haber quedado verificada como estado actual.

#### 9.2 Metadatos y procedencia

| Campo | Valor | Tratamiento |
|---|---|---|
| Título | Enciclopedia de Conocimiento Nativo — TAMV Online Network | Transcripción de cubierta |
| Versión de la fuente | V3.0 | Versión declarada por la fuente |
| Fecha mostrada | Diciembre de 2026 | Mes declarado; no identifica un commit |
| Ámbito declarado | Técnico, público, académico y de auditoría | Propósito editorial |
| Repositorio citado | `OsoPanda1/desarrollo-tamv-online-network` | Identificador del proyecto |
| Hash del DOCX recibido | `d6318c4bc3c8a4849512802a98af9f8937a529df15b95ae74acd9b34fe076284` | Identifica el archivo recibido; no verifica las afirmaciones |
| Commit fuente | [NO CONSTA EN FUENTES] | No atribuir métricas a un SHA no indicado |

El hash reconoce exactamente el ejemplar V3 incorporado; no demuestra autoría legal, integridad histórica previa, exactitud factual ni publicación externa.

#### 9.3 Registro de métricas declaradas en V3

La tabla reproduce las cifras reportadas por el DOCX. La columna de estado evita tratarlas como recuento vigente sin reconstruir su corte.

| Métrica V3 | Valor reportado | Evidencia necesaria para promoverla |
|---|---:|---|
| Horas de ingeniería | Más de 23.100 | Bitácora auditable, periodo, método de cómputo y actividades incluidas |
| Archivos de página | 48 | Commit y comando de inventario reproducible |
| Rutas API | 63 | Commit y regla de conteo de rutas |
| Suites de pruebas | 57 | Inventario y definición de “suite” |
| Migraciones SQL | 8, numeradas 0001–0008 | Árbol histórico y tabla de migraciones del corte |
| Pruebas Node.js | 543 superadas | Logs, comando, runner, SHA y resultado |
| Pruebas Python | 12 superadas | Logs, comando, entorno, SHA y resultado |

**Clasificación:** [DECLARADO, fuente V3]. El DOCX no ofrece el SHA que produjo esos números ni logs adjuntos que permitan repetirlos. No deben citarse como contadores del árbol actual.

En la rama de trabajo de la enciclopedia, la evidencia de repositorio posterior registra un árbol mayor y una secuencia de migraciones que llega a `0015`. Eso no demuestra que los valores históricos fueran falsos: indica que corresponden a cortes distintos. El recuento actual debe regenerarse desde un SHA específico con comandos reproducibles antes de sustituir estas cifras en un resumen público.

#### 9.4 Stack tecnológico declarado y contraste requerido

V3 registra: Next.js 16.4.6, React 19.3.1, TypeScript 7.0.2, PostgreSQL, Drizzle ORM, Better Auth, Zod y AI SDK 7. En el repositorio, las versiones declaradas en `package.json` son evidencia interna para ese commit; por sí solas no prueban uso exhaustivo de cada paquete, configuración productiva, disponibilidad del servicio ni compatibilidad de cada ruta.

La regla de publicación es: “dependencia declarada” no equivale a “uso observado”, “integración funcional”, “despliegue” o “conformidad”.

#### 9.5 Arquitectura tripartita declarada por V3

V3 describe tres planos conceptuales:

| Plano declarado | Ejemplos mencionados en V3 | Límite de afirmación |
|---|---|---|
| Discursivo y ciencia abierta | Portal institucional, Zenodo, OSF, tesis/documentación | La presencia de registros no demuestra que todos los procesos estén sincronizados |
| Infraestructura criptográfica | DM-X4, CITEMESH, cifrado híbrido/PQC | Distinguir diseño, código, intercambio real y operación distribuida |
| Metaverso XR y economía | RDM Digital Hub 4D, FairSplit, Nubiwallet, UTAMV | No prueba por sí mismo sensores en vivo, pagos reales ni gemelo territorial conectado |

Esta tripartición se conserva como marco conceptual V3. Se complementa con el inventario técnico del repositorio, pero no sustituye un diagrama desplegado o contratos de integración.

#### 9.6 Afirmaciones funcionales y tratamiento requerido

| Afirmación V3 | Registro de esta enciclopedia | Regla para una publicación defendible |
|---|---|---|
| Isabella AI / TINA / IKES y módulos ORION, SOPHIA, ARGUS, MNEMOS, LUMEN | Arquitectura declarada; se verifican por separado los ficheros que existen en el commit actual | No afirmar ejecución conjunta, memoria persistente ni independencia de proveedor sin pruebas de runtime |
| LATAMV 2.0, C.R.O.W.N. y ClaimGuard | Marco y módulos de gobernanza presentes en documentación/código según sus rutas | No convertir el mapeo conceptual a EU AI Act, GDPR, ISO/IEC 42001 o NIST AI RMF en certificación legal |
| BookPI / MSR v2 | Implementación y pruebas acotadas en el repositorio | No afirmar inmutabilidad absoluta ni anclaje DLT multinodo si no hay anclaje externo y consenso operativo demostrados |
| TPVA v1 / CEV | Contratos y verificadores offline | No afirmar certificado externo jurídicamente vinculante |
| RDM Digital Hub 4D | Diseño y simulación/interfaz según alcance documentado | Sensores, cámaras, telemetría y gemelo vivo requieren fuente de dispositivo, fecha, conectividad, consentimiento y logs |
| TAMV Creator Intelligence / `tamv-pack` | V3 declara 41 habilidades y cita un DOI | Recontar el catálogo en el commit indicado; una firma/hash no prueba que la acción sea segura |
| FairSplit 85/5/10 | Regla declarada por V3 | No afirmar transacciones o distribución real sin evidencia de operación |
| `did:tamv:userId` | Identificador/propuesta propia según V3 | No presentarlo como método DID registrado por W3C |
| PQC | V3 cita Kyber-1024 y Dilithium-87 | Registrar el nombre y la versión exactos del artefacto criptográfico; no inferir conformidad por similitud de nombres |
| “543 Node.js + 12 Python” | Métrica histórica declarada | No equivale al estado de CI del nuevo SHA ni a cobertura total |

#### 9.7 Registros persistentes y publicaciones citadas por V3

Los siguientes identificadores se conservan como datos declarados en la fuente, pendientes de comprobar individualmente tanto la ficha externa como sus metadatos y archivos asociados:

| Registro indicado en V3 | URL estable de consulta | Estado de esta incorporación |
|---|---|---|
| DOI BookPI / CITEMESH: `10.5281/zenodo.19436662` | https://doi.org/10.5281/zenodo.19436662 | Declarado por la fuente; comprobar ficha y contenido |
| DOI Isabella AI: `10.5281/zenodo.20606361` | https://doi.org/10.5281/zenodo.20606361 | Declarado por la fuente; inspeccionar ficha, versión y archivos |
| OSF: `p68bc`; DOI `10.17605/OSF.IO/P68BC` | https://doi.org/10.17605/OSF.IO/P68BC | Declarado por la fuente; revisar proyecto y versión |
| Figshare: `10.6084/m9.figshare.32098846` | https://doi.org/10.6084/m9.figshare.32098846 | Declarado por la fuente; revisar ficha y archivos |
| TAMV Creator Intelligence: `10.5281/zenodo.24259962` | https://doi.org/10.5281/zenodo.24259962 | Declarado por la fuente; revisar ficha, versión y número de habilidades |
| ORCID: `0009-0008-5050-1539` | https://orcid.org/0009-0008-5050-1539 | Se conserva el ID citado; verificar ficha bibliográfica completa |
| ISNI: `0000-0005-3169-9229` | https://isni.org/isni/0000000531699229 | Se conserva el ID citado; adjuntar registro exportado o resultado concluyente |

Una página institucional que reproduce un DOI no sustituye la ficha del registrador. Una ficha DOI existente tampoco prueba por sí sola revisión por pares, validez científica, implementación de software o evaluación independiente.

#### 9.8 Marcos normativos y científicos

V3 cita EU AI Act, GDPR, ISO/IEC 42001, NIST AI RMF, RFC 8785, RFC 3161, Ed25519, LFPDPPP, FAIR, CARE, TRUST, RO-Crate, SPDX y OWASP. La bibliografía puede conservarse como marco de comparación, pero cada relación debe etiquetarse como **cita**, **inspiración conceptual**, **mapeo parcial**, **implementación verificada** o **evaluación independiente de conformidad**.

La presencia de una referencia en una tabla no permite inferir que el sistema satisface un requisito normativo.

#### 9.9 Deslinde de nomenclatura

V3 identifica otros repositorios u obras que usan “TAMV”, incluidos proyectos de visión artificial para impresoras 3D, forks relacionados con webcam, una implementación de KCP/ARQ y TAMV-I Test. Se preserva ese deslinde como afirmación documental del proyecto. Para publicaciones externas, cada repositorio debe enlazarse por URL canónica, autor/organización y descripción vigente, sin inferir relaciones más allá de lo que sus fuentes permiten.

#### 9.10 Registro de discrepancias V3 ↔ repositorio

| Tema | Fuente V3 | Estado del repositorio en el corte auditado | Resolución editorial |
|---|---|---|---|
| Mapa de federaciones | Identidad, memoria, economía, XR, gobernanza/DAO, cognición, educación/PQC | Mapa de referencia distinto: identidad/confianza, conocimiento/investigación, gobernanza/responsabilidad, IA, aprendizaje/academia, economía/participación, territorio/comunidad | Conservar ambas taxonomías; utilizar el capítulo 10 sin equivalencias implícitas |
| HCU | V3 no desarrolla la nueva semilla federativa | Semilla histórica de 6 dominios más perfil sintético de 7 dominios | Ver capítulo 17 y `docs/architecture/hcu-reconciliation.md` |
| Migraciones | 8 migraciones 0001–0008 | Rama de trabajo posterior llega a 0015 | Marcar cifra V3 como snapshot histórico |
| Métricas de pruebas | 543 Node.js y 12 Python | CI posterior no proporciona logs ejecutables del corte actual | No declararlas como resultado vigente de CI |
| Producción | Algunas filas de V3 usan “producción” o “integrado” | Living Testbed y varios gates externos abiertos | Exigir evidencia del entorno y commit por componente |

#### 9.11 Política de citas para uso académico

Antes de reutilizar una afirmación en artículo, solicitud de financiación, presentación institucional o due diligence:

1. Capturar la fuente primaria y su versión exacta.
2. Registrar el SHA del repositorio o la versión del registro.
3. Describir método, entorno y resultado cuando aplique.
4. Separar observaciones, supuestos, estimaciones y declaraciones.
5. Conservar resultados negativos y limitaciones.
6. Citar la ficha oficial; no atribuirle conclusiones que no evalúa.
7. No elevar el estatus epistemológico porque varias páginas repitan un texto de la misma fuente.

**Conclusión:** V3 es una fuente interna importante de la narrativa técnica e institucional de TAMV. Sus datos se conservan, pero sus métricas no se vuelven actuales ni sus declaraciones de madurez se vuelven independientes por incorporarlas a la enciclopedia.

---

## 20.11 Anexo heredado: `10-taxonomia-heptafederada-y-matriz-correspondencia.md`

> Material no canónico conservado íntegro. Los encabezados se desplazaron dos niveles para anidarlo.

### 10. Taxonomía heptafederada dual y matriz de correspondencia

**Versión documental:** 1.0.0  
**Corte:** 2026-12-01  
**Fuentes:** `docs/architecture/federation-reconciliation.md`, edición V3 del DOCX recibido y `docs/encyclopedia/02-arquitectura-heptafederada-y-variantes.md`.

#### 10.1 Por qué existen dos mapas

La fuente V3 contiene una heptafederación declarativa identificada como F01–F07. El repositorio canónico conserva otro mapa de siete áreas elegido para el portado y la estructura funcional actual. Ambas taxonomías tienen siete elementos, pero **la igualdad del número de elementos no prueba identidad de significado, alcance, código, responsabilidades ni implementación**.

La enciclopedia V4 conserva ambas en registros separados. No renombra F01–F07 de V3 para que coincidan por posición con R1–R7 del repositorio. No combina federaciones ni afirma una reconciliación no respaldada por una decisión aprobada.

#### 10.2 Taxonomía declarativa de la fuente V3

| Código fuente V3 | Denominación fuente | Responsabilidad declarada en V3 |
|---|---|---|
| F01 | Identidad Soberana | Credenciales no extractivas, seudónimos y reputación opt-in; menciona IDNVIDA, TAMV ID y `did:tamv:userId` |
| F02 | Memoria Verificable | Evidencia de decisiones, contratos y registros históricos; menciona BookPI, MSR v2, TPVA v1 y árboles Merkle/JCS |
| F03 | Economía y Activos | Transacciones P2P, monetización y microfinanzas; menciona FairSplit, Nubiwallet y TAMV Credits |
| F04 | Experiencias y Gemelos XR | XR, gemelos territoriales 4D y WebXR; menciona RDM Digital Hub y Three.js |
| F05 | Gobernanza y DAO | Evaluación axiológica, control de riesgos y supervisión humana; menciona LATAMV 2.0, C.R.O.W.N. y ClaimGuard |
| F06 | Inteligencia Cognitiva | Orquestación de IA, síntesis documental, moderación y habilidades; menciona Isabella, TINA/IKES y `tamv-pack` |
| F07 | Educación y Resiliencia PQC | Formación, conectividad mesh offline y criptografía poscuántica; menciona UTAMV, CITEMESH, Kyber-1024 y Dilithium-87 |

**Estado:** [DECLARADO, DOCX V3]. Las descripciones son la taxonomía de esa fuente, no prueba de que todas las capacidades se ejecuten integradas o estén desplegadas.

#### 10.3 Mapa de referencia canónico del repositorio

| Código de referencia | Denominación | Núcleo funcional usado por la enciclopedia |
|---|---|---|
| R1 | Identidad y confianza | auth, identifiers, tamv-pass, LGS |
| R2 | Conocimiento e investigación | research, evidence, standard y fuentes |
| R3 | Gobernanza y responsabilidad | governance, LATAMV, decision log y runtime gobernado |
| R4 | Inteligencia artificial | Isabella, intent router, model gateway y native ML |
| R5 | Aprendizaje y academia | UTAMV, Método 4L catalogado, learning lab |
| R6 | Economía y participación | billing, memberships, collaboration y community |
| R7 | Territorio y comunidad | HCU, RDM Digital como iniciativa catalogada, territorio y comunidad |

R1–R7 son etiquetas locales de esta enciclopedia; no se reinterpretan como los códigos F01–F07 de V3.

#### 10.4 Matriz de correspondencia candidata

La columna “candidata” propone por dónde comenzar una revisión funcional. **No constituye una decisión aprobada ni una equivalencia ontológica**.

| Código V3 | Área candidata del repositorio | Relación que podría revisarse | Estado |
|---|---|---|---|
| F01 Identidad Soberana | R1 Identidad y confianza | Credenciales, seudónimos, recuperación y acceso | Candidata parcial; revisar autoridad, alcance de identidad y estatus de `did:tamv:userId` |
| F02 Memoria Verificable | R2 Conocimiento e investigación; R3 Gobernanza y responsabilidad | Procedencia, evidencia, recibos y auditabilidad | Candidata transversal; no reducir memoria histórica a un solo ledger |
| F03 Economía y Activos | R6 Economía y participación | Participación económica, membresías, activos y distribución | Candidata parcial; las operaciones reales requieren evidencia de entorno |
| F04 Experiencias y Gemelos XR | R7 Territorio y comunidad | Datos territoriales, patrimonio, visualización y experiencia espacial | Candidata parcial; XR/4D no demuestra sensores conectados |
| F05 Gobernanza y DAO | R3 Gobernanza y responsabilidad | Políticas, evaluación de riesgo, supervisión, revisión y apelación | Candidata parcial; “DAO” no prueba gobernanza on-chain ni quórum distribuido |
| F06 Inteligencia Cognitiva | R4 Inteligencia artificial | Runtime, recuperación, síntesis, evaluación y control de agentes | Candidata parcial; no presupone ejecución conjunta de todos los módulos V3 |
| F07 Educación y Resiliencia PQC | R5 Aprendizaje y academia; infraestructura transversal de seguridad/identidad | Formación y capacidades de resiliencia criptográfica | Correspondencia partida propuesta; PQC no tiene una federación exclusiva en el mapa local |

#### 10.5 Por qué F07 no puede asignarse automáticamente a R5

La parte “Educación” de F07 es semánticamente próxima a “Aprendizaje y academia”. La parte “Resiliencia PQC” concierne a criptografía, identidad, transporte, gestión de claves y despliegue de infraestructura; atraviesa más de un área. Asignar todo F07 a R5 reduciría indebidamente el alcance de PQC. Crear una octava federación para acomodarlo contradiría el mapa de siete áreas sin una decisión arquitectónica explícita.

La solución documental es registrar dos relaciones candidatas —educación ↔ R5 y resiliencia PQC ↔ controles transversales— y someterlas a aprobación. No se altera el mapa canónico por inferencia.

#### 10.6 Procedimiento para convertir candidatas en decisiones aprobadas

Una correspondencia solo podrá promoverse a `approved` cuando el registro contenga:

1. identificador versionado de ambos mapas y hashes de sus fuentes;
2. responsables de las áreas y autoridad que aprueba;
3. definición de alcance, inclusiones y exclusiones;
4. matriz de conceptos, contratos y datos que pasan entre áreas;
5. tratamiento de responsabilidades compartidas y conflictos;
6. pruebas de adaptadores si el mapeo conlleva integración de software;
7. fecha, justificación, alternativas rechazadas y método de apelación;
8. criterio de reversión y control de versiones.

Hasta entonces, el estado será `candidate-proposed`, no `verified`.

#### 10.7 Relación con HCU

El perfil `federations-v1` de HCU proporciona un dominio de simulación por cada una de las siete áreas R1–R7. Esta relación es directa dentro del perfil de código. No significa que las áreas R1–R7 sean equivalentes a las federaciones homónimas o numeradas en el documento V3. La semántica histórica entre las taxonomías permanece pendiente.

En particular, HCU F6 “Economía y participación” es la sexta área del mapa canónico del repositorio; no debe renombrarse “F03 Economía y Activos” para que coincida con el orden V3.

#### 10.8 Registro de decisión

| Campo | Estado al corte |
|---|---|
| Mapa canónico del repositorio | Determinado para el portado; siete áreas R1–R7 |
| Taxonomía declarativa del DOCX V3 | Preservada como fuente V3 F01–F07 |
| Crosswalk semántico V3 ↔ repositorio | Propuesto, no aprobado |
| Mapeo de seis dominios HCU históricos ↔ siete áreas | Abierto |
| Perfil HCU que cubre las siete áreas del repositorio | Implementado como simulación sintética provisional |
| Interoperabilidad productiva entre federaciones | [NO CONSTA EN FUENTES] hasta prueba de integración y entorno |

**Conclusión:** TAMV conserva una heptafederación como principio, pero la genealogía de mapas no es uniforme. La enciclopedia hace la diferencia auditable, sin fingir que número, etiqueta y código basten para demostrar equivalencia.

---

## 20.12 Anexo heredado: `11-doctrina-verificacion-operativa.md`

> Material no canónico conservado íntegro. Los encabezados se desplazaron dos niveles para anidarlo.

### 11. Doctrina de verificación operativa, promoción de madurez y defensa ante pares

**Versión:** 1.0.0 · **Corte:** 2026-12-01  
**Fuentes internas:** DOCX V3 recibido; `docs/encyclopedia/README.md`; `docs/production/readiness-scorecard.md`; código, contratos, pruebas y gates del PR #89.

#### 11.1 Objeto y principio

La doctrina impide que un documento de arquitectura, un archivo de código, una prueba aislada, un despliegue o una publicación sean tratados como si demostraran lo mismo. Cada afirmación de madurez debe declarar el objeto exacto que se evalúa, versión, entorno y límites.

La doctrina de cinco niveles publicada en V3 se adopta como **escala común de verificación operativa**. Los estados técnicos del repositorio y los de integración federada siguen existiendo como ejes distintos; no se comprimen en una sola etiqueta.

#### 11.2 Cinco niveles de verificación operativa

| Nivel | Nombre | Criterios de entrada | Evidencia mínima | Qué no demuestra |
|---:|---|---|---|---|
| 1 | DECLARADO | Existe una afirmación, intención, modelo, manifiesto o requisito identificable | Fuente, versión, autoría/fecha declarada y límites | Que exista código o que una integración se ejecute |
| 2 | IMPLEMENTADO | Existe el artefacto en el commit indicado | Ruta, SHA, contrato/esquema/código y revisión estática | Que pase pruebas, funcione en su entorno o sea seguro |
| 3 | PROBADO | El comportamiento tiene prueba ejecutable reproducible | Comando, entorno, SHA, resultado, logs y alcance | Que se haya desplegado, cubra toda la superficie o sea científicamente válido |
| 4 | DESPLEGADO | La versión indicada se ejecuta en un entorno identificable | URL/ID de despliegue, commit, configuración, smoke tests y telemetría | Que sea conforme a normas o auditado por terceros |
| 5 | VERIFICADO EXTERNAMENTE | Existe evaluación independiente del alcance relevante | Identidad del tercero, informe firmado/verificable, método, fecha, versión, hallazgos y límites | Que una revisión limitada sea certificación universal ni que siga vigente tras cambios no evaluados |

El nivel se asigna por afirmación y alcance. Una función puede tener pruebas nivel 3 mientras el producto completo no tiene evidencia para ese nivel; el repositorio puede estar implementado sin que la versión candidata tenga un build exitoso.

#### 11.3 Ejes técnicos complementarios

##### Estado del artefacto

- **ESPECIFICADO:** existe contrato, diseño o decisión de arquitectura.
- **IMPLEMENTADO:** existe código o artefacto en el commit.
- **VALIDADO:** una comprobación concreta respalda el comportamiento señalado.
- **INTEGRADO:** se observa comunicación entre componentes bajo un contrato.
- **EN PRODUCCIÓN:** un entorno objetivo se ha comprobado operando.
- **EXTERNO-VERIFICADO:** existe evidencia atribuible a una evaluación independiente.

Son descriptores de estados de artefactos, no una promoción automática. Un módulo puede estar implementado pero no integrado; integrado pero no desplegado; desplegado sin auditoría externa.

##### Estado de federación externa

El registro de repositorios utiliza `catalogued`, `contracted`, `adapter_implemented`, `contract_tested` y `verified`. Describen integración entre sistemas; no son equivalentes a los cinco niveles generales. “Catalogued” no equivale a “implemented”, ni “verified” en un contrato equivale automáticamente a “externally verified” del producto completo.

##### Estado epistemológico de datos

Cada valor se clasifica por naturaleza, por ejemplo: observado/reproducible, derivado por método declarado, declarado por autor, supuesto sintético, provisional, en cuarentena o [NO CONSTA EN FUENTES]. Una medida numérica sintética no se eleva a observación por aparecer en una gráfica ni porque tenga un digest criptográfico.

#### 11.4 Contrato de promoción de nivel

Cada promoción debe emitir un registro con estos campos mínimos:

`claim_id`, `subject`, `version`, `commit_sha`, `environment`, `verification_level`, `evidence_refs[]`, `method`, `result`, `limitations[]`, `reviewer`, `verified_at`, `next_gate`.

##### Reglas obligatorias

1. **Incrementalidad:** una evidencia nueva debe respaldar el nivel nuevo y el mismo objeto/versión.
2. **Reproducibilidad:** los resultados deben poder repetirse con instrucciones y entorno identificados.
3. **No herencia:** un despliegue previo no valida un SHA posterior sin comparar artefactos.
4. **No promoción por bibliografía:** citar un estándar, DOI o biblioteca no acredita conformidad.
5. **No promoción por conteo:** más archivos o más tests no prueban calidad o seguridad por sí mismos.
6. **Evidencia negativa:** fallos, advertencias, cobertura incompleta y limitaciones se conservan.
7. **Independencia:** el autor no puede clasificar su propia afirmación como verificada externamente sin evaluación de tercero.
8. **Caducidad:** un cambio material invalida la aplicabilidad automática de la evidencia anterior.
9. **Integridad:** el hash identifica el artefacto; no demuestra la verdad semántica de su contenido.
10. **Segregación por entorno:** desarrollo, CI, staging y producción se registran como entornos distintos.

#### 11.5 Matriz mínima de evidencias exigibles

| Tipo de afirmación | Evidencia mínima | Evidencia insuficiente por sí sola |
|---|---|---|
| Existe función en código | Ruta y commit reproducibles | Captura o documento de visión |
| Test pasa | Log de test en SHA y entorno definidos | Nombre de un archivo de test |
| API funciona | Contrato, prueba de ruta y respuesta observada | OpenAPI sin ejecución |
| Integración funciona | Prueba de contrato entre extremos, credenciales y entorno identificados | Repositorio catalogado o enlace entre proyectos |
| Sistema está desplegado | Build/deployment ID, URL, smoke test y telemetría | PR abierto o check de Vercel fallido |
| Métrica científica es válida | Procedencia, método, datos, cálculo reproducible y evaluación apropiada | Parámetro sintético o DOI que solo archiva un documento |
| Cumplimiento legal/normativo | Evaluación del alcance y jurisdicción por persona competente | Mapa conceptual a NIST/ISO/EU AI Act/GDPR |
| Verificado externamente | Informe identificable, método y tercero independiente | Declaración del proyecto |

#### 11.6 Estado observado del PR de enciclopedia

En una consulta al PR #89, Meticulous Tests aparecía como éxito y Vercel como fallo asociado a `build-rate-limit`. Las ejecuciones de GitHub Actions reportaron fallos con `runner_id: 0` y pasos vacíos, sin logs accesibles que demostraran que los comandos principales se ejecutaron. Esta observación corresponde al SHA consultado; debe actualizarse contra el SHA candidato de liberación.

Por ello, no se afirma que CI completo haya pasado, que typecheck/build estén aprobados ni que el PR esté desplegado. Las validaciones estructurales del seed se describen como comprobaciones estáticas, no como suite de proyecto ejecutada. Tampoco deben copiarse las 543 pruebas Node.js y 12 pruebas Python reportadas por V3 como resultado actual de CI.

#### 11.7 Defensa ante revisión de pares

Cada capítulo sustantivo debe permitir reconstruir:

- **Proposición:** qué se afirma exactamente.
- **Alcance:** objeto y límites que cubre.
- **Fuente:** evidencia primaria y versión.
- **Método:** cómo se produjo la conclusión.
- **Reproducibilidad:** comando, entorno, datos y resultado cuando aplica.
- **Incertidumbre:** supuestos, variables no calibradas y datos ausentes.
- **Contraevidencia:** discrepancias y fallos conocidos.
- **Revisión:** quién revisó la afirmación y qué independencia tiene.
- **Cambio:** cómo afecta una nueva versión a la validez del resultado.

Una revisión de pares seria requiere facilitar el examen crítico; el título del documento no sustituye la evaluación.

#### 11.8 Texto institucional recomendado

> TAMV Online Network se documenta como un Living Testbed en evolución. La enciclopedia separa diseño, implementación, prueba, despliegue y verificación externa. Cada estado se atribuye a una versión y un alcance concretos. Las simulaciones sintéticas, integraciones catalogadas y mapeos normativos conceptuales no se presentan como operación productiva, calibración empírica ni certificación.

[INTERNO: DOCX V3 y enciclopedia del repositorio; el estado operativo depende del commit y entorno que acompañan cada evidencia.]

---

## 20.13 Anexo heredado: `16-arquitectura-multiuniverso.md`

> Material no canónico conservado íntegro. Los encabezados se desplazaron dos niveles para anidarlo.

### 16. Arquitectura multiuniverso de conocimiento abierto y verificable

**Versión:** 1.0.0  
**Fecha de corte de investigación:** 2026-12-03  
**Estado:** propuesta de arquitectura e implementación incremental; no constituye evidencia de que todas las capas estén desplegadas.  
**Ámbito:** TAMV Online Network, Enciclopedia, HCU, Isabella, BookPI/MSR, LATAMV/CROWN, RDM Digital y repositorios federados relacionados.

#### Resumen ejecutivo

TAMV puede evolucionar hacia un multiuniverso digital operativo si el término describe un sistema federado de espacios de conocimiento, modelos, comunidades, datos y simulaciones que se conectan mediante contratos verificables. No debe confundirse con una afirmación sobre universos físicos, computación cuántica real o una simulación completa de la realidad. La arquitectura defendible es un sistema multicapa, multigrafo y federado, con límites de confianza explícitos, procedencia, control de acceso, interoperabilidad y evaluación empírica.

La unidad central no es una promesa de capacidad, sino una afirmación o artefacto trazable: qué se afirma, quién lo declara, qué fuente lo respalda, qué transformación se aplicó, qué licencia rige su uso, qué pruebas se ejecutaron, qué incertidumbre permanece y qué revisión permitiría cambiar su estado.

La meta pública es que el conocimiento sea localizable, comprensible, reutilizable y cuestionable por investigadores, estudiantes, comunidades y desarrolladores. La apertura debe respetar derechos, consentimiento, privacidad, licencias y autoridad comunitaria; no significa publicar secretos, datos personales ni patrimonio sensible sin permiso.

#### 1. Qué significa «multiuniverso» en términos técnicos

En esta propuesta, cada «universo» es un espacio delimitado por un propósito, un modelo de datos, una política de confianza y una comunidad o sistema custodio. Ejemplos:

- **Universo documental:** enciclopedia, publicaciones, fuentes, notas de investigación y decisiones editoriales.
- **Universo técnico:** repositorios, módulos, dependencias, APIs, versiones, pruebas, artefactos y despliegues.
- **Universo de evidencia:** afirmaciones, citas, datasets, procedencia, revisiones, incertidumbre y conflictos.
- **Universo de gobernanza:** políticas, roles, decisiones, apelaciones, controles y cambios de reglas.
- **Universo territorial:** datos geográficos y comunitarios de Real del Monte y otros territorios, con custodias y licencias específicas.
- **Universo de simulación:** escenarios, parámetros, agentes, ejecuciones, salidas, sensibilidad e intervalos de incertidumbre.
- **Universo federado:** sistemas externos con identidad, APIs, licencias, contratos y niveles de confianza independientes.

La interoperabilidad conecta esos espacios sin borrar sus diferencias. Un grafo común no convierte automáticamente todas las fuentes en confiables, ni un identificador común concede permisos, ni una firma demuestra que el contenido firmado sea científicamente correcto.

#### 2. Fundamentos de investigación y decisiones derivadas

##### 2.1 FAIR, acceso abierto y reutilización responsable

Wilkinson et al. (2016) definen principios para que los datos y metadatos sean encontrables, accesibles, interoperables y reutilizables. FAIR no exige acceso irrestricto al contenido: contempla autenticación y autorización, y permite que los metadatos sigan disponibles cuando un dato debe restringirse. Por ello, TAMV debe separar descubrimiento público, condiciones de acceso y derecho de reutilización.

Aplicación: cada recurso debe tener identificador estable cuando proceda, metadatos ricos, licencia explícita, relaciones tipadas, procedencia y una ruta de acceso documentada. Si el contenido no es público, deben seguir siendo visibles sus metadatos permitidos y el procedimiento legítimo para solicitar acceso.

Referencia: Wilkinson et al. (2016), *The FAIR Guiding Principles*.

##### 2.2 CARE y autoridad comunitaria

Carroll et al. (2021) explican que CARE complementa FAIR al atender beneficio colectivo, autoridad para controlar, responsabilidad y ética. Una infraestructura latinoamericana no debe convertir la apertura técnica en apropiación automática de conocimiento comunitario o indígena.

Aplicación: documentar quién tiene autoridad para autorizar la publicación, qué consentimiento existe, qué restricciones culturales aplican, cómo se comparte el beneficio y cómo se solicita corrección o retiro. La comunidad debe poder limitar usos secundarios legítimamente, incluso si un recurso tiene metadatos públicos.

Referencia: Carroll et al. (2021), *Operationalizing the CARE and FAIR Principles*.

##### 2.3 Paquetes de investigación y procedencia

RO-Crate ofrece un modelo práctico para describir un paquete de investigación mediante metadatos JSON-LD y relaciones entre archivos, personas, organizaciones, licencias, workflows y resultados. El formato facilita intercambio y descubrimiento, pero no vuelve reproducible un experimento si faltan datos, dependencias, instrucciones o el entorno necesario.

Aplicación: publicar paquetes de investigación que incluyan fuente, versión, datos permitidos, código, dependencias, instrucciones, resultados y manifiesto de hashes. Asociar cada ejecución con el commit, configuración y artefactos usados; ejecutar el paquete en un entorno limpio cuando sea viable.

Referencia: Soiland-Reyes et al. (2021), *Packaging research artefacts with RO-Crate*.

##### 2.4 Validación de simulaciones

Collins, Koehler y Lynch (2024) describen métodos de apoyo a la validación de modelos basados en agentes, incluidos análisis de datos, comparación con datos empíricos, muestreo, análisis de sensibilidad, visualización, trazas causales y revisión por personas. No existe un único método que pruebe la validez de todo modelo para todo uso.

Aplicación: cada simulación HCU debe declarar propósito, sistema representado, límites, supuestos, variables, fuente de datos, calibración, métodos de validación, sensibilidad, versión del código y resultados. La geometría 3D y la apariencia inmersiva son formas de visualización; no son evidencia de causalidad ni de capacidad predictiva.

Referencia: Collins et al. (2024), *Methods That Support the Validation of Agent-Based Models*.

##### 2.5 Repositorios confiables y sostenibilidad

Los principios TRUST para repositorios (Lin et al., 2020) subrayan transparencia, responsabilidad, enfoque de usuario, sostenibilidad y tecnología. La sostenibilidad requiere mantenimiento, preservación, documentación, gestión de costes y responsabilidades claras; no se deduce del volumen de información ni de una suscripción.

Referencia: Lin et al. (2020), *The TRUST Principles for digital repositories*.

#### 3. Arquitectura lógica propuesta

La arquitectura se compone de capas con contratos explícitos. La implementación real debe declarar por capa qué existe, qué está probado y qué continúa pendiente.

| Capa | Objetos principales | Contrato verificable | Estado de partida / límite |
|---|---|---|---|
| 1. Publicación | Páginas, capítulos, datasets, medios, traducciones. | URI estable, licencia, metadatos, versión y enlaces de fuente. | La enciclopedia y varias superficies públicas existen en el repositorio; su publicación en producción requiere verificar el despliegue. |
| 2. Evidencia | Afirmaciones, citas, documentos, observaciones, revisiones. | Fuente, fecha, custodio, estado, alcance y limitaciones. | Hay registros documentales; deben reconciliarse con cada commit y ampliarse con fuentes nuevas. |
| 3. Grafo HCU | Dominios, átomos, aristas, relaciones y filtros. | Esquema versionado, tipos de relación, procedencia y reglas de consulta. | Existe visualización y modelo de grafo; la correspondencia entre taxonomías y la validez de hipótesis requiere decisiones y pruebas. |
| 4. Artefactos reproducibles | Código, datos permitidos, entorno, ejecución y salida. | Paquete exportable, hash, versiones, instrucciones y resultado repetible. | Propuesta de expansión; no asumir que todos los experimentos tienen paquetes reproducibles. |
| 5. Gobernanza | Políticas, decisiones, roles, aprobaciones, apelaciones. | Identidad del actor, política versionada, decisión y registro auditable. | Contratos y módulos parciales documentados; aplicación universal y despliegue deben probarse. |
| 6. Federación | Repositorios, APIs, identidades, catálogos remotos. | Contrato por servicio, scopes, límites, timeout y evidencia de salud. | El inventario de repositorios no prueba que sus runtimes estén integrados. |
| 7. Simulación y gemelos digitales | Estado, agentes, parámetros, escenarios y resultados. | Validación para propósito, sensibilidad, incertidumbre y reproducción. | Solo debe denominarse gemelo digital operacional cuando exista vínculo medido con el sistema real, sincronización y validación. |
| 8. Participación y sostenibilidad | Contribuciones, membresías, costes, decisiones y beneficios. | Reglas públicas, privacidad, costes medidos y métricas de servicio. | La propuesta de membresías no prueba ingresos ni sostenibilidad conseguida. |

##### 3.1 Modelo mínimo de conocimiento

Todo objeto debe tener, según corresponda:

- `id`: identificador estable o URI.
- `type`: tipo controlado (afirmación, fuente, artefacto, dataset, ejecución, política, entidad o relación).
- `title`, `description`, `language`: metadatos legibles.
- `createdAt`, `updatedAt`, `version`: fechas y versión.
- `license` y `accessPolicy`: licencia de reutilización y reglas de acceso separadas.
- `provenance`: fuente, creador declarado, proceso de transformación y artefactos antecesores.
- `evidenceStatus`: estado de evidencia delimitado y explicación.
- `integrity`: digest del contenido canónico y algoritmo.
- `relations`: relaciones tipadas con otros objetos.
- `review`: revisores, método, alcance, fecha y resultado, si existen.
- `limitations`: incertidumbres, datos ausentes y condiciones de validez.

No todos los objetos deben tener todos los campos; el perfil de cada tipo define cuáles son obligatorios. No se debe rellenar información desconocida con inferencias presentadas como hechos.

##### 3.2 Relaciones tipadas del grafo

Evitar enlaces genéricos cuando se conoce la semántica. El esquema inicial debe distinguir, al menos:

- `cites`: una publicación cita una fuente.
- `derivedFrom`: un artefacto se obtuvo de otro mediante un proceso.
- `implements`: un módulo implementa un requisito o contrato.
- `testedBy`: un requisito o artefacto cuenta con una prueba identificable.
- `deployedAs`: un commit se asocia a un despliegue con evidencia.
- `contradicts`: una afirmación contradice otra bajo un alcance explícito.
- `supersedes`: una versión reemplaza formalmente a otra.
- `governedBy`: un objeto está sujeto a una política.
- `derivedInRun`: un resultado se produjo en una ejecución concreta.
- `authorizedBy`: una publicación o reutilización fue autorizada por una entidad con autoridad documentada.

Las relaciones necesitan fuente y fecha cuando se trate de afirmaciones de conocimiento. Un enlace no debe crear confianza transitiva automática: si A cita B y B cita C, eso no significa que A haya verificado C.

#### 4. Regla de estado de evidencia

TAMV debe conservar la distinción explícita entre visión, documentación, código, prueba, despliegue y validación externa. Una máquina de estados mínima:

- **Propuesto:** idea, objetivo o hipótesis sin contrato aprobado.
- **Especificado:** requisitos y comportamiento esperados documentados.
- **Implementado:** código o contenido existe en un commit identificable.
- **Probado:** pruebas concretas se ejecutaron y su resultado se conservó.
- **Desplegado:** un entorno accesible sirve el commit o artefacto identificado.
- **Validado externamente:** una entidad independiente evaluó un alcance, método y resultado definidos.

La progresión no es automática. Una prueba puede fallar; un despliegue puede quedar obsoleto; una revisión externa puede tener alcance limitado. Un estado debe poder regresar a «bloqueado», «fallido», «desactualizado» o «retirado» sin borrar el historial.

#### 5. Integridad criptográfica: qué prueba y qué no

Una función hash permite detectar cambios respecto de un digest de referencia bajo sus supuestos criptográficos. Una firma puede vincular una clave a un mensaje firmado; un árbol de Merkle puede demostrar inclusión respecto de una raíz. Ninguna de estas técnicas demuestra por sí sola que una afirmación sea verdadera, que el autor tenga competencia, que la fecha sea confiable o que un experimento sea reproducible.

Por tanto, el ledger de eventos debe conservar el evento canónico, actor/identidad verificada, versión de política, digest, relación con el evento anterior, resultado de la operación y referencias a las pruebas. Los checkpoints deben ser verificables de forma independiente. El sistema debe probar manipulación, repetición, pérdida de conexión, reintentos, duplicados, restauración y discrepancias entre el ledger y el estado de negocio.

No desplegar una blockchain solo por usar la palabra «multiuniverso». Primero demostrar la necesidad frente a una base de datos transaccional, registro append-only, controles de acceso y checkpoints firmados. Añadir consenso distribuido solo si existe una amenaza y una gobernanza que lo requieran.

#### 6. Privacidad, acceso y publicación mundial

El principio editorial recomendado es máxima apertura compatible con derechos y seguridad:

- **Público por defecto** para documentación propia aprobada, software con licencia compatible, metadatos y resultados no sensibles.
- **Acceso condicionado** para datos personales, material comunitario sensible, expedientes sujetos a consentimiento o recursos con restricciones legales.
- **Privado** para secretos, credenciales, datos de autenticación, información de seguridad explotable y borradores cuya publicación no esté autorizada.
- Cada contribución externa debe registrar licencia, atribución, condiciones de redistribución y si el autor autorizó publicar el texto completo.
- Los resúmenes de obras ajenas no deben reemplazar el texto protegido; publicar enlaces, metadatos permitidos y síntesis originales con citas.
- Mantener mecanismo de corrección, solicitud de retiro y revisión de derechos, con preservación del registro de que una versión existió cuando sea legal y éticamente apropiado.

La membresía puede financiar hosting, curaduría, traducción, revisión, soporte y herramientas avanzadas; no debe convertirse en un mecanismo para ocultar el corpus público que ya se declara abierto. La privacidad y los derechos no se compran ni se anulan con un plan de pago.

#### 7. Incorporación de información externa

La ingesta de conocimiento debe funcionar como un pipeline controlado:

1. **Descubrir:** localizar literatura, normas, datasets, repositorios y casos de uso.
2. **Identificar:** resolver DOI, URL canónica, autores, fecha, versión y licencia.
3. **Deduplicar:** comparar DOI, título normalizado, autores, versión y contenido; conservar los alias y conflictos.
4. **Examinar derechos:** determinar si puede publicarse el texto, solo sus metadatos, un resumen o un enlace.
5. **Extraer:** separar citas literales, síntesis, resultados, método, limitaciones y preguntas no resueltas.
6. **Evaluar:** registrar diseño del estudio, contexto, calidad pertinente, sesgos y límites de generalización.
7. **Relacionar:** vincular fuentes a afirmaciones, componentes, requisitos, decisiones y pruebas.
8. **Proponer integración:** cada hallazgo genera una recomendación con prioridad, impacto, coste, riesgo, responsable y criterio de aceptación.
9. **Revisar:** revisión editorial/técnica y, cuando corresponda, revisión comunitaria.
10. **Publicar y versionar:** conservar el paquete de fuentes y el commit de la edición; no afirmar que el hallazgo está implementado hasta enlazar código y pruebas.

##### Registro de una fuente

Cada fuente debe conservar título original, autores según el registro editorial, año, venue, DOI/URL, fecha de consulta, disponibilidad de texto completo, licencia conocida, tipo de publicación, método, resultado relevante, limitaciones, tema TAMV, afirmaciones relacionadas y estado de revisión. Un resultado de búsqueda automática es una pista, no una fuente validada.

#### 8. Plan de implementación por fases

##### Fase 0 — Inventario y preservación

- Reconciliar la enciclopedia, registros JSON, bibliografía local, artefactos Zenodo/Figshare/OSF, repositorios relacionados y resultados de investigación.
- Mantener manifiestos de archivos y procedencia; no copiar repositorios completos a ciegas ni duplicar secretos, binarios innecesarios o contenido de terceros.
- Revisar licencias por artefacto, incluyendo código, datos, imágenes, vídeos, fuentes y dependencias.
- **Resultado de aceptación:** inventario con estado, responsable, licencia, versión, enlace, relación con TAMV y brechas.

##### Fase 1 — Portal público de conocimiento

- Mantener el lector de enciclopedia, navegación por capítulos, búsqueda y enlaces de fuente.
- Publicar metadatos de las fuentes, metodología de revisión, fecha de corte, limitaciones y registro de cambios.
- Añadir exportaciones abiertas derivadas de una fuente canónica: JSON, BibTeX/RIS y paquetes de investigación cuando proceda.
- **Resultado de aceptación:** prueba automatizada de enlaces, esquemas, referencias, licencias declaradas y correspondencia de capítulos.

##### Fase 2 — Grafo de evidencia navegable

- Modelar nodos y relaciones tipadas; incluir afirmaciones contradictorias y fuentes que no se pudieron verificar.
- Cada nodo muestra procedencia, estado, licencia y relaciones; el usuario puede recorrer «afirmación → fuente → requisito → código → prueba → despliegue».
- **Resultado de aceptación:** API/consulta reproducible, exportación, pruebas de integridad y límites de acceso.
- No confundir el HCU visual con un grafo de conocimiento completo hasta que su esquema y persistencia se hayan implementado.

##### Fase 3 — Laboratorio de experimentos reproducibles

- Versionar datasets permitidos, código, entorno, semillas aleatorias, parámetros, outputs y método.
- Generar paquetes RO-Crate o perfil equivalente y asociarlos a commit/digest.
- Ejecutar pruebas limpias en CI y publicar resultados con límites y archivos de salida.
- **Resultado de aceptación:** un tercero puede repetir un experimento con instrucciones publicadas y comparar outputs bajo tolerancias explícitas.

##### Fase 4 — Simulación HCU y gemelos digitales

- Definir qué sistema real representa cada modelo, quién custodia los datos, frecuencia de actualización y finalidad.
- Añadir calibración, validación empírica cuando sea posible, análisis de sensibilidad, escenarios extremos y cuantificación de incertidumbre.
- Etiquetar claramente datos observados, hipótesis, valores sintéticos y simulaciones.
- **Resultado de aceptación:** informe de validación reproducible y decisión de aptitud para un propósito acotado.
- Si no hay enlace medido y continuo con el sistema real, denominarlo modelo/simulador, no gemelo digital operativo.

##### Fase 5 — Federación gradual

- Empezar con catálogos y adaptadores de solo lectura.
- Definir contratos OpenAPI/versiones, identidad de emisor, scopes, timeout, idempotencia, límites de tasa, errores y observabilidad.
- Verificar cada runtime remoto de forma independiente; un registro de repositorios no demuestra salud del servicio.
- **Resultado de aceptación:** pruebas de contrato y smoke tests por entorno, con registros por commit y endpoints reales.

##### Fase 6 — Gobernanza comunitaria y sostenibilidad

- Definir quién propone, revisa, aprueba, ejecuta, apela y audita; publicar el proceso y sus conflictos de interés.
- Medir coste de infraestructura, mantenimiento, moderación, traducción, curaduría y soporte antes de fijar metas de sostenibilidad.
- Publicar métricas de uso y calidad con denominadores, ventanas temporales y metodología.
- **Resultado de aceptación:** costes medidos, políticas públicas, mecanismo de apelación y reporte de sostenibilidad sin prometer ingresos no realizados.

#### 9. Métricas verificables

| Área | Indicador | Definición exigida |
|---|---|---|
| Cobertura de procedencia | Porcentaje de afirmaciones públicas con fuente trazable | Numerador, denominador, exclusiones y corte temporal publicados. |
| Reutilización | Porcentaje de artefactos con licencia clara | No contar como reutilizable un recurso con licencia ausente o ambigua. |
| Reproducibilidad | Experimentos repetidos con éxito | Identificar versión, entorno, tolerancia y logs de cada repetición. |
| Calidad bibliográfica | Referencias cotejadas con registro primario | Separar DOI verificado, metadatos discrepantes y no encontrado. |
| Interoperabilidad | Integraciones con pruebas de contrato pasando | Medir servicios probados, no repositorios catalogados. |
| Seguridad | Hallazgos por severidad y tiempo de resolución | Incluir alcance de escaneo, falsos positivos y estado de cada hallazgo. |
| Accesibilidad | Flujos críticos conformes con criterios definidos | Registrar herramientas, pruebas manuales y excepciones. |
| Participación | Contribuciones con revisión y respuesta | Publicar definición de contribución y ventana temporal. |
| Sostenibilidad | Coste mensual medido por servicio | Distinguir coste real, proyección e ingreso efectivamente cobrado. |
| Impacto | Uso/beneficio documentado con método | No atribuir causalidad a visitas, seguidores o descargas sin diseño de evaluación. |

No asignar un porcentaje global de avance al «multiuniverso» sin definir componentes, ponderaciones, evidencia y fecha de corte. Los estados de cada componente deben poder inspeccionarse por separado.

#### 10. Riesgos y mitigaciones

- **Sobrecarga conceptual:** demasiados nombres para la misma función. *Mitigación:* glosario, taxonomía canónica y ADR para cambios.
- **Duplicación de fuentes:** copias divergentes. *Mitigación:* fuente canónica, manifiestos y pruebas de sincronización.
- **Falsa confianza criptográfica:** asumir que una firma prueba la verdad. *Mitigación:* mostrar por separado autenticidad, integridad, procedencia y calidad de evidencia.
- **Apertura perjudicial:** publicar datos sin consentimiento o licencia. *Mitigación:* revisión de derechos, CARE, controles de acceso y mecanismo de retiro.
- **Simulación persuasiva pero inválida:** visualizaciones inmersivas que sugieren causalidad. *Mitigación:* exponer supuestos, datos, incertidumbre y validación.
- **Federación nominal:** lista de repositorios presentada como red operativa. *Mitigación:* contratos y pruebas por servicio.
- **Dependencia de proveedores:** herramientas externas sin exportación. *Mitigación:* formatos abiertos, copias versionadas y plan de salida.
- **Crecimiento sin mantenimiento:** volumen de información sin curaduría. *Mitigación:* propietarios de módulos, política de revisión y presupuesto.
- **Afirmaciones infladas:** confundir propuesto con producción. *Mitigación:* máquina de estados de evidencia y gates de liberación.

#### 11. Criterios de aceptación para la siguiente etapa

La arquitectura no debe declararse operacional hasta que existan, al menos:

- [ ] Un esquema versionado para recursos y relaciones de evidencia.
- [ ] Un inventario deduplicado de repositorios y artefactos con licencias y estado.
- [ ] Una exportación pública verificable del catálogo y metadatos permitidos.
- [ ] Pruebas que validen las relaciones entre fuentes, afirmaciones, capítulos y rutas.
- [ ] Una demostración reproducible que incluya código, datos permitidos, entorno, instrucciones y salida.
- [ ] Un modelo de amenazas y pruebas negativas de autorización para recursos protegidos.
- [ ] Un informe de validación del simulador HCU, con incertidumbre y propósito delimitado.
- [ ] Pruebas de contrato por cada integración federada activa.
- [ ] Evidencia de despliegue ligada a commit, fecha y entorno.
- [ ] Revisión editorial de citas y licencias, más revisión comunitaria cuando corresponda.

#### 12. Bibliografía semilla

- Carroll, S. R., Herczog, E., Hudson, M., Russell, K., & Stall, S. (2021). Operationalizing the CARE and FAIR Principles for Indigenous data futures. *Scientific Data, 8*, 108. https://doi.org/10.1038/s41597-021-00892-0
- Collins, A. J., Koehler, M., & Lynch, C. J. (2024). Methods That Support the Validation of Agent-Based Models: An Overview and Discussion. *Journal of Artificial Societies and Social Simulation, 27*(1), 11. https://doi.org/10.18564/jasss.5258
- Lin, D. et al. (2020). The TRUST Principles for digital repositories. *Scientific Data, 7*, 144. https://doi.org/10.1038/s41597-020-0486-7
- Soiland-Reyes, S. et al. (2021). Packaging research artefacts with RO-Crate. *Data Science, 4*(2), 97–138. https://doi.org/10.3233/DS-210053
- Wilkinson, M. D. et al. (2016). The FAIR Guiding Principles for scientific data management and stewardship. *Scientific Data, 3*, 160018. https://doi.org/10.1038/sdata.2016.18
- Page, M. J. et al. (2021). The PRISMA 2020 statement: an updated guideline for reporting systematic reviews. *BMJ, 372*, n71. https://doi.org/10.1136/bmj.n71

La bibliografía es una selección inicial, no una revisión sistemática ni un aval a TAMV. Antes de una publicación académica formal deben verificarse metadatos editoriales, licencias, citas en el texto y pertinencia de cada fuente.

#### 13. Estado de esta propuesta

Este capítulo integra evidencia de investigación externa con requisitos de arquitectura y pruebas futuras. No afirma que TAMV ya tenga un grafo federado universal, un gemelo digital validado, una plataforma de experimentos reproducibles, una identidad federada completa ni una red de consenso distribuida. Cada capacidad debe acreditarse por código, pruebas, despliegue y, cuando corresponda, evaluación independiente.

#### 16.14 Aplicación al repositorio actual

La propuesta anterior no se implementa sola. Esta tabla conecta cada capa con artefactos observables del repositorio y declara el estado que corresponde a este corte. Ninguna fila se eleva a «desplegado» o «validado externamente» sin la evidencia específica.

| Capa propuesta | Artefactos observables en este repositorio | Estado en este corte | Brecha principal |
|---|---|---|---|
| Publicación | `app/enciclopedia/`, `docs/encyclopedia/`, `README.md`, `docs/README.md` | Código y contenido versionados; el sitio público sirve un SHA distinto al de esta edición | Verificar despliegue del commit que contiene la edición ampliada |
| Evidencia | `docs/encyclopedia/evidence/source-register.json`, `claims-register.json`, `docs/production/deployment-verification.json` | Registros estructurados y evidencia de despliegue puntual | Ampliar claims, reconciliar fuentes y repetir la verificación por SHA |
| Grafo HCU | `data/seed/hcu-graph.json`, `lib/hcu/`, `app/api/v1/hcu/*`, `components/hcu-*` | Semilla histórica con 6 dominios, 26 átomos y 8 hiperaristas; endpoints y visualización | Correspondencia con las siete áreas y validación empírica siguen abiertas |
| Artefactos reproducibles | `scripts/verify-deployment.mjs`, `scripts/build-isabella-corpus.mjs`, `docs/specs/tpva-test-vectors/` | Verificadores y vectores locales; no hay paquete RO-Crate | Falta un paquete de investigación exportable y repetido en entorno limpio |
| Gobernanza | `lib/governance/`, `docs/governance/latamv-v2-specification.md`, `docs/security/release-gates.md` | Contratos y evaluadores parciales | Aplicación obligatoria por ruta y pruebas negativas no generalizadas |
| Federación | `lib/ecosystem/`, `app/api/v1/ecosystem/`, `docs/architecture/ecosystem-federation-v1.md` | Catálogo y adaptador de metadatos | Salud de runtimes externos y contratos por servicio no verificados |
| Simulación y gemelos digitales | `lib/hcu/`, `app/api/v1/hcu/simulate/`, `docs/architecture/hcu-observatory-v2.md` | Simulador y observatorio descriptivo | Sin calibración empírica ni vínculo continuo con un sistema real |
| Participación y sostenibilidad | `app/api/billing/*`, `lib/billing/`, `docs/legal/`, `public-access-and-sustainability.md` | Código y documentación de membresías | Cobro productivo, conciliación y aprobaciones legales no demostrados |

##### 16.15 Regla de promoción de esta arquitectura

Para pasar de «propuesta» a «operacional», cada capa debe presentar: un contrato versionado, una implementación identificable por commit, pruebas reproducidas con su salida, un entorno de despliegue identificado y una revisión de límites. La ausencia de cualquiera de esos elementos mantiene la capa en estado especificado o implementado, nunca en producción validada.

Esta regla se aplica también a la propia enciclopedia: la edición 0.5.0 puede declarar que incorpora el capítulo 16 y que sus enlaces y registros pasan las pruebas documentales, pero no puede declarar que el multiuniverso esté desplegado ni que la arquitectura haya sido evaluada por un tercero.


---

# 21. Federación, fuentes externas y contratos importados

## Estado

- **Clasificación:** documentación técnica / registro de integración
- **Evidencia:** observada en archivos importados al repositorio (2026-12-30)
- **Verificación operativa:** UNVERIFIED (sin despliegue/ejecución productiva confirmada)

## Propósito

Registrar la fusión controlada de material útil desde repositorios externos de referencia para expandir la enciclopedia TAMV, validar contratos API y agregar utilidades nativas de federación, sin copiar secretos, PII ni binarios no auditados.

## Fuentes externas revisadas (observado)

| Repositorio | Contenido observado | Acción TAMV |
|---|---|---|
| `OsoPanda1/DOCUMENTACION-TAMV-DM-X4-e-ISABELLA-AI` | OpenAPI (Isabella AI, TAMV DM-X4), blueprints/registro legal en Markdown, 195 archivos `.docx`, PDFs/ZIPs | Se importaron contratos OpenAPI y se registró referencia. Los `.docx`/PDF/ZIP **no** se copiaron al runtime por ser binarios/no auditados y riesgo de PII. |
| `OsoPanda1/datostamv` | `tamv/node.manifest.json`, `tamv/heartbeat.mjs` | Se adaptó a código nativo TAMV (`data/federation/node.manifest.json`, `scripts/federation/heartbeat.mjs`, `app/api/federation/heartbeat`). |
| `OsoPanda1/documentacion-total-tamv-online` | 229 `.docx`, textos, `StarfieldBackground.tsx`, activos varios | No se importaron binarios/docx. Se registró como fuente externa; cualquier integración futura debe ser por extracción revisada y sin PII. |

## Artefactos nativos integrados

- `data/federation/node.manifest.json` — manifiesto de nodo de federación (protocolo `tamv-federation-v1`), con procedencia.
- `scripts/federation/heartbeat.mjs` — genera/valida evento `NODE_HEARTBEAT` determinista (hash estable) y lo puede anexar a `.tamv/state/events.jsonl`.
- `app/api/federation/heartbeat/route.ts` — endpoint read-only que valida el manifiesto local y reporta contratos presentes. Sin secretos, sin red externa.
- `docs/api-contracts/isabella-ai.openapi.yaml` — contrato de referencia Isabella AI (importado).
- `docs/api-contracts/tamv-dm-x4.openapi.yaml` — contrato de referencia TAMV DM-X4 (importado).

## Validación y límites

- Los contratos OpenAPI importados son **referencia documental**; no implican que los endpoints descritos estén desplegados o implementados en producción.
- El heartbeat de federación es **local/determinista**; no prueba federación real entre nodos desplegados.
- Los documentos `.docx` de los repos externos pueden contener material personal/sensible; por política TAMV no se exponen ni se copian al corpus público sin revisión de PII.
- Cualquier endpoint nuevo debe mantener: fail-closed de auth cuando aplique, rate limit, validación de entrada, sin secretos en cliente, y evidencia observada/probada antes de declararlo listo.

## Uso operativo (local)

```bash
node scripts/federation/heartbeat.mjs
```

Respuesta esperada: JSON con `status:"ok"`, ruta de evento y hash de integridad (depende de estado local).

## Próximos pasos verificables

1. Revisar contratos OpenAPI importados contra rutas reales de `app/api/` y marcar brechas.
2. Extraer sólo contenido técnico no sensible de los `.docx` mediante revisión manual con control de PII.
3. Agregar pruebas de contrato para endpoints críticos (auth, billing, isabella, federation).
4. Confirmar despliegue real antes de marcar federación como operativa.


---

# 22. Fusión controlada de repos externos (Lovable/docs) y registro de fuentes

## Estado

- **Clasificación:** registro de integración / inventario de fuentes externas
- **Evidencia:** observada por inspección de estructura y conteo de archivos (2026-12-30)
- **Verificación operativa:** UNVERIFIED

## Propósito

Documentar la segunda ola de fusión controlada solicitada para ampliar la enciclopedia y orientar mejoras de APIs/código, sin importar secretos, PII ni binarios no auditados.

## Fuentes revisadas

| Repositorio | Observado | Integración |
|---|---|---|
| `OsoPanda1/repo-docs-hub` | App Vite/React/shadcn (110 `.tsx`, 19 `.ts`), `supabase/`, **`.env` presente** | **No importado al runtime.** Contiene stack Supabase/Lovable ajeno a la política TAMV (sin Supabase/OpenAI directo como base nueva). `.env` no leído/copied. |
| `OsoPanda1/analiza-este-lovable-tamv` | 80 `.docx`, 5 `.txt`, imágenes, `.rdp/.lnk` | **Solo indexado.** Binarios/documentos personales no importados por riesgo de PII/no auditoría. |
| `OsoPanda1/new-beginnings` | Mezcla grande: 205 `.tsx`, 162 `.docx`, 66 `.ts`, media/zip/crdownload, colisión de rutas `README.md`/`readme.md` | **Solo indexado.** Se excluyeron binarios/media/docx y contenido potencialmente personal. Código no fusionado por conflicto de arquitectura y falta de auditoría. |

## Artefactos TAMV creados

- `data/federation/external-sources.json` — registro máquina-legible de fuentes externas, conteos observados, política de importación y exclusiones.
- `app/api/federation/heartbeat/route.ts` — expone presencia del registro de fuentes (mejora API local, read-only).

## Política aplicada

- **Secretos:** prohibido copiar/leer/exponer (`.env` u otros).
- **PII/binarios personales:** no importar `.docx`/media/zip/RDP/LNK sin revisión manual.
- **Código:** solo deltas nativos aislados y compatibles con TAMV; no fusionar apps Lovable/Supabase completas.
- **Afirmaciones:** importación = referencia/índice; no equivale a despliegue, certificación ni funcionalidad productiva.

## Siguientes extracciones seguras (propuestas)

1. Extraer solo especificaciones técnicas/API de texto (no binarios) tras revisión.
2. Convertir ideas de `new-beginnings/src/core/*` en módulos TAMV nativos pequeños con pruebas, sin copiar árbol completo.
3. Revisar `repo-docs-hub` por componentes UI reutilizables y reimplementarlos en Next/TAMV (sin Supabase/.env).
4. Mantener registro de procedencia por archivo importado.


---

# 23. KORIMA CODEX y corpus institucional UTAMV (fuentes externas)

## Estado

- **Clasificación:** mapa de integración documental (referencia)
- **Evidencia:** observada en repos públicos de OsoPanda1 (2026-12-30)
- **Verificación operativa:** UNVERIFIED (material de referencia; no despliegue)

## Hallazgo

Se identificaron dos fuentes públicas con el tipo de material solicitado (manifiestos, reglamentos, ética, lineamientos y estructura enciclopédica):

1. **`OsoPanda1/metaverso-tamv-md-x4`** — contiene `docs/000_INDICE_MAESTRO_KORIMA_CODEX.md` (KORIMA CODEX, v1.0.0, índice maestro) y documentos base existentes.
2. **`OsoPanda1/utamv-elite-masterclass`** — contiene corpus institucional/legal/gobernanza/metodológico (ética, reglamento, estatuto, manifiesto, principios, auditoría/calidad).

## KORIMA CODEX (estructura observada)

El índice maestro declara 7 dominios (modelo de enciclopedia/codex civilizatorio):

| Dominio | Enfoque | Ejemplos de secciones declaradas |
|---|---|---|
| I. El Alma | Fundación, filosofía, identidad | Preámbulo Kórima, manifiesto de soberanía digital, tesis civilizatoria, identidad multisensorial |
| II. La Conciencia | ISABELLA AI / capa sentiente | Códice Isabella, arquitectura sentiente, memoria episódica, framework ético, validación ética |
| III. La Máquina | Ingeniería, servicios, seguridad | Arquitectura maestra, C4, seguridad, Anubis Sentinel, blueprints de servicios, frontend |
| IV. La Experiencia | Metaverso 4D multisensorial | Motores de inmersión, audio espacial, Dream Spaces, co-creación, interacción social |
| V. El Valor | Economía digital y finanzas | Protocolo Kórima de justicia, moneda dual, valoración, DAO, contratos inteligentes |
| VI. La Ley y la Resiliencia | GRC / SRE | Marco constitucional, contratos marco, resiliencia SRE, observabilidad, IaC/despliegue |
| VII. El Mapa | Recursos, comunidad y guías | Guías API/SDK, biblioteca científica, tutoriales, changelog/hitos |

**Observado en origen:** 8 archivos de docs existentes (índice + preámbulo + glosario + códice/identidad Isabella + blueprint Anubis Sentinel + análisis de progreso). Muchas secciones del índice están marcadas como no iniciadas en el origen; el valor inmediato es la **estructura taxonómica** y el marco de codex.

## Corpus institucional UTAMV (importado como referencia)

Copiado selectivamente a `docs/reference/utamv-institutional/`:

- **Legal:** `codigo-etica.md`, `reglamento-academico-general.md`, `estatuto-organico.md`, `aviso-legal-pre-rvoe.md`, `terminos-campus-online.md`.
- **Framework/metodológico:** `manifiesto-utamv.md`, `etica-y-soberania-tecnologica.md`, `principios-ejecucion.md`.
- **Gobernanza:** `consejo-academico.md`, `sistema-calidad.md`, `matriz-auditoria.md`.

## Cómo extiende la enciclopedia TAMV

- Aporta una **plantilla de codex** (dominios I–VII) para organizar manifiestos, reglamentos, ética, lineamientos, arquitectura y operación.
- Separa “índice maestro” (mapa de intención) de “capítulo con evidencia” (contenido verificado).
- Permite convertir manifiestos en artefactos auditables: cada principio/regla puede vincularse a control técnico, test, política o endpoint.

## Regla de adopción (TAMV)

1. No declarar “completo” un capítulo solo porque exista en el índice KORIMA.
2. Marcar cada documento importado como `referencia` hasta revisión de vigencia, autoría y PII.
3. Traducir lineamientos éticos a controles verificables (código/política/test) cuando aplique.
4. Mantener procedencia: repo fuente, ruta, fecha de importación.

## Siguiente paso seguro

Usar KORIMA como **esqueleto de expansión** y crear capítulos TAMV nativos solo cuando haya evidencia o definición validada: empezando por ética/lineamientos (dominio VI/I), luego arquitectura/seguridad (III), luego gobernanza económica (V).


---

# 24. Gobernanza integral de IA (KORIMA Dominios I y VI)

## Estado

- **Clasificación:** especificación de gobernanza + mapeo de controles
- **Evidencia:** documento interno analizado (`Gobernanza_integral_de_IA_para_TAMV.docx`) + controles existentes en repo
- **Verificación operativa:** parcial local (código/pruebas de contrato); despliegue UNVERIFIED

## Propósito

Endurecer la gobernanza TAMV separando **capacidad, autoridad, ejecución y evidencia**. Un agente puede proponer; solo un servicio de gobernanza server-side puede autorizar; solo un ejecutor mediado puede producir efectos; todo resultado queda con estado de evidencia.

## Principios (candados)

1. **Sin punto único de autoridad paralelo.** HyperCore/CROWN decide; Isabella coordina; HAAL ejecuta; TOIP/evidencia registra integridad/procedencia.
2. **Intención ≠ aprobación ≠ ejecución.** `humanApproved`/claims del cliente no son autoritativos.
3. **Fail-closed** en efectos de alto impacto o estado desconocido (política/identidad/revocación/verificador no disponibles).
4. **Permiso mínimo, de un solo uso y con vigencia.** Comparar digest de acción aprobada vs. acción ejecutada.
5. **Evidencia honesta.** Estados: `declared`, `specified`, `implemented`, `tested`, `deployed`, `independently_verified`.
6. **No duplicar motores.** Consentimiento/derechos/licencia/procedencia/calidad/release aportan evidencia; no autorizan por separado.

## Mapeo a controles TAMV existentes (observado)

| Control objetivo | Artefacto TAMV | Estado |
|---|---|---|
| CROWN 6 factores / veredicto fail-closed | `lib/governance/crown.ts` | implementado |
| Policy gate Isabella | `lib/governance/isabella-policy-gate.ts`, `lib/governance/isabella-gate.ts` | implementado |
| Ejecución mediada / gateway | `lib/governance/execution-gateway.ts` | implementado |
| Registro/operación y lectura | `lib/governance/operation-read.ts`, `lib/governance/operations-gates.ts` | implementado |
| Consentimiento simulado | `lib/governance/consent-simulator.ts` | implementado (simulador) |
| Cuarentena/cambios | `lib/security/change-quarantine.ts` | implementado |
| Integridad/sobres sellados | `lib/security/integrity-*`, `lib/security/sealed-payload.ts` | implementado |
| Contrato canónico de acción/decisión/permiso | `lib/governance/action-contract.ts` | implementado local (nuevo) |
| Gates de ciclo de vida IA | `data/governance/ai-lifecycle-gates.json` | declarado/estructurado |
| TOIP/procedencia | diseño/refs previas; no equivalente a certificación externa | parcial/referencia |

## KORIMA Dominio I — El Alma (Ética/Fundación)

- Fuente de referencia: `docs/reference/utamv-institutional/legal/codigo-etica.md`, `docs/reference/utamv-institutional/framework/etica-y-soberania-tecnologica.md`, `docs/reference/utamv-institutional/framework/manifiesto-utamv.md`.
- Regla TAMV: principios éticos solo se consideran “activos” cuando se traducen a control (política, validación, test, gate, evidencia).
- Prohibido: usar narrativa ética como sustituto de autorización técnica.

## KORIMA Dominio VI — La Ley y la Resiliencia (GRC/SRE)

- Controles mínimos por efecto de alto impacto (pago, permisos, publicación, borrado, comunicación externa, cambio de modelo/política):
  - identidad verificada
  - política conocida/versionada
  - revocación verificada
  - aprobación humana verificada cuando aplique
  - permiso efímero ligado a digest
  - reconciliación ante timeout (`effect_unknown` antes de reintento)
- Evidencia requerida antes de “desplegado”: SHA, comando, resultado, entorno, rollback.

## Riesgos críticos (a cerrar)

- Rutas de efecto no mediadas (bypass fuera de gateway).
- Reintentos ciegos tras timeout con efecto desconocido.
- Aprobaciones no ligadas al digest exacto de la acción.
- Claims de certificación/compliance sin auditoría independiente.
- Deriva entre docs y controles reales.

## Próxima implementación (segura)

1. Conectar `action-contract.ts` a rutas de efectos sensibles (billing/publicación/admin) como guard previo.
2. Agregar recibos de decisión/ejecución con estados `intent_recorded -> decision_made -> effect_confirmed/effect_unknown`.
3. Tests de bypass: hook falló, hook no invocado, host dejó pasar, política no disponible.
4. Capítulos KORIMA siguientes solo con evidencia: Dominio III (seguridad/arquitectura) y Dominio V (economía) después de controles.
