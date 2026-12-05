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

Everything runs on Cloudflare. `.github/workflows/deploy.yml` deploys it: a push
to `staging` deploys the staging environment and a push to `main` deploys
production. The job runs `mise run check`, then OpenTofu (`infra/`), binds the
D1 ids into the Worker configs, deploys the Workers and sets their secrets. The
GitHub environment (`staging` or `production`) supplies the variables and
secrets. Full topology in [`infrastructure.md`](infrastructure.md).

- **Infrastructure**: `infra-up` with `-var-file=environments/<env>.tfvars` in
  the deploy job, for every change to `infra/`. OpenTofu state lives in R2
  (`elek-tofu-state`), not in the repository.
- **API**: `mise run api-deploy -- --env <env>` runs `wrangler deploy` in
  `workers/api`. The Worker serves every request; D1 and Vectorize are reached
  over HTTPS with the Worker's vars and secrets.
- **Admin API**: `mise run admin-api-deploy -- --env <env>` deploys
  `workers/admin-api`. It is a separate Worker from the admin SPA and owns
  `/api/*` on the admin host.
- **Admin**: `mise run admin-deploy -- --env <env>` builds the SPA in `admin/`
  and deploys it as a static-assets Worker.
- **iOS**: builds and distributes through Xcode/App Store Connect. The scheme
  pre-actions copy `ios/environments/<env>/.env` and `GoogleService-Info.plist`
  into `ios/elek/`; see `ios/environments/README.md`.
- **Android**: `bundleRelease` produces the AAB for Play Console. Release signing
  is not configured in the repository.

A new environment needs no manual two-pass deploy: the job applies `infra-up`
(D1 databases, schemas, Vectorize indexes, R2 bucket) before the Workers, so the
ids exist when the configs are bound. See `infra/README.md`, "Deploy order".
Create the first back-office account with `mise run admin-api-seed -- <email>
<password>`; there are no admin credentials in the repository.
