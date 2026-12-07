# iOS environments

The app reads `API_URL`, `GOOGLE_CLIENT_ID` and `ENV` from `ios/elek/.env`. The
Xcode scheme pre-action copies it from `ios/environments/<env>/`. The Firebase
plist lives in `ios/Firebase/<env>/` and a build phase copies it into the app.
Neither `.env` nor `GoogleService-Info.plist` is tracked; create them locally:

```bash
cp environments/development/.env.example environments/development/.env
cp Firebase/development/GoogleService-Info.example.plist Firebase/development/GoogleService-Info.plist
```

Fill the values in both files. A fresh checkout still opens, but the app will
fail at runtime without `API_URL` and Firebase will not initialise without the
plist.

## `GoogleService-Info.plist` keys

`CLIENT_ID`, `REVERSED_CLIENT_ID`, `API_KEY`, `GCM_SENDER_ID`,
`PLIST_VERSION`, `BUNDLE_ID`, `PROJECT_ID`, `STORAGE_BUCKET`,
`IS_ADS_ENABLED`, `IS_ANALYTICS_ENABLED`, `IS_APPINVITE_ENABLED`,
`IS_GCM_ENABLED`, `IS_SIGNIN_ENABLED`.

The plist is Firebase client configuration: the values are not secret in the
same sense as server keys, but they are environment-specific and are not
committed. Get them from the Firebase console for each project.

## Environments

- `development` uses the local API (`API_URL`), Firebase project `elek-development`.
- `staging` uses `https://api-staging.elek.app` and the bundle id `app.elek.elek.staging`.
- `production` uses `https://api.elek.app` and the bundle id `app.elek.elek`.

The matching Xcode schemes are `development`, `staging` and `production` in
`ios/elek.xcodeproj/xcshareddata/xcschemes/`.
