# TryGateway para servidores de desarrollo

TryGateway se usa aquí como servicio remoto de acceso a servidores mediante SSH y MCP. No proporciona inferencia de modelos ni sustituye Vercel AI Gateway. La configuración de MCP del repositorio apunta a `https://trygateway.sh/mcp` y no incluye credenciales.

## Conexión inicial

1. Crea o selecciona en TryGateway un servidor autorizado para este proyecto. Usa una cuenta y un host sobre los que tengas autorización.
2. Registra la conexión y sus credenciales en el panel o almacén seguro de TryGateway. Nunca las copies a archivos del repositorio, issues, logs o prompts.
3. En Claude Code o Cursor, revisa la configuración MCP del proyecto y autoriza el servidor `trygateway` solo si esperas usarlo. La configuración ya está declarada en `.mcp.json` y `.cursor/mcp.json`; no requiere añadir una clave a `.env`.
4. Completa el flujo de autenticación oficial de TryGateway en el cliente y revisa las herramientas y permisos que este solicite antes de aprobarlos.
5. Empieza por una operación de inspección de bajo impacto. Antes de ejecutar cambios remotos, confirma el host, el directorio, el alcance de la operación y la existencia de respaldo o mecanismo de reversión.

Como alternativa para registrar el endpoint directamente en Claude Code:

```sh
claude mcp add --transport http trygateway https://trygateway.sh/mcp
```

La configuración MCP solo registra un endpoint. No autentica una cuenta, conecta por sí sola el servidor ni demuestra que una operación remota haya tenido éxito. Una sesión remota puede modificar o exponer datos del host conectado: trata las herramientas SSH como acceso privilegiado, inspecciona cada operación y no ejecutes comandos destructivos sin aprobación explícita.

## Uso del plan gratuito

De acuerdo con la documentación de TryGateway compartida para esta integración, el nivel gratuito contempla:

- Hasta 3 servidores.
- 4 trabajos simultáneos, de hasta 1 hora cada uno.
- 25 GiB de almacenamiento.
- 5 análisis bajo demanda al día.
- 3 programaciones, con un máximo de una ejecución por hora.
- Análisis automático de malware y retención de archivos durante 24 horas.

Los límites y condiciones del servicio pueden cambiar. Confirma la cuota actual en tu cuenta; no asumas que una tarea remota se completó solo porque se envió o quedó programada.

## Límites de seguridad y evidencia

- Usa únicamente servidores y cuentas autorizados, con permisos mínimos y credenciales administradas por el proveedor.
- No subas secretos, datos personales o artefactos sensibles sin confirmar que el servicio y la política del proyecto permiten su tratamiento.
- No publiques respuestas, logs ni salidas remotas sin revisar si contienen datos confidenciales.
- Mantén revisión humana para despliegues, migraciones, cambios de permisos y operaciones que afecten datos.
- Registra el servidor, propósito, operador, resultado y evidencia pertinente en el sistema de cambios del proyecto; redacta secretos y datos sensibles.
- Una conexión MCP disponible no equivale a un despliegue validado, una prueba de recuperación ni una integración productiva.

Esta guía no afirma que la cuenta TryGateway del equipo esté conectada ni que se hayan ejecutado operaciones remotas desde este repositorio.
