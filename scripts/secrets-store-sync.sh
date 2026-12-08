#!/usr/bin/env bash
# Write secrets/<env>/* into the account Secrets Store, the store both Workers
# bind through secrets_store_secrets. The account has one store (a beta limit),
# so names carry the environment prefix: ELEK_<ENV>_<NAME>. secrets/shared/* is
# written unprefixed: those values (Mailjet) are the same for every environment.
# The R2 S3 credentials are not synced here: OpenTofu writes them (infra/main.tf).
# Run by an operator from a machine that has the files; CI never sees them.
#
# Usage: scripts/secrets-store-sync.sh <staging|prod>
#   CLOUDFLARE_ACCOUNT_ID  account id
#   CLOUDFLARE_API_TOKEN   token with Secrets Store Write
#   STORE_ID               store id; read from `tofu output` when unset
#
# An existing secret gets the new value (PATCH); a missing one is created (POST).
# An empty file never touches an existing value, and creates the secret only when
# it is missing: a bound secret must exist before wrangler deploys and the store
# rejects empty values, so the value is the `unset` sentinel, which both Workers'
# `optional()` reads back as unset. Every secret name bound in the Workers'
# wrangler.jsonc that is still missing afterwards is seeded the same way, so a
# deploy never fails on a missing binding (Cloudflare error 10182). Values are
# never printed.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

UNSET="unset"

die() {
  echo "secrets-store-sync: $*" >&2
  exit 1
}

env="${1:-}"
case "$env" in
  staging | prod) ;;
  *) die "usage: scripts/secrets-store-sync.sh <staging|prod>" ;;
esac
: "${CLOUDFLARE_ACCOUNT_ID:?set CLOUDFLARE_ACCOUNT_ID}"
: "${CLOUDFLARE_API_TOKEN:?set CLOUDFLARE_API_TOKEN}"
STORE_ID="${STORE_ID:-$(tofu -chdir=infra output -raw secrets_store_id)}"
[[ "$STORE_ID" =~ ^[0-9a-f]{32}$ ]] || die "STORE_ID must be 32 lowercase hex characters"

base="https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/secrets_store/stores/$STORE_ID/secrets"
body="$(mktemp)"
resp="$(mktemp)"
trap 'rm -f "$body" "$resp"' EXIT

# The Authorization header goes to curl on stdin, so the token stays out of argv.
curl_auth() {
  printf 'header = "Authorization: Bearer %s"\n' "$CLOUDFLARE_API_TOKEN" |
    curl -sS --config - -H 'Content-Type: application/json' "$@"
}

# Prints the first API error message from the last response in $resp.
api_error() {
  jq -r '.errors[0].message // "no error message"' "$resp" 2>/dev/null || echo "unreadable response"
}

status="$(curl_auth -o "$resp" -w '%{http_code}' "$base?per_page=100")"
[ "$status" = 200 ] || die "listing secrets failed (HTTP $status): $(api_error)"
[ "$(jq '.result | length' "$resp")" -lt 100 ] || die "store has 100 or more secrets; paginate before syncing"
existing="$(jq -r '.result[] | select(.status != "deleted") | "\(.name) \(.id)"' "$resp")"

synced=0

# seed_unset <secret name>: create the secret with the `unset` sentinel.
seed_unset() {
  local name="$1" status
  jq -n --arg name "$name" --arg value "$UNSET" \
    '[{name: $name, value: $value, scopes: ["workers"]}]' > "$body"
  status="$(curl_auth -X POST --data-binary "@$body" -o "$resp" -w '%{http_code}' "$base")"
  case "$status" in
    2??) jq -e '.success == true' "$resp" >/dev/null || die "created $name: API reported failure: $(api_error)" ;;
    *) die "created $name failed (HTTP $status): $(api_error)" ;;
  esac
  echo "created $name (unset)"
  existing="$(printf '%s\n%s -' "$existing" "$name")"
  synced=$((synced + 1))
}

# sync_file <path> <secret name>: create when missing, patch when present; an
# empty file leaves an existing value alone and seeds the sentinel otherwise.
sync_file() {
  local file="$1" name="$2" id status verb
  id="$(printf '%s\n' "$existing" | awk -v n="$name" '$1 == n { print $2 }')"
  if [ ! -s "$file" ]; then
    if [ -n "$id" ]; then
      echo "skipped $name (empty file, value kept)"
      return
    fi
    seed_unset "$name"
    return
  fi
  if [ -n "$id" ]; then
    jq -n --rawfile value "$file" '{value: ($value | rtrimstr("\n")), scopes: ["workers"]}' > "$body"
    status="$(curl_auth -X PATCH --data-binary "@$body" -o "$resp" -w '%{http_code}' "$base/$id")"
    verb=updated
  else
    jq -n --arg name "$name" --rawfile value "$file" \
      '[{name: $name, value: ($value | rtrimstr("\n")), scopes: ["workers"]}]' > "$body"
    status="$(curl_auth -X POST --data-binary "@$body" -o "$resp" -w '%{http_code}' "$base")"
    verb=created
  fi
  case "$status" in
    2??) jq -e '.success == true' "$resp" >/dev/null || die "$verb $name: API reported failure: $(api_error)" ;;
    *) die "$verb $name failed (HTTP $status): $(api_error)" ;;
  esac
  echo "$verb $name"
  synced=$((synced + 1))
}

prefix="ELEK_$(printf '%s' "$env" | tr '[:lower:]' '[:upper:]')_"
for file in "secrets/$env"/*; do
  [ -f "$file" ] || continue
  upper="$(basename "$file")"
  [[ "$upper" =~ ^[A-Z][A-Z0-9_]*$ ]] || die "secret file name must be UPPER_SNAKE_CASE: $upper"
  # The R2 S3 credentials are created and written by OpenTofu (infra/main.tf).
  case "$upper" in S3_ACCESS_KEY_ID | S3_SECRET_ACCESS_KEY) continue ;; esac
  sync_file "$file" "${prefix}${upper}"
done

# Shared values (Mailjet) are the same for every environment: no prefix.
for file in "secrets/shared"/*; do
  [ -f "$file" ] || continue
  upper="$(basename "$file")"
  [[ "$upper" =~ ^[A-Z][A-Z0-9_]*$ ]] || die "shared secret file name must be UPPER_SNAKE_CASE: $upper"
  sync_file "$file" "$upper"
done

# Every secret a Worker binds must exist before wrangler deploys (Cloudflare
# rejects the version with code 10182 otherwise), also when no file was supplied.
# Seed each bound name that is still missing with the `unset` sentinel; supply the
# file and run this again to give it a real value.
bound="$(grep -h '__SECRETS_STORE_ID__' workers/api/wrangler.jsonc workers/admin-api/wrangler.jsonc |
  sed -n 's/.*"secret_name": *"\([A-Z0-9_]*\)".*/\1/p' |
  awk -v p="$prefix" 'index($0, p) == 1 || index($0, "ELEK_") != 1' | sort -u)"
for name in $bound; do
  case "$name" in "${prefix}S3_ACCESS_KEY_ID" | "${prefix}S3_SECRET_ACCESS_KEY") continue ;; esac
  printf '%s\n' "$existing" | awk -v n="$name" '$1 == n { f = 1 } END { exit !f }' && continue
  seed_unset "$name"
done

echo "synced $synced secret(s) for $env"
