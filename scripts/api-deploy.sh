#!/usr/bin/env bash
# Deploy the API Worker from workers/api. Data resources (D1, Vectorize, DNS)
# come from OpenTofu (`mise run infra-up`); Worker secrets are set by
# scripts/worker-secrets.sh in CI. Usage: mise run api-deploy -- --env <env>
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/workers/api"

exec npx wrangler deploy "$@"
