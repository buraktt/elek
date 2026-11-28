#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
swiftformat ios --config ios/.swiftformat
