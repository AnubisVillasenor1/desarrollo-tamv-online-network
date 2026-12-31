<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/Estudio de caso académico TAMV Online Network
Migration status: curated research import; not proof of implementation or independent verification.
Content SHA-256: 517ae0e86202b859a5f0a5edb8b4140d70e55a174d6b360f8c2e88570d9fb67b
-->

# ¿Competir, complementar o diferenciarse?

## Viabilidad sociotécnica de una infraestructura digital independiente de orientación comunitaria: estudio documental de TAMV Online Network y protocolo de evaluación longitudinal

**Autoría y dirección técnica declaradas:** Edwin Oswaldo Castillo Trejo (Anubis Villaseñor).  
**Afiliación declarada:** TAMV Online Network.  
**Origen territorial declarado:** Mineral del Monte, Hidalgo, México.  
**Diseño:** estudio de caso documental exploratorio; análisis sociotécnico; protocolo prospectivo de evaluación longitudinal.  
**Fecha de cierre de esta revisión documental:** 18 de diciembre de 2026 (hora local; registro del workspace: 19 de diciembre de 2026 UTC).  
**Snapshot del catálogo público:** el JSON declara generación el 28 de noviembre de 2026; la interfaz se revisó el 18 de diciembre (hora local; 19 de diciembre UTC).  
**Snapshot de código propuesto por el autor:** `633a340` (hash abreviado; árbol y hash completo no verificados). Se reporta además una actualización posterior `b69514e`, no incorporada al análisis del snapshot base ni verificada independientemente.  
**Estado:** manuscrito exploratorio. El repositorio de desarrollo no fue inspeccionado ni ejecutado; por tanto, ningún commit de código se presenta como auditado en esta versión. Sin evaluación por pares acreditada.

## Resumen

La viabilidad de una infraestructura digital independiente no se deduce del tamaño del código, de la amplitud de su arquitectura declarada ni de la presencia de una interfaz pública. Requiere examinar si servicios delimitados ofrecen utilidad diferencial, fiabilidad adecuada a las prácticas que sostienen y continuidad organizativa y económica. La integración con otros sistemas puede contribuir en ciertos contextos, pero no es una condición universal para la viabilidad.

Este estudio analiza TAMV Online Network como caso documental exploratorio. Su pregunta es bajo qué condiciones una iniciativa tecnológica independiente, con orientación comunitaria y origen declarado en Mineral del Monte, Hidalgo, podría desarrollar una posición viable mediante diferenciación funcional, complementariedad e interoperabilidad y competencia selectiva. La referencia principal es Fecher et al., cuyo estudio de 33 servicios digitales comerciales y no comerciales del ciclo de investigación identificó desventajas de determinados proyectos financiados públicamente en sus modalidades de implementación y en los recursos asignados a desarrollo y marketing. Ese trabajo no comparó TAMV con grandes plataformas ni establece una ley general sobre iniciativas independientes. [Fec21]

La evidencia del caso se delimitó a la interfaz pública de TAMV y su catálogo JSON legible por máquina, a documentos del workspace y a declaraciones de arquitectura proporcionadas por el autor. El código fuente del repositorio designado por el autor no pudo recuperarse ni ejecutarse en esta revisión. El catálogo público consultado identifica ocho sistemas de software, todos con estado `catalogued`, y define explícitamente que ese estado no afirma conectividad en runtime. El mismo catálogo apunta al repositorio `OsoPanda1/desarrollo-tamv-online-network`, mientras que el repositorio designado por el autor en el estudio es `AnubisVillasenor1/desarrollo-tamv-online-network`; la relación entre ambos identificadores queda sin resolver. El JSON declara como fecha de generación el 28 de noviembre de 2026, por lo que no constituye una comprobación de estado actual al 18 de diciembre (hora local). citeturn442691view0turn949363view0

La página pública describe siete ámbitos federados, pero advierte que estar en el atlas no demuestra integración activa. También califica C.R.O.W.N. y LATAMV como demostraciones locales, indica que el gemelo territorial aún no está en vivo, que no hay sensores ni feed de eventos conectados a esa interfaz y que las categorías de sostenibilidad no son asignaciones financieras auditadas. Estas son declaraciones públicas del propio proyecto: permiten establecer qué estado comunica la interfaz, no verificar de manera independiente el comportamiento del código. citeturn431987view0turn306546view0

El caso ofrece material para examinar cómo una arquitectura independiente se traduce —o no— en servicios sostenidos, pero no permite concluir todavía su viabilidad. La contribución del estudio es articular condiciones sociotécnicas de institucionalización con estrategias de competencia selectiva, complementariedad y diferenciación funcional. La hipótesis sostiene que la viabilidad en dominios delimitados depende de utilidad diferencial, fiabilidad adecuada y continuidad organizativa y económica; las estrategias de posicionamiento se evalúan según su ajuste al contexto, no como requisitos universales. El protocolo propone contrastarla mediante un flujo piloto, pruebas reproducibles y observación longitudinal de uso, fiabilidad y costes.

**Palabras clave:** infraestructura digital; sistemas sociotécnicos; competencia de plataformas; interoperabilidad; software de investigación; gobernanza digital; sostenibilidad; innovación territorial; TAMV Online Network.

## 1. Introducción

### 1.1. Problema

Una aplicación puede estar construida y, aun así, no convertirse en una infraestructura utilizada de forma recurrente. También puede ofrecer una función útil sin reemplazar plataformas más grandes. La investigación sobre infraestructura sociotécnica muestra que la adopción depende tanto del sistema como de las prácticas, condiciones de acceso y organizaciones que lo rodean. En el estudio del Worm Community System, Star y Ruhleder documentaron dificultades de acceso y uso que persistían pese a evaluaciones favorables de usuarios y actividades de identificación de necesidades. [Sta96]

Por ello, comparar una iniciativa independiente con una plataforma dominante exige precisar qué servicio se compara, para quién y con qué resultado. La revisión interdisciplinaria de Rietveld y Schilling describe efectos de red y ventajas de base instalada, pero también heterogeneidad entre plataformas y segmentos; identifica la diferenciación como una vía posible y advierte que la evidencia sobre el desplazamiento de plataformas dominantes es limitada. [Rie20c]

Este trabajo distingue tres estrategias que pueden coexistir:

- **Competencia selectiva:** ofrecer una alternativa sustitutiva para una función y un segmento definidos.
- **Complementariedad:** integrarse con sistemas existentes para reducir pasos o ampliar capacidades.
- **Diferenciación:** atender necesidades o condiciones de servicio que las alternativas disponibles no resuelven suficientemente para ciertos usuarios.

No se presupone que ninguna de ellas sea exitosa para TAMV. Se las trata como estrategias que requieren pruebas distintas.

### 1.2. Caso y alcance

TAMV Online Network se presenta públicamente como una iniciativa mexicana de investigación y tecnología, con origen declarado en Mineral del Monte, Hidalgo. La interfaz pública organiza el proyecto alrededor de investigación, comunidad, identidad, gobernanza, conocimiento y territorio. La misma página indica que no muestra respaldo confirmado de terceros ni convenio institucional firmado; esta frase se registra como una declaración del sitio, no como verificación independiente de todos los acuerdos que pudieran existir. citeturn431987view0

La amplitud del ecosistema plantea una tensión empírica. La integración puede permitir reutilizar componentes y conectar servicios; también puede elevar costes de coordinación, mantenimiento y control de dependencias. La existencia de varios dominios, repositorios o módulos no resuelve cuál de estos efectos predomina. El estudio examina esa tensión sin tratar la diversidad arquitectónica como prueba automática de ventaja ni como prueba de inviabilidad.

### 1.3. Pregunta y objetivo

**Pregunta principal:** ¿qué condiciones observables permitirían que TAMV transforme una arquitectura digital independiente en servicios fiables y utilizados de manera recurrente mediante diferenciación, complementariedad o competencia selectiva?

**Objetivo:** construir una evaluación documental trazable del estado de la evidencia pública y proponer un protocolo para contrastar la viabilidad técnica, organizativa, económica y comunitaria del caso.

### 1.4. Contribución científica

La contribución consiste en proponer un marco de evaluación que vincula las condiciones sociotécnicas de institucionalización de una infraestructura digital con estrategias de competencia selectiva, complementariedad y diferenciación funcional. En lugar de evaluar únicamente capacidades arquitectónicas o posición de mercado, el marco examina la transición desde artefactos documentados hacia servicios utilizados de forma recurrente y sostenidos por relaciones organizativas, económicas y comunitarias observables. TAMV se emplea como caso exploratorio para operacionalizar esta propuesta, precisar sus límites y definir condiciones para una contrastación empírica posterior. No se afirma que esta combinación constituya una teoría inédita; se propone como articulación analítica útil para formular y evaluar preguntas sobre infraestructuras independientes.

## 2. Marco analítico

### 2.1. Del servicio a la infraestructura

Fecher et al. estudiaron 33 servicios digitales comerciales y no comerciales a lo largo del ciclo de investigación. Su análisis identificó desventajas competitivas para proyectos de infraestructura financiados públicamente relacionadas con modos de implementación y recursos destinados al desarrollo y marketing. El objeto de aquel estudio no equivale a TAMV y sus resultados no demuestran que financiarse de manera independiente elimine esas desventajas. En este trabajo se emplea como marco para formular preguntas sobre recursos, organización, usuarios y continuidad, no como evidencia directa sobre TAMV. [Fec21]

La sostenibilidad de infraestructuras requiere considerar dependencias, comunidad, gobernanza, recursos y modelos de financiación. El marco de Katz y Proctor organiza estas cuestiones como lentes de discusión; los autores no lo presentan como una escala empíricamente validada que prediga el éxito de un proyecto. [Kat14] De forma complementaria, RSMM v1.0 organiza 79 prácticas en 17 capacidades y 10 niveles de madurez, distribuidos en cuatro áreas: gestión de proyectos de software, gestión de software de investigación, participación comunitaria y adoptabilidad. Su desarrollo combinó revisión de literatura, entrevistas con especialistas y estudios de caso. Aquí se usa como guía para estructurar preguntas; aplicarlo a TAMV exigiría evidencia por práctica y no equivaldría a una certificación de calidad, impacto o sostenibilidad. [Dee26]

### 2.2. Competencia de plataformas

Los efectos de red pueden favorecer a plataformas con bases instaladas y complementos abundantes. No obstante, la literatura revisada también documenta diferenciación por segmento y señala que la sustitución de plataformas dominantes no está suficientemente explicada como para derivar una regla universal de éxito o fracaso. [Rie20c]

La implicación para el caso es metodológica: “competir con Big Tech” no constituye una variable medible hasta que se definen mercado, función, usuario, alternativa, coste de cambio y resultado. Una herramienta de investigación, un catálogo local y una red social no deben agregarse en una única comparación de competitividad.

### 2.3. Gobernanza y orientación comunitaria

Una declaración de orientación comunitaria no demuestra propiedad colectiva, cogobierno ni participación efectiva. Estudios de cooperativas de plataforma encuentran diversidad en derechos de decisión, propiedad, apertura y remuneración; la gobernanza comunitaria no garantiza por sí sola medios de vida sostenibles. [Joh25] La comparación de CoopCycle y federaciones de Brasil y Argentina muestra que la federación y la cooperación pueden apoyar capacidades compartidas, pero las condiciones institucionales, económicas y técnicas requieren adaptación territorial. [Man24]

Por eso, el manuscrito describe TAMV como una **iniciativa independiente de orientación comunitaria declarada**, no como cooperativa ni como infraestructura gobernada efectivamente por la comunidad, salvo que se aporten pruebas jurídicas y organizativas suficientes. La investigación cualitativa de cuatro colectivos latinoamericanos sobre soberanía digital también respalda tratarla como práctica situada y plural, no como atributo que se deduce de la identidad territorial de un proyecto. [Gue22b]

### 2.4. Estados de evidencia

Se utiliza la siguiente escala descriptiva por componente:

| Estado | Evidencia mínima | Lo que no implica |
|---|---|---|
| Declarado | Afirmación atribuible a una fuente del proyecto | Existencia del artefacto o función |
| Especificado | Requisitos, contrato o política identificables | Código ejecutable |
| Implementado | Código localizable en un repositorio y commit | Pruebas correctas o despliegue |
| Probado | Comando, entorno, datos, versión y resultado reproducibles | Uso sostenido o seguridad total |
| Operado | Servicio observado durante un periodo definido | Impacto o sostenibilidad financiera |
| Evaluado independientemente | Alcance, método, acceso, conflicto y resultados del evaluador publicados | Validez fuera del alcance evaluado |

La escala no es certificación ni progreso automático. La presencia de una página pública, endpoint, hash, firma, test o DOI no debe elevar por sí sola el estado de un componente.

## 3. Método

### 3.1. Diseño

Se realizó un estudio de caso documental exploratorio con unidad principal TAMV Online Network y tres tipos de subunidad: (1) representación pública del ecosistema; (2) contratos y catálogos legibles por máquina; y (3) afirmaciones técnicas y organizativas del proyecto. Se contrastó cada afirmación con literatura pertinente y se clasificó según su tipo de fuente y estado de evidencia.

No se trata de una revisión sistemática, una auditoría de seguridad ni una evaluación causal de impacto. Tampoco se realizó una inspección completa del código fuente, ejecución local de pruebas, consulta autenticada a servicios internos, observación de usuarios o revisión contable.

### 3.2. Corpus y trazabilidad

El corpus de esta actualización incluye:

- La página pública de TAMV Online Network, revisada el 18 de diciembre de 2026 (hora local; registro UTC del 19 de diciembre).
- El endpoint JSON público del catálogo del ecosistema; el objeto recuperado declara `generatedAt: 2026-11-28T09:19:21.599Z`.
- Documentos del workspace, incluido el estudio de caso previo, el mapa de implementación, el mapa maestro de evidencia y la auditoría del repositorio separado `archivos-tamv`.
- Literatura académica sobre infraestructuras, competencia de plataformas, sostenibilidad del software y gobernanza comunitaria.

La interfaz pública fue observable, pero el contenido de esa interfaz es principalmente documentación autorreportada. La respuesta JSON define sus propios estados de integración y advierte que la visibilidad del catálogo no concede autenticación, autorización ni confianza. La fecha incluida en el JSON se conserva como fecha del snapshot y no se trata como medición en vivo al 18 de diciembre (hora local). citeturn442691view0

### 3.3. Delimitación del repositorio

El autor designa como repositorio de prueba `AnubisVillasenor1/desarrollo-tamv-online-network`. Sin embargo, el catálogo público recuperado identifica `OsoPanda1/desarrollo-tamv-online-network` como repositorio de TAMV Core y enumera otros siete sistemas asociados a `OsoPanda1`. La página de GitHub de esa cuenta se describe como TAMV Online Enterprise y enlaza identificadores del fundador, pero esto no demuestra que ambos nombres de propietario sean equivalentes, que un repositorio redirija al otro ni que se haya examinado el mismo historial. La divergencia debe resolverse mediante URL canónica, propietario, ancestro Git, commit y relación de fork/transferencia antes de atribuir resultados al repositorio objetivo. citeturn442691view0turn949363view0

El workspace contiene además una auditoría de `AnubisVillasenor1/archivos-tamv`. Ese repositorio es distinto del repositorio de desarrollo aquí designado. Sus hallazgos de procedencia, tests o archivos no se utilizan como evidencia de implementación de `desarrollo-tamv-online-network`.

### 3.4. Regla de inferencia

Cada resultado se formula en uno de tres niveles:

1. **Observación de la interfaz o del JSON:** qué contenido se mostró en la fuente pública consultada.
2. **Declaración del proyecto:** qué capacidad, límite o estado afirma el propio proyecto.
3. **Conclusión independiente:** qué puede sostener este estudio después de contrastar el material disponible.

Cuando solo existe el primer o segundo nivel, el manuscrito no convierte la declaración en conclusión técnica.

## 4. Resultados documentales

### 4.1. El catálogo diferencia visibilidad de integración

El endpoint JSON define cinco estados: `catalogued`, `contracted`, `adapter_implemented`, `contract_tested` y `verified`. Su definición de `catalogued` señala que el repositorio y su función prevista aparecen listados, pero que no se afirma conectividad en runtime. El objeto recuperado contiene ocho sistemas y asigna a los ocho el estado `catalogued`. Entre ellos aparecen la aplicación core, la aplicación institucional, el sitio institucional, Core Atlas, Heptafederate, UTAMV, LITLE Atlas y LITLE Verified Trust. citeturn442691view0

Este resultado respalda una conclusión acotada: existe un catálogo público con semántica explícita de estados y una separación entre repositorios y responsabilidades declaradas. No demuestra que los ocho sistemas estén conectados, que compartan identidad, que ejecuten contratos ni que formen una malla de servicios operativa.

### 4.2. El indicador “7/7” no equivale a siete nodos operativos

La página presenta un “corazón heptafederado 7/7”, pero también indica que la entrada de catálogo no equivale a integración activa; en el fragmento mostrado, F01 aparece como `Catalogado`, y la descripción de Cognición aclara que la inclusión documenta una relación conceptual y no el despliegue de cada integración. Por tanto, “7/7” debe leerse como representación de siete ámbitos en el modelo público, no como prueba de siete nodos conectados o saludables. citeturn431987view0

La página y el catálogo enumeran objetos distintos: siete ámbitos/federaciones en la taxonomía y ocho sistemas de software en el JSON. No son denominadores intercambiables. Cualquier reporte futuro de salud federada debe separar cantidad de dominios documentados, nodos desplegados, contratos probados y heartbeats verificados.

### 4.3. La interfaz expone demostraciones locales y límites operativos

La superficie pública califica C.R.O.W.N. como escenario local ilustrativo: dice que no invoca Isabella ni evalúa una política de servidor, firma, clave pública o decisión de producción. LATAMV 2.0 se presenta como lógica determinista local sobre datos de demostración, sin verificación de firmas, identidades, pruebas ZK ni cumplimiento legal. Estos datos permiten describir con precisión el estado que la propia interfaz declara; no constituyen una evaluación externa de su código. citeturn431987view0

El panel territorial declara que el gemelo no está en vivo, que no existe feed territorial enlazado y que sensores, cámaras y fuentes de observación no están integrados a esa interfaz. El sandbox territorial declara utilizar una curva fija y datos sintéticos, no mediciones de Mineral del Monte. En consecuencia, este estudio no describe el panel como gemelo digital territorial operativo ni como medición local. citeturn431987view0turn306546view0

### 4.4. Los mecanismos de verificación pública tienen alcance acotado

La página indica que el verificador de navegador calcula SHA-512 o comprueba una firma Ed25519 sobre bytes UTF-8 proporcionados por el usuario. También advierte que esa operación no demuestra identidad del firmante, confianza en la clave, fecha, inclusión en BookPI ni veracidad del contenido. Esta delimitación es técnicamente pertinente: una comprobación criptográfica puede respaldar una propiedad específica sin acreditar propiedades epistemológicas o institucionales distintas. El estudio registra la existencia de esta explicación pública, no la corrección del código de verificación, que no se auditó. citeturn306546view0

La consola pública muestra el estado “consultando” para respuesta HTTP y catálogo, huella de build no publicada y feed de eventos BookPI sin conexión; la misma página advierte que disponibilidad HTTP, catálogo, hash de build y CI son señales distintas. Esto no basta para concluir que todos los endpoints estén caídos o que el sistema completo no opere. Sí significa que la página revisada no ofrece una medición pública comprobable de salud integral, feed de eventos o build firmado. citeturn431987view0

### 4.5. La evidencia económica y de cumplimiento no está conectada

La página identifica destinos de sostenibilidad para infraestructura, conocimiento abierto, comunidad y territorio, pero declara que son categorías propuestas, no asignaciones auditadas ni prueba de gasto. La matriz jurisdiccional de gobernanza declara que sus áreas de control carecen de fuentes jurídicas, evaluaciones conectadas y recibos BookPI. El sitio también califica el licenciamiento híbrido como modelo propuesto y remite a las licencias reales de los repositorios. Estos estados impiden presentar como observados tanto la distribución presupuestaria como el cumplimiento jurídico o una licencia transversal ya consolidada. citeturn306546view0turn431987view0

### 4.6. La página comunica una política de madurez, no una auditoría

La página afirma que diferencia lo documentado de los hechos verificados y muestra límites de varias demostraciones. Es evidencia observable de una política de comunicación de madurez. No demuestra que esa clasificación se aplique sistemáticamente a todo el código, todos los repositorios o todas las afirmaciones del proyecto. La evaluación independiente requiere vincular cada claim con artefacto, commit, procedimiento, resultado y alcance.

## 5. Discusión

### 5.1. Qué puede concluirse sobre el caso

El material público permite tratar TAMV como un caso observable de arquitectura documentada y comunicación explícita de estados de madurez. El catálogo distingue sistemas listados de sistemas verificados, y la interfaz identifica demostraciones locales y límites de despliegue. Esta evidencia no determina si TAMV es viable o inviable; delimita qué afirmaciones pueden someterse a evaluación y dónde empieza la fase empírica. citeturn442691view0turn431987view0

La consecuencia analítica es importante: una arquitectura documentada es un punto de partida, no el resultado que debe explicar la investigación. La unidad de análisis relevante pasa a ser el servicio situado —sus usuarios, tareas, fiabilidad, costes y formas de sostén— y no la amplitud del ecosistema tomada en conjunto.

### 5.2. Condiciones de viabilidad y estrategias de posicionamiento

La literatura sobre competencia de plataformas permite analizar efectos de red, heterogeneidad, segmentación y creación de valor sin asumir que una iniciativa pequeña deba reproducir la escala de una plataforma dominante. También advierte que la diferenciación no garantiza adopción ni que la sustitución de plataformas establecidas pueda predecirse con una regla general. [Rie20c]

El marco distingue condiciones de viabilidad de estrategias para alcanzarla. Las primeras son criterios que deben evaluarse en cada servicio; las segundas son opciones contextuales y pueden combinarse o no ser pertinentes.

| Condiciones que se evalúan | Estrategias posibles | Pregunta empírica |
|---|---|---|
| Utilidad diferencial para usuarios identificables | Diferenciación funcional o competencia selectiva | ¿Qué tarea resuelve mejor el servicio, para quién y frente a qué alternativa concreta? |
| Fiabilidad adecuada a las prácticas que sostiene | Complementariedad o servicio autónomo | ¿Qué nivel de disponibilidad, recuperación y soporte requiere esa práctica? |
| Recursos y mecanismos organizativos para mantener la operación | Interoperabilidad cuando aporte valor; cooperación o provisión independiente | ¿El beneficio de integrar supera la dependencia, complejidad y coste de mantenimiento introducidos? |

Así, la hipótesis no presupone que interoperar sea requisito de toda viabilidad. Un servicio local puede sostenerse de forma autónoma; en otros casos, la complementariedad puede ampliar su utilidad. La pregunta evaluable es qué combinación funciona para cada dominio y qué costes o dependencias genera.

### 5.3. Territorio y participación

El anclaje territorial puede aportar contexto y permitir investigación situada, pero no demuestra apropiación comunitaria. La literatura regional de iniciativas de soberanía digital describe prácticas diversas y dependientes de sus actores y condiciones; no ofrece una certificación automática para otras iniciativas. [Gue22b] Los estudios de federaciones cooperativas también subrayan la necesidad de adaptación a las condiciones locales y de recursos organizativos. [Man24]

En consecuencia, el caso debe distinguir entre lugar de origen declarado, representación digital del territorio, participación de residentes y beneficios observados. Solo los dos últimos requieren evidencia directa de usuarios y procesos locales.

### 5.4. Sostenibilidad

La sostenibilidad no puede inferirse de categorías presupuestarias propuestas, licencias, membresías potenciales o un reparto anunciado. Requiere registros de ingresos y costes, mantenimiento, trabajo remunerado y no remunerado, dependencias y continuidad. Las investigaciones sobre cooperativas de plataforma muestran que modelos de gobernanza alternativos pueden enfrentar tensiones sobre remuneración, participación y medios de vida; no existe garantía de que la propiedad comunitaria resuelva esas tensiones. [Joh25]

### 5.5. Identidad del repositorio como hallazgo metodológico

La divergencia entre el repositorio designado por el autor y el repositorio que figura en el catálogo público impide fijar con seguridad la unidad técnica del caso. La discrepancia no prueba un problema de titularidad ni una duplicidad; sí impide atribuir recuentos, pruebas o commits a una única fuente hasta aclarar si se trata de alias, transferencia, fork o referencia desactualizada. La unidad de análisis debe identificarse mediante URL canónica, owner, commit completo, relación Git y fecha de checkout.

## 6. Hipótesis y protocolo de evaluación

### 6.1. Hipótesis central

**H1.** Una infraestructura digital independiente de orientación comunitaria puede alcanzar viabilidad sostenible en dominios funcionales delimitados sin reproducir la escala de las plataformas dominantes cuando ofrece utilidad diferencial verificable, alcanza niveles de fiabilidad adecuados para las prácticas que sostiene y dispone de recursos y mecanismos organizativos suficientes para mantener su operación. La diferenciación, la complementariedad y la interoperabilidad se examinan como estrategias cuya contribución depende del contexto funcional, las necesidades de los usuarios y las dependencias que introducen.

La hipótesis es condicional y refutable. Perdería apoyo si los usuarios no obtienen utilidad diferencial o no mantienen el uso, si la fiabilidad resulta insuficiente para la práctica, o si los recursos y mecanismos organizativos no sostienen la operación. Una estrategia concreta también perdería apoyo si añade complejidad o dependencias sin un beneficio observable. La interoperabilidad no se presupone necesaria en todos los servicios.

### 6.2. Proposiciones contrastables

| Proposición | Evidencia de apoyo | Evidencia que la debilitaría |
|---|---|---|
| Diferenciación funcional | Usuarios completan tareas relevantes mejor o con menor coste que con alternativas definidas | No hay beneficio comparativo o el servicio no se usa de forma recurrente |
| Complementariedad | Integraciones completan flujos de trabajo con contratos y errores medidos | Los conectores no se ejecutan, rompen con cambios de proveedor o elevan costes sin beneficio |
| Modularidad y federación | Componentes se despliegan, versionan y recuperan por separado; pruebas entre nodos | Dominios solo existen en el catálogo o comparten fallos y dependencias no controladas |
| Gobernanza de IA | Pruebas negativas y positivas verifican autorización, revocación, errores y registro | La demostración es local, el control no cubre rutas reales o permite efectos no autorizados |
| Valor territorial | Participantes locales usan el servicio y describen beneficios verificables | Hay representación del territorio, pero no participación ni resultados observables |
| Sostenibilidad | Ingresos y otras fuentes cubren obligaciones definidas durante un periodo | La operación depende de recursos no recurrentes sin plan de continuidad |

### 6.3. Fases de la evaluación técnica

1. **Fijar procedencia:** confirmar repositorio canónico, propietario, commit completo, fecha, licencia y relación con posibles forks o transferencias.
2. **Reproducir el inventario:** calcular rutas, pruebas, migraciones y dependencias mediante scripts versionados; no tomar los recuentos del README como medición independiente.
3. **Ejecutar pruebas:** registrar comandos, sistema, versiones, datos de prueba, resultado y logs; distinguir suites locales de CI y pruebas unitarias de extremo a extremo.
4. **Probar integración:** verificar contratos, autenticación, autorización, recuperación, errores externos y compatibilidad entre los módulos que el atlas relaciona.
5. **Observar operación:** medir disponibilidad y fallos con un periodo y definición explícitos; una consulta HTTP aislada no establece disponibilidad sostenida.
6. **Evaluar adopción y costes:** observar cohortes y tareas relevantes, y registrar ingresos, costes, mantenimiento y trabajo aportado.
7. **Evaluación independiente:** encargar revisión con alcance, acceso, método y conflictos declarados.

### 6.4. Diseño longitudinal

Se propone una ventana prospectiva de 12 meses, extensible a 24 si la frecuencia de uso lo requiere. Este periodo es una propuesta metodológica, no una duración validada universalmente. El estudio debería comenzar con una línea base en un commit y una versión de despliegue identificables.

| Dimensión | Medidas sugeridas | Precaución de interpretación |
|---|---|---|
| Adopción | Usuarios activos por servicio, cohortes, tareas completadas, contribuciones externas | Cuentas o visitas no equivalen a uso útil |
| Fiabilidad | Disponibilidad definida por operación, tasa de error, tiempo de recuperación | Una página pública no representa todos los servicios |
| Interoperabilidad | Pruebas de contrato, intercambios completos, pérdida de metadatos, fallos por proveedor | Una API catalogada no demuestra integración |
| Gobernanza y seguridad | Permisos correctos/incorrectos, revocación, apelaciones, incidentes | La política escrita no prueba aplicación en runtime |
| Economía | Ingresos recibidos, costes, comisiones, horas de mantenimiento, concentración | El reparto anunciado no es evidencia de transacciones |
| Territorio | Participantes locales, uso, satisfacción y resultados atribuibles | Correlación o presencia web no prueba impacto causal |

La interoperabilidad de microservicios plantea dificultades de compatibilidad, orden de eventos, recuperación y observabilidad; por eso la evaluación debe medir flujos completos y no limitarse a contar rutas o servicios. [Lai24] RSMM v1.0 puede ayudar a organizar prácticas de gestión de software de investigación, pero cualquier evaluación de TAMV requeriría evidencia por práctica y no debería presentarse como certificación de impacto o seguridad. [Dee26]

### 6.5. Flujo piloto prioritario

Para reducir la dispersión del objeto empírico, se propone comenzar con un único flujo del componente territorial: **alta, verificación, publicación y consulta de una ficha de información cultural o de servicio local en RDM Digital Hub**. La selección es prospectiva; no implica que el flujo esté implementado ni que exista ya una entidad colaboradora.

El flujo quedaría acotado a cuatro pasos: (1) una entidad local voluntaria entrega una ficha y declara su fuente, derechos y responsable de actualización; (2) una persona revisora comprueba integridad, atribución y permiso de publicación; (3) TAMV publica una página accesible, de solo lectura, con procedencia y fecha de actualización; y (4) residentes o visitantes realizan una tarea definida para localizar y comprender esa información. La comparación pertinente sería con el procedimiento que esas personas utilizan actualmente, no con una plataforma global tomada como sustituto genérico.

El piloto excluiría pagos, cuentas de usuario, recomendaciones algorítmicas, uso de Isabella, sensores, geolocalización, gemelo digital, escritura en servicios externos y afirmaciones de federación. Así se reduce el riesgo y se prueba una promesa acotada de diferenciación y complementariedad. La literatura sobre infraestructuras respalda evaluar el encaje con prácticas y usuarios, mientras que la literatura de plataformas permite tratar la diferenciación por segmento como una hipótesis, no como garantía. [Sta96, Fec21, Rie20c]

Las medidas serían: integridad y permisos de la ficha; éxito, tiempo y errores en la tarea de consulta; accesibilidad; esfuerzo requerido para corregir o actualizar el registro; y coste de mantenerlo durante el periodo piloto. La muestra y los criterios de éxito deben fijarse antes de recoger datos con la entidad participante. Un piloto pequeño permitiría resultados descriptivos y cualitativos, no inferencias sobre toda la población de Real del Monte ni sobre la viabilidad económica de TAMV en conjunto. La participación de una entidad sería evidencia de colaboración en ese piloto, no prueba de cogobierno comunitario.

## 7. Amenazas a la validez y acciones correctivas

En esta sección, «vulnerabilidad» se refiere a una debilidad de la evidencia o del diseño de investigación, no a una vulnerabilidad de seguridad ya demostrada en el software. Las cifras y problemas técnicos mencionados abajo proceden del material aportado por el autor; como el repositorio de desarrollo no pudo inspeccionarse ni ejecutarse en esta revisión, se tratan como afirmaciones pendientes de corroboración, no como hallazgos de una auditoría independiente.

### 7.1. Riesgos que deben resolverse antes de una evaluación externa

| Riesgo | Consecuencia para la inferencia | Corrección requerida | Tratamiento hasta verificar |
|---|---|---|---|
| **Discrepancias en el inventario funcional.** El material reporta 26 funciones construidas frente a 25 de 38, y siete frente a ocho no implementadas. | Los porcentajes y comparaciones de madurez no son reproducibles si «función», «construida» y «no implementada» carecen de definiciones estables o corresponden a distintos cortes. | Fijar repositorio, commit y fecha; definir estados por función; producir un inventario versionado con ruta, evidencia y responsable; reconciliar las sumas mediante un script repetible. Si no se resuelve, no publicar un total consolidado. | Presentar ambas cifras como discrepancias documentales atribuidas a sus fuentes; no escoger la cifra más favorable ni tratarlas como métricas confirmadas. |
| **Brecha entre pruebas locales y operación federada.** Se reportan 26/26 pruebas locales y 0/8 compuertas de despliegue completadas, sin heartbeats productivos acreditados para F1–F7. | Una suite local exitosa respalda únicamente los casos, entorno y commit que cubre. No demuestra integración de siete nodos ni operación en producción. A la inversa, no superar compuertas no prueba que todo el código sea inoperante. | Publicar suite, alcance, comando, entorno, SHA, resultados y relación entre cada compuerta y su criterio de aceptación; separar pruebas unitarias, integración, extremo a extremo y observación de producción. Verificar heartbeats con registros fechados e independientes. | Atribuir los resultados al reporte del proyecto; limitar la conclusión a pruebas locales reportadas y ausencia de acreditación de producción para el corte examinado. |
| **Rúbrica interna de preparación de 65/100.** | Sin constructos, pesos, reglas de puntuación y evidencia por ítem, el valor no puede compararse ni interpretarse como nivel de madurez validado. Los modelos de madurez de software de investigación organizan prácticas, pero su aplicación requiere evidencia específica y no certifica resultados por sí misma. [Dee26] | Publicar rúbrica, ponderaciones, instrucciones, datos de entrada, evaluador, fecha y referencias a artefactos; permitir recálculo independiente y reportar resultados por dimensión. Si hay juicio subjetivo, añadir doble codificación o análisis de sensibilidad. | Nombrarla «puntuación interna autorreportada»; no usarla para afirmar preparación, calidad o sostenibilidad hasta reproducir el cálculo. |
| **Colisiones de migraciones y procedencia del repositorio.** Se menciona una colisión histórica con el identificador 0048 y una relación de bifurcación entre OsoPanda1 y AnubisVillasenor1. | Una colisión de nombres no demuestra por sí sola corrupción de esquema; una relación de fork no identifica qué código es heredado u original. Además, el catálogo público consultado apunta a OsoPanda1, mientras el repositorio designado por el autor apunta a AnubisVillasenor1; la relación entre ambos no está resuelta. citeturn442691view0 | Fijar URL canónica y commit; documentar ancestro común, historial y diferencias de código; atribuir contribuciones y licencias. Para migraciones, verificar el historial real y probar desde una base vacía y desde versiones previas representativas, con resultados y recuperación documentados. | No atribuir migraciones, pruebas o aportes originales a un repositorio hasta resolver identidad y cadena de procedencia. Describir 0048 como problema reportado pendiente de comprobación. |
| **Alcance del licenciamiento híbrido.** Se mencionan CC BY 4.0 y una licencia comercial TAMV sin una matriz de activos y titulares. | Si el mismo material se entrega bajo CC BY 4.0, esa licencia concede permisos de uso comercial y no permite imponer restricciones adicionales que limiten los derechos ya concedidos a sus destinatarios. El titular puede ofrecer el material bajo términos separados, pero ello no termina la licencia CC ya otorgada. citeturn199680search0 | Crear un mapa archivo por archivo o componente por componente que identifique titular, licencia, versión, dependencias y alcance comercial; separar los activos cubiertos por CC BY de los ofrecidos bajo licencia comercial y obtener revisión jurídica de la estrategia de doble licenciamiento. | No afirmar que la licencia comercial restringe materiales ya distribuidos bajo CC BY 4.0. Presentar el modelo como pendiente de delimitación hasta publicar el mapa de licencias. |
| **Posición del autor respecto del objeto de estudio.** El autor es fundador y responsable técnico de TAMV. | La relación puede influir en selección de evidencia, interpretación y puntuación; no invalida automáticamente el estudio, pero exige hacer visible el posible conflicto y reducir la dependencia de autoevaluaciones. | Declarar roles y conflictos; fijar criterios antes de puntuar; conservar un registro de decisiones y versiones; distinguir documentos del proyecto de observaciones externas; solicitar replicación independiente de inventarios, pruebas y mediciones de uso o costes. | Describir las declaraciones del autor como tales y evitar expresiones como «verificado» o «independiente» cuando la verificación no la haya realizado un tercero. |

Las medidas de esta tabla son condiciones de fortalecimiento del manuscrito, no afirmaciones de que las correcciones ya se hayan ejecutado. En particular, la presente revisión no reproduce los recuentos, pruebas, puntuación, migraciones ni historial de bifurcación citados en el material proporcionado.

### 7.2. Límites de la evidencia actual

- No se obtuvo un checkout verificable del repositorio de desarrollo designado por el autor; no se inspeccionaron sus archivos, commits ni pruebas.
- El catálogo JSON es una fuente pública autorreportada y declara generación el 28 de noviembre de 2026; no se asume que represente todos los cambios posteriores.
- El acceso a la interfaz permite observar contenido y estados presentados, no verificar automáticamente el comportamiento de sus componentes interactivos.
- No se realizaron entrevistas, pruebas con usuarios, mediciones de disponibilidad, análisis contable ni inspección de infraestructura desplegada.
- El autor mantiene relación directa con el proyecto; las afirmaciones provenientes del proyecto se atribuyen como tales y requieren corroboración independiente.
- Los estudios sobre infraestructura de investigación, plataformas y cooperativas aportan mecanismos y preguntas; no son evidencia empírica de resultados de TAMV.

## 8. Anexo A. Registro de reconciliación del corte 633a340

### A.1. Alcance y estado

Este anexo convierte las cifras asociadas al corte abreviado `633a340` en un registro auditable. **No presenta una reconciliación terminada:** el checkout del repositorio de desarrollo no estuvo disponible para esta revisión, y no se pudieron resolver públicamente los metadatos de los commits `633a340` y `b69514e`. La fecha de revisión documental —18 de diciembre de 2026, hora local (19 de diciembre UTC)— no es la fecha del commit: son metadatos distintos y deben informarse por separado. Por ello, los valores de partida se registran como reportados por el autor; no se elevan a resultados verificados.

| Afirmación de partida | Estado en esta revisión | Evidencia necesaria para reconciliar | Redacción admisible mientras esté pendiente |
|---|---|---|---|
| El corte base se identifica como `633a340`; se menciona además una actualización posterior `b69514e`. | Ninguno de los dos árboles ni sus hashes completos se recuperó; no se estableció la relación temporal o de contenido entre ellos. | URL canónica, rama, hash completo y fecha de cada commit; manifiesto separado por snapshot; diff entre ambos. | «El autor atribuye las cifras del inventario a `633a340` y reporta una actualización `b69514e`; ninguno de los dos commits se verificó en esta revisión». |
| El repositorio contiene 4.134 archivos versionados. | Recuento autorreportado; no reproducido. | Conteo reproducible del árbol Git en el commit exacto, con criterio de inclusión de submódulos, binarios y archivos generados. | «El inventario del proyecto reporta 4.134 archivos para el corte indicado». |
| Hay 26 funciones construidas frente a 25 de 38; siete frente a ocho no implementadas. | Discrepancias internas reportadas; definiciones y denominadores no reconciliados. | Inventario función por función; definición de estados; fuente y fecha de cada fila; script que reproduzca totales y porcentajes. | «La documentación presenta recuentos divergentes; no se adopta un total consolidado». |
| Se aprobaron 26/26 pruebas locales del componente de federación. | Resultado reportado; suite, entorno y commit no ejecutados en esta revisión. | Nombre de la suite, comando, runtime/dependencias, SHA probado, salida íntegra y separación entre unitarias, integración y extremo a extremo. | «El proyecto reporta 26/26 pruebas locales aprobadas en el entorno indicado por su documentación». |
| Hay 0/8 compuertas de despliegue completadas y no hay heartbeats productivos acreditados en F1–F7. | Estado reportado; criterios de las compuertas y registros productivos no examinados. | Definición de cada gate, SHA candidato, CI, despliegue, periodo de observación y registros fechados de cada nodo. | «No se dispone en este estudio de evidencia independiente que acredite el despliegue o los heartbeats productivos». |
| La preparación obtuvo 65/100. | Puntuación interna; rúbrica y cálculo no disponibles para recálculo. | Constructos, ítems, pesos, reglas, evaluador, datos por ítem, fecha y análisis de sensibilidad. | «El proyecto reporta una puntuación interna de 65/100; no se interpreta como medida validada de madurez». |
| Se identificó una colisión histórica de migraciones, incluida la 0048. | Problema reportado; colisión y efecto sobre esquemas no reproducidos. | Archivos y hashes, historial de aplicación, base limpia y rutas de actualización desde versiones previas, resultados y recuperación. | «La documentación del proyecto señala una colisión por verificar; no se concluye que haya causado corrupción o fallo de base de datos». |
| El desarrollo deriva de OsoPanda1 y contiene aportes propios bajo AnubisVillasenor1. | Relación de repositorios no resuelta. El catálogo público consultado nombra OsoPanda1, mientras el repositorio designado para el estudio nombra AnubisVillasenor1. citeturn442691view0 | URL canónica, `git remote -v`, hash completo, ancestro común, grafo de commits, diffs y atribución de contribuciones/licencias. | «La procedencia y relación entre los repositorios están pendientes de reconciliación; no se atribuye originalidad por el número de commits adelantados». |
| Coexisten CC BY 4.0 y licencia comercial TAMV. | Alcance por archivo y titularidad no verificados. | Mapa de licencias por artefacto, titulares, dependencias y permisos para relicenciar. | «El licenciamiento híbrido se trata como modelo propuesto hasta contar con una matriz de activos». CC BY 4.0 permite usos comerciales y no permite imponer restricciones adicionales a los derechos concedidos por esa licencia. citeturn199680search0 |

### A.2. Procedimiento reproducible requerido

Cuando se disponga del checkout, la reconciliación se realizará en un entorno aislado y quedará acompañada de un paquete de evidencia con el commit completo, fecha, entorno, scripts, salidas y hashes de los archivos de resultado.

1. **Fijar procedencia y fechas:** registrar URL canónica, `git rev-parse HEAD`, rama, remotos, hash completo y fecha de `633a340` y `b69514e`; conservar inventarios separados y generar el diff entre snapshots. Resolver si `AnubisVillasenor1` y `OsoPanda1` representan transferencia, fork, espejo o repositorios distintos. La fecha de revisión del artículo se conserva aparte como 18 de diciembre de 2026 (hora local; registro UTC del 19 de diciembre).
2. **Recalcular el inventario:** contar únicamente objetos versionados en el árbol fijado; documentar exclusiones. Para funciones, crear un CSV con ID, definición, ruta, estado, evidencia, fecha y evaluador; calcular los totales desde ese archivo.
3. **Reproducir las pruebas:** ejecutar solo después de revisar dependencias e instrucciones, en una máquina o contenedor desechable, sin secretos de producción. Guardar comando, versiones, duración, salida y resultado por suite. No inferir cobertura a partir del número de archivos de prueba.
4. **Examinar las compuertas:** asociar cada uno de los ocho gates a un requisito, prueba, resultado, commit y responsable. Separar gate no ejecutado, fallido y aprobado; son estados distintos.
5. **Revisar migraciones:** localizar duplicados de identificador y comparar su contenido; aplicar migraciones en una base desechable desde cero y desde cada versión de actualización declarada como compatible. No ejecutar la prueba sobre producción.
6. **Recalcular la rúbrica:** publicar hoja de puntuación, fórmulas y evidencia por criterio; solicitar recálculo por una segunda persona. Si faltan reglas o datos, retirar el 65/100 de cualquier inferencia cuantitativa.
7. **Documentar licencias y contribuciones:** generar un manifiesto por archivo o componente que incluya titular, licencia, procedencia y cambios; resolver derechos de terceros antes de atribuir originalidad o doble licenciamiento.

### A.3. Regla de publicación

La tabla anterior debe actualizarse con resultados reproducidos, sin borrar los valores iniciales: el manuscrito conservará una columna de valor reportado y otra de valor verificado. Si la evidencia no permite reconciliar una cifra, la discrepancia se reportará como tal y se excluirá del cálculo agregado. Este criterio evita tanto escoger arbitrariamente un recuento como transformar la falta de acceso en una conclusión sobre el funcionamiento del software.

## 9. Conclusión

La evidencia disponible respalda que TAMV publica una arquitectura de ecosistema, un catálogo de sistemas y explicaciones de los límites de varias demostraciones. El catálogo consultado define cinco estados de integración y asigna `catalogued` a sus ocho sistemas; la interfaz explica que catálogo no equivale a conexión activa y que algunas herramientas son demostraciones locales. Esto permite estudiar una política pública de comunicación de madurez, pero no afirmar que las federaciones estén operando como red, que el gemelo territorial esté conectado o que la sostenibilidad económica se haya demostrado. citeturn442691view0turn431987view0turn306546view0

La conclusión académicamente defendible no es que TAMV ya haya demostrado competir con grandes plataformas, ni que su desarrollo sea inviable por carecer de su escala. Es que TAMV constituye un caso documental pertinente para investigar qué evidencia separa una arquitectura independiente de una infraestructura establecida en prácticas de uso. La literatura de infraestructura respalda la centralidad de esas relaciones sociales y organizativas; la literatura de competencia de plataformas permite formular la diferenciación y especialización como hipótesis, no como garantía. [Sta96, Fec21, Rie20c]

La contribución del estudio es articular condiciones sociotécnicas de institucionalización con estrategias de posicionamiento de plataformas y traducir esa articulación en preguntas observables para un caso exploratorio. La tesis central queda formulada así: **una infraestructura independiente puede sostener servicios en dominios delimitados si estos ofrecen utilidad diferencial, fiabilidad adecuada y continuidad organizativa y económica; la diferenciación, la complementariedad y la interoperabilidad son estrategias contextuales, no requisitos universales.** Aplicado a TAMV, esto es una hipótesis por contrastar, no un resultado demostrado.

El primer paso empírico es resolver la identidad del repositorio y fijar un commit auditable. Hasta entonces, la unidad de evidencia debe permanecer limitada a la interfaz pública, el catálogo fechado y los documentos del proyecto. El paso siguiente es reproducir pruebas y observar servicios, usuarios y costes durante un periodo definido. Así, la ambición de TAMV se convierte en una pregunta de investigación que puede recibir apoyo, límites o evidencia contraria sin confundir visión con resultado.
