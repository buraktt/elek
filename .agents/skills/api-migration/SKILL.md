---
name: api-migration
description: Add a numbered D1 migration that is never edited after it is merged.
---

# Add a database migration

Schemas live in `migrations/d1/`:

- `0001_control.sql` runs once on the control database (`elek-<env>-control`):
  the tenant registry, admin accounts and admin sessions.
- `NNNN_tenant*.sql` (`0001_tenant.sql`, `0002_tenant_choices.sql`, ...) run in
  order on every tenant database (`elek-<env>-u-<tenantKey>`).

The Worker has no migration runner: OpenTofu applies the files with
`wrangler d1 execute` when it creates a database, and `mise run infra-tenant-add`
applies the tenant schema to a new one.

1. Find the highest number in `migrations/d1/` and add the next one. A tenant
   migration is named `NNNN_tenant_<change>.sql` (for example
   `0004_tenant_question_indexes.sql`) so the scripts, `gen:schema` and the
   importer pick it up; add it to `local.tenant_migrations` in `infra/main.tf`.
2. Prefer idempotent statements (`IF NOT EXISTS`, guarded `UPDATE`s). A tenant
   file runs once per database (`scripts/tenant-migrate.sh` skips versions
   recorded in `schema_migrations`), so a one-way step such as `DROP COLUMN` is
   allowed, but only after the Workers stopped using the column.
3. Record the version in `schema_migrations` at the end of each tenant file.
4. Regenerate the Worker's copy of the tenant schema when a tenant file is
   added or changed: `npm --prefix workers/api run gen:schema` (writes
   `workers/api/src/schema.ts`, which `provisionTenant` applies).
5. Apply it to the configured environment:

```bash
npx wrangler d1 execute <database> --remote --file migrations/d1/0004_tenant_question_indexes.sql
```

   `mise run infra-tenant-add <userId>` applies the tenant schema to a new
   database.
6. Follow the column conventions in `.agents/docs/infrastructure.md`.
7. Run the Worker tests because a schema change can break the data modules:

```bash
mise run api-test
mise run admin-api-test
```

8. Commit the new file with `feat(api): ...` or `fix(api): ...`.

Checklist:

- [ ] New number, never reuse or renumber
- [ ] The migration has never been merged before (merged files are immutable)
- [ ] Version recorded in `schema_migrations`; idempotent unless it is a one-way step
- [ ] `src/schema.ts` regenerated and `local.tenant_migrations` updated for a tenant file
- [ ] Data-module changes in the same change
- [ ] Docs updated if a table or column changed

See `.agents/docs/api/d1-migration.md` and `.agents/docs/infrastructure.md`.
