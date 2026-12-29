# Modelo de amenazas — TAMV PQC Bridge

## Activos
- Claves de prueba y secretos temporales del prototipo.
- Lista de orígenes/commits autorizados.
- Bóveda de fuentes ingeridas y manifiestos SHA-256.
- Registro local de eventos y high-water marks anti-replay.
- Tokens de API y configuración operativa.
- Personas que revisan propuestas del agente y repositorios de producción.

## Límites de confianza
1. El cliente HTTP no controla identidad de repositorio, URL ni commit; solo elige un alias previamente revisado.
2. Fuentes externas, sus documentos y scripts se consideran contenido no confiable. No se ejecutan durante ingesta.
3. La detección de secretos/inyección es heurística y puede omitir patrones nuevos. Los hallazgos llevan código, no valor secreto ni extracto.
4. La API no expone claves ni operaciones criptográficas. El sobre con CLI de OpenSSL solo vive en pruebas/laboratorio.
5. El estado en SQLite tiene atomicidad local, no consistencia distribuida entre nodos.
6. El endpoint Next de TAMV solo consulta estado, verifica HTTPS/host permitido y no entrega tokens al cliente.

## Abusos y contramedidas

| Amenaza | Contramedida | Riesgo residual |
|---|---|---|
| Commit móvil o rama cambiante | SHA completo de 40 hex y comparación con HEAD | La revisión humana del origen sigue siendo necesaria |
| URL SSRF o protocolo Git local | Host HTTPS allowlisted; rechazo de credenciales, puerto/query/fragment; protocolo file deshabilitado | Requiere firewall egress en infraestructura |
| Git hook/submódulo malicioso | Hooks deshabilitados, sin submódulos ni ejecución de código importado | Defectos del cliente Git/OS siguen siendo posibles |
| Path traversal/symlink/archivo enorme | O_NOFOLLOW cuando exista, contención de destino, límites de archivos y bytes, staging exclusivo | Carreras de filesystem y sistemas no POSIX necesitan pruebas por plataforma |
| Instrucciones inyectadas/secreto | Scanner heurístico y cuarentena; propuesta se entrega como no confiable | Falsos negativos/positivos |
| Acceso API no autorizado | Token bearer largo, comparación constant-time, denegación por defecto, rate limit por token | Token compartido requiere rotación y gestor de secretos; limitación por proceso |
| Repetición de sobre | High-water mark SQLite transaccional después de autenticar el mensaje | Solo un host; no reemplaza registro federativo |
| Reencaminado | Firma del sobre, binding src_fed/dst_fed, destino esperado | Identidades de laboratorio son efímeras/no registradas |
| Uso en producción de claves temporales | Bloqueo explícito por variables de entorno de producción/staging | Los operadores deben proteger configuración y no alterar el gate |
| Falsa afirmación de readiness | Preflight de producción siempre DENY; dashboard de TAMV fuerza productionReady=false | No equivale a un control de despliegue del plano de infraestructura |

## Qué no cubre
Este modelo no demuestra resistencia a ataques de canal lateral, protección frente a un host comprometido, seguridad de la cadena de suministro del sistema operativo, seguridad de los administradores de almacenamiento, auditoría criptográfica independiente, ACVP, cumplimiento normativo ni operación de siete federaciones.
