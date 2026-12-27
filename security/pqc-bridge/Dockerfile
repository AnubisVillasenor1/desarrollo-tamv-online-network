# LAB image only; pin this base image by digest before any release.
FROM debian:trixie-slim
ENV DEBIAN_FRONTEND=noninteractive PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates git openssl python3 python3-venv python3-pip \
 && rm -rf /var/lib/apt/lists/* \
 && openssl version | grep -E 'OpenSSL 3\.[5-9]' \
 && openssl list -kem-algorithms | grep -qi 'ML-KEM-768' \
 && openssl list -signature-algorithms | grep -qi 'ML-DSA-65'
RUN python3 -m venv /opt/venv
ENV PATH=/opt/venv/bin:$PATH PYTHONPATH=/app/src
WORKDIR /app
COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir --disable-pip-version-check -r /app/requirements.txt
COPY src/ /app/src/
COPY config/ /app/config/
COPY tests/ /app/tests/
RUN useradd --uid 10001 --create-home tamv && mkdir -p /data/vault /data/manifests /data/audit /data/replay \
 && chown -R 10001:10001 /data /app
USER 10001:10001
EXPOSE 8765
CMD ["uvicorn","api:app","--app-dir","/app/src","--host","0.0.0.0","--port","8765","--no-access-log"]
