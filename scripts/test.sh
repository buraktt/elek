#!/usr/bin/env bash
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"

brief=0
for arg in "$@"; do
  [[ "$arg" == "--brief" ]] && brief=1
done

declare -A result

run_one() {
  local name=$1
  shift
  local rc
  if [[ $brief -eq 1 ]]; then
    local output
    output=$("$@" 2>&1)
    rc=$?
    if [[ $rc -ne 0 ]]; then
      echo "--- $name output (tail) ---" >&2
      printf '%s\n' "$output" | tail -n 40 >&2
    fi
  else
    "$@"
    rc=$?
  fi
  if [[ $rc -eq 0 ]]; then result[$name]=PASS; else result[$name]=FAIL; fi
}

run_one api scripts/api-test.sh
if [[ "$(uname -s)" == "Darwin" ]]; then
  run_one ios scripts/ios-test.sh
else
  echo "SKIP ios test: xcodebuild requires macOS"
  result[ios]=SKIP
fi
run_one android scripts/android.sh test
run_one admin scripts/admin-test.sh
run_one admin-api scripts/admin-api-test.sh

echo
echo "test summary:"
rc=0
for product in api ios android admin admin-api; do
  printf '  %-8s %s\n' "$product" "${result[$product]:-SKIP}"
  [[ "${result[$product]:-SKIP}" == "FAIL" ]] && rc=1
done
exit $rc
