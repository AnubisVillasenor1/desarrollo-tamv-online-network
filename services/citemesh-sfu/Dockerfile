FROM node:24-bookworm-slim AS build

ENV NODE_ENV=production \
    MEDIASOUP_FORCE_WORKER_PREBUILT_DOWNLOAD=true \
    TMPDIR=/tmp

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app/services/citemesh-sfu

COPY services/citemesh-sfu/package.json ./package.json
RUN MEDIASOUP_FORCE_WORKER_PREBUILT_DOWNLOAD=true npm install --no-audit --no-fund

COPY services/citemesh-sfu/src ./src
COPY services/citemesh-sfu/public ./public
COPY services/isabella/src/fabric/citemesh.ts /app/services/isabella/src/fabric/citemesh.ts
COPY services/isabella/src/fabric/citemesh-media-mesh.ts /app/services/isabella/src/fabric/citemesh-media-mesh.ts

RUN npm run check && npm run build

FROM node:24-bookworm-slim AS runtime

ENV NODE_ENV=production \
    TMPDIR=/tmp

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 10001 citemesh \
    && useradd --system --uid 10001 --gid citemesh --home-dir /nonexistent --shell /usr/sbin/nologin citemesh

WORKDIR /app/services/citemesh-sfu

COPY --from=build --chown=10001:10001 /app/services/citemesh-sfu/package.json ./package.json
COPY --from=build --chown=10001:10001 /app/services/citemesh-sfu/node_modules ./node_modules
COPY --from=build --chown=10001:10001 /app/services/citemesh-sfu/dist ./dist
COPY --from=build --chown=10001:10001 /app/services/citemesh-sfu/public ./public

USER 10001:10001

EXPOSE 8080/tcp
EXPOSE 40000-49999/udp

STOPSIGNAL SIGTERM
CMD ["node", "dist/server.mjs"]
