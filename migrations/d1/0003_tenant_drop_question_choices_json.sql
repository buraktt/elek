-- Tenant schema, step 3: drop the legacy questions.choices JSON column.
--
-- 0002_tenant_choices.sql copied every choice into the `choices` table and the
-- Workers no longer read or write the column. Not replayable: SQLite cannot drop
-- a column conditionally, so scripts/tenant-migrate.sh skips this file once
-- version 3 is recorded in schema_migrations.

ALTER TABLE questions DROP COLUMN choices;

INSERT OR IGNORE INTO schema_migrations (version, applied_at)
VALUES (3, CAST(strftime('%s', 'now') AS INTEGER) * 1000);
