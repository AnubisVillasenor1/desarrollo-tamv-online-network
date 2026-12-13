# MSR-F v2 · Protocolo federado de recibos (versión final de diseño)

**Estado:** especificado y parcialmente implementado. Verificado en este checkout: verificador offline de certificados
(`lib/msr/v2/receipt.ts`) contra 7 vectores independientes en Python, HLC, Merkle con separación de dominio, verificador
de marcas de agua (`watermark.ts`) y lógica del oráculo con almacén en memoria (`token-oracle.ts`). Migraciones 0032
(quórum federado) y 0033 (oráculo local) presentes, **no aplicadas** ni probadas contra PostgreSQL real.
**No implementado:** el protocolo de votación entre nodos, la reconfiguración de membresía y la verificación de algoritmos
poscuánticos. El diario del borde compila y pasa su prueba de host, pero no se probó en Zephyr ni en hardware.
Nada de esto se declara probado ni desplegado. El README de TAMV sigue vigente: hoy no es una blockchain.
Evidencia detallada: `docs/architecture/msr-f-v2-estado-2026-12-12.md`.

## 1. Alcance
MSR-F no es minería, ni *staking*, ni un líder permanente. Cada federación mantiene un conjunto de validadores **conocido y gobernado**
(la resistencia a Sybil viene de la gobernanza de membresía, no de capital ni de cómputo).

## 2. Modelo de fallos (decisión que el diseño necesita)
- Dentro de una federación: validadores que pueden **caer y reiniciarse** (modelo de caída), con \(n\) validadores y quórum \(q > n/2\).
- Si algún validador puede ser **malicioso** (bizantino) se necesita \(n \ge 3f+1\) y \(q \ge 2f+1\). Es una decisión de gobernanza: el verificador ya exige mayoría estricta, pero la tolerancia bizantina requiere un \(q\) mayor.
- Elección CAP para el carril fuerte: **ante una partición, la parte sin quórum no avanza**. Es el precio de k=1. El carril eventual sí admite ramas acotadas.

## 3. Propiedad de seguridad (k=1)
Para cada `(federación, época, padre, ranura)` existe como máximo un hijo certificado.
Prueba breve: dos certificados distintos exigen dos quórums de mayoría; se intersectan en al menos un validador; ese validador habría votado dos hijos para la misma clave, lo que la **clave primaria de `msr_v2_votes`** prohíbe y el validador debe respetar de forma persistente antes de firmar. La seguridad depende del **voto bloqueado**, no del oráculo.

## 4. Papel del oráculo
Planificador y *rate-limiter* local: reduce la contención. No es fuente de verdad. Un hijo sin certificado de quórum es inválido aunque el oráculo lo haya autorizado.
La implementación vive en `lib/msr/v2/token-oracle.ts` y la migración 0033. Una reserva (`msr_v2_oracle_reservations`) es una promesa local de no reutilizar el padre, no una arista certificada; la arista definitiva sigue siendo `msr_v2_receipt_edges` con certificado. La lógica se prueba con un almacén en memoria; el adaptador PostgreSQL no se ha ejecutado contra una base real en esta revisión.

## 5. Recibo auto-verificable
Cuerpo canónico (subconjunto JCS) con `v, federation, epoch, lane, slot, parent, child, hlc`. Cada validador firma `DOMINIO || canónico(cuerpo)`.
El certificado adjunta las firmas (Ed25519 no se agrega: se listan). Cualquiera verifica con la membresía de esa época, sin base de datos.
Reglas: firmantes distintos, miembros de la época, algoritmo igual al registrado y permitido por la época.

## 6. Épocas y anti-rollback
- La época fija membresía, quórum y algoritmos permitidos. Cambiar membresía = nueva época certificada por el quórum de la anterior.
- Una tabla de épocas en la misma base **no** frena un respaldo restaurado: se restaura con él. La defensa es una **marca de agua atestiguada por otros validadores** (`msr_v2_hwm_attestations`, migración 0032) y guardada en el almacén propio de cada validador. Al arrancar, un nodo cuyo diario o cadena sea más corto que la marca de agua de sus pares entra en N5 y no firma.
- `lib/msr/v2/watermark.ts` verifica la firma Ed25519 con dominio propio (`TAMV-MSR-F2-HWM`), agrupa atestadores distintos, exige el umbral de la membresía y distingue `ROLLBACK_DETECTED`, `EQUIVOCATION_DETECTED` y `NO_QUORUM_EVIDENCE`. No persiste la marca: el llamador debe guardarla fuera del almacén restaurable.
- Un contador monotónico de hardware en el borde refuerza lo anterior si la placa lo ofrece.

## 7. Reloj, causalidad y repetición
- HLC (`hlcSend`, `hlcReceive`) para orden causal con deriva física acotada. Un reloj vectorial no detecta forks: los forks se detectan estructuralmente (dos hijos del mismo padre).
- Anti-repetición: el cuerpo firmado incluye época, padre y ranura, y `msr_v2_nonce_log` descarta mensajes ya vistos dentro de su ventana.

## 8. Federaciones dinámicas
`msr_v2_federations` reemplaza el rango fijo 1..7. La parte difícil es la **reconfiguración**: nunca cambiar el conjunto y el quórum a la vez sin solapamiento entre la época vieja y la nueva.

## 9. Agilidad criptográfica
El algoritmo va dentro del mensaje firmado y se valida contra la lista permitida de la época (evita degradación). Hoy solo Ed25519 está en la lista blanca del verificador.
Advertencias: ML-DSA-44 produce firmas de unos 2.4 KB, así que no caben en un campo de 64 bytes ni en la trama actual del borde; Falcon exige aritmética que complica el MCU. PQClean fue archivada en agosto de 2026, así que debe elegirse otra implementación mantenida y fijarse por commit.

## 10. Diario del borde
Registro encadenado con CRC, escrito y `fs_sync` **antes** de firmar. Al reiniciar se reproduce; un padre con registro nunca se reofrece.
La fuente C está en `edge/msr-f/` (`msr_journal.c`, `msr_journal.h`, pruebas de host y enlace Zephyr), con trama fija de 156 bytes, CRC-32/IEEE y cadena SHA-256. El host test se compiló con Zig 0.14.1 (`-O2 -Wall -Wextra -Werror`) y pasó en este checkout; el enlace Zephyr/LittleFS y el hardware siguen sin probar. La prueba usa `CHECK()` en vez de `assert()` para que `NDEBUG` no la convierta en no-op.

## 11. Lo que falta para producción
1. Implementar el protocolo de votación entre nodos con pruebas de partición y reinicio (p. ej. con inyección de fallos).
2. Revisión por un tercero con experiencia en consenso. Inventar consenso propio es de alto riesgo; evalúe construir sobre una biblioteca o etapa de consenso probada (Raft para caídas) y limitar MSR-F a la capa de recibos.
3. Ejecutar y probar contra PostgreSQL real las migraciones 0032 y 0033 (identidad, pendientes, digest fresco y respaldo restaurable).
4. CI remota funcionando (hoy bloqueada por facturación).
5. Compilar y probar el borde en hardware; elegir una biblioteca Ed25519 mantenida (Mbed TLS integrado en Zephyr no la implementa).
