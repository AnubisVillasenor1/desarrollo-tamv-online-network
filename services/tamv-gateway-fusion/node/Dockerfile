# Frontal Node (gateway.mjs) endurecido. NO PROBADO aqui (sin Docker, Node 20 en el entorno).
FROM node:22-alpine@sha256:<FIJAR_DIGEST_TRAS_REVISION>
WORKDIR /app
COPY package.json gateway.mjs ./
RUN mkdir -p /data && chown node:node /data
ENV NODE_ENV=production TAMV_CONFIG=/config/config.json
EXPOSE 8787
USER node
HEALTHCHECK --interval=15s --timeout=3s CMD wget -qO- http://127.0.0.1:8787/healthz || exit 1
CMD ["node", "gateway.mjs"]
