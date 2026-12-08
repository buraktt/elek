#!/usr/bin/env bash
# Deploy the API Worker from workers/api. Data resources (D1, Vectorize, DNS, the
# Secrets Store) come from OpenTofu (`mise run infra-up`); the Worker secrets are
# read as is from the store bound in wrangler.jsonc.
# Usage: mise run api-deploy -- --env <env>
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/workers/api"

exec npx wrangler deploy "$@"
