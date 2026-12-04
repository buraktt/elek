# D1 migrations

[Infrastructure](../.agents/docs/infrastructure.md) · [Docs map](../.agents/docs/index.md)

SQL applied with `wrangler d1 execute --remote --file`. There is no automatic
runner in the request path; OpenTofu (`infra/`) applies the files when it creates
a database. For everything else use the tasks:

```bash
mise run db-migrate                        # local dev databases (`mise run dev` runs this)
mise run db-migrate-remote                 # control schema on the deployed databases
mise run db-migrate-remote -- --tenants    # every tenant registered in the control DB
```

- `0001_control.sql` runs once against `elek-<env>-control`.
- `0001_tenant.sql` runs against every tenant database, including databases
  created later. Applying it is what `mise run infra-tenant-add` does.

Rules:

- Files are `NNNN_description.sql`; numbers are never reused.
- A merged migration is immutable. Fix a mistake with a higher number that every
  tenant gets.
- Tenant migrations must be idempotent (`IF NOT EXISTS`) because the runner
  replays the whole directory into a fresh database and re-runs new files into
  existing ones.
- Column names follow the mapping in `.agents/docs/infrastructure.md`; both
  Workers read these tables directly.
- Record the version in `schema_migrations` at the end of each tenant file.
