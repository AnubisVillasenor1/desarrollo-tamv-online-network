# Datos, identidad y ciclo de esquema

## 1. Dominios de confianza

La documentación identifica Better Auth/PostgreSQL en el núcleo frente a Auth0/OIDC/Supabase en el sitio institucional. No hay SSO unificado acreditado. Para un puente eventual: issuer y audiencia explícitos, JWT signature/alg permitidos, `state`/PKCE/nonce según flujo, rotación JWK, caducidad, autorización local por acción. Usar la pareja `(issuer, sub)` como identificación externa; no unificar usuarios por email.

## 2. Profundidad del modelo de datos

Cada agregado tiene: propietario de escritura, API de lectura, clasificación pública/interna/sensible/restringida, finalidad, base jurídica según jurisdicción aplicable, titular, control de retención, exportación y borrado/anonimización. Los datasets territoriales exigen fuente, licencia, permisos y protocolo comunitario. Los datos derivados llevan referencia al origen y metodología.

## 3. Ciclo de migraciones

La documentación técnica listó 0001 a 0015; una matriz documental posterior enumera 0001 a **0017**, incluidas 0016 OAuth ORCID y 0017 corpus privado de enciclopedia. Diferencia de cortes, **no** demostrar aplicado en staging o producción. Evitar concluir que hay sólo 15 o que 17 fueron desplegadas. [Capítulo 04](https://desarrollo-tamv-online-network.vercel.app/enciclopedia/04-modulos-tecnicos) · [Matriz posterior](https://desarrollo-tamv-online-network.vercel.app/enciclopedia/09-matriz-trazabilidad).

## 4. Procedimiento operativo PROUESTO (nunca ejecutar automáticamente en producción)

1. Identificar commit y checksum por migración.
2. Generar inventario del esquema y respaldo consistente; **verificar restauración**.
3. Revisar SQL y derechos; ensayar contra DB desechable clonada sin PII.
4. Ejecutar preflight y migración en staging, comparar esquema y restricciones.
5. Probar lectura/escritura con versión anterior y nueva del servicio.
6. Anotar tiempos de bloqueo, tamaños, regresiones y plan de reversión.
7. Aprobar explícitamente la ejecución productiva y conservar evidencias.

Nunca eliminar columnas ni modificar datos históricos indiscriminadamente; preferir expand-and-contract y rutas de rollback reales.

## 5. Investigación y conocimiento

Cada registro de ciencia abierta debe conservar DOI/URL de origen, licencia, versión, hash del artefacto **y nota de qué verifica ese hash**, relación con autores y trabajo, revisión y cambios. ORCID no acredita, por sí solo, afiliación laboral ni titularidad de cada contribución.
