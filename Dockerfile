# Splashscreen multiplayer server (server/index.ts) with the built game, for Render or any Docker host.
# Needs DATABASE_URL (Postgres). Render sets PORT; elsewhere it defaults to 8787.
FROM oven/bun:1 AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
# the game is served from the same origin as the API, so it needs no MP_SERVER_URL
RUN bun run build

FROM oven/bun:1-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/dist ./dist
COPY server ./server
EXPOSE 8787
CMD ["bun", "server/index.ts"]
