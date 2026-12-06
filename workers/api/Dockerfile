# Container image of the API Worker for the Hausmeister deployment (compose.yml).
#
# Production has no server outside Cloudflare: `wrangler deploy` publishes the
# Worker. This image therefore runs the same source in Wrangler's local mode,
# with the local D1 emulation in a named volume, so a deployment can preview the
# API with the real schemas and routes. The build context is the repository root.
FROM node:24-bookworm-slim

# Wrangler and TypeScript are devDependencies, and the preview runs a dev server.
ENV NODE_ENV=development \
    WRANGLER_SEND_METRICS=false

WORKDIR /app/workers/api

# Wrangler from the committed lock file, before the sources (layer cache).
COPY workers/api/package.json workers/api/package-lock.json ./
RUN npm ci --no-audit --no-fund && npm cache clean --force

# The Worker, plus what the start needs from the repository root: the D1 schemas
# (scripts/db-migrate.sh) and the dev-only secrets (scripts/dev-secrets.sh).
COPY workers/api ./
COPY migrations /app/migrations
COPY scripts /app/scripts

WORKDIR /app
EXPOSE 8788
CMD ["bash", "scripts/compose-worker-start.sh", "api"]
