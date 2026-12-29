# TAMV Unified Native

Monorepositorio de referencia con dos componentes originales: `skillgateway` (API, PostgreSQL, webhooks, WebSocket, Hermes local, CLI inline y cuentas) y `transfer` (copias de agentes, sustitucion, backups AES-GCM, undo, almacenamiento S3 opcional). Ninguno depende de Nous Portal para operar; el adaptador Hermes es opcional.

## Comprobacion

`cd skillgateway && python -m unittest discover -s tests -v`
`cd transfer && python -m unittest discover -s tests -v`

Cada subproyecto contiene instrucciones y dependencias. No existe integracion end-to-end probada entre ambos: conectar autorizacion CROWN, gestor de claves, DB y rutas de almacenamiento antes de desplegar.

## Garantias y limites

Probados localmente: rutas inline simuladas, verificadores de API key, tickets, generaciones de cuentas, copy, replace, undo y cifrado de backup. No probado: PostgreSQL vivo, Hermes vivo, nube S3, restauracion en hardware diferente, concurrencia multiproceso, seguridad de egress, politica CROWN completa, NVIDA y despliegue publico.

## Native Cloud (nuevo)

`native_cloud` incorpora inventario propio de nodos, cache single-flight, reconciliacion, detach, reconexion y tickets de audiencia nativos. Ejecutar sus pruebas desde su directorio. Sustituye las llamadas a Nous Portal por un callback de inventario administrado por TAMV. No requiere nube para descubrir nodos ya registrados; la nube solo puede utilizarse como almacenamiento de respaldos mediante el modulo `transfer`.

## Federative Core V3

`federative_core` contiene codigo ejecutable y pruebas de siete federaciones, CROWN deny-by-default, BookPI SQLite con hash encadenado, doble pipeline hexagonal y tres pools Hyper Core. Leer `federative_core/BLUEPRINT_MANUAL.md` para arquitectura, ejecucion, limites y hoja de ruta. Los modulos estan empaquetados juntos, no conectados automaticamente entre si ni instalados en GitHub.
