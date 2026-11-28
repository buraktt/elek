#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

echo "=== working tree"
gitleaks dir . --no-banner --redact --config .gitleaks.toml

echo "=== git history"
gitleaks git . --no-banner --redact --config .gitleaks.toml
