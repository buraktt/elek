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
- `NNNN_tenant*.sql` (`0001_tenant.sql`, `0002_tenant_choices.sql`, ...) run in
  order against every tenant database, including databases created later.
  Applying them is what `mise run infra-tenant-add` does. A new tenant file must
  also be added to `local.tenant_migrations` in `infra/main.tf`.

Rules:

- Files are `NNNN_description.sql`; numbers are never reused.
- A merged migration is immutable. Fix a mistake with a higher number that every
  tenant gets.
- `0001_tenant.sql` must be idempotent (`IF NOT EXISTS`): it is applied every
  time. Every later tenant file runs once per database: `scripts/tenant-migrate.sh`
  skips versions already recorded in `schema_migrations`, so such a file may use
  steps that cannot be replayed (`DROP COLUMN`). It is still replayed in full
  into a fresh database, in order.
- Column names follow the mapping in `.agents/docs/infrastructure.md`; both
  Workers read these tables directly.
- Record the version in `schema_migrations` at the end of each tenant file
  after 0001: the runner relies on it.
