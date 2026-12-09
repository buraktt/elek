# monorepo

One repository for the elek products. The API is the TypeScript Cloudflare
Worker in `workers/api`; the clients live in their own folders.

| Path                 | Product                               | Stack                                                   |
| -------------------- | ------------------------------------- | ------------------------------------------------------- |
| `workers/api/`       | API for the mobile clients            | TypeScript, Cloudflare Workers, D1, Vectorize, Wrangler |
| `workers/admin-api/` | Admin API (separate Worker)           | TypeScript, Wrangler                                    |
| `admin/`             | Admin web app (Workers static assets) | TanStack Start SPA, React, TypeScript, npm              |
| `ios/`               | iOS app                               | Swift 5, SwiftUI, Xcode                                 |
| `android/`           | Android app                           | Kotlin, Jetpack Compose, Gradle                         |
| `infra/`             | Infrastructure as code                | OpenTofu, HCL                                           |
| `migrations/d1/`     | D1 schemas (data and control)         | SQL                                                     |
| `strings/`           | Shared UI copy of both mobile apps    | JSON, generated into Swift and Android XML              |

There is no server to run outside Cloudflare. Data lives in D1: one shared data
database per environment (`elek-<env>-data`, binding `DATA_DB`) where every
user-owned row carries a `user_id`, plus the control database (`elek-<env>-control`,
binding `CONTROL_DB`) for admin accounts. Vectors live in Vectorize. Topology and
column rules: `.agents/docs/infrastructure.md`; data layer:
`.agents/docs/api/d1-migration.md`.

## Commands

Run everything through mise from the repository root.

```bash
mise install          # install pinned tools
mise run build        # build every product
mise run test         # unit tests; --brief prints only PASS/FAIL
mise run lint         # linters and formatter checks
mise run fmt          # apply formatters
mise run strings         # generate iOS/Android strings from strings/strings.json
mise run check        # admin lint/build/test, both Workers, tofu checks (CI gate)
mise run dev          # local D1 schemas, dev secrets, then both Workers + admin
mise run db-migrate   # apply migrations/d1/*.sql to the local dev databases
mise run db-migrate-remote  # schemas on the deployed data and control databases
mise run secrets-check
mise run workers-typecheck  # typecheck both Workers (infra/ is HCL: tofu validate)
mise run infra-up     # create/update D1, Vectorize, DNS, Worker secrets
mise run api-deploy / admin-api-deploy / admin-deploy
```

Infrastructure is code: `.agents/docs/infrastructure.md`. Do not create
Cloudflare resources by hand or commit deploy config outside `infra/` and the
`wrangler.jsonc` files.

Product tasks are prefixed: `api-*` (workers/api), `admin-*`, `admin-api-*`
(workers/admin-api), `ios-*`, `android-*`, `infra-*`. See `mise.toml` for the
full list. `mise run ios-*` needs macOS with Xcode; `android-*` needs an Android
SDK (the scripts use `ANDROID_HOME`).

## Git rules

- Move or delete files with filesystem tools, never `git mv` or `git rm`.
- Commit or push only when the user asks.
- At the end of every task on a `task/*` branch, push the branch and create a pull request after the push. Use the GitHub REST API with `curl`. Do not rely on the `gh` command.
- The token is the `GITHUB_PULL_REQUEST_TOKEN` variable in the `.env` file in the repository root. Never read the token. Do not print, `cat`, `grep`, `echo` or open `.env`. Do not write the token in a message or a log.
- Let the shell load the token. Run `set -a; . ./.env; set +a` in the same command as `curl`. Send the header `Authorization: Bearer $GITHUB_PULL_REQUEST_TOKEN`. Do not use `curl -v`, `set -x` or any option that prints request headers.
- Send `POST https://api.github.com/repos/buraktt/elek/pulls` with a JSON body. The body has the keys `title`, `head` (the current branch), `base` and `body`. The `base` is the base branch of the task: the branch that the task branch started from, and that you sync with. Get it with `git symbolic-ref --short refs/remotes/origin/HEAD | sed 's|^origin/||'`. Do not use `main` unless it is the base branch.
- Read the state of the pull request of the task BEFORE every push, not only before you create a pull request. This includes a push of a later commit, a fix after a user message, and a push in a task that you continue. Do not assume that the pull request is still open. A user can merge it at any time. Do it in this order:
  1. Find the pull request of the task. Use the earlier messages, or `GET https://api.github.com/repos/buraktt/elek/pulls?head=buraktt:<branch>&state=all`. Use the same token rule.
  2. Read its state with `GET https://api.github.com/repos/buraktt/elek/pulls/<number>`.
  3. If the `merged` field is `true`, or the state is `closed`, do not push to it. A merged pull request does not take more commits. Run `git fetch origin`, merge `origin/<base>` into the task branch, and commit. Then push, and create a new pull request for the new commits.
  4. If the pull request is still open, push to the branch. Do not create a second one.
  5. After the push, read the state again. If a user merged the pull request while you pushed, create a new pull request for the commits that are not in `origin/<base>`.
     A user message about a merge does not replace this check. It shows that you did not check.
- Show the `html_url` field of the response in the final message. If the request fails, report the HTTP status and the `message` field. Do not search other files for a token.

## Versions

- Bump the version of every product that a change affects: `api` (`workers/api`), `admin-api` (`workers/admin-api`), `admin` (`admin/`), `ios` (`ios/`), `android` (`android/`). Run `mise run version-bump -- <product> <major|minor|patch|build>`. This records the bump in `version-bumps/<product>/<branch>.txt` and changes no version file. Never edit a version file by hand. After the merge, `mise run version-release` applies the bumps.
- Use `patch` for a fix and `minor` for a new feature. Use `build` only to raise the iOS or Android build number.
- Bump a product one time for each task branch, and only when the change needs it. A later commit in the same branch does not bump it again.
- When you merge the base branch into the task branch, do not bump again.
- Report each version bump in the task summary: the product and the recorded bump type.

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
