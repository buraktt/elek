# Cloudflare resources of the elek stack: the data plane (D1, Vectorize), DNS,
# the assets bucket and the Secrets Store. Worker scripts, routes and custom
# domains stay with each Worker's deploy (wrangler.jsonc); secret values are
# written by scripts/secrets-store-sync.sh, never by tofu, so they stay out of
# the state. See README.md and .agents/docs/infrastructure.md.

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
  assets_hostname    = var.assets_hostname == null ? "assets.${var.base_domain}" : var.assets_hostname

  # Wrangler runs from the repository root, so the migration paths below match
  # the ones the scripts and migrations/d1/README.md use.
  repository_root = abspath("${path.module}/..")
  migrations_dir  = "${local.repository_root}/migrations/d1"

  # Applied in order to the control database. Both files are replay-safe
  # (CREATE ... IF NOT EXISTS), so re-applying them is not an error.
  control_migrations = ["0001_control.sql", "0002_control_admin_user_permissions.sql"]

  # Applied in order to the data database.
  data_migrations = ["0001_data.sql", "0002_data_question_moderation.sql", "0003_data_votes_similarity_index.sql"]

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
# 2. Vectorize index
# ---------------------------------------------------------------------------
# One index, product-wide: the question vectors. User similarity is an exact SQL
# query over `votes` in the data database and needs no vector index.
#
# The Cloudflare provider (5.29) has no Vectorize index resource, so the index is
# created through `wrangler vectorize` — the same Cloudflare API.
# A missing index is not an error: `tofu apply` is expected to be repeatable.
locals {
  vectorize_indexes = {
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
# 4. Assets bucket
# ---------------------------------------------------------------------------
# Object storage behind the API's S3-compatible presigned URLs. The API signs
# against the account's R2 endpoint and serves objects through assets_hostname,
# so that custom domain is declared here, next to the bucket.

resource "cloudflare_r2_bucket" "assets" {
  account_id = var.cloudflare_account_id
  name       = "elek-${var.environment}-assets"
}

resource "cloudflare_r2_custom_domain" "assets" {
  account_id  = var.cloudflare_account_id
  bucket_name = cloudflare_r2_bucket.assets.name
  domain      = local.assets_hostname
  zone_id     = var.cloudflare_zone_id
  enabled     = true
}

# ---------------------------------------------------------------------------
# 5. Secrets Store
# ---------------------------------------------------------------------------
# Cloudflare allows one Secrets Store per account, so the account store is an
# input (`secrets_store_id`), not a resource: creating it here would fail on the
# second environment. Both Workers bind it through secrets_store_secrets in
# wrangler.jsonc, and secret names carry the environment prefix (<ENV>_<name>)
# so staging and prod values coexist. scripts/secrets-store-sync.sh writes the
# operator-supplied values from secrets/<env>/; the R2 credentials below are the
# exception: OpenTofu creates them and writes them into the store itself.

# ---------------------------------------------------------------------------
# 6. R2 S3 credentials for presigned uploads
# ---------------------------------------------------------------------------
# The API presigns PUT URLs against the account's R2 S3 endpoint. R2 derives the
# S3 credentials from an account API token: the access key id is the token id and
# the secret access key is the SHA-256 hex of the token value. The token is
# scoped to this environment's assets bucket (object read and write only), and
# both halves land in the Secrets Store under the names the API binds
# (ELEK_<ENV>_S3_ACCESS_KEY_ID / ELEK_<ENV>_S3_SECRET_ACCESS_KEY), so no
# operator file or manual step is involved. The values are in the state, which
# lives in the private elek-tofu-state bucket.

data "cloudflare_account_api_token_permission_groups_list" "r2_bucket_item_write" {
  account_id = var.cloudflare_account_id
  name       = "Workers R2 Storage Bucket Item Write"
  scope      = "com.cloudflare.edge.r2.bucket"
}

resource "cloudflare_account_token" "assets_s3" {
  account_id = var.cloudflare_account_id
  name       = "${local.name_prefix}-assets-s3"

  policies = [{
    effect = "allow"
    permission_groups = [{
      id = one(data.cloudflare_account_api_token_permission_groups_list.r2_bucket_item_write.result).id
    }]
    resources = jsonencode({
      "com.cloudflare.edge.r2.bucket.${var.cloudflare_account_id}_default_${cloudflare_r2_bucket.assets.name}" = "*"
    })
  }]
}

locals {
  secret_prefix = "ELEK_${upper(replace(var.environment, "-", "_"))}"
  s3_secrets = {
    S3_ACCESS_KEY_ID     = cloudflare_account_token.assets_s3.id
    S3_SECRET_ACCESS_KEY = sha256(cloudflare_account_token.assets_s3.value)
  }
}

resource "cloudflare_secrets_store_secret" "s3" {
  for_each = nonsensitive(toset(keys(local.s3_secrets)))

  account_id = var.cloudflare_account_id
  store_id   = var.secrets_store_id
  name       = "${local.secret_prefix}_${each.key}"
  value      = local.s3_secrets[each.key]
  scopes     = ["workers"]
  comment    = "R2 S3 credential of ${cloudflare_r2_bucket.assets.name}, managed by OpenTofu"
}
