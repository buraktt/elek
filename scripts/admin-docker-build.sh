#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

if [[ ! -f admin/Dockerfile ]]; then
  echo "admin/Dockerfile does not exist: the admin source repository had no Dockerfile and its deploy target is not container-based." >&2
  exit 1
fi

docker build -f admin/Dockerfile -t elek-admin admin
