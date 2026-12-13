# MSR-F v2 · Protocolo federado de recibos (versión final de diseño)

**Estado:** especificado. Implementado en borrador: verificador offline (`receipt.ts`), migraciones 0029 y 0030, oráculo local.
**No implementado:** el protocolo de votación entre nodos, la reconfiguración de membresía, la verificación de algoritmos poscuánticos, el diario del borde compilado.
Nada de esto se declara probado ni desplegado. El README de TAMV sigue vigente: hoy no es una blockchain.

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

## 5. Recibo auto-verificable
Cuerpo canónico (subconjunto JCS) con `v, federation, epoch, lane, slot, parent, child, hlc`. Cada validador firma `DOMINIO || canónico(cuerpo)`.
El certificado adjunta las firmas (Ed25519 no se agrega: se listan). Cualquiera verifica con la membresía de esa época, sin base de datos.
Reglas: firmantes distintos, miembros de la época, algoritmo igual al registrado y permitido por la época.

## 6. Épocas y anti-rollback
- La época fija membresía, quórum y algoritmos permitidos. Cambiar membresía = nueva época certificada por el quórum de la anterior.
- Una tabla de épocas en la misma base **no** frena un respaldo restaurado: se restaura con él. La defensa es una **marca de agua atestiguada por otros validadores** (`msr_v2_hwm_attestations`) y guardada en el almacén propio de cada validador. Al arrancar, un nodo cuyo diario o cadena sea más corto que la marca de agua de sus pares entra en N5 y no firma.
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

## 11. Lo que falta para producción
1. Implementar el protocolo de votación entre nodos con pruebas de partición y reinicio (p. ej. con inyección de fallos).
2. Revisión por un tercero con experiencia en consenso. Inventar consenso propio es de alto riesgo; evalúe construir sobre una biblioteca o etapa de consenso probada (Raft para caídas) y limitar MSR-F a la capa de recibos.
3. Pruebas contra PostgreSQL real de 0029 y 0030.
4. CI remota funcionando (hoy bloqueada por facturación).
5. Compilar y probar el borde en hardware.
