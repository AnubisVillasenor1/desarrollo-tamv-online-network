# TOIP 0.2 — servicio de referencia en Python (SQLite + http.server).
#
# Es la implementación de referencia del protocolo, sin capa de autenticación
# propia: solo debe ejecutarse en una red interna, nunca con ingress público.
# La API pública de producción es la del proyecto Next.js (/api/v1/toip/*)
# sobre PostgreSQL (migrations/0066_toip_provenance_log.sql).
#
# Build:   docker build -t tamv/toip-reference services/toip
# Tests:   docker build --target test -t tamv/toip-reference:test services/toip
# Runtime: docker run --rm -p 127.0.0.1:8080:8080 tamv/toip-reference

FROM python:3.12-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 PIP_DISABLE_PIP_VERSION_CHECK=1 PIP_ROOT_USER_ACTION=ignore
WORKDIR /app
RUN pip install --no-cache-dir "cryptography>=42" "pytest>=8"
COPY toip ./toip
COPY scripts ./scripts
COPY tests ./tests
COPY testvectors ./testvectors
COPY examples ./examples

FROM base AS test
ENV PYTHONPATH=/app
RUN python -m pytest -q -p no:cacheprovider

FROM base AS runtime
RUN groupadd --gid 10001 toip \
    && useradd --uid 10001 --gid toip --home /app --shell /usr/sbin/nologin --no-create-home toip \
    && mkdir -p /var/lib/toip \
    && chown -R toip:toip /var/lib/toip
ENV PYTHONPATH=/app \
    TOIP_DB=/var/lib/toip/toip.db \
    TOIP_HOST=0.0.0.0 \
    TOIP_PORT=8080
EXPOSE 8080
USER toip
CMD ["python", "-m", "toip.serve"]
