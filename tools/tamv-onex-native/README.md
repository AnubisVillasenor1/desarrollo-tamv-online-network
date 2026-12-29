# TAMV ONEX Native

Arquitectura TAMV Online Network para nodos contract-driven, bus de eventos, registro durable, evidencia Ed25519/SHA, Merkle, anclaje MSR y recuperación entre workers.

## Ejecutar pruebas

python -m unittest -v

## Componentes

- tamv_onex/events.py — EventLog y Merkle
- tamv_onex/crypto.py — Ed25519 y operation_id estable
- tamv_onex/recovery.py — outbox, recovery y compensación
- docs/TAMV_ONEX_NATIVE_SPEC.md — especificación

## Declaración

TAMV Online Network es el titular del naming, la arquitectura y la propiedad intelectual de esta implementación. No incluye ni depende de marcas de terceros.
