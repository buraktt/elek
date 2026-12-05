# elek monorepo

API (TypeScript Cloudflare Worker), iOS (Swift), Android (Kotlin) and admin
(TanStack Start) in one repository with one task runner. What the product is and
how each concept works: [`ELEK.md`](ELEK.md).

```bash
mise install
mise run check
mise run dev     # local D1 schemas + dev secrets, then the Workers and the admin
```

`mise run dev` applies `migrations/d1/*.sql` to the local D1 databases and
generates gitignored dev-only secrets, so it works on a fresh clone. Existing
MongoDB data is imported with `mise run migrate-mongo` (`migrations/mongo-to-d1`).

Everything runs on Cloudflare (Workers, one shared D1 data database per
environment plus a small control database, Vectorize, OpenTofu for the data
plane); see `.agents/docs/infrastructure.md`.

See `AGENTS.md` for commands and conventions, and `.agents/docs/index.md` for
the documentation map.
