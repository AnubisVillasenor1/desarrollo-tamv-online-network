# TAMV ONEX Native — Especificación estable bajo TAMV Online Network

TAMV ONEX Native es una arquitectura propia de TAMV Online Network para ejecutar trabajo de IA como nodos guiados por contratos, con bus de eventos, registro durable, evidencia criptográfica y recuperación entre workers.

No es una copia ni una integración de marca de OmniNode/ONEX. Toma patrones públicos y generales —contratos declarativos, nodos, bus de eventos, recibos y replay— y los redefine con naming, modelos y gobernanza TAMV.

## Principios TAMV

1. Contrato antes que código: cada nodo declara entradas, salidas, temas y política.
2. Evento antes que estado: el estado se deriva de eventos; el estado en memoria es volátil.
3. Evidencia antes que afirmación: cada acción produce hash, firma y evento verificable.
4. Recuperación antes que reintento ciego: ante incertidumbre externa, se consulta, se reconcilia o se compensa; no se repite a ciegas.
5. Soberanía local primero: llaves y datos permanecen bajo control del usuario; los proveedores se invocan directamente.

## Componentes

| Componente TAMV | Función |
|---|---|
| TAMV Contract | Declara nodo, topics, entradas, salidas y política |
| TAMV Node | Effect, Compute, Reducer u Orchestrator |
| TAMV Bus | Publicación y consumo de eventos |
| TAMV Ledger | Registro append-only con SHA-256/SHA3-512 |
| TAMV Seal | Firma Ed25519 por actor DID |
| TAMV Merkle | Raíz y pruebas de inclusión O(log N) |
| TAMV Anchor | Anclaje periódico de raíces en MSR blockchain |
| TAMV Mesh | Rehidratación y coordinación entre nodos |
| TAMV Recovery | operation_id estable, lookup, estado incierto y compensación autorizada |
| TAMV Receipt | Recibo por ejecución: modelo, costo, hash, firma y trazabilidad |

## operation_id

operation_id = SHA3-512(
  tenant_id + workflow_id + step_id +
  canonical_payload + actor_DID
)

La clave es estable entre Worker A y Worker B. El intento es metadato, no parte de la clave.

## Protocolo de recuperación

Worker A: firma intención, persiste, llama al proveedor con operation_id y muere antes de sellar.
Worker B: rehidrata, verifica firma/hash/Merkle/anclaje y consulta al proveedor con la misma operation_id.

- Confirmado: sella el resultado y no repite la escritura.
- No ocurrió: reintenta con la misma operation_id.
- Incierto: reconciliación o compensación autorizada; no reintento ciego.

## Límites honestos

- La implementación incluida es una referencia local ejecutable con SQLite; no es un ledger compartido multi-máquina.
- El anclaje MSR debe implementarse con un sink real; este paquete no afirma conexión productiva.
- La compensación requiere una acción inversa real definida por el proveedor; no es rollback genérico.
- No se afirma despliegue en producción ni compatibilidad binaria con OmniNode/ONEX.
