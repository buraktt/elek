#!/usr/bin/env bash
# Create or update D1 databases and their schemas, Vectorize indexes, DNS and
# Worker secrets (tofu apply).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/infra"

tofu apply -input=false -auto-approve "$@"
