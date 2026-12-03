#!/usr/bin/env bash
# Check the OpenTofu module in infra/: formatting always, the plan schema only
# when the provider is already installed (`mise run infra-install`), because
# `tofu validate` without it downloads the provider from the network.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/infra"

tofu fmt -check -recursive

if [[ -d .terraform ]]; then
  tofu validate
else
  echo "SKIP tofu validate: run mise run infra-install first" >&2
fi
