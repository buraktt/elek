-- Control plane: elek-<env>-control
-- Extra permissions of a back-office account, on top of its roles' bundle.
--
-- A row grants one permission (`<resource>.<action>`, see
-- workers/admin-api/src/permissions.ts) to one admin user. Roles stay in
-- admin_users.roles; the effective permissions are the union of both. A table
-- instead of a column keeps this file replay-safe (no one-way ALTER).
CREATE TABLE IF NOT EXISTS admin_user_permissions (
  admin_user_id TEXT NOT NULL,
  permission    TEXT NOT NULL,
  PRIMARY KEY (admin_user_id, permission)
);

CREATE INDEX IF NOT EXISTS idx_admin_user_permissions_admin_user
  ON admin_user_permissions (admin_user_id);
