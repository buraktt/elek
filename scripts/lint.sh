#!/usr/bin/env bash
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"

rc=0
run() {
  local name=$1
  shift
  echo "=== $name"
  if "$@"; then
    echo "PASS $name"
  else
    echo "FAIL $name" >&2
    rc=1
  fi
}

run strings scripts/strings.sh --check
if command -v swiftformat >/dev/null 2>&1; then
  run ios scripts/ios-lint.sh
else
  echo "SKIP ios lint: swiftformat is not installed"
fi
run android scripts/android.sh lint
run admin scripts/admin-lint.sh
run workers scripts/workers-typecheck.sh

exit $rc
