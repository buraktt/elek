# Cloudflare resources of the elek stack: the data plane (D1, Vectorize), DNS
# and Worker secrets. Worker scripts, routes and custom domains stay in each
# worker's wrangler.jsonc; see README.md and .agents/docs/infrastructure.md.

provider "cloudflare" {
  api_token = var.cloudflare_api_token
}

locals {
  # elek-<env>-<kind>; every resource name below derives from it.
  name_prefix = "elek-${var.environment}"

  api_worker_name       = "${local.name_prefix}-api"
  admin_worker_name     = "${local.name_prefix}-admin"
  admin_api_worker_name = "${local.name_prefix}-admin-api"

  api_hostname       = var.api_hostname == null ? "api.${var.base_domain}" : var.api_hostname
  admin_hostname     = var.admin_hostname == null ? "admin.${var.base_domain}" : var.admin_hostname
  admin_api_hostname = var.admin_api_hostname == null ? "admin-api.${var.base_domain}" : var.admin_api_hostname

  # Wrangler runs from the repository root, so the migration paths below match
  # the ones the scripts and migrations/d1/README.md use.
  repository_root = abspath("${path.module}/..")
  migrations_dir  = "${local.repository_root}/migrations/d1"

  # Applied in order to the control database.
  control_migrations = ["0001_control.sql"]

  # Applied in order to the data database.
  data_migrations = ["0001_data.sql", "0002_data_question_moderation.sql"]

  # Environment of every `wrangler` command: same account and token as the
  # provider.
  wrangler_env = {
    CLOUDFLARE_ACCOUNT_ID = var.cloudflare_account_id
    CLOUDFLARE_API_TOKEN  = var.cloudflare_api_token
    WRANGLER_SEND_METRICS = "false"
  }
}

# ---------------------------------------------------------------------------
# 1. Databases and their schemas
# ---------------------------------------------------------------------------

resource "cloudflare_d1_database" "control" {
  account_id = var.cloudflare_account_id
  name       = "${local.name_prefix}-control"
}

# The provider creates databases but cannot run SQL against them, so the
# control schema is applied with `wrangler d1 execute`. The trigger hash of the
# migration files re-runs the statements when a file changes; the migrations are
# written to be idempotent, so re-applying is safe.
resource "terraform_data" "control_schema" {
  triggers_replace = {
    database_id = cloudflare_d1_database.control.id
    migrations = sha256(join("", [
      for file in local.control_migrations : filesha256("${local.migrations_dir}/${file}")
    ]))
  }

  provisioner "local-exec" {
    working_dir = local.repository_root
    command = join(" && ", [
      for file in local.control_migrations :
      "${var.wrangler_command} d1 execute ${cloudflare_d1_database.control.name} --remote --yes --file migrations/d1/${file}"
    ])
    environment = local.wrangler_env
  }
}

# The data database holds the product data of every user, one per environment,
# bound as DATA_DB. Its schema is migrations/d1/*_data.sql, applied in order.
resource "cloudflare_d1_database" "data" {
  account_id = var.cloudflare_account_id
  name       = "${local.name_prefix}-data"
}

resource "terraform_data" "data_schema" {
  triggers_replace = {
    database_id = cloudflare_d1_database.data.id
    migrations = sha256(join("", [
      for file in local.data_migrations : filesha256("${local.migrations_dir}/${file}")
    ]))
  }

  provisioner "local-exec" {
    working_dir = local.repository_root
    command = join(" && ", [
      for file in local.data_migrations :
      "${var.wrangler_command} d1 execute ${cloudflare_d1_database.data.name} --remote --yes --file migrations/d1/${file}"
    ])
    environment = local.wrangler_env
  }
}

# ---------------------------------------------------------------------------
# 2. Vectorize indexes
# ---------------------------------------------------------------------------
# Product-wide: one index of each kind for the whole environment, shared by every user.
#
# The Cloudflare provider (5.29) has no Vectorize index resource, so the two
# indexes are created through `wrangler vectorize` — the same Cloudflare API.
# A missing index is not an error: `tofu apply` is expected to be repeatable.
locals {
  vectorize_indexes = {
    votes     = { dimensions = 1536, metric = "dot-product" }
    questions = { dimensions = 1024, metric = "cosine" }
  }
}

resource "terraform_data" "vectorize_index" {
  for_each = local.vectorize_indexes

  triggers_replace = {
    name       = "${local.name_prefix}-${each.key}"
    dimensions = each.value.dimensions
    metric     = each.value.metric
  }

  provisioner "local-exec" {
    working_dir = local.repository_root
    command     = <<-EOT
      set -eu
      if ${var.wrangler_command} vectorize get ${local.name_prefix}-${each.key} >/dev/null 2>&1; then
        echo "Vectorize index ${local.name_prefix}-${each.key} already exists"
      else
        ${var.wrangler_command} vectorize create ${local.name_prefix}-${each.key} --dimensions ${each.value.dimensions} --metric ${each.value.metric}
      fi
    EOT
    environment = local.wrangler_env
  }
}

# ---------------------------------------------------------------------------
# 3. DNS
# ---------------------------------------------------------------------------
# Only when dns_mode = "workers_dev". With the default "wrangler" mode the
# records do not exist yet and the `custom_domain` route in each wrangler.jsonc
# creates them; declaring them here too would make `tofu apply` fight the
# deploy over the same record.
locals {
  dns_records = var.dns_mode == "workers_dev" ? {
    api = {
      hostname = local.api_hostname
      worker   = local.api_worker_name
    }
    admin = {
      hostname = local.admin_hostname
      worker   = local.admin_worker_name
    }
    admin-api = {
      hostname = local.admin_api_hostname
      worker   = local.admin_api_worker_name
    }
  } : {}
}

check "dns_configuration" {
  assert {
    condition     = var.dns_mode != "workers_dev" || var.workers_dev_subdomain != ""
    error_message = "dns_mode = \"workers_dev\" needs workers_dev_subdomain (the account workers.dev subdomain), otherwise there is no CNAME target."
  }

  assert {
    condition     = var.dns_mode != "workers_dev" || var.cloudflare_zone_id != ""
    error_message = "dns_mode = \"workers_dev\" needs cloudflare_zone_id, the zone the three hostnames live in."
  }
}

resource "cloudflare_dns_record" "host" {
  for_each = local.dns_records

  zone_id = var.cloudflare_zone_id
  name    = each.value.hostname
  type    = "CNAME"
  content = "${each.value.worker}.${var.workers_dev_subdomain}.workers.dev"
  proxied = true
  ttl     = 1
  comment = "elek ${var.environment} ${each.key} Worker, managed by OpenTofu"
}

# ---------------------------------------------------------------------------
# 4. Worker secrets
# ---------------------------------------------------------------------------
# The Cloudflare provider has no Worker-secret resource, so the secrets are
# uploaded with `wrangler secret put`, the value on stdin so it never appears on
# a command line. Only a SHA-256 digest of the value is kept in the state, as a
# trigger that re-uploads a changed secret.
#
# An empty variable skips its secret: a new environment has no Workers to
# upload to yet (README.md, "First deploy of an environment").
locals {
  worker_secret_values = {
    "${local.admin_api_worker_name}/SESSION_SECRET"       = var.admin_api_session_secret
    "${local.admin_api_worker_name}/CLOUDFLARE_API_TOKEN" = var.admin_api_cloudflare_api_token
    "${local.api_worker_name}/CLOUDFLARE_API_TOKEN"       = var.api_cloudflare_api_token
  }

  # <worker>/<NAME> is the state key; the values are looked up per key so no
  # secret is part of the for_each argument.
  worker_secrets = {
    for key, value in local.worker_secret_values : key => {
      worker = split("/", key)[0]
      name   = split("/", key)[1]
    }
    if nonsensitive(length(value) > 0)
  }
}

resource "terraform_data" "worker_secret" {
  for_each = local.worker_secrets

  triggers_replace = {
    worker       = each.value.worker
    name         = each.value.name
    value_sha256 = sha256(local.worker_secret_values[each.key])
  }

  provisioner "local-exec" {
    working_dir = local.repository_root
    command     = "printf '%s' \"$ELEK_WORKER_SECRET\" | ${var.wrangler_command} secret put ${each.value.name} --name ${each.value.worker}"
    environment = merge(local.wrangler_env, {
      ELEK_WORKER_SECRET = local.worker_secret_values[each.key]
    })
  }
}
