#!/usr/bin/env bash
# Upload the Worker secrets of one environment with `wrangler secret put`.
# Values come from SECRET_<NAME> environment variables, which the deploy
# workflow fills from the GitHub environment. Required secrets must be set;
# optional ones are skipped when empty. Values go to wrangler on stdin only:
# they are never written to a file or echoed.
#
# Usage: scripts/worker-secrets.sh <staging|prod>
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

env_name=${1:?usage: worker-secrets.sh <staging|prod>}
case "$env_name" in
  staging | prod) ;;
  *)
    echo "unknown environment: $env_name" >&2
    exit 2
    ;;
esac

# put <worker dir> <required|optional> <NAME>...
put() {
  local dir=$1 kind=$2 name var value
  shift 2
  for name in "$@"; do
    var="SECRET_${name}"
    value="${!var-}"
    if [[ -z "$value" ]]; then
      if [[ "$kind" == required ]]; then
        echo "missing required secret ${name} (GitHub secret for ${dir})" >&2
        exit 1
      fi
      echo "skip ${name} for ${dir}: not set"
      continue
    fi
    printf '%s' "$value" | (cd "$dir" && npx wrangler secret put "$name" --env "$env_name" >/dev/null)
    echo "set ${name} on ${dir} (${env_name})"
  done
}

put workers/api required \
  CLOUDFLARE_API_TOKEN JWT_PRIVATE_KEY JWT_PUBLIC_KEY GOOGLE_CLIENT_ID APPLE_CLIENT_ID \
  S3_ACCESS_KEY_ID S3_SECRET_ACCESS_KEY EMBEDDINGS_URL EMBEDDINGS_MODEL
put workers/api optional \
  FCM_SERVICE_ACCOUNT_JSON MAILJET_API_KEY MAILJET_API_SECRET \
  MAILJET_DEFAULT_FROM_EMAIL MAILJET_DEFAULT_FROM_NAME

put workers/admin-api required SESSION_SECRET QDRANT_API_KEY QDRANT_HOSTNAME
