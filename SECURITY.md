# Seguridad de TAMV Online Network

**Estado:** política de divulgación responsable para los componentes publicados en este repositorio. Esta política **no** constituye certificación, auditoría externa aprobada ni garantía de que los controles estén verificados en producción.

## Alcance

Se reciben informes sobre vulnerabilidades reproducibles en:
- código, rutas API, configuración, migraciones, scripts y automatizaciones de este repositorio;
- servicios operados explícitamente por los mantenedores de TAMV para este proyecto.

Fuera de alcance (reportar al proveedor correspondiente): plataformas de terceros, infraestructura no operada por TAMV, repositorios/servicios no listados, y despliegues modificados por terceros.

La rama `main` es la referencia de evaluación. Esto **no** promete soporte para todas las versiones/despliegues anteriores.

## Canal privado

**No publiques detalles técnicos, credenciales, tokens, datos personales ni PoC en Issues, Discussions o Pull Requests públicos.**

Canal preferido (privado):
- https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/security/advisories/new

Si “Report a vulnerability” no está disponible, solicita por un canal verificado del mantenedor un medio privado **sin revelar detalles técnicos en público**. No se publica correo de seguridad porque no se ha verificado que exista y sea atendido.

## Qué incluir

- Componente/ruta/archivo, versión o commit afectado.
- Impacto y prerrequisitos realistas.
- Pasos mínimos de reproducción sobre recursos propios/autorizados.
- Evidencia minimizada (sin secretos ni datos de terceros).
- Mitigación sugerida (opcional).

## Conducta permitida (good faith)

Se agradece investigación de buena fe limitada a sistemas propios o expresamente autorizados. No están autorizados: acceso a cuentas/datos ajenos, exfiltración, persistencia, DoS, ingeniería social, spam, alteración de datos, ni pruebas contra terceros/proveedores sin permiso. Si encuentras datos ajenos, detén la prueba y reporta por vía privada.

TAMV pretende colaborar de buena fe y coordinar divulgación tras mitigación razonable. Esta política no sustituye ley aplicable y **no promete inmunidad legal**.

## Objetivos de respuesta (no garantía)

- Acuse de recibo: objetivo 5 días hábiles.
- Triage/severidad/alcance: objetivo 10 días hábiles.
- Remediación/validación/divulgación coordinada: según severidad e impacto.

Incidentes críticos (credenciales expuestas, acceso no autorizado a datos sensibles, RCE) se escalan lo antes posible.

## Principios técnicos (implementación progresiva)

- HTTPS/TLS en producción; cabeceras de seguridad; validación de entrada y límites de tamaño.
- Secretos fuera del código; rotación/revocación ante fuga.
- Mínimo privilegio, MFA en cuentas de control, revisión de accesos.
- Dependabot/CodeQL/guardias de cuarentena de cambios (cuando estén configurados y activos).
- Cifrado y retención según capacidad real verificada del proveedor (no afirmar sin evidencia).
- Pagos (si se habilitan): usar proveedor externo tokenizado/hosted; nunca almacenar PAN/CVV en TAMV.

## Transparencia

No publicar como hecho: certificaciones, ubicación de datos, residencia de servidores, periodos de backup, personal autorizado o procesador de pagos, salvo verificación real.

## Contacto y revisión

Mantenedores del repositorio (OsoPanda1 / AnubisVillasenor1). Revisar esta política ante cambios relevantes de infraestructura, datos o integraciones.
