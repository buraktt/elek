# Releases

[Back to the docs map](index.md).

## Build and release commands

| Product | Build | Release artifact |
| --- | --- | --- |
| API | `mise run api-build` | `bin/api`, or the container from `mise run api-docker-build` |
| iOS | `mise run ios-build` | archive with Xcode (`Product > Archive`); no fastlane in the source |
| Android | `mise run android-build` | `mise run android-release` produces the AAB |
| Admin | `mise run admin-build` | `.output/` from Nitro; `mise run admin-serve` previews it |

## Versions

Versions are per product, in the product's own file. Do not bump another
product's version in the same change.

| Product | File | Current value |
| --- | --- | --- |
| API | none | no version file in the source; add one when the first release needs it |
| iOS | `ios/elek.xcodeproj/project.pbxproj` (`MARKETING_VERSION`, `CURRENT_PROJECT_VERSION`) | 1.0 (build 1) |
| Android | `android/app/build.gradle.kts` (`versionName`, `versionCode`) | 1.0 (1) |
| Admin | none | no version field in `package.json` |

The source repositories did not bump versions, so there are no bump tasks. When
a release needs a bump, record the intended version in a file named after the
branch (for example `releases/feat-ios-badges.md`) instead of editing the shared
version file on every branch. The release commit then applies the value to the
product's version file on `main`, so parallel branches do not conflict.

## Deploy process

- **API**: `zerops.yml` at the root is the deploy definition. Zerops builds with
  `go@latest`, runs `cd cmd/api && go build -o ../../app .`, deploys `app`, and
  starts it on port 8080. The root `Dockerfile` mirrors that build for other
  container hosts.
- **iOS**: builds and distributes through Xcode/App Store Connect. The scheme
  pre-actions copy `ios/environments/<env>/.env` and `GoogleService-Info.plist`
  into `ios/elek/`; see `ios/environments/README.md`.
- **Android**: `bundleRelease` produces the AAB for Play Console. Release signing
  is not configured in the repository.
- **Admin**: the README recommends Vercel/Netlify; the source has no Dockerfile
  and no deploy config. The build output is Nitro's `.output/`. `admin-docker-build`
  fails until a Dockerfile exists.
