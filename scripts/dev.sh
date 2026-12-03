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

scripts/api-dev.sh &
pids+=($!)
scripts/admin-dev.sh &
pids+=($!)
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
