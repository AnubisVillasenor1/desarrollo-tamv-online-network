# TAMV Online Network — Matriz maestra de cobertura y evidencia

**Fecha de corte:** 2026-12-18  
**Estado:** línea base de auditoría; no es certificación de producción.  
**Registro canónico:** `config/coverage/tamv-capability-coverage.v1.json`  
**Validador:** `scripts/validate-capability-coverage.mjs`  
**Pruebas:** `tests/capability-coverage.test.mjs`

## 1. Regla de evidencia

La existencia de una página, un tipo, una interfaz o un archivo no prueba que la función opere de extremo a extremo. Cada capacidad se mantiene como `needs_verification` hasta que el responsable adjunte evidencia suficiente para la etapa correspondiente.

Estados de madurez:

1. **specified** — requisito/contrato versionado.
2. **implemented** — código identificable y punto de entrada.
3. **tested** — pruebas ejecutadas en un commit identificable; deben adjuntarse evidencias de prueba.
4. **integrated** — flujo extremo a extremo verificado, incluyendo rechazos y fallos.
5. **production** — ejecución comprobada en el entorno objetivo con configuración, observabilidad, persistencia y runbook.
6. **needs_verification** — estado deliberado cuando la evidencia disponible no permite afirmar ninguno de los niveles anteriores.

No convertir `needs_verification` en porcentaje de avance. Los cambios de estado requieren evidencia asociada en el registro; el validador impide declarar `tested` sin `testEvidence` y `production` sin `productionEvidence`.

## 2. Hallazgos confirmados al iniciar esta entrega

- El Atlas de Infraestructura declara que su mapa heptafederado es una taxonomía de producto y no prueba servicios independientes, consenso ni disponibilidad de todas las interfaces. Esta honestidad debe conservarse.
- Hay rutas de consentimiento de cuenta y prueba de consentimiento en el repositorio. Su presencia no demuestra comprensión humana, consentimiento contextual ni enforcement en todos los efectos sensibles.
- Existen superficies de sesión de agente y una carpeta de runtime gobernado. Hace falta probar el ciclo integral de alcance, vencimiento, revocación persistente y aplicación en el punto de ejecución.
- La matriz registra 12 capacidades de alto valor con estado inicial `needs_verification`. No se les asigna una madurez mayor por inferencia.
- La ejecución de CI `50354930756` falló en `pnpm isabella:corpus:check`, porque el corpus reproducible estaba desactualizado. El pipeline detuvo los controles posteriores, por lo que TypeScript y build no quedaron validados en esa ejecución.
- La sincronización de investigación con Undermind sigue dependiendo de un endpoint y credenciales configurados; una tarea omitida por ausencia de secretos no constituye sincronización exitosa ni despliegue del corpus en el runtime.

## 2A. Código operativo añadido en esta rama

### Consentimiento legible
- `lib/governance/consent-simulator.ts`: valida un contrato cerrado de datos, finalidad, destinatarios, permisos, retención, revocación, impacto, reversibilidad y supervisión humana.
- `POST /api/governance/consent/preview`: endpoint same-origin con lectura JSON limitada; genera la vista previa sin persistir el payload ni autorizar efectos.
- `/consentimiento-legible`: interfaz que presenta la explicación y los bloqueos al usuario.
- `tests/consent-simulator.test.mjs`: pruebas de digest determinista, destinatarios/retención no especificados, alto impacto, irreversibilidad y campos desconocidos.
- **Límite:** el digest SHA-256 no es firma, prueba de identidad ni prueba de consentimiento voluntario. El endpoint es una previsualización; el ejecutor debe validar la autorización final.

### Protección infantil en el punto de efecto
- `lib/governance/child-safety.ts`: política determinista para mensajes directos, ubicación precisa/aproximada, reuniones presenciales y denuncia.
- `lib/governance/agent-runtime/intent-router.ts`: rutas explícitas para acciones comunitarias sensibles.
- `lib/governance/agent-runtime/governed-tool-runner.ts`: deniega si falta el contexto de seguridad, si no corresponde a la acción, o si la política bloquea; convierte escalamiento en requisito de aprobación antes del efecto.
- `tests/child-safety.test.mjs` y ampliaciones de `tests/agent-governance-runtime.test.mjs`: pruebas negativas y de frontera de efecto.
- **Límite:** el contexto de edad debe originarse en un adaptador servidor confiable. No se debe aceptar una afirmación enviada por el cliente como verificación de edad. El runtime es in-memory; persistencia de revocación/aprobaciones y enforcement transversal en todos los sistemas requieren integración adicional.

## 3. Matriz de cobertura

La matriz ejecutable es `config/coverage/tamv-capability-coverage.v1.json`. Cubre:

| ID | Capacidad | Prioridad | Evidencia existente que debe inspeccionarse | Prueba de cierre |
|---|---|---|---|---|
| GOV-CONSENT-001 | Consentimiento informado legible | P0 | APIs de consentimiento y prueba | Consecuencias explicadas; recibo versionado; denegación por falta de consentimiento vigente |
| GOV-DELEGATION-001 | Delegación acotada de agentes | P0 | Sesiones y runtime de agentes | Alcance, vencimiento, revocación, idempotencia y aprobación humana probados |
| INFRA-TRANSPARENCY-001 | Atlas de dependencias | P0 | Documento y página del Atlas | Dependencias críticas observadas; portabilidad y recuperación ensayadas |
| SAFETY-CHILD-001 | Protección infantil transversal | P0 | Foro y moderación | Geolocalización sensible, contacto, denuncia y escalamiento probados |
| SUST-METRICS-001 | Libro de eficiencia e impacto | P1 | Runtime/telemetría de Isabella | Medición separada de estimación, unidades, procedencia e incertidumbre |
| IDENTITY-VC-001 | Credenciales verificables privadas | P1 | OAuth/identidad y APIs | Emisión, verificación, caducidad y revocación conformes a un formato documentado |
| IP-PROVENANCE-001 | Derechos y procedencia de activos | P1 | Estado de licencias y referencias | Licencia, procedencia, versión y conflictos trazables |
| FED-INTEROP-001 | Contrato de eventos federados | P1 | Registro de federaciones | Esquemas versionados, adaptadores y recuperación probados |
| EVIDENCE-CLAIMS-001 | Libro de afirmaciones y evidencia | P1 | Validador de claims y tests | Afirmaciones enlazadas con fuente, commit, artefacto y contradicciones |
| ACCESS-A11Y-001 | Accesibilidad y bajo ancho de banda | P1 | Páginas y componentes | Teclado, foco, auditoría automática y revisión manual |
| TERRITORY-PRIVACY-001 | Gemelo territorial con procedencia | P1 | Rutas territoriales y Atlas | Etiquetado real/simulado, origen de datos y privacidad espacial |
| COMM-GOV-001 | Gobernanza comunitaria apelable | P2 | Carta de gobernanza comunitaria | Quórum, conflictos de interés, apelación y resultados auditables |

Esta tabla es un resumen humano; el JSON es el registro estructurado que deben consumir validadores y futuros reportes.

## 4. Secuencia de implementación

### Ola 0 — recuperar reproducibilidad
1. Ejecutar `pnpm isabella:corpus` en un entorno limpio con la rama exacta.
2. Inspeccionar el diff de `data/isabella/corpus.json` y confirmar que solo contiene cambios deterministas esperados.
3. Confirmar que no se introducen datos sensibles ni material no autorizado en el corpus.
4. Commit de los artefactos generados y reejecución completa del CI.
5. No iniciar un release mientras el corpus, TypeScript, pruebas y build no terminen satisfactoriamente.

### Ola 1 — autorización en el punto de ejecución
1. Inspeccionar los contratos de runtime y los puntos donde se producen efectos.
2. Evitar duplicar un motor de políticas existente: ampliar el contrato común si satisface las invariantes.
3. Persistir concesiones y revocaciones; la revocación debe ser comprobada por el ejecutor, no solo por la UI.
4. Añadir pruebas negativas, de concurrencia, de repetición e integración con base de datos.
5. Mostrar consentimiento legible antes de ejecutar, sin tratar la interfaz como control de seguridad.

### Ola 2 — infraestructura y protección
1. Inventariar proveedores, regiones cuando estén disponibles, datos tratados, credenciales y dependencias críticas.
2. Diferenciar datos declarados de observaciones obtenidas automáticamente.
3. Ensayar restauración y exportación; registrar RTO/RPO medidos o declarar que aún se desconocen.
4. Añadir políticas de protección infantil a las rutas pertinentes y probar bypasses entre UI y API.

### Ola 3 — métricas y procedencia
1. Medir únicamente valores que el runtime pueda observar; etiquetar el resto como estimaciones.
2. Crear el registro de licencias y procedencia por activo.
3. Establecer contratos de eventos federados con pruebas de compatibilidad.
4. Probar credenciales verificables con datos de prueba y revisión de privacidad antes de cualquier despliegue real.

## 5. Definición de terminado por capacidad

Una capacidad no se cierra por añadir un archivo. Requiere:

- contrato y responsable identificados;
- implementación y puntos de aplicación localizados;
- prueba positiva y al menos una prueba negativa pertinente;
- integración con la persistencia y la política común cuando aplique;
- observabilidad, errores y recuperación documentados;
- evidencia asociada al commit y al entorno;
- controles de privacidad y seguridad revisados;
- documentación que distinga limitaciones conocidas de capacidades verificadas.

## 6. Comandos de validación

```bash
node scripts/validate-capability-coverage.mjs
node --test tests/capability-coverage.test.mjs
pnpm isabella:corpus:check
pnpm typecheck
pnpm test
pnpm build
```

Los comandos de TypeScript, pruebas y build deben ejecutarse después de recuperar la reproducibilidad del corpus; no deben presentarse como aprobados hasta ver sus resultados reales en CI.

## 7. Límites y próximos datos requeridos

Este registro no afirma que las 12 capacidades estén terminadas. Marca explícitamente la falta de evidencia y proporciona criterios verificables para cerrarlas. La próxima iteración debe adjuntar referencias de CI, rutas exactas, migraciones, pruebas de integración y resultados del entorno productivo por capacidad.

No se debe exponer en esta matriz ningún secreto, valor de token, dato personal, credencial privada ni URL con credenciales. Los enlaces a sistemas de terceros deben registrarse sin información sensible.
