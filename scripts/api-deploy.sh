#!/usr/bin/env bash
# Deploy the API Worker from workers/api. Data resources (D1, Vectorize, DNS,
# secrets) come from OpenTofu: run `mise run infra-up` first.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/workers/api"

exec npx wrangler deploy "$@"
