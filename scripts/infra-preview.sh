#!/usr/bin/env bash
# Preview the Cloudflare stack changes of the configured environment (tofu plan).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/infra"

tofu plan -input=false "$@"
