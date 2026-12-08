#!/bin/bash

# Apply the pending version bumps and commit. One commit for each product.
#
# A task branch does not change the version files. `version-bump.sh` records
# the wanted bump in version-bumps/<product>/<branch>.txt. Run this script on
# the base branch (staging or main) after a merge. For each product it reads
# all pending files, applies the highest bump one time, deletes the files and
# commits. It creates no git tag and does not push.
#
# The highest pending bump wins: major > minor > patch > build.
#   - api, admin-api, admin: "version" in package.json and package-lock.json.
#   - ios: MARKETING_VERSION and CURRENT_PROJECT_VERSION in project.pbxproj.
#   - android: versionName and versionCode in app/build.gradle.kts.
#   - every product: the VERSION file in its directory (workers/api,
#     workers/admin-api, admin, ios, android) holds the version (x.y.z, no
#     build number) and changes with it.
# For ios and android, every bump (also `build`) raises the build number by
# one: the stores need a build number higher than every earlier upload.
#
# Usage: ./scripts/version-release.sh

set -euo pipefail

if [ $# -ne 0 ]; then
    echo "Usage: $0"
    exit 1
fi

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

PBXPROJ="ios/elek.xcodeproj/project.pbxproj"
GRADLE="android/app/build.gradle.kts"

# Print the one value that all lines of a file have for a setting.
unique_value() {
    local file=$1 pattern=$2 values
    values=$(perl -ne "print \"\$1\n\" if /$pattern/" "$file" | sort -u)
    if [ -z "$values" ] || [ "$(echo "$values" | wc -l)" -ne 1 ]; then
        echo "Error: $file has no single value for $pattern:" >&2
        echo "${values:-(none)}" >&2
        exit 1
    fi
    echo "$values"
}

# Print the highest bump type in the pending files.
highest_bump() {
    local best=build level pending
    for pending in "$@"; do
        level=$(tr -d '[:space:]' < "$pending")
        case "$level" in
            major) best=major ;;
            minor) [ "$best" = major ] || best=minor ;;
            patch) case "$best" in major|minor) ;; *) best=patch ;; esac ;;
            build) ;;
            *)
                echo "Error: $pending has the invalid bump type '$level'." >&2
                exit 1
                ;;
        esac
    done
    echo "$best"
}

# Print the new x.y or x.y.z version for a bump type.
next_version() {
    local current=$1 bump=$2 major minor patch
    IFS='.' read -r major minor patch <<< "$current"
    patch=${patch:-0}
    if ! [[ "${major:-}" =~ ^[0-9]+$ && "${minor:-}" =~ ^[0-9]+$ && "$patch" =~ ^[0-9]+$ ]]; then
        echo "Error: invalid version '$current'. Expected x.y or x.y.z" >&2
        exit 1
    fi
    case "$bump" in
        major) major=$((major + 1)); minor=0; patch=0 ;;
        minor) minor=$((minor + 1)); patch=0 ;;
        patch) patch=$((patch + 1)) ;;
    esac
    echo "$major.$minor.$patch"
}

for product in api admin-api admin ios android; do
    dir="version-bumps/$product"
    shopt -s nullglob
    pending=("$dir"/*.txt)
    shopt -u nullglob
    if [ ${#pending[@]} -eq 0 ]; then
        echo "No pending $product version bump."
        continue
    fi
    bump=$(highest_bump "${pending[@]}")
    export NEW_VERSION NEW_BUILD

    case "$product" in
        api|admin-api|admin)
            if [ "$product" = api ]; then pkg=workers/api; fi
            if [ "$product" = admin-api ]; then pkg=workers/admin-api; fi
            if [ "$product" = admin ]; then pkg=admin; fi
            files=("$pkg/package.json" "$pkg/package-lock.json")
            current=$(unique_value "$pkg/package.json" '^  "version": "([^"]+)"')
            NEW_VERSION=$(next_version "$current" "$bump")
            perl -pi -e 'if (!$done && s/^(  "version": ")[^"]+"/$1$ENV{NEW_VERSION}"/) { $done = 1 }' "$pkg/package.json"
            # The lock file holds the version twice: the root and packages[""].
            perl -0pi -e 's/^(\{\s*"name": "[^"]+",\s*"version": ")[^"]+"/$1$ENV{NEW_VERSION}"/;
                          s/("packages": \{\s*"": \{\s*"name": "[^"]+",\s*"version": ")[^"]+"/$1$ENV{NEW_VERSION}"/' "$pkg/package-lock.json"
            files+=("$pkg/VERSION")
            printf '%s\n' "$NEW_VERSION" > "$pkg/VERSION"
            summary="$current -> $NEW_VERSION"
            ;;
        ios)
            files=("$PBXPROJ")
            current=$(unique_value "$PBXPROJ" '^\s*MARKETING_VERSION = ([^;]+);')
            build=$(unique_value "$PBXPROJ" '^\s*CURRENT_PROJECT_VERSION = ([^;]+);')
            NEW_VERSION=$(next_version "$current" "$bump")
            [ "$bump" = build ] && NEW_VERSION=$current
            NEW_BUILD=$((build + 1))
            perl -pi -e 's/^(\s*CURRENT_PROJECT_VERSION = )[^;]+;/$1$ENV{NEW_BUILD};/;
                          s/^(\s*MARKETING_VERSION = )[^;]+;/$1$ENV{NEW_VERSION};/' "$PBXPROJ"
            files+=("ios/VERSION")
            printf '%s\n' "$NEW_VERSION" > ios/VERSION
            summary="$current ($build) -> $NEW_VERSION ($NEW_BUILD)"
            ;;
        android)
            files=("$GRADLE")
            current=$(unique_value "$GRADLE" '^\s*versionName = "([^"]+)"')
            build=$(unique_value "$GRADLE" '^\s*versionCode = (\d+)')
            NEW_VERSION=$(next_version "$current" "$bump")
            [ "$bump" = build ] && NEW_VERSION=$current
            NEW_BUILD=$((build + 1))
            perl -pi -e 's/^(\s*versionCode = )\d+/$1$ENV{NEW_BUILD}/;
                          s/^(\s*versionName = )"[^"]+"/$1"$ENV{NEW_VERSION}"/' "$GRADLE"
            files+=("android/VERSION")
            printf '%s\n' "$NEW_VERSION" > android/VERSION
            summary="$current ($build) -> $NEW_VERSION ($NEW_BUILD)"
            ;;
    esac

    echo "Bumped $product version: $summary ($bump)"
    rm -f -- "${pending[@]}"
    # Commit only these paths: other staged changes stay out of the commit.
    git add -A -- "${files[@]}" "$dir"
    git commit -q -m "chore($product): bump $product version to $NEW_VERSION" -- "${files[@]}" "$dir"
done

echo "Done."
