#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

resolved="ios/elek.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved"
out=".agents/docs/licenses/ios.md"

{
  echo "# iOS Swift package licenses"
  echo
  echo "Source: \`$resolved\` (SwiftPM has no license query without a checkout; verify each package's LICENSE at the pinned revision)."
  echo
  echo "| Package | Version | Revision |"
  echo "| --- | --- | --- |"
  node -e '
    const fs = require("fs");
    const p = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    for (const pin of p.pins) {
      console.log(`| ${pin.identity} | ${pin.state.version ?? "branch"} | \`${pin.state.revision}\` |`);
    }
  ' "$resolved"
} > "$out"

cat "$out"
