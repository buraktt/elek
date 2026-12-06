# D1 migrations

[Infrastructure](../.agents/docs/infrastructure.md) · [Docs map](../.agents/docs/index.md)

Each environment has two D1 databases. OpenTofu (`infra/`) creates the databases
and applies every `NNNN_control*.sql` / `NNNN_data*.sql` file in numeric order;
the tasks below apply them by hand.

| File | Database | Binding | Used by |
| --- | --- | --- | --- |
| `0001_control.sql` | `elek-<env>-control` | `CONTROL_DB` | admin API Worker: admin accounts and sessions |
| `0002_control_admin_user_permissions.sql` | `elek-<env>-control` | `CONTROL_DB` | admin API Worker: extra permissions of an admin account on top of its roles (`admin_user_permissions`) |
| `0001_data.sql` | `elek-<env>-data` | `DATA_DB` | API and admin API Workers: every product table |
| `0002_data_question_moderation.sql` | `elek-<env>-data` | `DATA_DB` | separates admin transfer moderation/labels from the product's `target_label`; repairs rows an older importer folded together |
| `0003_data_votes_similarity_index.sql` | `elek-<env>-data` | `DATA_DB` | index `votes (question_id, choice_id, user_id)` for the `GET /user/similar` overlap query |

```bash
mise run db-migrate            # local dev databases (`mise run dev` runs this)
mise run db-migrate-remote     # both schemas on the deployed dev databases
```

Rules:

- Files are `NNNN_description.sql`; numbers are never reused.
- A merged file is immutable. Fix a mistake with a higher number.
- A file is replay-safe: `CREATE ... IF NOT EXISTS`, `INSERT OR IGNORE`, and
  `UPDATE`s that only match the rows they are meant to repair. Running it twice
  is not an error. `infra/main.tf` lists the replay-safe files it applies to a
  fresh database; a file with a one-way `ALTER`/`DROP` stays manual and is not
  added to those lists. `scripts/db-migrate.sh` applies every file in numeric
  order.
- Every user-owned row carries `user_id`, or the equivalent owner column. Both
  Workers read these tables directly. Column names follow
  [`.agents/docs/infrastructure.md`](../.agents/docs/infrastructure.md).
