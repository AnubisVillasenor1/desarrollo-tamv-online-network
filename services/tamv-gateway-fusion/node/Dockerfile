# TAMV Gateway nativo (TGW v1.0) - runtime Python + frontal HTTP endurecido.
# Contexto de build: raiz de services/tamv-gateway-fusion (ver docker-compose.yml).
# Fijar el digest de la imagen base en el registro de produccion antes de publicar.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    TAMV_CONFIG=/config/config.json \
    TAMV_GATEWAY_ALLOW_PUBLIC_BIND=1

RUN useradd --system --uid 10001 --no-create-home tamv \
    && python -m pip install --no-cache-dir "cryptography>=42,<51"

WORKDIR /app
COPY src/ /app/src/
COPY node/config.hardened.example.json /app/config.hardened.example.json

USER 10001
EXPOSE 8787
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD ["python", "-c", "import sys,urllib.request; r=urllib.request.urlopen('http://127.0.0.1:8787/healthz',timeout=2); sys.exit(0 if r.status==200 else 1)"]

ENTRYPOINT ["python", "/app/src/tamv_gateway_server.py"]
CMD ["--config", "/config/config.json"]
