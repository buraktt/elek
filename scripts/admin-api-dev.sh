#!/usr/bin/env bash
# Admin API Worker dev server. The admin SPA proxies /api/* here.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/workers/admin-api"

exec npx wrangler dev --port 8787 "$@"
