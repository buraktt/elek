#!/usr/bin/env bash
# Unit tests for the Admin API Worker's pure helpers (node:test, no deps).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/workers/admin-api"

npm test
