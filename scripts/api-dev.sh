#!/usr/bin/env bash
# API Worker dev server on port 8788; 8787 belongs to the Admin API Worker.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/workers/api"

exec npx wrangler dev --port 8788 "$@"
