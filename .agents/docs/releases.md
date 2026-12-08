# Releases

[Back to the docs map](index.md).

## Build and release commands

| Product | Build | Release artifact |
| --- | --- | --- |
| API | none (typecheck and tests: `mise run workers-typecheck`, `mise run api-test`) | Worker bundle published by `wrangler deploy`; no file artifact |
| iOS | `mise run ios-build` | Xcode Cloud workflow per app (`staging`, `production` scheme) uploads to App Store Connect; manual: archive the scheme in Xcode |
| Android | `mise run android-build` | `mise run android-release` produces the staging and production AABs; `-- staging` / `-- production` builds one |
| Admin | `mise run admin-build` | `admin/dist/client`; `mise run admin-serve` previews it |

## Versions

Versions are per product, in the product's own file. A task branch never edits
a version file: every branch would write the same next number and conflict.

| Product | File | Current value |
| --- | --- | --- |
| API | `workers/api/VERSION`, `workers/api/package.json` and lock (`version`) | 0.1.0 |
| Admin API | `workers/admin-api/VERSION`, `workers/admin-api/package.json` and lock (`version`) | 0.1.0 |
| Admin | `admin/VERSION`, `admin/package.json` and lock (`version`) | 0.1.0 |
| iOS | `ios/VERSION`, `ios/elek.xcodeproj/project.pbxproj` (`MARKETING_VERSION`, `CURRENT_PROJECT_VERSION`) | 0.1.0 (build 1) |
| Android | `android/VERSION`, `android/app/build.gradle.kts` (`versionName`, `versionCode`) | 0.1.0 (1) |

- A branch records its bump with `mise run version-bump -- <product> <major|minor|patch|build>`.
  It writes `version-bumps/<product>/<branch>.txt` and commits only that file.
  `build` is valid only for `ios` and `android`. Run it again on the same
  branch to replace the type.
- After the merge, on `staging` or `main`, run `mise run version-release`
  (`scripts/version-release.sh`). On `staging`,
  `.github/workflows/version-release.yml` runs it on every push and pushes the
  commits back; that push starts no deploy. For each product the script
  applies the highest pending bump (major > minor > patch > build) one time,
  deletes the pending files and makes one commit. It creates no tag and does
  not push.
- For `ios` and `android`, every bump (also `build`) raises the build number
  by one. The stores need a build number above every earlier upload.
- Bump a product one time for each task branch, and only when the change
  affects it. Use `patch` for a fix and `minor` for a new feature.
- Never edit a version file by hand.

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
- **iOS**: two apps in App Store Connect, staging (`app.elek.elek.staging`) and
  production (`app.elek.elek`), each built by an Xcode Cloud workflow on the
  scheme of the same name. `ios/ci_scripts/ci_post_clone.sh` decodes the untracked
  `ios/Firebase/<env>/GoogleService-Info.plist` from workflow secrets and writes
  `.env`; see `.agents/docs/ios/environments.md`. Locally the scheme pre-action
  copies `ios/environments/<env>/.env` into `ios/elek/` and a build phase copies
  the plist from `ios/Firebase/<env>/`; see `ios/environments/README.md`.
- **Android**: two Play Console apps, one per flavor: `bundleStagingRelease`
  (`app.elek.elek.staging`) and `bundleProductionRelease` (`app.elek.elek`).
  Release signing reads `ANDROID_KEYSTORE_FILE`, `ANDROID_KEYSTORE_PASSWORD`,
  `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD` from the environment or the
  root `.env`; without a keystore the AAB is unsigned. Two workflows build the
  signed AAB and upload it to the Play Console through
  `.github/actions/android-release`: `android-staging.yml` (after "Version
  release" finished on `staging`) and `android-main.yml` (push to `main`). Both
  build only when the `versionCode` changed, so record `mise run version-bump
  -- android <type>` for every release. The GitHub environment (`staging` |
  `production`) holds the secrets `ANDROID_KEYSTORE_BASE64`,
  `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`,
  `ANDROID_GOOGLE_SERVICES_JSON_BASE64`, `PLAY_SERVICE_ACCOUNT_JSON` and the
  variables `ANDROID_GOOGLE_WEB_CLIENT_ID`, optional `ANDROID_PLAY_TRACK`
  (default `internal`) and `ANDROID_PLAY_STATUS` (default `completed`).

A new environment needs no manual two-pass deploy: the job applies `infra-up`
(D1 databases, schemas, Vectorize indexes, R2 bucket) before the Workers, so the
ids exist when the configs are bound. See `infra/README.md`, "Deploy order".
Create the first back-office account with `mise run admin-api-seed -- <email>
<password>`; there are no admin credentials in the repository.
