# Instalación controlada

Repositorio objetivo propuesto: `AnubisVillasenor1/desarrollo-tamv-online-network`.
Los archivos de este paquete no han sido agregados remotamente.

1. Crea una rama nueva: `git switch -c security/tamv-disclosure-baseline`.
2. Extrae el ZIP y **copia su contenido en la raíz del repositorio**, conservando `.github/` y `docs/`. Antes de reemplazar archivos existentes, compáralos y fusiona manualmente los cambios.
3. Comprueba: `git status --short` y `git diff --check`. Inspecciona el diff antes de confirmar.
4. Ejecuta `git add SECURITY.md .github/dependabot.yml docs/SEGURIDAD-OPERATIVA.md docs/INSTALACION.md` únicamente para los archivos que hayas incorporado.
5. Realiza commit y abre una pull request; revisa conflictos y aprobaciones.
6. En GitHub > Settings > Security and quality > Advanced Security, habilita (según disponibilidad): Private vulnerability reporting, secret scanning, push protection, Dependabot alerts y code scanning.
7. En Settings > Rules > Rulesets, configura una regla para la rama de producción con Pull Request y comprobaciones existentes obligatorias. Evita bloquear la rama con comprobaciones que todavía no se ejecutan.
8. En Settings > Actions > General, establece permisos mínimos del GITHUB_TOKEN y limita acciones externas según las necesidades del proyecto.
9. Verifica el botón `Report a vulnerability`, la presencia de la política de seguridad y un PR de Dependabot o su registro.
10. No publiques afirmaciones sobre ubicación, personal, retención, certificaciones o procesador de pagos hasta verificar contratos y despliegue real.

## Opcional: security.txt del sitio

No se incluye un `security.txt` desplegable porque falta confirmar un canal atendido y dominio canónico. Al configurar el sitio, coloca `public/.well-known/security.txt` (o el directorio estático público equivalente) con:

    Contact: https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/security/advisories
    Expires: 2027-06-30T00:00:00Z
    Preferred-Languages: es, en

**Importante:** el formulario privado de GitHub debe estar habilitado y el contacto deberá ser probado por un investigador externo. Si publicas `Canonical` o `Policy`, utiliza direcciones URL HTTPS públicas que correspondan exactamente al dominio y la ruta reales. Programa revisión de caducidad antes de `Expires`.

## Validaciones no realizadas

No hay evidencia en este paquete de la arquitectura actual del repositorio, de la configuración de GitHub, del hosting ni de servicios ya desplegados. Este paquete no implementa MFA, TLS, OAuth, backups, Stripe ni permisos del backend por sí solo.
