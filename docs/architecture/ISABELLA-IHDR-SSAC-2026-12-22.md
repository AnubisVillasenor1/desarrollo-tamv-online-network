# ISABELLA GENESIS Ω∞ — IHDR / SSAC (Arquitectura de referencia)

**Fecha:** 2026-12-22  
**Estado:** `ESPECIFICADO` (no implementado integral, no validado SSAC)  
**Contrato máquina-legible:** `GET /api/v1/isabella/ihdr/contract` (`lib/isabella/ihdr-contract.ts`)

## Decisión central
Isabella no debe depender de que 14 runtimes estén disponibles para existir. Cada runtime debe conservar **capacidad autónoma mínima autorizada**; eso no implica autoridad global ilimitada ni conservación total de datos/capacidades.

## Modelo
- **7 federaciones × 2 runtimes = 14 runtimes**.
- Runtime A: **Cognitivo Megamodal**. Runtime B: **Soberano de Continuidad**.
- Dualidad complementaria (no copia pasiva): B mantiene continuidad local bajo condiciones degradadas.

## Propiedad objetivo (SSAC)
**Single-Survivor Autonomous Continuity**: un runtime íntegro mantiene continuidad local mínima autorizada cuando los otros 13 están desconectados/fallando/no confiables.

Límites obligatorios:
- No garantiza conservación total de capacidades/datos/autoridad de los 14.
- Con 13 comprometidos: **autonomía local limitada**; **prohibido** emitir decisiones globales nuevas en nombre de TAMV.
- Requiere SCL vigente, políticas verificadas, claves locales, almacenamiento local y recursos compatibles.

## ISRK (núcleo mínimo común por contrato)
Identidad de servicio, verificador local de políticas, catálogo de capacidades, ejecutor CPU básico, almacenamiento local autorizado, verificador de integridad, auditoría local, recuperación, control de recursos, interfaz de sync, estado de confianza, protocolo de aislamiento.

## Autoridad y planos
- **CROWN**: autoriza. **Veritas**: verifica. **BookPI/MSR**: evidencia. **HyperCore**: coordina ejecución (sin autoridad). **HAAL**: asigna recursos/backends.
- Orden: `authn -> tenant/scopes -> CROWN -> consent -> risk -> hypercore mode -> authorized cache -> retrieval -> execution CPU/GPU -> Veritas -> final authz -> BookPI/MSR receipt -> delivery`.

## SCL (Sovereign Capability Lease)
Paquete firmado/delegado con identidad, federación, capacidades, prohibiciones, versión de política, límites, datos accesibles, vigencia y condiciones offline. Sin contacto con CROWN no se amplían permisos; al expirar, degradación por política.

## Estados
`CONNECTED | DEGRADED | ISLAND | QUARANTINED | RECOVERY_PENDING` (reintegración solo tras validación de identidad, software, políticas, integridad y reconciliación controlada).

## Planes
- A normal (14). B fallo parcial (reasignación autorizada). C compromiso/partición (aislamiento/isla). D un único runtime íntegro (supervivencia mínima).

## Aislamiento (meta)
L1 proceso, L2 contenedor/políticas, L3 VM/host independiente, L4 dominios admin/credenciales/almacenamiento independientes. SSAC ante compromiso requiere L3/L4 efectivos (no solo 14 procesos en un host).

## Realidad de implementación (honesta)
**Ya existe (parcial, en este repo):** HAAL control-plane local, gates CROWN/policy, journals/ledger hash-chain (BookPI/MSR/misión/HAAL), APIs Isabella, observabilidad nativa.
**No implementado:** 14 despliegues runtime independientes, emisión/aplicación SCL, evidencia SSAC 1/14, aislamiento L3/L4 probado, federación distribuida real, ruteo multimodal/GPU real.

## Criterio de aceptación (antes de escalar)
Probar SSAC por cada runtime (no solo F7-B): independencia sin coordinador, denegación sin autorización, operación local con 13 caídos, no aceptación de estado/credenciales comprometidas, auditoría persistente verificable y reintegración segura. Un `health=200` no es prueba.
