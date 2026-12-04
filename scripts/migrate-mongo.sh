#!/usr/bin/env bash
# Import a MongoDB database or a mongoexport dump into the D1 layout.
#
#   scripts/migrate-mongo.sh --help
#   scripts/migrate-mongo.sh --input dumps/elek --out out --tenant-ids tenants.json
#   scripts/migrate-mongo.sh --mongo-uri "$MONGO_URI" --mongo-db elek --apply --env prod
#
# The tool lives in migrations/mongo-to-d1 (run npm install there once).
set -euo pipefail
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/../migrations/mongo-to-d1"

exec node index.mjs "$@"
