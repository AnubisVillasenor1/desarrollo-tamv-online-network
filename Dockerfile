# syntax=docker/dockerfile:1
# TAMV Online Network: imagen de la aplicación Next.js (App Router, Node 24).
# Build:  docker build -t tamv/web .
# Run:    ver docker-compose.yml (postgres + latido-g + web). Los secretos NUNCA se hornean en la imagen.

FROM node:24-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1 PNPM_HOME=/pnpm PATH=/pnpm:$PATH
# Activa la versión exacta declarada en package.json para que --frozen-lockfile
# no falle por diferencias de versión de pnpm en el entorno de build.
RUN corepack enable && corepack prepare pnpm@12.16.1 --activate
WORKDIR /app

# Dependencias completas (para compilar).
FROM base AS deps
# pnpm-workspace.yaml NO es opcional: contiene overrides/settings que forman
# parte del lockfile. Sin él, pnpm considera el lockfile desactualizado y
# --frozen-lockfile falla con ERR_PNPM_FROZEN_LOCKFILE_WITH_OUTDATED_LOCKFILE.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=tamv-pnpm,target=/pnpm/store pnpm install --frozen-lockfile

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm run build

# Solo dependencias de producción para el runtime.
FROM base AS prod-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=tamv-pnpm,target=/pnpm/store pnpm install --frozen-lockfile --prod

FROM base AS runtime
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
RUN groupadd --system --gid 10001 tamv \
    && useradd --system --uid 10001 --gid tamv --home /app --shell /usr/sbin/nologin tamv
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/data ./data
# Lecturas en runtime: capítulos de la enciclopedia y snapshot público de evidencia.
COPY --from=build /app/docs/encyclopedia ./docs/encyclopedia
COPY --from=build /app/docs/evidence ./docs/evidence
COPY --from=build /app/migrations ./migrations
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/package.json /app/next.config.mjs ./
USER tamv
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"
# Binario directo: no usar pnpm/corepack en runtime (el usuario tamv no puede descargarlo).
CMD ["node_modules/.bin/next", "start", "-H", "0.0.0.0", "-p", "3000"]
