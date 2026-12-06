# Container image of the admin API Worker for the Hausmeister deployment
# (compose.yml).
#
# Production has no server outside Cloudflare: `wrangler deploy` publishes the
# Worker. This image therefore runs the same source in Wrangler's local mode,
# with the local D1 emulation in a named volume, so a deployment can preview the
# admin API with the real schemas, routes and one admin account. The build
# context is the repository root.
FROM node:24-bookworm-slim

# Wrangler and TypeScript are devDependencies, and the preview runs a dev server.
ENV NODE_ENV=development \
    WRANGLER_SEND_METRICS=false

WORKDIR /app/workers/admin-api

# Wrangler from the committed lock file, before the sources (layer cache).
COPY workers/admin-api/package.json workers/admin-api/package-lock.json ./
RUN npm ci --no-audit --no-fund && npm cache clean --force

# The Worker, plus what the start needs from the repository root: the D1 schemas
# (scripts/db-migrate.sh) and the dev-only secrets (scripts/dev-secrets.sh).
COPY workers/admin-api ./
COPY migrations /app/migrations
COPY scripts /app/scripts

WORKDIR /app
EXPOSE 8787
CMD ["bash", "scripts/compose-worker-start.sh", "admin-api"]
