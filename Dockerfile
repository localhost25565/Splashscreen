# Splashscreen multiplayer server (server/index.ts): API only, the game is hosted separately (Netlify).
# Needs DATABASE_URL (Postgres). Render sets PORT; elsewhere it defaults to 8787.
# The server uses only Bun's built-ins (its Postgres client too), so there is nothing to install.
FROM oven/bun:1-slim
WORKDIR /app
ENV NODE_ENV=production
COPY server ./server
EXPOSE 8787
CMD ["bun", "server/index.ts"]
