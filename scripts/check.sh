#!/usr/bin/env bash
# The CI gate: shared strings in sync; admin lint, build and tests; both Workers typechecked and tested;
# the OpenTofu module validated.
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
run admin-lint scripts/admin-lint.sh
run admin-build scripts/admin-build.sh
run admin-test scripts/admin-test.sh
run workers-typecheck scripts/workers-typecheck.sh
run api-test scripts/api-test.sh
run admin-api-test scripts/admin-api-test.sh
run infra-validate scripts/infra-validate.sh

exit $rc
