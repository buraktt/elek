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

if [[ "$(uname -s)" == "Darwin" ]]; then
  run ios scripts/ios-build.sh
else
  echo "SKIP ios build: xcodebuild requires macOS"
fi
run android scripts/android.sh build
run admin scripts/admin-build.sh
run workers scripts/workers-typecheck.sh

exit $rc
