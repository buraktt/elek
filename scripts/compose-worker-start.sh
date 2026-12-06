# Start of one API Worker container of the compose deployment (compose.yml).
#
# Usage: compose-worker-start.sh <api|admin-api> [wrangler dev arguments]
#
# A container starts with an empty state volume, so this prepares what
# `mise run dev` prepares for a local checkout: the dev-only values in the
# local-dev Secrets Store, the D1 schemas, and for the admin API one admin
# account to sign in with. Then it runs `wrangler dev` in local mode, bound to
# all interfaces so the deployment can reach the port.
set -euo pipefail

worker="${1:?usage: compose-worker-start.sh <api|admin-api> [arguments]}"
shift

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# The scripts below call `npx wrangler` from the repository root, where nothing
# is installed (the image copies the sources, there is no root package). Put the
# Workers' binary directories on PATH so npx runs the pinned wrangler instead of
# downloading one.
export PATH="$root/workers/api/node_modules/.bin:$root/workers/admin-api/node_modules/.bin:$PATH"
export WRANGLER_SEND_METRICS="${WRANGLER_SEND_METRICS:-false}"

case "$worker" in
  api)
    directory="$root/workers/api"
    port=8788
    inspector_port=9230
    ;;
  admin-api)
    directory="$root/workers/admin-api"
    port=8787
    inspector_port=9229
    ;;
  *)
    echo "compose-worker-start: unknown worker $worker" >&2
    exit 2
    ;;
esac

# One back-office account so the deployed admin app can be signed in. The
# password comes from ADMIN_PASSWORD; the sentinel `unset` (the default of the
# compose file) and an empty value mean "no password given", and then the start
# generates one and prints it, because no secret value lives in the repository.
seed_admin() {
  local email="${ADMIN_EMAIL:-admin@elek.local}"
  local password="${ADMIN_PASSWORD:-}"

  case "$password" in
    "" | unset)
      password="$(node -e 'console.log(require("node:crypto").randomBytes(12).toString("base64url"))')"
      echo "compose: no ADMIN_PASSWORD set, generated one for this start: $password"
      ;;
  esac

  echo "compose: admin account $email"
  (
    cd "$root/workers/admin-api"
    ADMIN_EMAIL="$email" ADMIN_PASSWORD="$password" node scripts/seed-admin.mjs
  )
}

# Dev-only secrets (a throwaway JWT key pair, the session secret, dummy OAuth
# client ids) in the Secrets Store that the `local` wrangler environment binds.
"$root/scripts/dev-secrets.sh"

# The D1 schemas of both databases. Every migration file is replay-safe, so a
# start on an existing state volume keeps its rows.
"$root/scripts/db-migrate.sh" --local

if [ "$worker" = "admin-api" ]; then
  seed_admin
fi

cd "$directory"
exec npx wrangler dev \
  --env local \
  --ip 0.0.0.0 \
  --port "$port" \
  --inspector-port "$inspector_port" \
  --persist-to "$root/.wrangler/state" \
  "$@"
