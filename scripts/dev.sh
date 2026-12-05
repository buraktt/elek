#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

pids=()
cleanup() {
  trap - INT TERM EXIT
  for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null || true; done
  wait 2>/dev/null || true
}
trap cleanup INT TERM EXIT

# Dev-only secrets (JWT key pair, session secret) and the D1 schemas, which
# `wrangler dev` does not create on its own.
scripts/dev-secrets.sh
scripts/db-migrate.sh --local

scripts/api-dev.sh &
pids+=($!)
scripts/admin-dev.sh &
pids+=($!)

# Both Workers share one local D1 state directory, and two workerd processes
# opening the same SQLite file at the same moment can fail with SQLITE_BUSY. Let
# the API Worker finish its start-up before the admin API Worker opens the same
# databases.
wait_for_api() {
  local url="http://localhost:${API_PORT:-8788}/health"
  for _ in $(seq 1 120); do
    if curl -fsS -o /dev/null "$url" 2>/dev/null; then
      return 0
    fi
    sleep 1
  done
  echo "dev: the API Worker did not become ready at $url" >&2
  return 1
}

wait_for_api

scripts/admin-api-dev.sh &
pids+=($!)

# `wait -n` needs bash 4.3+, and macOS ships bash 3.2. Poll the children
# instead and exit as soon as one of them exits, with its status.
while :; do
  for pid in "${pids[@]}"; do
    if ! kill -0 "$pid" 2>/dev/null; then
      status=0
      wait "$pid" || status=$?
      exit "$status"
    fi
  done
  sleep 1
done
