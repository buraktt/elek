#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

rm -rf bin build
rm -rf ios/build
rm -rf android/build android/app/build android/.gradle android/.kotlin
rm -rf admin/.output admin/.nitro admin/dist admin/node_modules/.vite
