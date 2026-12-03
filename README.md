# elek monorepo

API (TypeScript Cloudflare Worker), iOS (Swift), Android (Kotlin) and admin
(TanStack Start) in one repository with one task runner.

```bash
mise install
mise run check
```

Everything runs on Cloudflare (Workers, D1 with one database per user, Vectorize,
OpenTofu for the data plane); see `.agents/docs/infrastructure.md`.

See `AGENTS.md` for commands and conventions, and `.agents/docs/index.md` for
the documentation map.
