# Foro TAMV: reglas, permisos y funciones

Página pública: `/foro`. Reglas: `/foro/reglas`. La fuente única de categorías, reglas y límites es `lib/forum/policy.ts`; la de permisos, `lib/forum/trust.ts`.

## Reglas

1. **Respeto:** sin acoso, insultos, amenazas ni discriminación.
2. **Sin spam:** sin publicidad no solicitada, cadenas ni repeticiones.
3. **Datos personales:** no publiques datos ajenos sin consentimiento.
4. **Fuentes:** en investigación, cita y distingue hechos de hipótesis.
5. **Contenido legal:** nada ilegal, malicioso ni credenciales.
6. **Archivos:** tipos permitidos, dos por publicación, 1,5 MB cada uno.
7. **Autoría e integridad:** trabajo propio o con permiso, licencia correcta y sin manipular votos.

## Quién puede hacer qué

| Nivel | Cómo se obtiene | Puede |
| --- | --- | --- |
| Visitante | sin cuenta | leer, buscar, ver historial, citar |
| Cuenta nueva | registro | publicar, responder, reaccionar, votar, seguir, guardar, reportar, editar lo propio; 5 enlaces por mensaje |
| Miembro | 1 día y 3 publicaciones visibles | además publicaciones citables y eventos; 20 enlaces |
| Confianza | 14 días, 15 publicaciones, 10 reacciones y sin moderación en 30 días | doble ritmo; 50 enlaces |
| Moderación | rol admin, editor o reviewer | anuncios, fijar, cerrar, ocultar, restaurar, resolver reportes; silenciar requiere admin o editor |
| Silenciado | decisión motivada con fecha de fin | leer, guardar, seguir, exportar y eliminar lo propio |

Límites base: 5 conversaciones y 20 respuestas por hora.

## Tipos de publicación

Conversación, pregunta (con respuesta aceptada), proyecto, publicación citable (licencia obligatoria, versiones, huella SHA-256 y cita en texto, BibTeX o CSL-JSON), anuncio y evento (con confirmación de asistencia). Cualquiera admite hasta cinco etiquetas y encuesta de dos a seis opciones.

## Funciones

Categorías, búsqueda y orden por actividad, novedad, valoración o sin respuesta; respuestas con cita; reacciones; historial de versiones; guardados y seguimiento; notificaciones internas; adjuntos; reportes con cola de moderación; registro de acciones; colaboradores destacados y exportación de los datos propios.

## Límites

- No se acuña DOI: sólo se muestra el que la persona autora declare.
- No hay correo ni notificaciones push.
- Los reportes no ocultan contenido automáticamente; decide moderación.
- La huella SHA-256 detecta cambios de texto; no es una firma ni un sello de tiempo externo.

## Puesta en marcha

Base existente: `pnpm db:migrate:plan` y `pnpm db:migrate:apply --plan-digest …` (incluye `0031_forum_community_features.sql`). Base vacía: `pnpm db:bootstrap`. Prueba local de extremo a extremo: `pnpm smoke:forum`.
