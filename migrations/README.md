# Migrations

D1 schemas live in `migrations/d1/` (see [its README](d1/README.md)).

There are two databases per environment:

- `elek-<env>-data` (binding `DATA_DB`): every product table. Each user-owned row
  carries a `user_id` (or equivalent owner column). Schema: `NNNN_data*.sql`.
- `elek-<env>-control` (binding `CONTROL_DB`): admin accounts and admin sessions.
  Schema: `NNNN_control*.sql`.

The API has no migration runner. OpenTofu creates the databases; the schema
files are applied with `wrangler d1 execute`.

Rules:

- `NNNN_control*.sql` runs on the control database; `NNNN_data*.sql` runs on
  the data database. Both are applied in numeric order.
- Files are `NNNN_description.sql`; numbers are never reused.
- A merged migration is immutable. Fix a mistake with a new, higher number.
- Migrations must be idempotent (`IF NOT EXISTS`, guarded updates) because a
  database may replay a file that is new to it.

See `.agents/skills/api-migration/SKILL.md`.

## Importing MongoDB data

`mongo-to-d1/` turns an old MongoDB database (or a directory of `mongoexport`
output) into the D1 layout: `data.sql` for the data database and `control.sql`
for the control database. It is self-contained Node ESM, keeps ids unchanged and
writes `INSERT OR REPLACE` so a re-run is safe.

```bash
cd migrations/mongo-to-d1 && npm install
# the task runs the script from migrations/mongo-to-d1: paths are relative to it
mise run migrate-mongo -- --input ../../dumps/elek --out ../../out --dry-run
mise run migrate-mongo -- --input ../../dumps/elek --out ../../out
# or write directly through the D1 HTTP API (databases must exist):
mise run migrate-mongo -- --mongo-uri "$MONGO_URI" --mongo-db elek --apply --env prod
```

The mapping (which table gets which rows and its owner column), the caveats and
the post-import checks are in [`mongo-to-d1/README.md`](mongo-to-d1/README.md).
