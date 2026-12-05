# Testing

[Back to the docs map](index.md).

Rule: add a test for every bug fix and every new feature in the same change. Use
the lowest test level that shows the defect: a unit test for logic, a handler or
view-model test for request/state handling, a UI test only for a flow that unit
tests cannot reach.

## API

| Level | Command | Notes |
| --- | --- | --- |
| Unit + handler | `mise run api-test` | `node --test` in `workers/api`; tests in `workers/api/test/**/*.test.ts` with an in-memory D1 fake, no network |
| Manual HTTP | Bruno collection in `bruno/` | `mise run dev` (API Worker on 8788) or `mise run api-dev`; the local D1 schemas come from `mise run db-migrate` |
| Data import | `cd migrations/mongo-to-d1 && npm test` | offline tests of the MongoDB → D1 import tool |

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

The Admin API Worker (`workers/admin-api`) has its own `node --test` suite:
`mise run admin-api-test`.

`mise run test --brief` runs all five unit-test commands and prints a PASS/FAIL
summary. `mise run check` is the CI gate: admin lint, build and tests, both
Workers typechecked and tested, and the OpenTofu module validated.
