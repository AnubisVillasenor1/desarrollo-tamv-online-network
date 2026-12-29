# TAMV Native Machine Registry

Sustituto local para patrones de Hermes Cloud: inventario de nodos TAMV, listado single-flight por cuenta, cache de 60 segundos, snapshot con espera de hasta 1 segundo, reconciliacion de filas automaticas y adopcion por URL, preservacion de ultima lista valida ante errores, detach de cuenta, desconexion/reconexion y pases HMAC por audiencia.

`MachineRegistry(provider)` recibe un callback propio que enumera nodos TAMV de la cuenta; no llama a Nous ni a ningun portal. `NativePasses` emite tickets de acceso de 300 segundos, cacheados por cuenta, nodo y actor. No se debe utilizar para dial a URLs arbitrarias: la capa de transporte debe verificar DNS/IP, TLS, certificados, autorizacion y el destino registrado.

## Probar

`python -m unittest discover -s tests -v`

## Limites

- Estado y caches en memoria, no compartidos entre procesos; faltan DB y coordinacion distribuida.
- No se implementa discovery automatico de hosts ni provisioning de maquinas. El provider debe ser un inventario local autorizado.
- No se ha integrado con `skillgateway` ni `transfer` en runtime. El paquete agrupa modulos independientes comprobables.
- Los tickets HMAC no son OAuth RFC8693 ni certificados mTLS.
