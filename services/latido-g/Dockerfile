# LATIDO-G sidecar: módulo Python de entrenamiento zero-order y gobernanza criptográfica.
# Etapa "test" ejecuta la suite completa; la imagen final solo lleva el runtime.
# Build (desde la raíz del repo): docker build -t tamv/latido-g services/latido-g
#   Tests:                         docker build --target test -t tamv/latido-g:test services/latido-g

FROM python:3.12-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 PIP_DISABLE_PIP_VERSION_CHECK=1 PIP_ROOT_USER_ACTION=ignore
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

FROM base AS test
COPY . .
ENV PYTHONPATH=/app/src
RUN python -m pytest -q -p no:cacheprovider tests

FROM base AS runtime
RUN groupadd --gid 10001 latido \
    && useradd --system --uid 10001 --gid latido --home /app --shell /usr/sbin/nologin --no-create-home latido \
    && mkdir -p /var/lib/latido-g \
    && chown -R latido:latido /var/lib/latido-g
COPY src ./src
COPY config ./config
ENV PYTHONPATH=/app/src LATIDO_G_HOST=0.0.0.0 LATIDO_G_PORT=8080 LATIDO_G_LEDGER_PATH=/var/lib/latido-g/ledger.jsonl
USER latido
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8080/healthz', timeout=4).status == 200 else 1)"
CMD ["python", "-m", "latido_g.http_api"]
