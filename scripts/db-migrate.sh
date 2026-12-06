#!/usr/bin/env bash
# Apply the D1 schemas (migrations/d1/*.sql) to the dev databases.
#
#   mise run db-migrate            # local databases used by `mise run dev`
#   mise run db-migrate-remote     # the deployed dev databases
#
# Two databases: every *_control.sql file (in numeric order) goes to
# elek-dev-control, every *_data.sql file to elek-dev-data. Locally both live in
# the state directory ./.wrangler/state that the Workers' dev servers share.
set -euo pipefail

# The root from the script's own place, not from git: the deployment image
# (compose.yml) copies the scripts without a .git directory.
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"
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

control_files=("$root"/migrations/d1/*_control*.sql)
data_files=("$root"/migrations/d1/*_data*.sql)

echo "==> control schema ($mode): elek-dev-control"
(
  cd workers/admin-api
  for file in "${control_files[@]}"; do
    execute elek-dev-control "$file"
  done
)

echo "==> data schema ($mode): elek-dev-data"
(
  cd workers/api
  for file in "${data_files[@]}"; do
    execute elek-dev-data "$file"
  done
)

echo "==> done ($mode)"
