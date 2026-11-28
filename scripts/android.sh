#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/android"

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
export ANDROID_HOME="$SDK"
export ANDROID_SDK_ROOT="$SDK"
export PATH="$SDK/platform-tools:$PATH"

case "${1:-}" in
  build)   ./gradlew --console=plain assembleDebug ;;
  test)    ./gradlew --console=plain testDebugUnitTest ;;
  itest)   ./gradlew --console=plain connectedAndroidTest ;;
  release) ./gradlew --console=plain bundleRelease ;;
  lint)
    ./gradlew --console=plain lint
    ktlint "app/src/**/*.kt"
    ;;
  fmt)
    ktlint --format "app/src/**/*.kt"
    ;;
  *)
    echo "usage: $0 {build|test|itest|release|lint|fmt}" >&2
    exit 2
    ;;
esac
