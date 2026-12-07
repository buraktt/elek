[Back to the iOS README](README.md).

# iOS environments

Tracked examples live in `ios/environments/<env>/.env.example` and
`ios/Firebase/<env>/GoogleService-Info.example.plist`. Copy them to the real
names locally; the real files are ignored.

```bash
cp ios/environments/development/.env.example ios/environments/development/.env
cp ios/Firebase/development/GoogleService-Info.example.plist ios/Firebase/development/GoogleService-Info.plist
```

Keys: `API_URL`, `GOOGLE_CLIENT_ID`, `ENV`. The Firebase plist keys are listed
in `ios/environments/README.md`.

The scheme pre-action copies `.env` into `ios/elek/` (skipped when missing). The
target's "Copy Firebase configuration" build phase copies
`ios/Firebase/$ELEK_ENVIRONMENT/GoogleService-Info.plist` into the app bundle;
without the file the app builds but Firebase does not initialise.

If the app shows no API responses, check `ios/elek/.env` and `API_URL` first;
if notifications fail on simulator, FCM tokens usually do not exist there.

## Staging and production apps

Staging and production are separate apps in App Store Connect and separate
Firebase apps. The bundle id comes from the build configuration, not the scheme
alone:

| Scheme | Configurations | `ELEK_ENVIRONMENT` | Bundle id | Display name |
| --- | --- | --- | --- | --- |
| `development` | `Debug` / `Release` | `development` | `app.elek.elek` | elek |
| `staging` | `Debug Staging` / `Release Staging` | `staging` | `app.elek.elek.staging` | elek staging |
| `production` | `Debug Production` / `Release Production` | `production` | `app.elek.elek` | elek |

Each scheme has its own configurations. A new target or test configuration must
exist in all six, or a scheme falls back to another configuration. Everything
that is tied to the bundle id must exist once per app: the Firebase iOS app and
its `GoogleService-Info.plist` (`BUNDLE_ID` must match), the Google OAuth iOS
client, the Apple App ID with Push and Sign in with Apple, and the API's
`APPLE_CLIENT_ID` secret (the bundle id of that environment's app). Each Google
iOS client has its own reversed client id; it must be listed in the URL schemes
of `ios/elek/Info.plist`.

## Xcode Cloud

`ios/ci_scripts/ci_post_clone.sh` runs after the clone. It decodes the plists
from secret variables into `ios/Firebase/<env>/` and writes `ios/elek/.env`; both
are not tracked. The environment comes from `CI_XCODE_SCHEME` (`staging` or
`production`; other schemes fail the build). The script fails when a plist's
`BUNDLE_ID` does not match its environment, so a plist cannot end up in the wrong
workflow, and when the scheme's own plist is missing. Variables per workflow:
the secret `GOOGLE_SERVICE_INFO_PLIST_STAGING` or `GOOGLE_SERVICE_INFO_PLIST_PRODUCTION`
(`base64 -i GoogleService-Info.plist`) and the plain `GOOGLE_CLIENT_ID`. The API
URL is set in the script. Xcode Cloud sets the build number itself.
