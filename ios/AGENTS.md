## elek-ios — Agents overview

This document describes the main "agents" (singletons, managers, services, stores) that make up the elek iOS app, their responsibilities, public surface, important behaviours, and recommended test/DI guidance.

Use this as a quick orientation when making cross-cutting changes (networking, auth, notifications, storage) or when adding tests.

--

## High level architecture (quick)

- Networking / API: `ApiService` (singleton) — central HTTP client and high-level API calls.
- Token storage / auth: `TokenStorage` (Keychain wrapper) — stores access & refresh tokens.
- Notifications: `NotificationManager` — FCM token management + device registration flow.
- User state: `UserStore` — observable app state for the current user.
- Local stores: `CategoryStore` and other small stores under `elek/Common` for app-scoped data.
- Models: domain models live under `elek/Common` (`User`, `Profile`, `Question`, `Vote`, `Comment`, `Chat`, `Message`, `Badge`, `Category`, etc.).

Files to inspect:
- `elek/Api/ApiService.swift`
- `elek/Api/TokenStorage.swift`
- `elek/Api/Config.swift`
- `elek/Common/NotificationManager.swift`
- `elek/Common/UserStore.swift`
- `elek/Common/*` (models and small stores)

--

## Agents (detailed)

### ApiService (elek/Api/ApiService.swift)

- Purpose: single entry point for all HTTP requests to the backend. It implements high-level endpoints (login, feed, questions, votes, chat, image upload, device registration, blocking, etc.) and a generic `request<T: Decodable>` helper.
- Type: singleton (`ApiService.shared`).
- Threading: completion handlers are dispatched back to the main thread (ApiService wraps URLSession callbacks with `DispatchQueue.main.async`).
- Key behaviours:
  - Adds `Authorization: Bearer <accessToken>` header using `TokenStorage.shared.getAccessToken()`.
  - On HTTP 401 it triggers an internal `refreshToken` flow. It queues in-flight requests into `requestsToRetry` while a refresh is in progress and retries them when the refresh succeeds.
  - When a refresh fails it calls `handleRefreshFailure` which clears tokens and posts a notification (see `NotificationCenter` usage in the implementation).
  - Provides typed endpoints with completion closures (Result<T, Error>) for convenience.

- Important methods (non-exhaustive):
  - `fetchUser(completion:)`
  - `loginWithGoogle(idToken:completion:)`, `loginWithApple(idToken:authorizationCode:fullName:completion:)`
  - `registerDevice(deviceToken:deviceId:platform:completion:)`, `unregisterDevice(deviceId:completion:)`
  - `getFeed`, `getNextQuestion`, `getQuestion`, `saveVote`
  - `createReaction`, `getComments`, `createComment`
  - `getChats`, `getMessages`, `createMessage`, `viewChat`
  - `startUpload`, `uploadImage(to:with:completion:)`, `finalizeUpload(imageId:completion:)`
  - `blockUser`, `unblockUser`, `deleteAccount`

- Data shapes and errors: responses are decoded with `JSONDecoder`. On non-2xx responses ApiService tries to decode `ApiError` (see `ApiError.swift`) and returns it as an Error; otherwise it synthesizes an NSError mentioning the HTTP status code.

- Notes & caveats:
  - Singleton usage makes testing harder. Consider adding a protocol `ApiServiceProtocol` and injecting it where needed for unit tests.
  - Uses `URLSession.shared` directly; for unit tests prefer injecting URLSession or using `URLProtocol` mocks.
  - Refresh queuing logic (`requestsToRetry` + `isRefreshing`) is helpful, but ensure callers are prepared to receive failures when refresh ultimately fails.

Contract (inputs/outputs / error modes):
- Inputs: endpoint path strings and JSON-able bodies.
- Outputs: Result<T, Error> where T is Decodable (or special-case `EmptyResponse`).
- Error modes: network errors, decoding errors, `ApiError` (server-provided), token refresh failures (401), missing URL (Config.apiUrl misconfigured).

Edge cases:
- Missing/empty `Config.apiUrl` (invalid URL) -> request fails early.
- Token missing -> server returns 401 -> refresh attempted -> if refresh not possible app will clear tokens.
- Simultaneous 401s while refresh in-flight -> requests are queued and retried.



### TokenStorage (elek/Api/TokenStorage.swift)

- Purpose: wrapper around the Keychain storing `accessToken` and `refreshToken`.
- Type: singleton (`TokenStorage.shared`).
- Public methods: `storeTokens(accessToken:refreshToken:)`, `getAccessToken()`, `getRefreshToken()`, `clearTokens()`.

Notes:
- Implementation uses `kSecClassGenericPassword` account names `"accessToken"` and `"refreshToken"` and a `service` string of `com.elek.tokens`.
- For UI tests or simulator flows you may stub this by swizzling or by adding a protocol-backed layer.

### NotificationManager (elek/Common/NotificationManager.swift)

- Purpose: manage notification permissions, FCM token retrieval, and device registration with the backend.
- Type: singleton (`NotificationManager.shared`), `ObservableObject` with `@Published var fcmToken: String?`.
- Key behaviours:
  - Requests user permission and registers for remote notifications.
  - Retrieves FCM token via `Messaging.messaging().token { ... }` and posts/observes internal notifications (`.fcmTokenReceived`).
  - On FCM token availability and if an access token exists, auto-calls `ApiService.shared.registerDevice(...)`.

Notes:
- The manager logs configuration and prints a warning when running on simulator (FCM tokens may not work there).
- It calls `UIApplication.shared.registerForRemoteNotifications()` on main thread when permission is granted.

Edge cases:
- Running on simulator: token retrieval may not work.
- Firebase not configured (check `GoogleService-Info.plist`) — manager exposes `checkFirebaseConfiguration()` to debug.

### UserStore (elek/Common/UserStore.swift)

- Purpose: observable app state for the currently logged in user. Used by SwiftUI views and flows that need up-to-date user info.
- Type: singleton (`UserStore.shared`), `ObservableObject` with `@Published var user: User?`. Routing is handled by server-provided `state`.
- Key methods:
  - `fetchUser()` (async wrapper around `ApiService.shared.fetchUser`)
  - `logout(completion:)` — unregisters device, clears Keychain tokens, signs out of Google (`GIDSignIn`), clears user state.

Notes:
- `logout` clears tokens via `TokenStorage.shared.clearTokens()` and signs out via `GIDSignIn.sharedInstance.signOut()`.

### CategoryStore, small local stores and UI helpers (elek/Common)

- Files like `CategoryStore.swift`, `Badge`, `BubbleListView`, `ProfileImageView` are app-scoped utilities and lightweight stores used by the UI. They are generally `ObservableObject` or small view helpers.

--

## Models

- Domain models are defined across `elek/Common` and `elek/Api` (response structs in `ApiService.swift` such as `UploadResponse`, `LoginWithGoogleResponse`, `ReactionResponse`, `FeedCount`). Examples:
  - `User`, `Profile`, `Question`, `Vote`, `Comment`, `Chat`, `Message`, `Badge`, `Category`, `FeedItem`, `UploadResponse`.

Keep model decoding stable: ApiService uses `JSONDecoder()` without special strategies — if backend uses snake_case consider adding a decoder strategy in one place.

--

## Configuration and environment


 `Config.apiUrl` is read from `AppEnvironment.variable(named: "API_URL")` (see `elek/Api/Config.swift`). Make sure `API_URL` is set in scheme or environment for runs/tests.
## Quick troubleshooting tips

- 401 loops: check `TokenStorage` contains a valid refresh token; enable logs in `ApiService.refreshToken`.
- No API responses: verify `Config.apiUrl` is set, run Bruno tests in `bruno/` to check endpoints.
- Notifications not received on device: ensure `GoogleService-Info.plist` is bundled, push notifications capabilities enabled, and that `NotificationManager.shared.requestPermissionAndRegister()` has been called.
- FCM token missing on simulator: test on a device, or call `NotificationManager.debugTokenRetrieval()` to diagnose.

--

## Localization

- Always use `LocalizedStrings` for UI-visible text, never raw literals. The single source of all app copy (iOS and Android) is `strings/strings.json` at the repository root; `elek/Common/LocalizedStrings.swift` is generated from it. Never edit the Swift file.
- Pattern: reference strings as `LocalizedStrings.Section.key` (for example `LocalizedStrings.Login.welcome`).
- To add or change a string, edit `strings/strings.json` (section, camelCase key, Turkish copy) and run `mise run strings`. Placeholders are written `%1$s` / `%1$d`; the generator turns `%N$s` into `%N$@` for Swift.

## Design system

- Colors, type, radii, spacing and the shared view components (`ElekScreenHeader`,
  `SectionLabel`, `PastelCard`, `PastelPill`, `PastelIconBadge`, `RaisedBox`/`RaisedButton`)
  live in `elek/Common/DesignSystem.swift`; the values and rules are in
  `.agents/docs/design.md`. The design is flat: no gradients, no shadows and no
  custom font families. Screens take colors and fonts only from `ElekColor`/`Font.elek*`
  and must not hardcode either.
- The palette is light-only: `UIUserInterfaceStyle` is `Light` in `Info.plist` and
  the tab/navigation bar appearance is applied once in `ElekAppearance.configure()`.
- `NavigationState.selectedTab` is a `HomeTab` case; never a raw index.

## Contact & conventions

- Coding convention: preferrs simple singletons for app-level agents. Consider the recommended improvements before large refactors.
- When adding new agents, follow existing patterns: place network code in `elek/Api`, app-state stores in `elek/Common`, and domain models under `elek/Common`.

