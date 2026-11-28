#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

mkdir -p .agents/docs/licenses

echo "=== Go"
scripts/licenses-go.sh > .agents/docs/licenses/go.csv

echo "=== npm"
(cd admin && license-checker --production --json) \
  > .agents/docs/licenses/admin.json

echo "=== Android"
scripts/licenses-android.sh || echo "Android license report failed; see the error above" >&2

echo "=== SwiftPM"
scripts/licenses-ios.sh || echo "iOS license report failed; see the error above" >&2

scripts/licenses-summary.sh
