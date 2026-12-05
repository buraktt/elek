#!/usr/bin/env bash
# Create or reset one admin account in the control database.
# Usage: mise run admin-api-seed -- <email> <password>
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/workers/admin-api"

exec node scripts/seed-admin.mjs "$@"
