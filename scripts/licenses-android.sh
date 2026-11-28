#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/android"

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
export ANDROID_HOME="$SDK"
export ANDROID_SDK_ROOT="$SDK"

./gradlew --console=plain :app:licenseDebugReport

report="$(find app/build/reports/licenses -name '*.csv' | head -1)"
html="$(find app/build/reports/licenses -name '*.html' | head -1)"
text="$(find app/build/reports/licenses -name '*.txt' | head -1)"
if [[ -z "$report" ]]; then
  echo "license report was not generated" >&2
  exit 1
fi
mkdir -p ../.agents/docs/licenses
cp "$report" ../.agents/docs/licenses/android.csv
if [[ -n "$html" ]]; then
  cp "$html" ../.agents/docs/licenses/android.html
fi
if [[ -n "$text" ]]; then
  cp "$text" ../.agents/docs/licenses/android.txt
fi
