# monorepo

One repository for the elek products. The API is the Go module at the root; the
clients live in their own folders.

| Path | Product | Stack |
| --- | --- | --- |
| `cmd/`, `pkg/` | API | Go 1.25, module `elek/api` |
| `ios/` | iOS app | Swift 5, SwiftUI, Xcode |
| `android/` | Android app | Kotlin, Jetpack Compose, Gradle |
| `admin/` | Admin web app | TanStack Start, React, TypeScript, npm |

The Go module path is `elek/api` and must not change: every import in `cmd/` and
`pkg/` uses it.

## Commands

Run everything through mise from the repository root.

```bash
mise install          # install pinned tools
mise run build        # build every product
mise run test         # unit tests; --brief prints only PASS/FAIL
mise run lint         # linters and formatter checks
mise run fmt          # apply formatters
mise run check        # lint + test (what CI runs)
mise run dev          # API and admin dev servers together
mise run secrets-check
```

Product tasks are prefixed: `api-*`, `ios-*`, `android-*`, `admin-*`. See
`mise.toml` for the full list. `mise run ios-*` needs macOS with Xcode;
`android-*` needs an Android SDK (the scripts use `ANDROID_HOME`).

## Git rules

- Branches: `feat/<name>`, `fix/<name>`, `chore/<name>`.
- Commits: Conventional Commits with a product scope, for example
  `feat(ios): add badge screen`, `fix(api): refresh token timeout`,
  `chore(admin): bump vite`. Put a tracking link on its own line in the body if
  the team uses one.
- Run `mise run hooks-install` once per clone. The pre-commit hook checks
  formatting of staged files and scans the staged diff for secrets.
- Do not commit `.env`, `GoogleService-Info.plist`, signing material or keys.

## License policy

Allowed: MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, ISC, 0BSD, Unlicense,
CC0-1.0. Not allowed: GPL, AGPL, LGPL, source-available and non-commercial
licenses, and dependencies with no license. Run `mise run licenses` before
adding a dependency. Reports live in `.agents/docs/licenses/`.

## Skills

`.agents/skills/`: `api-endpoint`, `api-migration`, `api-bruno`, `ios-screen`,
`ios-environment`, `android-screen`, `admin-route`, `add-dependency`, `release`,
`run-e2e`.

Details, documentation rules and per-product maps: `.agents/docs/index.md`.
