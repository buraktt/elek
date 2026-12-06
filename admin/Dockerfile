# Container image of the admin app for the Hausmeister deployment (compose.yml).
#
# The production topology puts the SPA and the admin API on one origin
# (sifter-<env>.elek.app and sifter-<env>.elek.app/api/*, see wrangler.jsonc).
# The final image does the same: Caddy serves the built SPA and proxies /api/*
# to the admin-api service, so the SPA's relative /api/... calls need no CORS and
# the session cookie stays first-party.
FROM node:24-bookworm-slim AS build

# Vite and the plugins are devDependencies, and `npm run build` needs them.
ENV NODE_ENV=development

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund && npm cache clean --force

COPY . .
RUN npm run build

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist/client /srv
EXPOSE 3000
