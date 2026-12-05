#!/usr/bin/env bash
# Seed the local Secrets Store `local-dev` that `wrangler dev` reads through
# secrets_store_secrets (both Workers use store_id "local-dev").
#
# Development values only: a throwaway RSA key pair for the API access tokens,
# fixed dummy client ids, and a random session secret. Qdrant comes from the
# root .env (QDRANT_HOSTNAME, QDRANT_API_KEY) when those are set. A secret that
# already exists is left alone, so restarts keep the same keys. To reset:
#   rm -rf .wrangler/state/v3/secrets-store/local-dev
set -euo pipefail
root="$(git rev-parse --show-toplevel)"
cd "$root"

state="$root/.wrangler/state"
store="local-dev"

wr() {
  npx wrangler secrets-store secret "$@" --persist-to "$state"
}

seed() {
  local name="$1" value="$2"
  if wr list "$store" --per-page 100 2>/dev/null | grep -w -- "$name" >/dev/null; then
    return
  fi
  echo "==> seeding $store/$name"
  wr create "$store" --name "$name" --scopes workers --value "$value" >/dev/null
}

if ! wr list "$store" --per-page 100 2>/dev/null | grep -w -- jwt_private_key >/dev/null; then
  echo "==> generating dev-only JWT key pair"
  read -r jwt_private jwt_public < <(node -e '
const { generateKeyPairSync } = require("node:crypto");
const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});
const b64 = (pem) => Buffer.from(pem, "utf8").toString("base64");
console.log(b64(privateKey) + " " + b64(publicKey));
')
  seed jwt_private_key "$jwt_private"
  seed jwt_public_key "$jwt_public"
fi

seed cloudflare_api_token "local-dev-token"
seed google_client_id "local-dev-google-client"
seed apple_client_id "local-dev-apple-client"
seed session_secret "$(node -e 'console.log(require("node:crypto").randomBytes(32).toString("hex"))')"

if [ -n "${QDRANT_HOSTNAME:-}" ]; then
  seed qdrant_hostname "$QDRANT_HOSTNAME"
fi
if [ -n "${QDRANT_API_KEY:-}" ]; then
  seed qdrant_api_key "$QDRANT_API_KEY"
fi
