#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

# CSV columns: package, license URL, license name.
go run github.com/google/go-licenses@v1.6.0 report ./cmd/... ./pkg/... \
  --ignore elek/api
