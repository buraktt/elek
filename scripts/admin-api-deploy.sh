#!/usr/bin/env bash
# Deploy the Admin API Worker. It is a separate deployment from the admin SPA.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/workers/admin-api"

exec npx wrangler deploy "$@"
