# Acceso público, membresías y sostenibilidad de la Enciclopedia TAMV

**Estado:** especificación de producto y gobernanza; no equivale a implementación completa de control de acceso premium.
**Fecha de corte:** 2026-12-01.

## 1. Propósito

La enciclopedia debe conservar una base pública útil y verificable, y permitir que las contribuciones voluntarias sostengan la curaduría, el mantenimiento, la accesibilidad y la preservación a largo plazo. La monetización no debe convertir una afirmación en verificada ni bloquear la metodología, la corrección de errores o la información necesaria para evaluar la confiabilidad del proyecto.

La literatura sobre sostenibilidad de la comunicación académica abierta propone pasar de proyectos temporales a infraestructuras comunitarias sostenibles (Mounier & Chan, 2019). Los principios FAIR recomiendan que los datos y metadatos sean encontrables, accesibles, interoperables y reutilizables, sin exigir que todos los recursos sean abiertos en cualquier circunstancia (Wilkinson et al., 2016). La gobernanza de recursos compartidos requiere reglas e instituciones explícitas; su aplicación a una enciclopedia digital es una analogía de diseño y no una validación directa (Egbert et al., 2023).

## 2. Modelo de acceso

| Nivel | Contenido / beneficio | Estado |
|---|---|---|
| Free / público | Índice, capítulos introductorios, metodología, fuentes, bibliografía, registro de afirmaciones, límites y brechas | El corpus editorial reside en un repositorio público; la nueva página enlaza capítulos existentes |
| Premium individual | Curso práctico de cinco módulos, progreso formativo y ruta para postular a colaboraciones | La membresía y el curso existen en código; verificar configuración y despliegue antes de afirmar operación productiva |
| Empresarial | Asientos, roles, invitaciones, espacios compartidos, informes y controles administrativos | Pendiente; el checkout empresarial debe seguir cerrado hasta implementar y probar autorización por organización |

La cuota individual definida en código es MXN $229/mes. La cuota empresarial definida en código es MXN $699/mes, pero no debe presentarse como contratación funcional mientras la disponibilidad del checkout y las capacidades multiusuario sigan cerradas. La disponibilidad real depende de las puertas de liberación, las claves de Stripe, el webhook firmado, las políticas aprobadas y la validación de despliegue.

## 3. Restricción arquitectónica esencial

Los capítulos actuales se versionan en la carpeta docs/encyclopedia dentro de un repositorio público. Por tanto, los enlaces directos no pueden actuar como contenido premium: ocultar un enlace en la interfaz no protege el archivo.

Para acceso premium real se requiere:
1. Inventariar y clasificar contenido por licencia, sensibilidad y nivel de acceso.
2. Mantener la base pública en Git, pero trasladar material premium a almacenamiento privado o una base de datos protegida.
3. Comprobar sesión y entitlement en el servidor para cada solicitud; denegar por defecto si no puede verificarse identidad, suscripción o permiso.
4. Usar el estado de suscripción confirmado por webhook firmado; nunca activar acceso desde una redirección del navegador.
5. Separar usuarios individuales de organizaciones; los recursos empresariales deben comprobar organización, asiento, rol, estado y revocación.
6. Registrar auditoría de acceso con minimización de datos personales, retención definida y controles de acceso.
7. Probar acceso anónimo, suscripción activa, impago, cancelación, expiración, suspensión, manipulación de identificadores y acceso cruzado entre organizaciones.
8. No incluir secretos o material confidencial en bundles de cliente, rutas estáticas, repositorios públicos o metadatos de búsqueda.

## 4. Estándar de calidad académica

Cada entrada sustantiva debe conservar referencia bibliográfica validable; tipo de fuente; fecha de consulta y versión; afirmación concreta respaldada y límites de inferencia; estado de verificación; relación con TAMV; e historial de cambios y correcciones.

No atribuir a investigadores externos la validación de TAMV. Una cita demuestra que una idea fue publicada, no que una implementación propia sea correcta, segura, efectiva o conforme a un estándar. Las afirmaciones técnicas de TAMV requieren pruebas reproducibles vinculadas al commit, entorno y fecha.

## 5. Bibliografía de fundamento

- Egbert, H., Sedlarski, T., & Todorov, A. (2023). *Foundations of contemporary economics: Elinor Ostrom and common-pool resources*. Economic Thought. https://doi.org/10.56497/etj2368505. Contexto: gobernanza institucional de recursos compartidos; aplicación a una enciclopedia digital es analogía de diseño.
- Mounier, P., & Chan, L. (2019). *Connecting the Knowledge Commons — From Projects to Sustainable Infrastructure*. En *The 22nd International Conference on Electronic Publishing – Revised Selected Papers*. OAPEN. https://www.doabooks.org/doab?func=search&query=rid:34052. Contexto: sostenibilidad de infraestructuras de conocimiento abierto.
- Wilkinson, M. D., et al. (2016). The FAIR Guiding Principles for scientific data management and stewardship. *Scientific Data, 3*, 160018. https://doi.org/10.1038/sdata.2016.18. Contexto: encontrabilidad, accesibilidad, interoperabilidad y reutilización de datos y metadatos.

Antes de publicación académica formal, cotejar metadatos finales con editoriales/registradores y comprobar licencias de redistribución del texto completo.

## 6. Puertas de aceptación

- [ ] La página pública distingue acceso abierto, prestaciones premium existentes y prestaciones empresariales pendientes.
- [ ] No se afirma que capítulos públicos estén bloqueados por pago.
- [ ] No se abre checkout live sin aprobaciones legales, fiscales, privacidad, reembolsos, Stripe y despliegue verificadas.
- [ ] No se activa acceso por query string, redirección o estado enviado por el cliente.
- [ ] Las pruebas cubren estados de suscripción y límites entre organizaciones.
- [ ] Bibliografía y afirmaciones conservan procedencia, estado y límites de inferencia.
- [ ] Se documentan SHA, resultados de pruebas y URL de despliegue tras ejecutar CI.

## 7. Puerta técnica de contenido privado — actualización 2026-12-04

Se incorporó una ruta de biblioteca privada separada de los capítulos públicos. El acceso al catálogo y a cada cuerpo de capítulo exige sesión Better Auth y una suscripción individual con estado `active` o `trialing` y fecha `currentPeriodEnd` futura. El plan empresarial no concede acceso implícito: necesita una política organizacional y de asientos que todavía no existe. Las respuestas se marcan `private, no-store`; la API no entrega contenido a solicitudes anónimas o sin entitlement.

El esquema y la migración `0017_encyclopedia_private_content.sql` crean un repositorio de contenido Markdown privado en PostgreSQL con estado editorial (`draft`, `published`, `withdrawn`), nivel de acceso, versión, licencia y procedencia. El contenido solo se sirve si está publicado y marcado para membresía individual.

**Limitaciones actuales:** no se ha insertado contenido premium; la migración no está confirmada como aplicada; no existe todavía un panel editorial de publicación/retiro; el acceso empresarial está denegado por diseño; y las pruebas de contrato no sustituyen pruebas de integración con base de datos, webhook real ni despliegue. Los 25 capítulos canónicos siguen siendo públicos y no deben rotularse como premium mientras continúen en Git público.


## 8. Flujo editorial restringido

Se añadió el espacio `/portal/enciclopedia`, visible solo para los roles `admin` y `editor`, y una API editorial que exige sesión, rol permitido y origen same-origin para escrituras. La API valida slug, título, resumen, Markdown, URL HTTPS, licencia y estado editorial; exige confirmación explícita de derechos para publicar, guarda quién y cuándo la confirmó, rechaza la licencia provisional, incrementa la versión al actualizar y permite retirar el contenido. No existe una API de administración de contenido empresarial; el único nivel publicable en esta versión es `individual`.

**Pendiente de prueba:** migración 0017 aplicada, escritura y lectura con DB real, revisión de roles, prueba de CSRF/origen, prueba de licencia provisional, actualización concurrente, retirada y comprobación de que una membresía vencida pierde acceso.
## 9. Costes y métricas de sostenibilidad

Sin costes medidos no hay sostenibilidad demostrable. El reporte mínimo debe separar:

| Categoría | Qué se mide | Qué no se debe inferir |
|---|---|---|
| Infraestructura | Hosting, base de datos, almacenamiento, ancho de banda | Que un plan gratuito sea sostenible a escala |
| Servicios | Analítica, correo, CI, monitoreo, proveedores de IA | Que el coste actual se mantenga con el crecimiento |
| Curaduría | Horas de revisión, edición, traducción y corrección | Que el trabajo voluntario sea indefinido |
| Moderación | Casos, tiempo de respuesta, escalamiento | Que la comunidad se autoregule sin coste |
| Legal | Licencias, revisión de derechos, privacidad, fiscales | Que una plantilla cubra todas las jurisdicciones |
| Preservación | Copias, verificación, migración de formatos | Que el repositorio externo preserve para siempre |

Métricas útiles: coste mensual por servicio, coste por capítulo curado, tiempo medio de corrección, porcentaje de fuentes con licencia, porcentaje de afirmaciones con evidencia y número de accesos por nivel. Cada métrica necesita denominador, ventana y método. Las visitas no miden impacto sin un diseño de evaluación.

## 10. Riesgos de sostenibilidad

- **Dependencia de una sola persona:** concentración de conocimiento y credenciales; mitigación con documentación y roles.
- **Costes ocultos de IA:** inferencia, almacenamiento y revisión pueden crecer sin control; mitigación con presupuestos y límites.
- **Contenido premium que promete más de lo que existe:** riesgo reputacional y legal; mitigación con estados explícitos.
- **Voluntariado sin continuidad:** curaduría intermitente; mitigación con procesos mínimos y respaldo.
- **Preservación nominal:** un enlace no es un archivo; mitigación con copias y verificación.
- **Métricas vanity:** visitas o seguidores presentados como impacto; mitigación con metodología y límites.
- **Monetización que erosiona la apertura:** ocultar metodología o límites; mitigación con una base pública irrevocable.

## 11. Criterios de cierre del capítulo

- [ ] Los niveles de acceso se corresponden con capacidades realmente implementadas.
- [ ] El contenido público no se presenta como bloqueado por pago.
- [ ] El checkout permanece cerrado hasta cumplir las puertas legales y técnicas.
- [ ] Los costes se miden por servicio y por periodo.
- [ ] Las métricas tienen denominador y método.
- [ ] La sostenibilidad se reporta como estado, no como promesa.
- [ ] La preservación se respalda con copias verificadas, no con enlaces.
- [ ] La base pública de metodología y límites no se condiciona a membresía.
