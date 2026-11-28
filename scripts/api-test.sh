#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
export GOFLAGS="${GOFLAGS:--count=1}"
# Explicit packages: admin/node_modules contains Go files that ./... would pick up.
go test ./cmd/... ./pkg/...
