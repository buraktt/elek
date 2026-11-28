#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

unformatted="$(gofmt -l cmd pkg)"
if [[ -n "$unformatted" ]]; then
  echo "gofmt required for:" >&2
  echo "$unformatted" >&2
  exit 1
fi

golangci-lint run ./...
