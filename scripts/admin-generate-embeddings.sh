#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/admin"
npm run generate-embeddings
