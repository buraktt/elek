# API

[Back to the docs map](../index.md).

Go module `elek/api` at the repository root. Start here for API work.

- Entry point and dependency wiring: `cmd/api/main.go`.
- Routes and middleware: `cmd/api/handler/`, `cmd/api/middleware/`.
- Business logic: `pkg/service/`.
- MongoDB access: `pkg/data/`; models: `pkg/model/`.
- HTTP collection and local requests: `bruno/`.
- Conventions and layer rules: [`patterns.md`](patterns.md).

Module path is `elek/api`; do not change it, every import depends on it.

Commands: `mise run api-build`, `api-test`, `api-lint`, `api-fmt`, `api-run`,
`api-dev`, `api-docker-build`. Tests are described in
[`../testing.md`](../testing.md). Deploy: `zerops.yml`; see
[`../releases.md`](../releases.md).

Agent rules that apply to this folder only are in [`patterns.md`](patterns.md);
repository-wide rules are in `AGENTS.md` at the root.
