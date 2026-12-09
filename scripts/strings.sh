#!/usr/bin/env bash
# Regenerate the iOS and Android string files from strings/strings.json.
# `strings.sh --check` fails when a generated file is stale (used by lint and check).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
exec node scripts/strings.mjs "$@"
