#!/bin/bash

# Record the wanted version bump of one product and commit.
#
# This script does NOT change a version file. Every task branch would write the
# same next number, and the branches would conflict. Instead, it writes the
# bump type in one file for each branch: version-bumps/<product>/<branch>.txt.
# The file names differ, so the files never conflict. After the merge,
# scripts/version-release.sh applies the highest pending bump of each product
# one time.
#
# Run the script again on the same branch to change the bump type. The new type
# replaces the old one.
#
# Usage: ./scripts/version-bump.sh <api|admin-api|admin|ios|android> <major|minor|patch|build>
# `build` is valid only for ios and android: it raises only the build number.

set -euo pipefail

if [ $# -ne 2 ]; then
    echo "Usage: $0 <api|admin-api|admin|ios|android> <major|minor|patch|build>"
    exit 1
fi

PRODUCT=$1
BUMP_TYPE=$2
case "$PRODUCT" in
    api|admin-api|admin|ios|android) ;;
    *)
        echo "Error: Invalid product '$PRODUCT'. Use api, admin-api, admin, ios or android."
        exit 1
        ;;
esac
case "$BUMP_TYPE" in
    major|minor|patch) ;;
    build)
        case "$PRODUCT" in
            ios|android) ;;
            *)
                echo "Error: 'build' is valid only for ios and android."
                exit 1
                ;;
        esac
        ;;
    *)
        echo "Error: Invalid bump type. Use 'major', 'minor', 'patch', or 'build'."
        exit 1
        ;;
esac

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

BRANCH=$(git symbolic-ref --short -q HEAD || true)
if [ -z "$BRANCH" ]; then
    echo "Error: HEAD is not on a branch."
    exit 1
fi

# One file for each branch. A slash in the branch name becomes a dash.
NAME=$(printf '%s' "$BRANCH" | tr -c 'A-Za-z0-9._-' '-')
FILE="version-bumps/$PRODUCT/$NAME.txt"

mkdir -p "$(dirname "$FILE")"
echo "$BUMP_TYPE" > "$FILE"

echo "Recorded the $PRODUCT '$BUMP_TYPE' bump in $FILE."
echo "The version files change after the merge, in scripts/version-release.sh."

# Commit only this file: other staged changes stay out of the commit.
git add -- "$FILE"
git commit -q -m "chore($PRODUCT): record $BUMP_TYPE version bump" -- "$FILE"

echo "Done."
