#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

rm -rf workers/api/dist workers/api/.wrangler workers/admin-api/.wrangler
rm -rf ios/build
rm -rf android/build android/app/build android/.gradle android/.kotlin
rm -rf admin/.output admin/.nitro admin/dist admin/.wrangler admin/node_modules/.vite
