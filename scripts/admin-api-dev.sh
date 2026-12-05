#!/usr/bin/env bash
# Admin API Worker dev server. The admin SPA proxies /api/* here.
set -euo pipefail
root="$(git rev-parse --show-toplevel)"
cd "$root/workers/admin-api"

exec npx wrangler dev --env local --persist-to "$root/.wrangler/state" --port 8787 --inspector-port 9229 "$@"
