#!/usr/bin/env bash
# Unit tests for the API Worker (node:test, no deps).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/workers/api"

npm test
