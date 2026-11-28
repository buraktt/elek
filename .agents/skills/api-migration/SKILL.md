---
name: api-migration
description: Add a numbered MongoDB migration that is never edited after it is merged.
---

# Add a database migration

The API has no migration runner. Migrations are numbered Go programs under
`migrations/`, run once against the target database and recorded in the
`migrations` collection.

1. Find the highest number in `migrations/` and add the next one, for example
   `migrations/0007_add_question_indexes.go`.
2. Use `package main`, connect with `MONGO_URI` from the environment, and record
   the migration name in the `migrations` collection when it succeeds. Make it
   idempotent where possible.
3. Run it against local MongoDB:

```bash
mise exec -- go run ./migrations/0007_add_question_indexes.go
```

4. Run the API test suite because a schema change can break repository code:

```bash
mise run api-test
```

5. Commit the new file with `feat(api): ...` or `fix(api): ...`.

Checklist:

- [ ] New number, never reuse or renumber
- [ ] The migration has never been merged before (merged files are immutable)
- [ ] Idempotent or guarded by the `migrations` collection
- [ ] Applied locally and recorded in the PR
- [ ] Model/repository changes in the same change

See `.agents/docs/api/README.md`.
