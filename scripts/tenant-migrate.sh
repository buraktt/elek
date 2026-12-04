#!/usr/bin/env bash
# Apply the tenant migrations (migrations/d1/NNNN_tenant*.sql) to one database.
#
#   scripts/tenant-migrate.sh <database> <wrangler d1 execute flags...>
#
#   scripts/tenant-migrate.sh elek-dev-u-<key> --remote
#   (cd workers/api && ../../scripts/tenant-migrate.sh elek-dev-tenant --env local --local --persist-to ../../.wrangler/state)
#
# 0001_tenant.sql is idempotent and always applied; it creates schema_migrations.
# Every later file runs once: a version already recorded in schema_migrations is
# skipped, because some steps (DROP COLUMN) cannot be replayed. Each of those
# files records its own version at the end.
#
# WRANGLER_COMMAND overrides the wrangler invocation (default: npx --yes wrangler).
set -euo pipefail

if [ "$#" -lt 2 ]; then
  sed -n '2,15p' "$0" >&2
  exit 2
fi

database="$1"
shift
root="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
wrangler="${WRANGLER_COMMAND:-npx --yes wrangler}"

files=("$root"/migrations/d1/[0-9][0-9][0-9][0-9]_tenant*.sql)

first="${files[0]}"
echo "    $(basename "$first")"
# shellcheck disable=SC2086
$wrangler d1 execute "$database" "$@" --file "$first"

# shellcheck disable=SC2086
applied="$(
  $wrangler d1 execute "$database" "$@" --json --command "SELECT version FROM schema_migrations" |
    node -e 'let raw="";process.stdin.on("data",(d)=>raw+=d).on("end",()=>{const rows=JSON.parse(raw)[0]?.results??[];console.log(rows.map((row)=>row.version).join(" "));});'
)"

for file in "${files[@]:1}"; do
  name="$(basename "$file")"
  version=$((10#${name:0:4}))
  if [[ " $applied " == *" $version "* ]]; then
    echo "    $name (already applied)"
    continue
  fi
  echo "    $name"
  # shellcheck disable=SC2086
  $wrangler d1 execute "$database" "$@" --file "$file"
done
