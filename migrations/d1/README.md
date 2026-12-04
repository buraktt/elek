# D1 migrations

[Infrastructure](../.agents/docs/infrastructure.md) · [Docs map](../.agents/docs/index.md)

Each environment has two D1 databases, one schema file each. OpenTofu (`infra/`)
creates the databases and applies the files; the tasks below apply them by hand.

| File | Database | Binding | Used by |
| --- | --- | --- | --- |
| `0001_control.sql` | `elek-<env>-control` | `CONTROL_DB` | admin API Worker: admin accounts and sessions |
| `0001_data.sql` | `elek-<env>-data` | `DATA_DB` | API and admin API Workers: every product table |

```bash
mise run db-migrate            # local dev databases (`mise run dev` runs this)
mise run db-migrate-remote     # both schemas on the deployed dev databases
```

Rules:

- Files are `NNNN_description.sql`; numbers are never reused.
- A merged file is immutable. Fix a mistake with a higher number.
- Every statement is `IF NOT EXISTS`, so a file can run again. Running it does not
  change a table that already exists. A change to an existing environment is a new
  numbered file with `ALTER` statements, run by hand against that environment, and
  not added to `control_migrations` or `data_migrations` in `infra/main.tf`, which
  re-run every file they name.
- Every user-owned row carries `user_id`, or the equivalent owner column. Both
  Workers read these tables directly. Column names follow
  [`.agents/docs/infrastructure.md`](../.agents/docs/infrastructure.md).
