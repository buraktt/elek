---
name: api-migration
description: Add a numbered D1 migration that is never edited after it is merged.
---

# Add a database migration

Schemas live in `migrations/d1/`:

- `0001_data.sql` is the schema of the data database (`elek-<env>-data`, binding
  `DATA_DB`). Every user-owned row carries a `user_id`.
- `0001_control.sql` is the schema of the control database (`elek-<env>-control`,
  binding `CONTROL_DB`): admin accounts and admin sessions.

The Worker has no migration runner: apply the files with
`wrangler d1 execute <database> --remote --file <file>`.

1. Find the highest number in `migrations/d1/` and add the next one, named
   `NNNN_<area>_<change>.sql` for the database it changes (for example
   `0002_data_question_indexes.sql`).
2. Make the statements idempotent (`IF NOT EXISTS`, guarded `UPDATE`s). A
   one-way step such as `DROP COLUMN` is allowed, but only after the Workers
   stopped using the column.
3. Apply it to the configured environment:

```bash
npx wrangler d1 execute elek-<env>-data --remote --file migrations/d1/0002_data_question_indexes.sql
```

4. Follow the column conventions in `.agents/docs/infrastructure.md`.
5. Run the Worker tests because a schema change can break the data modules:

```bash
mise run api-test
mise run admin-api-test
```

6. Commit the new file with `feat(api): ...` or `fix(api): ...`.

Checklist:

- [ ] New number, never reuse or renumber
- [ ] The migration has never been merged before (merged files are immutable)
- [ ] Idempotent unless it is a one-way step
- [ ] Every new user-owned table has a `user_id` column and an index on it
- [ ] Data-module changes in the same change
- [ ] Docs updated if a table or column changed

See `.agents/docs/api/d1-migration.md` and `.agents/docs/infrastructure.md`.
