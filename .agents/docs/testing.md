# Testing

[Back to the docs map](index.md).

Rule: add a test for every bug fix and every new feature in the same change. Use
the lowest test level that shows the defect: a unit test for logic, a handler or
view-model test for request/state handling, a UI test only for a flow that unit
tests cannot reach.

## API

| Level | Command | Notes |
| --- | --- | --- |
| Unit + handler | `mise run api-test` | `go test ./cmd/... ./pkg/...` with `GOFLAGS=-count=1`; testify suites, mocks in `pkg/data/mocks`. Explicit paths keep `admin/node_modules` out of the Go package graph. |
| Manual HTTP | Bruno collection in `bruno/` | `bruno/wait-for-mongo.sh` waits for MongoDB |

## iOS

| Level | Command | Notes |
| --- | --- | --- |
| Unit | `mise run ios-test` | target `elekTests` |
| UI / end-to-end | `mise run ios-uitest` | target `elekUITests`; not part of `test` or `check` |

## Android

| Level | Command | Notes |
| --- | --- | --- |
| Unit (JVM) | `mise run android-test` | `testDebugUnitTest`; MockK/coroutines-test |
| Instrumented | `mise run android-itest` | `connectedAndroidTest`; needs a device or emulator |

## Admin

| Level | Command | Notes |
| --- | --- | --- |
| Unit | `mise run admin-test` | Vitest with jsdom; tests live next to the code as `*.test.ts(x)` |
| End-to-end | not configured | no Playwright/Cypress in the source repository |

`mise run test --brief` runs all four unit-test commands and prints a PASS/FAIL
summary. `mise run check` is the CI gate and runs `lint` plus `test`.
