# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# 1) Build web de Expo Router con salida de servidor (dist/client + dist/server)
# ---------------------------------------------------------------------------
FROM oven/bun:1 AS web
WORKDIR /web

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY app.json tsconfig.json ./
COPY assets ./assets
COPY public ./public
COPY src ./src

RUN bunx expo export --platform web

# ---------------------------------------------------------------------------
# 2) Build de la API + SSR: dependencias y tsc
# ---------------------------------------------------------------------------
FROM node:22 AS server-build
WORKDIR /app

COPY server/package.json server/package-lock.json ./
RUN npm ci

COPY server/tsconfig.json ./
COPY server/src ./src
COPY server/migrations ./migrations

RUN npm run build
RUN npm prune --omit=dev

# ---------------------------------------------------------------------------
# 3) Runtime: Node + Fastify + Expo SSR, fotos en volumen
# ---------------------------------------------------------------------------
FROM node:22-slim AS runtime

ENV NODE_ENV=production \
    PORT=3000 \
    PHOTOS_DIR=/data/photos \
    WEB_DIST=/app/web

WORKDIR /app

COPY --from=server-build /app/package.json /app/package-lock.json ./
COPY --from=server-build /app/node_modules ./node_modules
COPY --from=server-build /app/dist ./server
COPY --from=server-build /app/migrations ./migrations
COPY --from=web /web/dist ./web

RUN mkdir -p /data/photos \
    && chown -R node:node /app /data

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Límite de heap para que un pico de memoria mate el proceso (y Docker lo
# reinicie) en vez de tumbar el VPS por swap.
CMD ["node", "--max-old-space-size=320", "server/server.js"]
