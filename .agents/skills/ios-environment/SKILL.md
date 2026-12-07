---
name: ios-environment
description: Set up local iOS environment files, Firebase config or select a scheme.
---

# Set up an iOS environment

1. Create the ignored files from the tracked examples:

```bash
cp ios/environments/development/.env.example ios/environments/development/.env
cp ios/Firebase/development/GoogleService-Info.example.plist ios/Firebase/development/GoogleService-Info.plist
```

2. Fill `API_URL`, `GOOGLE_CLIENT_ID` and `ENV` in `.env`; fill the Firebase
   plist from the Firebase console for the same environment.
3. Select the matching scheme (`development`, `staging`, `production`). Its
   pre-action copies `.env` into `ios/elek/`; a build phase copies the plist
   from `ios/Firebase/<env>/` into the app.
4. Verify the files exist:

```bash
ls ios/elek/.env ios/Firebase/development/GoogleService-Info.plist
```

Checklist:

- [ ] `.env` and `GoogleService-Info.plist` are not staged by git
- [ ] Scheme matches the environment whose files you filled
- [ ] `API_URL` points at the API for that environment
- [ ] Firebase project matches the environment

See `.agents/docs/ios/environments.md` and `ios/environments/README.md`.
