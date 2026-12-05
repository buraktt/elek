#!/usr/bin/env bash
# API Worker dev server on port 8788; 8787 belongs to the Admin API Worker.
# Both dev servers default to inspector port 9229, so the second one fails with
# "Address already in use" unless they get distinct inspector ports.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/workers/api"

exec npx wrangler dev --env local --persist-to "$(git rev-parse --show-toplevel)/.wrangler/state" --port 8788 --inspector-port 9230 "$@"
