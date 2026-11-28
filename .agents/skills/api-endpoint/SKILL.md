---
name: api-endpoint
description: Add an HTTP handler and its route to the Go API, with a handler test and a Bruno request.
---

# Add an API endpoint

1. Pick the domain package under `cmd/api/handler/<domain>/`.
2. Add the method to the domain handler interface and implementation; call the
   service, not `pkg/data` directly.
3. Add or extend the service in `pkg/service/` and the repository in
   `pkg/data/` if the endpoint needs new persistence.
4. Register the route in `cmd/api/main.go` next to the other routes for that
   domain.
5. Add a `_test.go` suite in the handler package using testify and the mocks in
   `pkg/data/mocks`.
6. Add the request to `bruno/<domain>/` (see the `api-bruno` skill).
7. Verify:

```bash
mise run api-fmt
mise run api-lint
mise run api-test
mise run api-build
```

Checklist:

- [ ] Handler depends on an interface, not a concrete service
- [ ] Errors use `pkg/util/error_response`
- [ ] Auth middleware applied when the route needs a user
- [ ] Handler test covers the success path and one failure
- [ ] Bruno request added
- [ ] Docs updated if the contract changed

See `.agents/docs/api/README.md` and `.agents/docs/api/patterns.md`.
