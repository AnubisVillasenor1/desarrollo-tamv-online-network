# TAMV Adaptive Notifications — implementación verificable

## Estado

La primera capa adaptativa está implementada en `lib/notifications/adaptive-policy.ts` y conectada a `GET /api/forum/notifications`. La API existente mantiene autenticación, limitación de tasa y aislamiento por destinatario; la política añade clasificación y un resumen de digest a las filas ya recuperadas.

**Estado declarado:** implementado en código; pruebas automatizadas añadidas; ejecución de pruebas pendiente de CI. No se declara validación end-to-end ni despliegue de producción.

## Comportamiento actual

- Clasifica `moderation` como urgente y no elegible para digest.
- Clasifica `report_resolved` y `accepted` como importantes.
- Clasifica respuestas y tipos desconocidos como normales; los tipos desconocidos quedan en la categoría de sistema (fail-safe no urgente).
- Calcula edad aproximada en minutos cuando la fecha es válida; no acepta fechas inválidas como una edad fiable.
- Genera un digest con total, no leídas, recuento por categoría y prioridad, y número elegible para digest.
- Expone `adaptive`, `digest` y la versión de política en la respuesta de la bandeja. No cambia la persistencia, el esquema SQL ni el contrato PATCH de marcado como leído.

Categorías actuales: `social`, `seguridad`, `sistema`, `economia`, `mensajeria`. En esta primera versión solo se asignan categorías respaldadas por los tipos existentes; las demás están reservadas para futuras clases de eventos.

## Límites explícitos respecto al diseño conceptual

El documento de diseño «Sistema de Notificaciones Inteligentes Quantum Inmersivo Sensorial Consciente» propone QML, sensores fisiológicos, detección emocional, dispositivos térmicos/electrotáctiles, AR/VR y aprendizaje federado. Este repositorio no demuestra que esos dispositivos, señales, modelos ni proveedores estén integrados. Por ello, esta implementación:

- usa una política clásica, determinista y comprobable; no afirma ejecutar computación cuántica;
- no infiere emociones, salud, ubicación ni presencia social;
- no genera estimaciones de precisión (por ejemplo, 92–94 %) sin evaluación con datos etiquetados;
- no activa calor, estimulación eléctrica, audio ni vibración urgente por cuenta propia;
- no sustituye preferencias de usuario, permisos del navegador ni controles de accesibilidad;
- no envía email ni push adicionales; el correo sigue sujeto a la configuración, verificación y preferencias existentes.

## Contrato de respuesta adicional

`GET /api/forum/notifications` conserva `notifications` y `unreadCount`, y añade:

- `notifications[].adaptive.priority`: `urgent | important | normal`
- `notifications[].adaptive.category`: categoría semántica
- `notifications[].adaptive.interruptive`: indicador para la interfaz, no una orden de interrumpir
- `notifications[].adaptive.digestEligible`: elegibilidad para agrupación
- `notifications[].adaptive.ageMinutes`: número o `null`
- `digest`: total, no leídas, recuentos por categoría/prioridad y elegibles
- `policy`: nombre, versión y tipo de inferencia

Los consumidores deben tratar los campos añadidos como metadatos de presentación y mantener compatibilidad con respuestas anteriores.

## Validación

La suite `tests/notification-adaptive-policy.test.mjs` cubre clasificación, tipo desconocido, cálculo de edad y agregación del digest. El pipeline estándar incluye `tests/*.test.mjs`; se debe confirmar el resultado real de CI antes de marcar esta funcionalidad como probada.
