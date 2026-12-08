#!/usr/bin/env bash
# Create or update D1 databases and their schemas, Vectorize indexes, the R2
# assets bucket, the R2 S3 credentials in the Secrets Store, and DNS (tofu apply).
# Pass the environment's tfvars:
#   mise run infra-up -- -var-file=environments/<env>.tfvars
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/infra"

# Adopt S3 secrets that already sit in the store but not in the state (for
# example the `unset` placeholders that scripts/secrets-store-sync.sh used to
# seed), so apply updates them instead of failing on a duplicate name. A secret
# that does not exist yet is created by apply.
adopt_s3_secrets() {
  local tfvars="" arg env store prefix names name key id
  for arg in "$@"; do
    case "$arg" in -var-file=*) tfvars="${arg#-var-file=}" ;; esac
  done
  [ -n "$tfvars" ] && [ -f "$tfvars" ] || return 0
  [ -n "${CLOUDFLARE_ACCOUNT_ID:-}" ] && [ -n "${CLOUDFLARE_API_TOKEN:-}" ] || return 0
  env="$(sed -n 's/^environment *= *"\(.*\)"/\1/p' "$tfvars")"
  store="$(sed -n 's/^secrets_store_id *= *"\(.*\)"/\1/p' "$tfvars")"
  [ -n "$env" ] && [ -n "$store" ] || return 0
  prefix="ELEK_$(printf '%s' "$env" | tr '[:lower:]-' '[:upper:]_')"

  names="$(printf 'header = "Authorization: Bearer %s"\n' "$CLOUDFLARE_API_TOKEN" |
    curl -sS --config - "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/secrets_store/stores/$store/secrets?per_page=100" |
    jq -r '.result[]? | select(.status != "deleted") | "\(.name) \(.id)"')"

  for key in S3_ACCESS_KEY_ID S3_SECRET_ACCESS_KEY; do
    name="${prefix}_${key}"
    id="$(printf '%s\n' "$names" | awk -v n="$name" '$1 == n { print $2 }')"
    [ -n "$id" ] || continue
    if tofu state list 2>/dev/null | grep -qxF "cloudflare_secrets_store_secret.s3[\"$key\"]"; then
      continue
    fi
    echo "adopting existing store secret $name"
    tofu import -input=false "$@" "cloudflare_secrets_store_secret.s3[\"$key\"]" \
      "$CLOUDFLARE_ACCOUNT_ID/$store/$id" ||
      echo "warning: could not import $name; apply will report the conflict" >&2
  done
}

adopt_s3_secrets "$@"

tofu apply -input=false -auto-approve "$@"
