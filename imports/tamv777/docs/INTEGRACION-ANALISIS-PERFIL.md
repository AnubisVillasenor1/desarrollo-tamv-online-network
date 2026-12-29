# Integración del motor de auditoría de perfiles GitHub en TAMV OS

## Alcance

Esta integración incorpora el analizador del repositorio `analisis-de-perfil-github` al proyecto principal `tamv777`, manteniendo la aplicación React + Vite existente y su servidor Express. No copia ni introduce un segundo runtime Next.js.

## Uso

1. Abre TAMV OS.
2. Selecciona **Auditoría GitHub** en la navegación principal.
3. Introduce un nombre de usuario público o usa los accesos rápidos de AnubisVillasenor1 y OsoPanda1.
4. Ejecuta el análisis para consultar la API pública de GitHub y calcular el informe.

## Componentes

- `src/lib/analisisPerfil.ts`: motor determinista, validación de entrada, rúbrica de 13 controles, métricas y recomendaciones.
- `src/components/ProfileAuditView.tsx`: interfaz, estados de carga/error, timeout de ocho segundos y visualización del informe.
- `src/components/TopBar.tsx`: nueva entrada de navegación.
- `src/App.tsx`: integración de la vista sin reemplazar los módulos de TAMV OS.
- `tests/analisisPerfil.test.ts`: pruebas unitarias del motor.

## Límites y seguridad

- Solo consulta datos públicos; no solicita tokens, no modifica perfiles ni escribe en repositorios.
- La interfaz consulta hasta 100 repositorios por análisis. La puntuación no representa una revisión de seguridad, calidad de código, autoría, reputación ni actividad privada.
- Las consultas se realizan desde el navegador y quedan sujetas al rate limit público de GitHub. No se guardan resultados ni historial en el servidor.
- La actividad se calcula solo a partir de las fechas públicas de push de los repositorios que devuelve la API.
- La implementación distingue señales observables de conclusiones que esos datos no permiten demostrar.

## Verificación local

```bash
bun install --frozen-lockfile
bun run test
bun run typecheck
bun run build
```

No considerar la integración estable hasta que las pruebas, el typecheck y el build terminen correctamente en CI.
