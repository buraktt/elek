# Tenants: one D1 database per entry of infra/tenants.yaml.
#
# The file drives everything. Each entry is `- key: <tenantKey>`, where the key
# is the user's ksuid (27 base62 characters). It becomes the database name
# `elek-<env>-u-<key>`. Vectors are product-wide, so a tenant has no namespace.

locals {
  tenants_file_path = startswith(var.tenants_file, "/") ? var.tenants_file : "${path.module}/${var.tenants_file}"

  # yamldecode() returns null for an empty document; an unreadable file fails
  # here on purpose, a silently empty tenant list would be worse.
  tenants_declared = yamldecode(file(local.tenants_file_path))
  tenant_entries   = local.tenants_declared == null ? [] : [for entry in local.tenants_declared : entry]

  # Maps a key to its entry, which is also what the resources iterate over.
  tenants = { for entry in local.tenant_entries : entry.key => entry }
}

# A malformed key would create a database that can never be resolved: the check
# block warns early and the per-database precondition below fails the apply. A
# duplicate key fails while the map above is built ("Duplicate object key"),
# which is the right answer: the key is the identity of a live database.
check "tenants_file" {
  assert {
    condition     = alltrue([for entry in local.tenant_entries : can(regex("^[0-9A-Za-z]{27}$", try(entry.key, "")))])
    error_message = "every entry of ${var.tenants_file} needs a 27 character base62 `key` (the user's ksuid)."
  }
}

# ---------------------------------------------------------------------------
# One database per tenant
# ---------------------------------------------------------------------------

resource "cloudflare_d1_database" "tenant" {
  for_each = local.tenants

  account_id = var.cloudflare_account_id
  name       = "${local.name_prefix}-u-${each.key}"

  lifecycle {
    precondition {
      condition     = can(regex("^[0-9A-Za-z]{27}$", each.key))
      error_message = "tenant key \"${each.key}\" in ${var.tenants_file} is not a ksuid; the key becomes the database name and is immutable."
    }
  }
}

# The tenant schema is identical for every database, so one terraform_data per
# tenant runs scripts/tenant-migrate.sh, which applies the files of
# local.tenant_migrations in order and skips the ones already recorded in the
# database's schema_migrations table, so re-running is safe.
resource "terraform_data" "tenant_schema" {
  for_each = local.tenants

  triggers_replace = {
    database_id = cloudflare_d1_database.tenant[each.key].id
    schema = sha256(join("", [
      for file in local.tenant_migrations : filesha256("${local.migrations_dir}/${file}")
    ]))
  }

  provisioner "local-exec" {
    working_dir = local.repository_root
    command     = "scripts/tenant-migrate.sh ${cloudflare_d1_database.tenant[each.key].name} --remote --yes"
    environment = merge(local.wrangler_env, { WRANGLER_COMMAND = var.wrangler_command })
  }
}

# The control database is the only index of what exists: the API and the admin
# API resolve a tenant through `tenants` and never guess a database id
# (.agents/docs/infrastructure.md). Keep the row in sync with tenants.yaml.
#
# created_at is computed by SQLite so the statement stays stable between runs.
resource "terraform_data" "tenant_registry" {
  for_each = local.tenants

  triggers_replace = {
    control_database_id = cloudflare_d1_database.control.id
    database_id         = cloudflare_d1_database.tenant[each.key].id
    tenant_key          = each.key
  }

  provisioner "local-exec" {
    working_dir = local.repository_root
    command = join(" ", [
      var.wrangler_command,
      "d1 execute ${cloudflare_d1_database.control.name} --remote --yes --command",
      "\"INSERT OR REPLACE INTO tenants (tenant_key, d1_database_id, d1_database_name, schema_version, created_at) VALUES ('${each.key}', '${cloudflare_d1_database.tenant[each.key].id}', '${cloudflare_d1_database.tenant[each.key].name}', 0, CAST(strftime('%s','now') AS INTEGER) * 1000)\"",
    ])
    environment = local.wrangler_env
  }

  depends_on = [terraform_data.control_schema]
}
