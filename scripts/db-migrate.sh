#!/usr/bin/env bash
# Apply the D1 schemas (migrations/d1/*.sql) to the dev databases.
#
#   mise run db-migrate            # local databases used by `mise run dev`
#   mise run db-migrate-remote     # the deployed dev databases
#
# Two databases, one schema file each: 0001_control.sql goes to elek-dev-control,
# 0001_data.sql to elek-dev-data. Locally both live in the state directory
# ./.wrangler/state that the Workers' dev servers share.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

root="$(pwd)"
state="$root/.wrangler/state"
mode="local"

for argument in "$@"; do
  case "$argument" in
    --local) mode="local" ;;
    --remote) mode="remote" ;;
    -h|--help)
      sed -n '2,9p' "$0"
      exit 0
      ;;
    *)
      echo "db-migrate: unknown argument $argument" >&2
      exit 2
      ;;
  esac
done

execute() {
  local database="$1"
  local file="$2"
  if [ "$mode" = "local" ]; then
    npx wrangler d1 execute "$database" --env local --local --persist-to "$state" --file "$file"
  else
    npx wrangler d1 execute "$database" --remote --file "$file"
  fi
}

echo "==> control schema ($mode): elek-dev-control"
(
  cd workers/admin-api
  execute elek-dev-control "$root/migrations/d1/0001_control.sql"
)

echo "==> data schema ($mode): elek-dev-data"
(
  cd workers/api
  execute elek-dev-data "$root/migrations/d1/0001_data.sql"
)

echo "==> done ($mode)"
