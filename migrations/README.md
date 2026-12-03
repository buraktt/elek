# Migrations

D1 schemas live in `migrations/d1/` (see [its README](d1/README.md)).

The API has no migration runner. OpenTofu applies the files with
`wrangler d1 execute` when it creates a database, and `mise run infra-tenant-add`
applies the tenant schema to a new tenant database.

Rules:

- `0001_control.sql` runs once on the control database; `0001_tenant.sql` runs on
  every tenant database.
- Files are `NNNN_description.sql`; numbers are never reused.
- A merged migration is immutable. Fix a mistake with a new, higher number.
- Tenant migrations must be idempotent because existing databases replay the
  files that are new to them, and a fresh database replays the whole directory.

See `.agents/skills/api-migration/SKILL.md`.
