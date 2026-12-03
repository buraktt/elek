#!/usr/bin/env bash
# Typecheck both Workers. Runtime deps are installed by `npm ci` in each worker;
# the infrastructure lives in infra/ and is HCL, checked with `tofu validate`.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

(cd workers/api && npx tsc --noEmit)
(cd workers/admin-api && npx tsc --noEmit)
