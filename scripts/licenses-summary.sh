#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

out=.agents/docs/licenses/summary.md

{
  echo "# License policy check"
  echo
  echo "Policy: allowed are MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, ISC, 0BSD, Unlicense, CC0-1.0."
  echo "Copyleft (GPL, AGPL, LGPL), source-available and non-commercial licenses are not allowed; a dependency with no license is not allowed."
  echo
  echo "## Go"
  echo
  echo '```'
  if [[ -f .agents/docs/licenses/go.csv ]]; then
    awk -F, '{print $3}' .agents/docs/licenses/go.csv | sort | uniq -c | sort -rn
  else
    echo "report missing"
  fi
  echo '```'
  echo
  echo "## npm (production dependencies)"
  echo
  echo '```'
  if [[ -f .agents/docs/licenses/admin.json ]]; then
    node -e '
      const data = require("./.agents/docs/licenses/admin.json");
      const counts = new Map();
      for (const entry of Object.values(data)) {
        for (const raw of String(entry.licenses).split(",")) {
          const license = raw.trim();
          counts.set(license, (counts.get(license) ?? 0) + 1);
        }
      }
      for (const [license, count] of [...counts].sort((a, b) => b[1] - a[1])) {
        console.log(`${count} ${license}`);
      }
    '
  else
    echo "report missing"
  fi
  echo '```'
  echo
  echo "## Android"
  echo
  echo '```'
  if [[ -f .agents/docs/licenses/android.txt ]]; then
    grep -E ' - (The Apache|Apache 2|MIT|BSD|ISC|Mozilla)' .agents/docs/licenses/android.txt \
      | sed 's/.* - //' | sort | uniq -c | sort -rn
  else
    echo "report missing"
  fi
  echo '```'
  echo
  echo "Raw output: \`android.csv\`, \`android.html\`, \`android.txt\`."
  echo
  echo "## iOS"
  echo
  echo "See \`ios.md\`; SwiftPM does not expose license metadata in \`Package.resolved\`."
} > "$out"

cat "$out"
