#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/admin"
exec npm run dev
