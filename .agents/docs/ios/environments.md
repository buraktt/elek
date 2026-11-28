[Back to the iOS README](README.md).

# iOS environments

Tracked examples live in `ios/environments/<env>/`. Copy them to the real names
locally; both real files are ignored and were removed from git history.

```bash
cp ios/environments/development/.env.example ios/environments/development/.env
cp ios/environments/development/GoogleService-Info.example.plist ios/environments/development/GoogleService-Info.plist
```

Keys: `API_URL`, `GOOGLE_CLIENT_ID`, `ENV`. The Firebase plist keys are listed
in `ios/environments/README.md` (next to the files, because Xcode's pre-action
copies from there).

The scheme pre-actions copy both files into `ios/elek/`. They skip the copy when
a source file is missing, so a clean checkout builds, but the app cannot reach
the API and Firebase will not initialise.

If the app shows no API responses, check `ios/elek/.env` and `API_URL` first;
if notifications fail on simulator, FCM tokens usually do not exist there.
