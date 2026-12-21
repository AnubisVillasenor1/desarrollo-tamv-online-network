# Calidad, despliegue, respuesta a incidentes y continuidad

## 1. Gates mínimos antes de merge

- `typecheck`, lint y unidad según scripts existentes del commit.
- Pruebas de contrato OpenAPI/consumer.
- Integración con una DB efímera y fixture anonimizado.
- Negativos de auth/tenant/política, SSRF y validación de entradas.
- SBOM, análisis de dependencias, secretos y licencia.
- Captura de artefactos, SHA y salida CI.
- Smoke de preview y reversibilidad.

La matriz pública indica fallos/bloqueos históricos de GitHub Actions y reconoce que crear un `run` sin steps no es ejecutar CI: comprobar el estado **actual** antes de afirmar que ha pasado. [Matriz de trazabilidad](https://desarrollo-tamv-online-network.vercel.app/enciclopedia/09-matriz-trazabilidad).

## 2. Separar señales

- `/live`: proceso responde; no DB obligatoria.
- `/ready`: dependencias **críticas mínimas** disponibles.
- `/metrics`: acceso interno, agregados sin datos personales.
- Trace correlacionada para un único request y workers asincrónicos.
- Catálogo y health probes son mecanismos distintos.

Los paths son **convenciones propuestas** salvo los ya documentados; no asumir que existen en el despliegue.

## 3. Runbook de caída de proveedor externo

1. Confirmar alcance sin exponer secretos.
2. Evitar reintentos masivos; activar circuit breaker/limitación según contrato.
3. Marcar degradación explícita; mantener operaciones locales seguras.
4. Registrar contexto, commit, versión del contrato y decisiones.
5. Restaurar con probe y gradual readmission.
6. Elaborar postmortem sin culpabilización y prueba de regresión.

## 4. Runbook de integridad documental

Ante cita no verificable o DOI contradictorio: marcar en conflicto, bloquear reclamo público concreto, almacenar metadatos del registrador, registrar decisión y publicar corrección enlazada. No borrar la referencia histórica.

## 5. Runbook de incidente de datos

Aislar activo comprometido de forma reversible, revocar credenciales afectadas, conservar logs de mínimo dato, determinar alcance, seguir obligaciones aplicables y revisar permisos. No destruir evidencias ni divulgar datos personales en issues públicos.

## 6. Recuperación

Ensayo de restauración documentado; objetivo RTO/RPO **definido por dueños**; políticas de backup, retención, cifrado y control de acceso; verificación semestral propuesta según criticidad, nunca presentar periodicidad como ya aplicada.

## 7. Plantilla de acta de prueba

```yaml
component: ''
commit: ''
environment: ''
runner: ''
command_or_request: ''
started_at: ''
expected: ''
actual: ''
exit_code: null
artifact_uri: ''
limitations: ''
reviewer: ''
```
