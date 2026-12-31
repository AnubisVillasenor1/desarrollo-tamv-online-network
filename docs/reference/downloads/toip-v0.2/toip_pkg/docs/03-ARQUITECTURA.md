# 03 · Blueprint y arquitectura

## 1. Vista de componentes
```
                 Emisores (clave Ed25519 propia)
                          |  registro firmado
                          v
  +------------------ API TOIP (http_api / fastapi_app) ------------------+
  |                         TOIPService                                   |
  |  admisión: clave, firma, PNSAO, antecedentes, fechas, contenido       |
  |  verificación: contenido, linaje, pruebas, puntos de control          |
  |  SPE: afirmaciones y evaluaciones (línea base determinista)           |
  +-----------+------------------+------------------+---------------------+
              |                  |                  |
        Store (SQLite)     BookPI adapter      MSR anchor adapter
   log append-only + Merkle   (propuesto)          (propuesto)
```

## 2. Responsabilidades
| Componente | Responsabilidad | Estado |
| --- | --- | --- |
| canon | Serialización canónica | Comprobado |
| core | Registros, firma, hashes, reglas PNSAO | Comprobado |
| merkle | Raíz y pruebas de inclusión | Comprobado |
| store | Log append-only, cadena de hashes, integridad | Comprobado |
| service | Admisión, verificación, linaje, puntos de control | Comprobado |
| claims | Afirmaciones y evaluación de línea base | Comprobado |
| http_api | API de referencia con biblioteca estándar | Comprobado (e2e) |
| fastapi_app | Adaptador opcional | Propuesto, sin ejecutar |
| adapters/bookpi, adapters/msr | Interfaces y dobles de prueba | Propuesto |

## 3. Límites de confianza
1. **Emisor:** controla su clave. Un emisor comprometido puede firmar contenido falso; TOIP no lo evita.
2. **Operador del log:** ordena y firma puntos de control. No puede falsificar firmas de emisores. Puede omitir u ordenar registros; por eso los puntos de control se anclan fuera y los verificadores guardan raíces.
3. **Verificador:** recalcula hashes, firmas y pruebas sin confiar en el servidor, salvo en la clave pública del operador.
4. **Administrador de la base de datos:** puede alterar el archivo. Las alteraciones se detectan con `integrity()` y con el punto de control anclado; los triggers de SQLite no son una barrera de seguridad.

## 4. Flujos
**Publicar una fuente.** Emisor firma PRIMARY → API valida → log agrega → BookPI recibe el evento → recibo con hash y secuencia.

**Registrar un derivado de IA.** Herramienta o persona firma DERIVED citando antecedentes con hash → la API comprueba antecedentes y PNSAO → log agrega.

**Verificar una cita.** Se calcula SHA-256 del texto → búsqueda → linaje → estado. Sin registro: no acreditado.

**Auditar el log.** Se obtiene un punto de control firmado, se pide la prueba de inclusión de un registro, se recalcula la raíz.

## 5. Árbol del proyecto
```
toip/
  toip/
    __init__.py       versión del protocolo
    canon.py          serialización canónica
    core.py           firma, hashes, reglas PNSAO
    merkle.py         árbol de Merkle (RFC 6962/9162)
    store.py          SQLite append-only
    service.py        admisión, verificación, linaje
    claims.py         SPE: afirmaciones y evaluación
    http_api.py       API HTTP (stdlib)
    fastapi_app.py    adaptador opcional
    adapters/
      bookpi.py       interfaz BookPI (propuesta)
      msr.py          interfaz de anclaje MSR (propuesta)
  tests/              66 pruebas
  scripts/            demo.py, keygen.py
  examples/           primary.json, derived.json
  testvectors/        toip-vectors-0.2.json
  docs/               esta documentación
  pyproject.toml, README.md, LICENSE
```

## 6. Despliegue de referencia
Un proceso Python con un archivo SQLite. Para producción: base de datos con respaldo, TLS, autenticación en la API, claves del operador en HSM o KMS, anclaje externo y réplicas de solo lectura.

## 7. Decisiones de diseño
- Los emisores firman; el servidor no firma en nombre de ellos (la versión anterior del prototipo firmaba desde el registro, lo que impedía hablar de emisores).
- El `record_hash` incluye la firma, de modo que un derivado referencia exactamente un registro firmado.
- Los números decimales se prohíben en datos canónicos para evitar ambigüedades de serialización.
- La confianza semántica es un entero permille por la misma razón.
