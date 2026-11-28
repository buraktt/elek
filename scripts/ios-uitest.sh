#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

if ! command -v xcodebuild >/dev/null 2>&1; then
  echo "xcodebuild is not available: iOS UI tests require macOS." >&2
  exit 1
fi

xcodebuild \
  -project ios/elek.xcodeproj \
  -scheme "${IOS_SCHEME:-development}" \
  -destination "${IOS_DESTINATION:-platform=iOS Simulator,name=iPhone 16}" \
  -derivedDataPath "${IOS_BUILD_DIR:-build/ios}" \
  -only-testing:elekUITests \
  test
