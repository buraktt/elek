#!/usr/bin/env bash
# Admin API Worker dev server. The admin SPA proxies /api/* here.
# QDRANT_HOSTNAME and QDRANT_API_KEY are secret bindings of the local-dev Secrets
# Store (scripts/dev-secrets.sh seeds them from the root .env). QDRANT_TLS_ENABLED
# is a plain var: the root .env value overrides the `local` default of wrangler.jsonc.
set -euo pipefail
root="$(git rev-parse --show-toplevel)"
cd "$root/workers/admin-api"

args=(--env local --persist-to "$root/.wrangler/state" --port 8787 --inspector-port 9229)
if [ -n "${QDRANT_TLS_ENABLED:-}" ]; then
  args+=(--var "QDRANT_TLS_ENABLED:${QDRANT_TLS_ENABLED}")
fi

exec npx wrangler dev "${args[@]}" "$@"
