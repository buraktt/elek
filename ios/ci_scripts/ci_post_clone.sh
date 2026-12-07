#!/bin/bash
# Xcode Cloud post-clone step. Two untracked files do not exist in a fresh clone:
#   ios/elek/.env                              written here for the scheme's environment
#   ios/Firebase/<env>/GoogleService-Info.plist  decoded from a secret variable
# The target's "Copy Firebase configuration" build phase copies the plist into
# the app. The workflow holds the plist as a secret environment variable (the
# file, base64 encoded):
#   GOOGLE_SERVICE_INFO_PLIST_PRODUCTION for the "production" scheme
#   GOOGLE_SERVICE_INFO_PLIST_STAGING    for the "staging" scheme
# and the plain variable GOOGLE_CLIENT_ID (the iOS OAuth client id).
set -euo pipefail

IOS_DIR="$(cd "$(dirname "$0")/.." && pwd)"

# install_firebase_plist <environment> <variable name> <bundle identifier>
install_firebase_plist() {
  local environment=$1 variable=$2 bundle_identifier=$3
  local plist="$IOS_DIR/Firebase/$environment/GoogleService-Info.plist"
  mkdir -p "$(dirname "$plist")"
  printf '%s' "${!variable}" | base64 --decode > "$plist"
  plutil -lint "$plist" >/dev/null
  local found
  found=$(/usr/libexec/PlistBuddy -c 'Print :BUNDLE_ID' "$plist")
  if [ "$found" != "$bundle_identifier" ]; then
    echo "error: $variable is for '$found', not $bundle_identifier." >&2
    exit 1
  fi
}

# Install every configuration that the workflow provides.
[ -z "${GOOGLE_SERVICE_INFO_PLIST_PRODUCTION:-}" ] ||
  install_firebase_plist production GOOGLE_SERVICE_INFO_PLIST_PRODUCTION app.elek.elek
[ -z "${GOOGLE_SERVICE_INFO_PLIST_STAGING:-}" ] ||
  install_firebase_plist staging GOOGLE_SERVICE_INFO_PLIST_STAGING app.elek.elek.staging

case "${CI_XCODE_SCHEME:-}" in
  staging) ENV_NAME=staging API_URL=https://api-staging.elek.app ;;
  production) ENV_NAME=production API_URL=https://api.elek.app ;;
  *)
    echo "error: scheme '${CI_XCODE_SCHEME:-}' is not built by Xcode Cloud; use 'staging' or 'production'." >&2
    exit 1
    ;;
esac

# The configuration of the scheme that the workflow builds is required.
if [ ! -f "$IOS_DIR/Firebase/$ENV_NAME/GoogleService-Info.plist" ]; then
  echo "error: Firebase/$ENV_NAME/GoogleService-Info.plist is missing. Set the secret variable for scheme '$ENV_NAME' in the Xcode Cloud workflow." >&2
  exit 1
fi
: "${GOOGLE_CLIENT_ID:?set GOOGLE_CLIENT_ID in the Xcode Cloud workflow}"

printf 'API_URL=%s\nGOOGLE_CLIENT_ID=%s\nENV=%s\n' \
  "$API_URL" "$GOOGLE_CLIENT_ID" "$ENV_NAME" > "$IOS_DIR/elek/.env"
echo "ci_post_clone: configured $ENV_NAME"
