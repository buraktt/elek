---
name: api-endpoint
description: Add an HTTP route to the API Worker, with a route test and a Bruno request.
---

# Add an API endpoint

1. Pick the domain module in `workers/api/src/routes/<domain>.ts`; export a
   `register<Domain>(router: Router)` like the existing ones.
2. Register the method and path on the router (`router.get`, `router.post`,
   `router.delete`); routes are protected unless they pass `{ public: true }`.
3. Keep the SQL in `workers/api/src/data/<domain>.ts`, not in the route. Reach the
   database through `workers/api/src/d1.ts` (`queryAll`, `queryOne`, `exec`,
   `controlQueryAll`, `controlQueryOne`); a tenant id comes from `tenantOf` or
   `tenantDatabaseOf`, never from a guess.
4. Register the domain in `buildRouter()` in `workers/api/src/index.ts`.
5. Add `workers/api/test/<domain>.test.ts` with the `TestRouter` harness and the
   in-memory `fake-d1.ts`; no network calls in tests.
6. Add the request to `bruno/<domain>/` (see the `api-bruno` skill).
7. Verify:

```bash
mise run api-test
mise run workers-typecheck
```

Checklist:

- [ ] Route registered in `buildRouter()`
- [ ] Failures throw `ApiError` with a status and a code
- [ ] `{ public: true }` only for routes that need no bearer token
- [ ] Tenant database resolved through the registry
- [ ] Route test covers the success path and one failure
- [ ] Bruno request added
- [ ] Docs updated if the contract changed

See `.agents/docs/api/README.md` and `.agents/docs/api/d1-migration.md`.
