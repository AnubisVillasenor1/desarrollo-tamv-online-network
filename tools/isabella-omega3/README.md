# Isabella Omega-3 — núcleo de referencia

Este directorio conserva una implementación Python ejecutable del núcleo de decisión R0–R4/E0–E3 y una bitácora encadenada por SHA3-512. Es una **referencia experimental**, no un autorizador de producción ni un reemplazo del gateway CROWN/Isabella existente.

## Ejecutar las pruebas

Desde la raíz del repositorio:

```sh
python -m unittest discover -s tools/isabella-omega3 -p 'test_*.py' -v
```

## Límites de seguridad

- La función decide, pero **no ejecuta** acciones.
- El parámetro `autorizados` debe venir de un proveedor de identidad confiable; este módulo no autentica usuarios ni firmas.
- La bitácora vive en memoria y un administrador puede reescribir toda la cadena. Para detectar eso, la cabeza debe anclarse externamente en un servicio independiente.
- No usar para mover dinero, borrar datos, publicar en nombre de usuarios ni operaciones reales.
- No se conecta todavía con CROWN, BookPI, PostgreSQL, APIs ni workers de Isabella. Esas integraciones requieren adaptadores, identidad autenticada, persistencia, revisión de seguridad y pruebas de integración separadas.
