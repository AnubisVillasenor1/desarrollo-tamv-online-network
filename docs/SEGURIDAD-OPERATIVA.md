# TAMV | Controles de seguridad operativa y trazabilidad

Este documento es un **procedimiento de implantación**, no un certificado de controles vigentes.

## Inventario y límites

Para cada servicio registrar: nombre, propietario, URL, entorno, proveedor, región real, clasificación de datos, mecanismo de autenticación, permisos, retención nominal y ubicación de copias. No publicar inventarios internos con secretos, tokens o rutas sensibles.

## Controles prioritarios

| Control | Evidencia de verificación | Estado inicial |
|---|---|---|
| MFA en GitHub, Vercel y proveedores | capturas privadas de configuración | Pendiente de comprobar |
| Private vulnerability reporting | botón Report a vulnerability visible | Pendiente de activar/verificar |
| Secret scanning y push protection | ajustes y prueba inocua con patrón de prueba oficial | Pendiente de activar/verificar |
| Dependabot | PR o registro de ejecución de Dependabot | Configurado por el archivo, pendiente de ejecutar |
| Protecciones de rama | reglas y PR sometido a revisión | Pendiente de configurar |
| HTTPS y cabeceras | resultado de consulta HTTPS de producción | Pendiente de comprobar |
| Tokens mínimos | inventario de scopes y vencimientos | Pendiente de comprobar |
| Registros de auditoría | accesibilidad y retención documentada | Pendiente de comprobar |
| Copias de seguridad y restauración | ensayo controlado de restauración | Pendiente de comprobar |
| Eliminación de datos | prueba documentada, incluyendo backups | Pendiente de definir |

## Gestión de incidentes

1. Abrir registro privado con ID, fecha, sistemas afectados, responsable y evidencia mínima.
2. Contener el acceso o token comprometido mediante revocación, sin ejecutar borrados masivos.
3. Preservar evidencia de forma segura respetando datos personales.
4. Determinar alcance e impacto; priorizar la corrección.
5. Validar en entorno de pruebas, desplegar controladamente y supervisar.
6. Documentar medidas correctivas y notificación a afectados cuando sea legalmente aplicable.

**No almacenar contraseñas, claves privadas ni datos de pago en el registro de incidente.**

## Autorizaciones de soporte

Exigir: ticket, recurso concreto, finalidad, consentimiento del titular cuando corresponda, mínimo privilegio, duración limitada, revocación posterior y constancia de acciones. Para incidentes críticos, documentar la base y autorización específica antes de cualquier acceso de emergencia.

## Controles para Isabella AI y servicios federados

- Separar identidad humana, identidad de servicio y autorización por herramienta.
- No interpretar propuestas del agente como permiso para ejecutar operaciones sensibles.
- Aplicar autorizaciones lado servidor a cada llamada, no solo filtros en interfaz o prompts.
- Trazar consentimientos, identidad del ejecutor, acción solicitada, decisión y resultado sin registrar prompts o secretos innecesarios.
- En nodos federados, definir fronteras de confianza, claves, caducidad, revocación y protección contra repetición.
- Probar expresamente aislamiento entre usuarios, nodos y entornos.

## Proveedores y pagos

No afirmar alojamiento exclusivo en Azure ni uso efectivo de Stripe sin contratos, configuración y pruebas. Si se implementa un checkout externo, revisar integración, webhooks firmados, idempotencia, control de acceso y retención, evitando almacenar información sensible de tarjetas.
