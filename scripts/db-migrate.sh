#!/usr/bin/env bash
# Apply the D1 schemas (migrations/d1/*.sql).
#
#   mise run db-migrate            # local databases used by `mise run dev`
#   mise run db-migrate-remote     # the deployed dev databases
#
# Local: the control database and the single local tenant database
# (`elek-dev-tenant`) that stands in for every per-user database, in the shared
# state directory `./.wrangler/state` used by both Workers' dev servers.
#
# Remote: the control database only. Tenant databases are per user and are
# created and migrated by the API Worker at registration (`provisionTenant`); a
# new tenant schema version needs `mise run db-migrate-remote -- --tenants`
# (see migrations/d1/README.md).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

root="$(pwd)"
state="$root/.wrangler/state"
mode="local"
tenants="0"

for argument in "$@"; do
  case "$argument" in
    --local) mode="local" ;;
    --remote) mode="remote" ;;
    --tenants) tenants="1" ;;
    -h|--help)
      sed -n '2,14p' "$0"
      exit 0
      ;;
    *)
      echo "db-migrate: unknown argument $argument" >&2
      exit 2
      ;;
  esac
done

control_db="elek-dev-control"
tenant_db="elek-dev-tenant"

execute() {
  local database="$1"
  local file="$2"
  if [ "$mode" = "local" ]; then
    # shellcheck disable=SC2086
    npx wrangler d1 execute "$database" --env local --local --persist-to "$state" --file "$file"
  else
    # shellcheck disable=SC2086
    npx wrangler d1 execute "$database" --remote --file "$file"
  fi
}

echo "==> control schema ($mode): $control_db"
(
  cd workers/admin-api
  execute "$control_db" "$root/migrations/d1/0001_control.sql"
)

if [ "$mode" = "local" ]; then
  echo "==> tenant schema ($mode): $tenant_db (stands in for every tenant database)"
  (
    cd workers/api
    "$root/scripts/tenant-migrate.sh" "$tenant_db" --env local --local --persist-to "$state"
  )
elif [ "$tenants" = "1" ]; then
  echo "==> tenant schema (remote) for every registered tenant"
  # The registry is the only source of tenant database names.
  names="$(
    cd workers/admin-api
    npx wrangler d1 execute "$control_db" --remote --json \
      --command "SELECT d1_database_name FROM tenants ORDER BY tenant_key" \
      | node -e 'let raw="";process.stdin.on("data",(d)=>raw+=d).on("end",()=>{const parsed=JSON.parse(raw);const rows=parsed[0]?.results??[];for(const row of rows)console.log(row.d1_database_name);});'
  )"
  if [ -z "$names" ]; then
    echo "    no tenants registered yet, nothing to do"
  fi
  while IFS= read -r name; do
    [ -z "$name" ] && continue
    echo "    -> $name"
    (
      cd workers/api
      "$root/scripts/tenant-migrate.sh" "$name" --remote
    )
  done <<< "$names"
fi

echo "==> done ($mode)"
