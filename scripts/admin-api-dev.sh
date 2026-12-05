#!/usr/bin/env bash
# Admin API Worker dev server. The admin SPA proxies /api/* here.
# QDRANT_HOSTNAME, QDRANT_TLS_ENABLED and QDRANT_API_KEY come from the root .env
# (loaded by mise) and override the `local` defaults of wrangler.jsonc.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/workers/admin-api"

qdrant_vars=()
for name in QDRANT_HOSTNAME QDRANT_TLS_ENABLED QDRANT_API_KEY; do
  if [ -n "${!name:-}" ]; then
    qdrant_vars+=(--var "$name:${!name}")
  fi
done

exec npx wrangler dev --env local --persist-to "$(git rev-parse --show-toplevel)/.wrangler/state" --port 8787 --inspector-port 9229 "${qdrant_vars[@]}" "$@"
