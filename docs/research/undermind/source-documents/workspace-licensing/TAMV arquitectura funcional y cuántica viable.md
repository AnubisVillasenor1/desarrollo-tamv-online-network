---
source_system: Undermind
source_workspace_id: 5a993225-4386-4dcd-918d-518f6c8ad5e4
source_path: "/TAMV arquitectura funcional y cuántica viable"
source_sha256: pending_local_import_hash
license_status: unknown_unverified
---

# TAMV Online Network: ruta a una arquitectura funcional

**Corte de revisión:** 28 de noviembre de 2026.  
**Propósito:** convertir la arquitectura conceptual entregada en un plan de integración desplegable, con estados de madurez y pruebas que impidan confundir una especificación con un sistema en producción.

## Dictamen ejecutivo

Sí es posible unificar los módulos de TAMV, pero no conviene convertir cada nombre del documento en un servicio independiente ni hacer que el núcleo dependa de computación cuántica. La solución realista es un **plano de control clásico, seguro y gobernado**, con criptografía post-cuántica (PQC) como migración criptográfica y con computación cuántica aislada como investigación opcional.

El MVP debe consolidar identidad, autorización, políticas CROWN, servicios Isabella, registro de evidencia BookPI y respuestas SOAR defensivas en el software que ya existe. TPVA debe empezar como pruebas de CI/CD y procedencia de releases, no como una red distribuida de pruebas. AEGIS-KINETA solo debe entrar en un piloto ciberfísico separado si hay sensores, actuadores y un proceso real que proteger. QAOA, VQE, QKD, “guardianes entrelazados”, pruebas ZK universales y una cadena Fabric no son requisitos para que el primer sistema funcione.

La corrección central de la arquitectura es conceptual: **PQC no es computación cuántica**. ML-KEM y ML-DSA se ejecutan en computadoras clásicas y buscan resistir futuros ataques cuánticos. ECDSA P-256 es criptografía clásica real, pero no debe describirse como firma post-cuántica. NIST publicó ML-KEM en FIPS 203, ML-DSA en FIPS 204 y SLH-DSA en FIPS 205; su guía final de transición IR 8547 se publicó el 27 de octubre de 2026. [Mal24b, Nat24] citeturn881556search0turn881556search1turn881556search3turn881556search10

## 1. Qué está demostrado y qué no

La regla del documento —**SPECIFIED ≠ IMPLEMENTED ≠ TESTED ≠ PRODUCTION**— es correcta y debe convertirse en un control de ingeniería: cada capacidad necesita un commit, pruebas reproducibles, entorno, responsable, evidencia de operación y límites conocidos. Un porcentaje global de avance no sustituye esas evidencias.

El texto que compartiste declara para Isabella un 62,6 % y `health_readiness failed`; esas cifras se deben tratar como autoevaluación del artefacto hasta asociarlas a un commit y a los resultados de CI. En la búsqueda pública apareció también una página de “Isabella AI TINA” con otro estado y versión declarados. No pude confirmar que esa página sea el mismo repositorio que el enlace canónico escrito en el documento; por tanto, la diferencia no se resuelve suponiendo que una cifra es correcta. Para un diagnóstico de código hay que fijar URL exacta, rama, hash de commit y artefactos de build/test. citeturn441984view1turn274023search0

| Estado | Evidencia mínima requerida | Qué no basta |
|---|---|---|
| Especificado | Requisito, responsable, interfaz, modelo de amenaza y criterio de aceptación | Diagrama, nombre del módulo o promesa |
| Prototipo | Código fijado a commit, instrucciones de ejecución y pruebas locales | Captura de pantalla o README |
| Probado | CI reproducible, integración con dependencias reales, pruebas negativas y resultados guardados | Que compile una vez en una laptop |
| Piloto | Despliegue controlado, métricas, rollback, incidentes y responsables | Simuladores o mocks rotulados como reales |
| Producción | Revisión independiente, respuesta a incidentes, copias/restauración, gestión de claves y operación sostenida | Un porcentaje de readiness o una firma válida aislada |

## 2. Arquitectura objetivo mínima

Conviene comenzar con un **monolito modular más workers**, no con siete capas desplegadas como decenas de microservicios. Separar servicios se justifica cuando haya límites de confianza, carga, propiedad o disponibilidad que lo requieran; cada servicio nuevo aumenta la superficie de ataque y el trabajo de operación.

```text
Usuarios y servicios autorizados
            │
            ▼
Autenticación y sesión ── Identidad de servicio / claves administradas
            │
            ▼
CROWN: política versionada, autoridad, evidencia y aprobación
            │
            ├── Isabella: orquestación de modelos y herramientas permitidas
            ├── ASAMS: inventario y exposición de activos autorizados
            ├── SOAR: plan, aprobación, acción defensiva y rollback
            └── TJG / TPG / LCM: minimización, procedencia y asistencia
            │
            ▼
Outbox transaccional → BookPI: eventos verificables y evidencia
            │
            ├── TPVA: pruebas de CI/CD, SBOM y procedencia de releases
            ├── Controles de privacidad y retención
            └── Reportes de auditoría

Gateway criptográfico: interfaces cripto-ágiles; piloto PQC separado
Sandbox Quantum R&D: aislado, datos sintéticos, sin autoridad de decisión
AEGIS-KINETA: red OT/ciberfísica separada, solo con caso de uso y análisis de seguridad
```

**Principio de integración:** CROWN decide si una operación está autorizada; Isabella puede proponer y explicar, pero no concede autoridad; SOAR ejecuta solo acciones predefinidas y aprobadas; BookPI registra lo ocurrido; TPVA verifica el proceso de build y release. Ninguna respuesta de un modelo, voto simulado de un “guardián” ni resultado de una optimización cuántica debe saltarse ese flujo.

## 3. Disposición práctica de los módulos

| Módulo | Decisión para el MVP | Condición para ampliarlo |
|---|---|---|
| QIS v2.1 | Integrarlo como interfaz de identidad e integridad sobre el servicio de claves/firma existente; no crear un autenticador paralelo | Firma verificable con identidad ligada a una clave, rotación, revocación y pruebas de claves comprometidas |
| Isabella Quantum Core | Sacarlo del plano operativo y dejarlo como sandbox de investigación | Ventaja medida en una tarea real, contra baselines clásicos fuertes, con costo total y hardware incluidos |
| LATAMV / CROWN | Mantenerlo como motor determinista de políticas y autorizaciones versionadas | Cada regla tiene jurisdicción, fuente vigente, propietario, versión, prueba y revisión legal |
| ASAMS | Priorizar inventario de activos, dependencias, exposición externa y hallazgos con propietario | Cobertura demostrable de activos propios y conectores autorizados; escaneo activo con permisos documentados |
| SOAR-QX / QHTN | Implementar SOAR defensivo: enriquecimiento, simulación, cuarentena reversible y recuperación | Playbooks ensayados; aprobación humana para efectos amplios; honeypots aislados de la red real |
| BookPI / IGDS / TPVA | Unificar firma, procedencia, eventos y evidencia de release sin duplicar ledgers | Prueba de alteración, omisión, replay, pérdida de cola y recuperación desde copia |
| TJG / TPG / LCM | Conservar como funciones delimitadas: redacción, procedencia y asistencia | Reglas deterministas para redacción y procedencia; LCM no puede autorizar ni rebajar controles |
| AEGIS-KINETA | Posponer hasta identificar instalación, sensores, actuadores y peligro concreto | Pruebas de seguridad funcional, límites del fabricante, enclavamientos independientes y rollback físico |
| Fabric / “PBFT” | No incluir en el MVP | Solo si varias organizaciones independientes deben validar y gobernar el mismo registro |
| Pasaporte ZK / soulbound | Posponer | Empezar con atestaciones firmadas y divulgación selectiva; definir emisor, revocación, confianza e interoperabilidad |
| NIS2 / privacidad diferencial / autosostenibilidad | No presentarlos como capacidades ya integradas | Determinar aplicabilidad, fuente de datos, utilidad, presupuesto de privacidad y responsable de cumplimiento |

La literatura sobre SOAR muestra que automatizar la recopilación y los pasos repetitivos puede acelerar el trabajo, pero los resultados dependen de la configuración y la documentación automática puede ser incompleta. La evidencia no establece un umbral universal de autonomía segura; los cierres de casos y las acciones con impacto requieren revisión y ensayos con operadores [Bri22]. Para AEGIS, la contención debe proteger la función física esencial: una desconexión de seguridad informática puede desestabilizar el proceso que pretende proteger [Seg23, Gup26].

## 4. Identidad, firmas y criptografía

### QIS no es una firma cuántica

ECDSA P-256 con SHA-256 puede producir una firma digital válida hoy, pero sigue siendo una firma clásica y no una protección post-cuántica. El nombre “Quantum Integrity Signature” puede conservarse como nombre de producto solo si la UI explica esa diferencia. Técnicamente conviene tratarlo como **servicio de identidad, claves e integridad cripto-ágil**.

Un QID calculado como hash de una clave pública es una huella de esa clave, no prueba por sí sola quién es la persona, que la clave siga autorizada o que tres guardianes hayan aprobado. Si se genera un par nuevo de claves en cada login, la huella también cambia y no sirve como identidad estable del Creador. La identidad debe vincularse mediante un proceso verificable de enrolamiento y una clave de firma de larga duración; el login y la firma son funciones distintas.

Los booleanos `anubis_sentinel: true`, `isabella: true` y `dekateotl: true` en un JSON no constituyen quorum criptográfico si los puede enviar el mismo cliente. Un 3-de-3 real requiere tres aprobadores independientes, claves diferentes, registro de quién aprobó qué, expiración, revocación y rechazo de replay. Si el flujo se deja simulado, debe permanecer fuera de la ruta de autorización real.

### Contraseñas y claves

PBKDF2 verifica una contraseña; no es identidad, MFA ni firma digital. El valor de 210 000 iteraciones del documento está por debajo de la recomendación actual de OWASP para PBKDF2-HMAC-SHA-256 cuando se necesita ese algoritmo: 600 000. OWASP prefiere Argon2id cuando el entorno lo permite. En cualquier caso, usar una sal aleatoria única por cuenta, guardarla junto al verificador y permitir actualizar los parámetros; no generar una sal nueva en cada intento ni guardar claves privadas de firma en `localStorage`. citeturn381717search0turn381717search7

Para el MVP, separar autenticación de cuenta, autorización de acciones y firma de artefactos. Usar claves de servicio en un almacén administrado o HSM cuando el nivel de riesgo lo justifique. Las claves de aprobación de alto impacto deben pertenecer a personas o roles independientes, no a agentes de software con nombres de guardianes.

### Ruta PQC recomendada

- **Intercambio de claves:** evaluar ML-KEM-768 en una ruta de piloto para establecer secretos; el secreto se usa luego con cifrado simétrico autenticado. ML-KEM es un KEM, no un cifrador de documentos. [Mal24b] citeturn881556search0
- **Firmas:** evaluar ML-DSA-65 para firmas de releases, políticas y evidencia que necesite validez a largo plazo; considerar SLH-DSA para una alternativa basada en hashes cuando el tamaño y el rendimiento sean aceptables. [Mal24b] citeturn881556search1turn881556search3
- **Compatibilidad:** conservar temporalmente algoritmos clásicos donde clientes o proveedores todavía los requieran, pero con formato y retiro explícitos. No inventar un “combinador híbrido” propio ni aceptar degradación silenciosa. Probar protocolos, tamaños de mensajes, latencia, CPU, certificados y rollback en los clientes realmente usados. [Nat24, Mal24b]
- **Inventario:** registrar algoritmos, bibliotecas, certificados, claves, dependencias, protocolos, responsables y vida útil de los datos antes de migrar. Priorizar primero datos cuya confidencialidad deba durar muchos años. [Nat24, Mal24b]
- **Nombres:** usar ML-KEM, ML-DSA y SLH-DSA como nombres normativos. “Kyber”, “Dilithium” y “SPHINCS+” son los nombres de los diseños de origen, no las etiquetas normativas finales de FIPS 203–205. Revisar erratas vigentes y no hacer afirmaciones de cumplimiento FIPS sin la validación que corresponda. citeturn881556search0turn881556search1turn881556search3turn881556search14

El plan NIST IR 8547 ya es final desde el 27 de octubre de 2026. La transición debe planearse como inventario y retiro gradual, no como una reescritura instantánea; el material NIST disponible contempla dejar de permitir algoritmos vulnerables a más tardar en 2035, con prioridades anteriores según el riesgo. citeturn881556search7turn881556search10turn881556search13

## 5. Qué hacer con la tecnología cuántica

| Tecnología | Madurez útil para TAMV | Recomendación |
|---|---|---|
| PQC en hardware clásico | Estándares NIST publicados; migración e interoperabilidad siguen requiriendo pruebas | Sí: implementar por etapas en identidad, firmas y canales relevantes |
| QAOA / VQE / QML | Métodos reales de investigación, pero sin ventaja operativa general demostrada para ciberseguridad | Sandbox; no influye en detección ni autorización hasta superar benchmarks |
| QKD | Despliegues y demostraciones existen, pero es una solución de enlaces físicos específicos | No para el MVP. Evaluar solo para un enlace fijo con requisito de confidencialidad extrema y caso económico claro |
| QRNG | Fuente física de entropía opcional; no sustituye diseño de claves, KDF o gestión de secretos | No requerida: usar CSPRNG del sistema operativo; medir cualquier QRNG añadido |
| Sensores cuánticos | Tecnología de nicho para mediciones físicas especializadas | No asumir ventaja para ESP32, IMU, cámaras o telemetría ordinaria |
| ZK / credenciales verificables | Útiles para declaraciones concretas con divulgación mínima, pero requieren confianza del emisor, revocación y compatibilidad | Posponer la capa ZK general; definir primero una afirmación verificable concreta |

QAOA y VQE son heurísticas variacionales, no optimizadores universales. Los benchmarks deben compararse instancia por instancia contra métodos clásicos fuertes e incluir preprocesamiento, compilación, hardware, muestras, calidad, costo y latencia [Abb23]. Una evaluación de QML para detección de intrusiones que controló baselines clásicos y calibración encontró que los modelos clásicos lideraban en F1 en los cuatro conjuntos evaluados; los resultados favorables cuánticos fueron limitados a ciertos conjuntos y métricas y no se ejecutaron en hardware cuántico real [Gil26]. En estudios anteriores, QAOA con ruido en dispositivos pequeños tampoco demuestra ventaja frente a solvers clásicos [Ala19].

QKD tampoco es un reemplazo general de PQC. Una revisión de 11 casos reportados concluye que la mayoría añade poco frente a PQC o claves precompartidas; su caso más defendible es un enlace fijo que necesita confidencialidad de muy larga duración y puede usar OTP, con autenticación y fallbacks correctamente diseñados [Aqu25].

Si se autoriza investigación cuántica, separar el componente así:

- Crear un servicio `quantum-lab` opcional, apagado por defecto, sin permisos para firmar, autorizar o ejecutar acciones.
- Usar datos sintéticos o anonimizados y limitar el trabajo a un problema de optimización formulado como QUBO con restricciones explícitas.
- Comparar contra solver clásico exacto o heurística fuerte en las mismas instancias, con varias semillas y métricas de calidad, tiempo total, costo, estabilidad y hardware.
- Requerir ejecución en hardware real y replicación antes de hablar de ventaja; si no supera el baseline en la métrica que importa, mantenerlo como investigación.
- Usar un solo SDK por experimento. El QDK actual ofrece interoperabilidad con Q#, OpenQASM, Qiskit y Cirq, pero eso no significa que convenga instalar todas las plataformas en producción. Las QuantumKatas originales fueron archivadas el 21 de agosto de 2024; sirven para formación, no como suite de regresión que pruebe un modelo de amenazas de producción. TFQ 0.7.6 tiene restricciones de compatibilidad, incluida dependencia de TensorFlow 2.18.1 y Keras 2; si se usa, mantenerlo en un entorno experimental aislado. citeturn589490search0turn589490search2turn589490search3turn905908search0

## 6. Gobernanza, evidencia y cumplimiento

### CROWN y LATAMV

Mantener `DEFAULT = DENY`, pero implementarlo como reglas deterministas con identificadores estables, versión, alcance, vigencia, propietario y pruebas. La política debe producir `allow`, `deny` o `needs_review`, más un código de motivo y las evidencias consultadas. “Negociador jurisdiccional” debe quedar como selección de un perfil de reglas; no puede decidir automáticamente qué ley prevalece ni declarar cumplimiento jurídico sin una autoridad competente.

La tabla jurisdiccional del documento necesita actualizarse. En Estados Unidos, la Executive Order 14110 fue revocada por la EO 14148 el 20 de enero de 2025; no debe aparecer como marco vigente de un `US-pack`. En México, la nueva LFPDPPP se publicó en el DOF el 20 de marzo de 2025, por lo que la matriz debe usar el texto vigente y registrar su versión. El AI Act europeo tiene texto consolidado a 27 de julio de 2026 y fue modificado por el Reglamento 2026/1744; las fechas y obligaciones dependen de la clasificación y el contexto del sistema. Ninguna tabla universal puede inferir aplicabilidad solo por país. citeturn751771search14turn370964search0turn370964search12turn751771search0turn751771search1

Para cada perfil jurisdiccional, guardar fuente oficial, fecha de consulta, artículos aplicables, condiciones de aplicabilidad, responsable humano, evidencia requerida y fecha de revisión. La salida debe decir **“evidencia reunida para revisión”**, no “cumple automáticamente”. NIS2 también requiere evaluar si el tipo y tamaño de entidad están dentro de su ámbito antes de implementar un coordinador o reportar como obligación propia.

### BookPI y TPVA

Un hash o árbol de Merkle hace detectables ciertas alteraciones bajo supuestos, pero no vuelve el almacenamiento absolutamente inmutable ni prueba que el evento original fuera verdadero. Los logs deben separar datos personales de evidencia: mantener el mínimo de información, conservar datos sensibles fuera de un registro append-only y dejar en el registro una referencia verificable y una política de retención. El pipeline de evidencia debe registrar también los huecos: heartbeat ausente significa “desconocido/incompleto”, no “cumplido” [Nwe26]. Un evento de seguridad no queda protegido si se registra mucho después y un atacante puede alterar la cola antes de que llegue al log [Pac20b].

Para el MVP: base de datos transaccional, outbox con idempotencia, eventos con esquema/versionado, firma del release y anclaje periódico de raíces de Merkle en un almacén separado con retención protegida. La firma o el anclaje deben usar una clave distinta de la clave de administración de la aplicación. Mantener una evidencia externa de recuperación y prueba de restauración.

No desplegar Hyperledger Fabric solo para que el registro se llame “inmutable”. Fabric ofrece ordering Raft y, desde Fabric 3.0, un ordenamiento BFT basado en SmartBFT, no “PBFT” como nombre de implementación del sistema. BFT tiene sentido cuando varias organizaciones independientes necesitan tolerar nodos maliciosos y pueden operar nodos separados; para un solo operador, un servicio append-only, snapshots firmados y auditoría externa suelen ser más simples. citeturn721017search0turn721017search1

Las credenciales verificables tampoco producen un pasaporte regulatorio universal por sí solas: el verificador debe confiar en el emisor, comprobar esquema, vigencia y revocación, y aplicar la regla local. Las pruebas ZK reducen divulgación, pero no hacen verdadera una afirmación falsa ni resuelven la confianza del emisor [Maz24b, Fla24].

## 7. Defensa y seguridad ciberfísica

Reemplazar `counterattack` por una API de respuesta autorizada: `assess → plan → dry-run → approve → execute → verify → rollback`. Acciones autónomas iniciales: abrir incidente, reunir evidencia, elevar alerta, limitar una cuenta o aislar un activo únicamente dentro de un playbook aprobado y con reversión comprobable. Nada de explotación, propagación, “amplificador x100” o contraataque a infraestructura ajena.

Las acciones de impacto alto requieren aprobación humana real y, cuando proceda, dos personas independientes. Cada ejecución lleva `idempotency_key`, alcance, motivo, política y versión, vencimiento, resultado y enlace a la evidencia. Pruebas deben incluir modelo indisponible, proveedor malicioso, identidad revocada, evento repetido, cola perdida, política no disponible y rollback.

En AEGIS-KINETA, los valores globales del documento —85 °C, 5g, 10A y 60 s— no son umbrales universales. Derivarlos de límites del equipo, evaluación de riesgos y prueba de proceso. La parada segura debe estar en un controlador independiente del LLM y del SOAR; primero simular hardware-in-the-loop, después un entorno aislado y solo entonces una instalación autorizada. La literatura de resiliencia ciberfísica enfatiza preservar las funciones críticas y evitar que la contención de seguridad cause una falla física mayor [Seg23].

## 8. Correcciones a los scripts y endpoints entregados

Los scripts compartidos son ejemplos incompletos, no un despliegue repetible. En el Bash mostrado, `PORT_MAP` no está declarado pero se consulta bajo `set -u`; `LOG_FILE` puede apuntar a un directorio que no existe; se presupone un ejecutable `qiskit`, un archivo Compose, puertos y servicios que no están definidos en el fragmento. Clonar y actualizar `main` sin fijar commits hace que el despliegue no sea reproducible. El script diario supone credenciales, un peer Fabric, chaincode y endpoints no definidos. El mantenimiento hace upgrades sin versiones fijadas, lo que puede cambiar el entorno sin control.

Antes de automatizar: fijar imágenes por digest, dependencias por lockfile, commits exactos de repos externos, generar SBOM y procedencia firmada, declarar variables y secretos, crear health checks reales por servicio y probar despliegue desde una máquina limpia. No instalar Qiskit, Cirq, TFQ y QDK en cada despliegue normal; el trabajo experimental debe tener su propio pipeline.

Los endpoints deben reflejar esta separación. Los endpoints `/quantum/*` no pueden decidir por sí solos acciones SOAR. Para acciones, registrar primero un plan y sus políticas, emitir una aprobación de un solo uso y luego ejecutar con idempotencia. Para firma, exponer una interfaz de firma sobre un esquema versionado y una clave administrada, no aceptar una clave pública enviada por el cliente como prueba de identidad.

## 9. Hoja de ruta con puertas de aceptación

| Puerta | Entregable | Criterio de salida |
|---|---|---|
| 0. Congelar y medir | Repo/commit canónico, inventario de activos, amenazas, dependencias y responsables | Build limpio; pruebas de CI reproducibles; discrepancias de readiness resueltas con evidencia |
| 1. Núcleo seguro | Autenticación, roles, CROWN, API modular, gestor de secretos y logs mínimos | Pruebas negativas de permisos; fail-closed comprobado; ninguna decisión depende de guardianes simulados |
| 2. Evidencia | Outbox, BookPI/IGDS, evidencia TPVA, SBOM y releases firmados | Pruebas de omisión, replay, alteración, pérdida de cola, restauración y redacción de PII |
| 3. PQC piloto | Inventario criptográfico y pilotos ML-KEM/ML-DSA en uno o dos límites de confianza | Interoperabilidad con clientes reales, tamaño/latencia/CPU medidos, rechazo de downgrade y rollback ensayado |
| 4. SOAR defensivo | Un playbook reversible para un activo propio y un modo dry-run | Cero acciones no autorizadas en pruebas adversariales; aprobación, idempotencia y reversión demostradas |
| 5. AEGIS opcional | Piloto ciberfísico con proceso y sensores definidos | Cero violaciones de invariantes de seguridad en simulación y hardware-in-the-loop; revisión del responsable OT |
| 6. Quantum R&D opcional | Benchmark QAOA/QML de un caso de uso, separado del plano productivo | Baseline clásico fuerte, resultados reproducibles y beneficio medido; si no, permanecer apagado |

No declarar `PRODUCTION` hasta superar las puertas que correspondan y completar una auditoría externa. La evidencia debe incluir amenazas cubiertas, amenazas fuera de alcance, resultados de pruebas, defectos abiertos, responsables y rollback.

## Recomendación final

La primera versión funcional debe llamarse un sistema de **gobernanza, identidad, evidencia y defensa**, con criptografía preparada para migración post-cuántica. No debe presentarse como una computadora cuántica de ciberseguridad ni como una red con consenso real mientras esas capacidades sean simuladas o no estén desplegadas.

La arquitectura más sostenible es consolidar QIS con la identidad/firma que ya exista; CROWN con políticas ejecutables; BookPI con un registro de evidencia minimizado; TPVA con CI/CD y procedencia; ASAMS con inventario autorizado; SOAR con respuestas defensivas; y dejar Isabella Quantum Core como laboratorio independiente. Esto reduce duplicación y permite demostrar valor por módulos sin convertir cada concepto del documento en una dependencia operativa.

## 10. Integración de los adjuntos Quantum Bridge

Los 23 adjuntos no son 23 módulos independientes: contienen dos copias del código, nueve copias del archivo de dependencias, seis copias/versiones del diseño `QUANTUM_BRIDGE` y seis copias/versiones del ADR-0006. Se deben conservar cuatro fuentes únicas, con historial de versiones; no concatenar los programas v6 y v4 ni mantener múltiples `requirements-quantum` divergentes.

El ADR-0006 revisado aporta la evidencia más importante del propio paquete: sus funciones ML-KEM, ML-DSA y SLH-DSA se describen como stubs deterministas sin la matemática de los algoritmos, mientras que HMAC-SHA-256 + HKDF se describe como integridad clásica. Por tanto, esos stubs deben tratarse como `MOCK`, no como PQC implementada. La decisión de apagar mocks en producción es buena, pero el ADR confunde PQC con computación cuántica cuando exige QPU/HSM/TEE para toda función post-cuántica. PQC puede ejecutarse en software convencional; HSM, atestación y SLA son decisiones de custodia y operación, no requisitos para que ML-KEM o ML-DSA sean algoritmos reales. El modo de laboratorio debe bloquear mocks y circuitos experimentales, no una implementación PQC real validada por separado.

### Bloqueos antes de integrar el código

La revisión siguiente es estática sobre los fragmentos adjuntos. No se ejecutó Python, TypeScript, PostgreSQL ni una integración contra el repositorio de producción.

| Prioridad | Hallazgo en los fragmentos | Efecto | Corrección obligatoria |
|---|---|---|---|
| P0 | El bridge v6 toma `scopes`, `tenantId` y `dataClassification` del JSON; además concede `quantum:execute` por defecto y permite `*` | El proceso puede autoconcederse autoridad si recibe entrada no confiable directamente | Autenticar en el gateway y derivar principal, tenant, scopes y clasificación de claims verificados. El worker solo recibe una tarea interna ya autorizada; no acepta scopes como autoridad |
| P0 | El pool se crea, pero el fragmento no llama a `quantumService.initialize()` | Sin workers, los trabajos se quedan en cola; el timeout tampoco empieza hasta que un worker recibe el trabajo | Iniciar el pool durante el arranque, esperar una señal de worker listo y fallar el health check si no hay workers; probar shutdown y reinicio |
| P0 | El worker hereda `...process.env` del servidor | Puede recibir credenciales de base de datos, proveedor o claves que no necesita | Pasar una lista permitida mínima de variables al proceso Python; el worker no debe recibir secretos HSM, tokens de usuario ni credenciales de nube |
| P0 | `MemoryIdempotencyStore` es local y se consulta antes de autorizar; la clave es solo tenant + requestId | No sobrevive reinicios, permite carreras entre réplicas y puede devolver un resultado anterior a otro principal o a un payload distinto | Autorizar primero; persistir atómicamente la clave de idempotencia, principal y hash de solicitud; rechazar reutilización del mismo ID con contenido distinto |
| P0 | Los fragmentos v6 y v4 están pegados en un mismo archivo. El v4 consulta `REPOS`, aunque declara `REPOSITORIES`, y lee stdin hasta EOF en vez de procesar JSONL persistente | El v4 falla por nombre no definido y no es compatible con el pool stdio descrito | Mantener un solo entrypoint v6; mover v4 a archivo histórico separado o retirarlo |
| P0 | El timeout mata al proceso y marca el worker disponible antes de confirmar su salida | Se puede despachar otra tarea al mismo proceso mientras está muriendo | Usar estados `ready/busy/terminating/dead`; no reutilizar ni reemplazar el worker hasta confirmar `exit` y completar su ciclo de vida |
| P1 | El fallback trigonométrico produce un número, pero no resuelve el mismo problema que el circuito; en v4 también fabrica una lista llamada `probabilities` | El usuario podría interpretar un estimador arbitrario como resultado equivalente | Devolver `degraded` sin resultado comparable, salvo que exista un solver clásico real para la misma tarea y esté etiquetado y validado por separado |
| P1 | `task` admite `qnn_bootstrap` y `kernel_score`, y `ansatz` se registra, pero el runtime ejecuta el mismo circuito RY/RZ/CNOT para todas las tareas | No implementa QAOA, VQE, QNN ni un kernel de clasificación | Renombrar la capacidad actual como demo de circuito PennyLane, o implementar y probar cada algoritmo antes de exponer su nombre |
| P1 | `bookpi_quantum_block.signature` es nullable; la función de persistencia no firma ni asigna `signer_key_id`; el hash usa un `previousHash` predeterminado y no coordina una cabeza de cadena | El código no demuestra la cadena firmada que describen los documentos | Persistir por outbox transaccional, reservar secuencia/cabeza de cadena, firmar con un servicio de claves y verificar la cadena; si falta firma, no rotular el evento como firmado |
| P1 | El manifiesto HMAC es opcional y la verificación puede reutilizar `ISABELLA_AUTH_SECRET`; el ADR además menciona un `ISABELLA_PQC_SEED` público como fallback | HMAC no es una firma pública; reutilizar secretos cruza dominios y un seed público no genera claves secretas | Hacer obligatorio el manifiesto cuando la política lo exija; separar claves por propósito con rotación. Eliminar cualquier fallback de semilla pública y mantener todos los stubs fuera de producción |
| P1 | El endpoint solo hace un cast de `req.auth`; no muestra middleware de autenticación, validación de origen, límite de tasa ni autorización real | Un tipo TypeScript no valida la identidad ni el token en tiempo de ejecución | Montar middleware de autenticación y autorización verificados; tratar la ruta como inaccesible si falta principal; probar 401/403/429 |
| P1 | No se valida que `request.wires` coincida con `circuit.wires`; shots cero/negativos pueden convertirse silenciosamente en modo analítico en Python | Solicitudes ambiguas pueden ejecutarse con una semántica distinta de la pedida | Rechazar discrepancias y valores inválidos; exigir `shots > 0` en modo muestreado y `shots = null` en analítico; validar CNOT sobre wires distintos |
| P1 | El límite de 32 wires no refleja el costo exponencial de un simulador de estado | Un estado complejo de 32 qubits requiere al menos 64 GiB para el vector bruto; con 24 qubits son 256 MiB, antes de overhead y concurrencia | Limitar por memoria, shots, profundidad, medida y concurrencia; establecer presupuestos por tenant y probar el peor caso. Los límites del documento son placeholders, no SLOs de capacidad. citeturn178626calculator0turn178626calculator1 |
| P1 | No hay `pennylane-qiskit` en el requirements adjunto y Catalyst no se usa en el código | La opción `qiskit.aer` quedará no disponible; Catalyst añade superficie y dependencias sin aportar una función usada | Separar extras: simulador base y plugin Qiskit opcional; quitar Catalyst hasta que exista y se pruebe una ruta QJIT |
| P2 | Los proveedores v6 son `default.qubit`, `lightning.qubit` y `qiskit.aer` | Son simuladores; no hay proveedor de hardware físico en ese registro | Etiquetar siempre como simulación. Añadir un proveedor remoto solo con credenciales, backend físico identificado, job ID y pruebas del proveedor |

El `QuantumWorkerPool` es una buena frontera de diseño, pero todavía no equivale a un worker de producción: la ruta no muestra que el servicio arranque el pool; el child recibe todo el entorno del padre; no hay estado de readiness, sandbox de sistema operativo, validación del JSON de respuesta ni pruebas de caída, timeout, respuesta grande y reinicio. El `quantumRepository` tampoco implementa por sí mismo idempotencia durable ni una firma BookPI.

### Decisión de proveedor y dependencias

PennyLane documenta `default.qubit` y `lightning.qubit` como simuladores; el plugin Qiskit ofrece `qiskit.aer` como simulador y `qiskit.remote` para un backend remoto, cuya ejecución real requiere un backend y credenciales configurados. El registro v6 solo incluye los tres primeros nombres, así que el código adjunto ejecuta simulación, no hardware cuántico. citeturn300767search3turn300767search5turn451539search0

La documentación actual del plugin PennyLane-Qiskit exige Python 3.12 o superior y especifica compatibilidades de Qiskit, Aer y PennyLane. El paquete de dependencias debe fijarse en un lockfile probado con una versión concreta de Python; los rangos `>=...,<...` y las nueve copias repetidas no son una base reproducible de despliegue. citeturn451539search4

La división mínima de artefactos debe quedar así:

- `quantum-lab`: PennyLane y, solo si hace falta, el plugin Qiskit; apagado por defecto fuera de desarrollo/staging, sin autoridad para firmar, autorizar ni ejecutar acciones de seguridad.
- `pqc-provider`: implementación real de ML-KEM/ML-DSA mediante biblioteca mantenida y probada en software clásico; independiente de `quantum-lab` y del acceso a un QPU. Los mocks actuales deben responder `MOCK` y ser rechazados en builds de producción.
- `identity-and-policy`: autenticación verificada, CROWN/ARGUS, scopes desde claims confiables y aprobación humana.
- `audit`: persistencia transaccional, evidencia minimizada y firma real con clave administrada; HMAC se rotula como MAC interno, no firma pública.

No mezclar un fallback clásico con una ejecución cuántica en la misma etiqueta. El resultado debe distinguir `SIMULATOR_COMPLETED`, `HARDWARE_COMPLETED`, `DEGRADED_NO_COMPARABLE_RESULT`, `REJECTED` y `FAILED`. En el código entregado solo son demostrables las rutas de simulador y fallback; no hay ruta de hardware ni de firma PQC real.

### Flujo integrado de referencia

```text
Cliente
  → autenticación verificada y principal confiable
  → CROWN/ARGUS autoriza política y presupuesto
  → gateway crea solicitud interna con ID e input hash
  → cola acotada entrega a worker aislado sin secretos del servidor
  → PennyLane ejecuta circuito permitido en simulador
  → gateway valida resultado y etiqueta de ejecución
  → outbox persiste evento; servicio de firma firma el registro
  → BookPI conserva evidencia y estado de idempotencia
  → cliente recibe resultado, estado y trace ID

Servicio PQC real ── independiente del quantum-lab y sin requerir QPU
```

### Puertas de aceptación del puente

1. Existe un solo entrypoint y un solo lockfile; el worker procesa múltiples líneas JSONL en la misma vida de proceso y se reinicia sin perder respuestas.
2. El servicio arranca y confirma workers listos antes de aceptar tráfico; los tests prueban ausencia de worker, cola llena, timeout, `SIGKILL`, proceso que muere y respuesta demasiado grande.
3. Ninguna autorización, clasificación, tenant o scope puede ser elegido por el cuerpo de una solicitud. Los tests de abuso prueban `scopes: ["*"]`, tenant ajeno, usuario revocado y request ID reutilizado con otro payload.
4. El child recibe solo variables permitidas, corre sin privilegios, con filesystem limitado, recursos acotados y sin salida de red si usa simuladores locales.
5. La prueba de circuitos valida semántica conocida —por ejemplo, Hadamard y CNOT en una y dos qubits—; no basta con comprobar que se obtuvo JSON.
6. El simulador siempre aparece como simulador; no hay afirmación de QPU, PQC, HSM, TEE o quorum si el adaptador correspondiente no pasó pruebas reales.
7. Auditoría prueba concurrencia, duplicados, reinicio, pérdida de conexión, transacción incompleta y restauración; una ejecución no se confirma al cliente si el evento requerido no quedó persistido.
8. ML-KEM/ML-DSA usan implementación real con pruebas de vectores conocidos, gestión/rotación de claves y pruebas de interoperabilidad. No se usa `ISABELLA_PQC_SEED` público, hash determinista simulado ni HMAC de autenticación como sustituto.
9. La suite de CI comprueba que `QUANTUM_LAB_ENABLED` permanece apagado en el despliegue normal y que `MOCK` no puede etiquetarse como `REAL_SOFTWARE_PQC` o `PRODUCTION`.

## 11. Estado final alcanzable con los adjuntos

Los documentos nuevos elevan la propuesta: aportan una frontera Node–Python, JSONL, validación declarativa, límites, worker pool, idempotencia y etiquetas de madurez. Esos son buenos patrones. Sin embargo, los adjuntos también declaran que el PQC actual es determinista y simulado, y el código presenta bloqueos P0 que no se resuelven con unir archivos.

El resultado alcanzable hoy, usando solo lo entregado, es una **especificación de un laboratorio de simulación con puertas de seguridad**, no una plataforma cuántica de hardware ni una capa PQC de producción. Para llamarlo operativo hay que implementar y ejecutar los arreglos anteriores en un repositorio fijado a commit, correr los tests y revisar el despliegue. Esta revisión no afirma que el código se haya ejecutado ni que los tests hayan pasado.




