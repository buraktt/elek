#!/usr/bin/env bash
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"

rc=0
run() {
  local name=$1
  shift
  echo "=== $name"
  if "$@"; then echo "PASS $name"; else echo "FAIL $name" >&2; rc=1; fi
}

run infra scripts/infra-fmt.sh
if [[ "$(uname -s)" == "Darwin" ]]; then
  run ios scripts/ios-fmt.sh
else
  echo "SKIP ios fmt: swiftformat requires macOS"
fi
run android scripts/android.sh fmt
run admin scripts/admin-fmt.sh

exit $rc
