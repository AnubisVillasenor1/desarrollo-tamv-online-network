FROM node:24-alpine

ENV NODE_ENV=production \
    NODE_OPTIONS=--disable-proto=throw \
    TMPDIR=/tmp

WORKDIR /opt/tamv-federation-node
COPY src ./src

RUN addgroup -S tamv && adduser -S -G tamv -u 10001 tamv \
    && chown -R tamv:tamv /opt/tamv-federation-node

USER 10001:10001
EXPOSE 8080
CMD ["node", "src/agent.mjs"]
