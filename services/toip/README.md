# TOIP · TAMV Origin Integrity Protocol 0.2

Implementación de referencia en Python de un protocolo de integridad documental, procedencia verificable y trazabilidad de derivaciones, con la regla de No Sustitución de Autoridad de Origen (PNSAO).

Esta carpeta es la **implementación de referencia** del protocolo (SQLite + `http.server`). La implementación que opera el sitio es el port TypeScript en `lib/toip/` con las rutas `app/api/v1/toip/*` y PostgreSQL (`migrations/0066_toip_provenance_log.sql`); comparten vectores y reglas, y las dos leen `testvectors/toip-vectors-0.2.json`.

```
pip install "cryptography>=42" pytest
python scripts/demo.py
python -m pytest -q
```

```bash
# Imagen: etapa test (pytest) y etapa runtime (usuario sin privilegios)
docker build -t tamv/toip-reference services/toip
docker build --target test -t tamv/toip-reference:test services/toip
docker run --rm -p 127.0.0.1:8080:8080 tamv/toip-reference
```

En `docker-compose.yml` está como servicio opcional `toip-reference` con perfil propio (`docker compose --profile toip-reference up -d toip-reference`), en la red interna `sidecar`. **No se publica ni se enlaza desde `web`**: su API HTTP no tiene capa de autenticación propia, así que exponerla con ingress público permitiría registrar emisores y anexar registros a cualquiera. La API pública de producción es la de Next.js, que exige sesión de moderación para escribir.

Variables: `TOIP_DB` (ruta SQLite), `TOIP_HOST`, `TOIP_PORT`, `TOIP_LOG_SEED_B64` (semilla Ed25519 de 32 bytes en base64 del operador del log).

Documentación en `docs/toip/` (empieza por `00-INDICE.md`). Estado: especificación y prototipo; no certificado ni auditado externamente.

Titular: TAMV Online Network.
