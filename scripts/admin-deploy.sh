#!/usr/bin/env bash
# Build the admin SPA and deploy it as a static-assets Worker.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

npm --prefix admin run build
cd admin
exec npx wrangler deploy "$@"
