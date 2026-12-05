#!/usr/bin/env bash
# Download the Cloudflare provider and initialise the OpenTofu working
# directory. The state backend is skipped on purpose: `infra-install` must work
# without R2 credentials, `tofu init` (see infra/README.md) sets it up.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/infra"

if ! command -v tofu >/dev/null 2>&1; then
  echo "tofu not found: run \`mise install\` (OpenTofu is pinned in mise.toml)" >&2
  exit 1
fi

tofu init -backend=false
