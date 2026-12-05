#!/usr/bin/env bash
# Format the OpenTofu module in infra/.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/infra"

tofu fmt -recursive
