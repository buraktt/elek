# Migrations

D1 schemas live in `migrations/d1/` (see [its README](d1/README.md)).

The API has no migration runner. OpenTofu applies the files with
`wrangler d1 execute` when it creates a database, and `mise run infra-tenant-add`
applies the tenant schema to a new tenant database.

Rules:

- `0001_control.sql` runs once on the control database; the `NNNN_tenant*.sql`
  files run in order on every tenant database.
- Files are `NNNN_description.sql`; numbers are never reused.
- A merged migration is immutable. Fix a mistake with a new, higher number.
- Tenant migrations must be idempotent because existing databases replay the
  files that are new to them, and a fresh database replays the whole directory.

See `.agents/skills/api-migration/SKILL.md`.

## Importing MongoDB data

`mongo-to-d1/` turns an old MongoDB database (or a directory of `mongoexport`
output) into the D1 layout: the control database with the `tenants` registry and
admin accounts, plus one SQL file per user database. It is self-contained Node
ESM, keeps ids unchanged and writes `INSERT OR REPLACE` so a re-run is safe.

```bash
cd migrations/mongo-to-d1 && npm install
# the task runs the script, which cd's to migrations/mongo-to-d1: paths are
# relative to that directory
mise run migrate-mongo -- --input ../../dumps/elek --out ../../out --tenant-ids ../../tenants.json --dry-run
mise run migrate-mongo -- --input ../../dumps/elek --out ../../out --tenant-ids ../../tenants.json
# or write directly through the D1 HTTP API:
mise run migrate-mongo -- --mongo-uri "$MONGO_URI" --mongo-db elek --apply --env prod
```

The mapping (which row lands in whose database), the bcrypt/Vectorize caveats
and the post-import verification steps are in
[`mongo-to-d1/README.md`](mongo-to-d1/README.md).
