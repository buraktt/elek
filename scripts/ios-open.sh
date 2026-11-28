#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
open ios/elek.xcodeproj
