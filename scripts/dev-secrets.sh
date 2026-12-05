#!/usr/bin/env bash
# Seed the local Secrets Store `local-dev` that `wrangler dev` reads through
# secrets_store_secrets (both Workers use store_id "local-dev").
#
# Development values only: a throwaway RSA key pair for the API access tokens,
# fixed dummy client ids, and a random session secret. Qdrant comes from the
# root .env (QDRANT_HOSTNAME, QDRANT_API_KEY) when those are set. A secret that
# already exists is left alone, so restarts keep the same keys. To reset:
#   rm -rf .wrangler/state/v3/secrets-store/local-dev
#
# Names follow the deployed convention, ELEK_LOCAL_<NAME>; only the Mailjet
# values are shared and unprefixed, and local dev does not seed them.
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

if ! wr list "$store" --per-page 100 2>/dev/null | grep -w -- ELEK_LOCAL_JWT_PRIVATE_KEY >/dev/null; then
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
  seed ELEK_LOCAL_JWT_PRIVATE_KEY "$jwt_private"
  seed ELEK_LOCAL_JWT_PUBLIC_KEY "$jwt_public"
fi

seed ELEK_LOCAL_GOOGLE_CLIENT_ID "local-dev-google-client"
seed ELEK_LOCAL_APPLE_CLIENT_ID "local-dev-apple-client"
seed ELEK_LOCAL_SESSION_SECRET "$(node -e 'console.log(require("node:crypto").randomBytes(32).toString("hex"))')"

if [ -n "${QDRANT_HOSTNAME:-}" ]; then
  seed ELEK_LOCAL_QDRANT_HOSTNAME "$QDRANT_HOSTNAME"
fi
if [ -n "${QDRANT_API_KEY:-}" ]; then
  seed ELEK_LOCAL_QDRANT_API_KEY "$QDRANT_API_KEY"
fi
