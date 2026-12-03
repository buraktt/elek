-- Control plane: elek-<env>-control
-- Applied with: wrangler d1 execute <control-db> --remote --file migrations/d1/0001_control.sql

CREATE TABLE IF NOT EXISTS tenants (
  tenant_key       TEXT PRIMARY KEY,
  d1_database_id   TEXT NOT NULL,
  d1_database_name TEXT NOT NULL,
  schema_version   INTEGER NOT NULL DEFAULT 0,
  created_at       INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tenants_created_at ON tenants (created_at);

-- Back-office accounts. Tenant identities remain the source of truth for the
-- product; this table holds the admin session owner and the first local admin.
CREATE TABLE IF NOT EXISTS admin_users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  roles         TEXT NOT NULL DEFAULT '["admin"]',
  is_active     INTEGER NOT NULL DEFAULT 1,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  id            TEXT PRIMARY KEY,
  admin_user_id TEXT NOT NULL,
  tenant_key    TEXT NOT NULL,
  created_at    INTEGER NOT NULL,
  expires_at    INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at ON admin_sessions (expires_at);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_admin_user ON admin_sessions (admin_user_id);

CREATE TABLE IF NOT EXISTS schema_migrations (
  version    INTEGER PRIMARY KEY,
  applied_at INTEGER NOT NULL
);
