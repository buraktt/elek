# Releases

[Back to the docs map](index.md).

## Build and release commands

| Product | Build | Release artifact |
| --- | --- | --- |
| API | none (typecheck and tests: `mise run workers-typecheck`, `mise run api-test`) | Worker bundle published by `wrangler deploy`; no file artifact |
| iOS | `mise run ios-build` | archive with Xcode (`Product > Archive`); no fastlane in the source |
| Android | `mise run android-build` | `mise run android-release` produces the AAB |
| Admin | `mise run admin-build` | `admin/dist/client`; `mise run admin-serve` previews it |

## Versions

Versions are per product, in the product's own file. Do not bump another
product's version in the same change.

| Product | File | Current value |
| --- | --- | --- |
| API | `workers/api/package.json` (`version`) | 0.1.0 |
| iOS | `ios/elek.xcodeproj/project.pbxproj` (`MARKETING_VERSION`, `CURRENT_PROJECT_VERSION`) | 1.0 (build 1) |
| Android | `android/app/build.gradle.kts` (`versionName`, `versionCode`) | 1.0 (1) |
| Admin | none | no version field in `package.json` |

The source repositories did not bump versions, so there are no bump tasks. When
a release needs a bump, record the intended version in a file named after the
branch (for example `releases/feat-ios-badges.md`) instead of editing the shared
version file on every branch. The release commit then applies the value to the
product's version file on `main`, so parallel branches do not conflict.

## Deploy process

Everything runs on Cloudflare and is deployed with Wrangler. The data resources
(D1 databases and schemas, Vectorize indexes, DNS, Worker secrets) are OpenTofu
resources in `infra/`; the Worker code and routes are Wrangler deployments. Full topology in
[`infrastructure.md`](infrastructure.md).

- **Infrastructure**: `mise run infra-install` once, `mise run infra-up` for
  every change to `infra/` or `infra/tenants.yaml`. OpenTofu state lives in R2,
  not in the repository.
- **API**: `mise run api-deploy` runs `wrangler deploy` in `workers/api`. The
  Worker serves every request; D1 and Vectorize are reached over HTTPS with the
  secrets from `infra/`.
- **Admin API**: `mise run admin-api-deploy` deploys `workers/admin-api`. It is a
  separate Worker from the admin SPA and owns `/api/*` on the admin host.
- **Admin**: `mise run admin-deploy` builds the SPA and deploys
  `workers/admin` as a static-assets Worker.
- **iOS**: builds and distributes through Xcode/App Store Connect. The scheme
  pre-actions copy `ios/environments/<env>/.env` and `GoogleService-Info.plist`
  into `ios/elek/`; see `ios/environments/README.md`.
- **Android**: `bundleRelease` produces the AAB for Play Console. Release signing
  is not configured in the repository.

Deploy order on a fresh environment: `infra-up` (D1 databases and schemas,
Vectorize indexes), deploy the Workers, then set the three secret variables and
re-run `infra-up` so `wrangler secret put` finds them (see
`infra/README.md`, "First deploy of an environment"). Create the first
back-office account with `mise run admin-api-seed -- <email> <password>`; there
are no admin credentials in the repository.
