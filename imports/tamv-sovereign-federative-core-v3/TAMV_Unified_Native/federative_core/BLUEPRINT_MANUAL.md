# TAMV Sovereign Federative Runtime: Blueprint y manual tecnico

## Alcance verificable

Este modulo agrega a la distribucion anterior un runtime federativo local ejecutable, gobernanza CROWN basica, registro BookPI con hash encadenado y HMAC, pipelines hexagonales hot/cold y tripleta Hyper Core Turbo. Los nombres son convenciones de TAMV, no estandares externos. No afirma despliegue en el repositorio GitHub original ni certificacion de seguridad.

## Modelo de confianza

- Siete federaciones F1..F7, aisladas por defecto.
- `Principal` contiene sujeto, federacion y scopes. La identidad debe venir de un autenticador confiable, nunca de un cuerpo de peticion no verificado.
- CROWN deniega cualquier accion sin permiso exacto o fuera de federacion. La delegacion entre federaciones no esta implementada.
- BookPI registra metadatos minimos y hash del resultado, no la respuesta completa. Cada entrada encadena SHA-256 y HMAC-SHA-256 con clave local.
- BookPI no es almacenamiento inmutable: administradores de SQLite pueden modificar o eliminar el archivo; para pruebas externas se requieren checkpoints firmados fuera de banda, anclajes y copias verificadas.

## Pipelines hexagonales dobles

Seis fases por pipeline: ingress, validate, authorize, transform, execute, commit. Las fases `authorize` y `commit` son reservadas para impedir que plugins las reemplacen. `hot` procesa solicitudes sensibles a latencia y `cold` tareas diferidas o de mantenimiento. Los handlers de etapas son funciones Python confiables, NO sandbox para plugins no confiables.

## Tripleta Hyper Core Turbo

- `turbo`: 2 workers, pipeline caliente.
- `batch`: 4 workers, pipeline frio.
- `guardian`: 1 worker, pipeline frio.
- Cada cola dispone de limite de admision mediante semaforo de capacidad 128.
- La mejora de velocidad depende de carga, GIL, I/O y hardware. No hay benchmark de rendimiento ni SLA.

## Flujo

Autenticador externo -> Principal -> CROWN -> pipeline hexagonal -> adaptador de tarea -> BookPI -> respuesta. `HyperCoreTriplet` decide el pool por lane. El registro de maquinas, SkillGateway, transferencia y PostgreSQL de los paquetes vecinos aun necesitan adaptadores concretos para una integracion end-to-end.

## Instalacion

Desde `federative_core`:

```bash
python -m unittest discover -s tests -v
```

Uso minimo:

```python
from pathlib import Path
from tamv_federative.core import FederativeRuntime, Principal
runtime=FederativeRuntime(Path('bookpi.db'),b'k'*32) # demo; en despliegue usar secreto de KMS
principal=Principal('isabella','F1',frozenset({'infer'}))
runtime.hot.register('execute',lambda x:{**x,'output':'processed'})
print(runtime.hyper.submit('turbo',principal,'infer',{'input':'hello'}).result(timeout=5))
assert runtime.book.verify()
runtime.shutdown()
```

## Requisitos para produccion

1. Migrar BookPI y las entidades de federacion a PostgreSQL con RLS, transacciones, aislamiento por tenant y migraciones versionadas.
2. Integrar API Keys, NVIDA y CROWN con identidad verificada; incorporar decision contextual y revocacion.
3. Publicar checkpoints BookPI firmados externamente y respaldos cifrados con pruebas de restauracion.
4. Implementar outbox transaccional, reintentos idempotentes, DLQ, limites por tenant y observabilidad OpenTelemetry.
5. Aislar plugins en procesos o contenedores sin acceso a secretos; controlar egress y recursos.
6. Establecer autenticacion mTLS para trafico entre nodos, controles SSRF y pinning de identidades de destino.
7. Realizar pruebas de carga, concurrencia, fallos, recuperacion, auditoria criptografica y revisiones independientes.
8. Definir contratos de integracion reales para Isabella, MSR, transfer y SkillGateway antes de declarar operacion federada completa.
