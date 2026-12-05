#!/usr/bin/env bash
# Create or update D1 databases and their schemas, Vectorize indexes, the R2
# assets bucket and DNS (tofu apply). Pass the environment's tfvars:
#   mise run infra-up -- -var-file=environments/<env>.tfvars
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/infra"

tofu apply -input=false -auto-approve "$@"
