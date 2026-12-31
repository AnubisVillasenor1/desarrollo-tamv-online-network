# 06 · Unificación operativa con el sistema TAMV

**Advertencia de verificación.** El repositorio AnubisVillasenor1/desarrollo-tamv-online-network no pudo abrirse durante este trabajo. Lo siguiente parte de la descripción del autor (TypeScript, Next.js, Node, PostgreSQL; carpetas isabella-foundation-core, lib/isabella/, edge/msr-f, native/msr-journal, security/pqc-bridge, docker-compose.federation.yml, vercel.json; TINA, BookPI, HyperCore, LATIDO). Todo componente está en estado **identificado**. Ninguna ruta, función o API se da por existente. Cada punto de integración es una **propuesta** que debe contrastarse con el código real.

## 1. Estrategia
1. **Contrato antes que código:** el contrato de integración son los registros JSON y los vectores de prueba, no las clases de Python.
2. **Núcleo portable:** el repositorio es TypeScript. Se propone un verificador en TypeScript (`packages/toip-verify`) que pase los mismos vectores. El servicio de referencia en Python queda como implementación de prueba y servicio independiente.
3. **Un solo log de procedencia** para todo TAMV, con adaptadores por componente.

## 2. Mapa de integración propuesto
| Componente | Rol con TOIP | Interfaz propuesta | Estado |
| --- | --- | --- | --- |
| BookPI | Registro de acontecimientos y conocimiento; recibe un evento por cada registro aceptado | `BookPIAdapter.record_event()` | Propuesto |
| MSR (diario nativo, anclaje) | Anclaje externo de puntos de control | `AnchorAdapter.anchor()` | Propuesto |
| native/msr-journal | Posible destino del recibo de anclaje | Mapeo por definir al auditar el módulo | Identificado |
| edge/msr-f | Nodos de borde verifican con pruebas de inclusión sin red al log | Verificador portable | Propuesto |
| Isabella (lib/isabella, foundation-core) | Extractor de afirmaciones y evaluador PROBABILISTIC | `Evaluator.evaluate()` | Propuesto |
| HAAL | Toda inferencia del SPE pasa por HAAL; el resultado se firma con identidad propia | Solicitud de admisión estándar | Propuesto |
| HyperCore | Autoriza la publicación de registros por política de F1 | Decisión de política previa a `submit` | Propuesto |
| TINA | Orquesta flujos: registrar, derivar, evaluar; no firma por los usuarios | Uso de la API HTTP | Propuesto |
| security/pqc-bridge | Perfil de firma poscuántica (ML-DSA) como segunda firma | Campo `signature` pasa a lista, versión 0.3 | Propuesto |
| F7 Ciencia y memoria | Dueña funcional del log y la verificación de evidencia | Federación F7-A | Propuesto |
| PostgreSQL | Sustituto de SQLite en producción | Mismo esquema; triggers equivalentes | Propuesto |
| vercel.json / Next.js | Interfaz de verificación pública que llama a la API | Rutas /v1/verify | Propuesto |
| docker-compose.federation.yml | Servicio `toip` con volumen de datos | Fragmento abajo | Propuesto |

## 3. Fragmento de despliegue (propuesto)
```yaml
services:
  toip:
    build: ./toip
    command: python -m toip.serve   # por crear: arranque con Store("/data/toip.db")
    volumes: ["toip-data:/data"]
    environment:
      TOIP_LOG_KEY_FILE: /run/secrets/toip_log_key
    secrets: [toip_log_key]
volumes: { toip-data: {} }
secrets: { toip_log_key: { external: true } }
```

## 4. Integración con las 14 instancias y las federaciones
- **F1 Gobernanza:** decide quién puede registrar y acreditar; el log de TOIP es evidencia de sus decisiones.
- **F7-A Evidencia y procedencia:** consume TOIP para marcar una afirmación como verificada solo con respaldo de registro.
- **F2-B Síntesis y verificación:** consulta `verify_content` antes de citar y registra sus resúmenes como DERIVED.
- **F4-A Generación:** todo contenido generado se registra como DERIVED con `tool` y antecedentes.
- **TSLEP y HyperCore:** el sobre de intercambio puede llevar `record_id` y `record_hash`.

## 5. Pasos para convertir "identificado" en "comprobado"
1. Abrir el repositorio y localizar el módulo de BookPI y el diario MSR.
2. Escribir el adaptador real y una prueba que lo ejecute contra la API.
3. Portar el verificador a TypeScript y pasar `testvectors/toip-vectors-0.2.json`.
4. Añadir el servicio al compose de federación y ejecutar la suite de extremo a extremo.
