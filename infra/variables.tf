# Inputs of the elek Cloudflare stack. Every resource name derives from
# `environment`; see .agents/docs/infrastructure.md for the topology.

variable "cloudflare_api_token" {
  description = "Cloudflare API token with D1, Vectorize, Workers and DNS edit rights on the account. Also handed to the wrangler commands."
  type        = string
  sensitive   = true
}

variable "cloudflare_account_id" {
  description = "Cloudflare account that owns every elek resource."
  type        = string

  validation {
    condition     = can(regex("^[0-9a-f]{32}$", var.cloudflare_account_id))
    error_message = "cloudflare_account_id must be the 32 character hex account id."
  }
}

variable "cloudflare_zone_id" {
  description = "Zone id of base_domain. Only read when dns_mode = \"workers_dev\"."
  type        = string
  default     = ""

  validation {
    condition     = var.cloudflare_zone_id == "" || can(regex("^[0-9a-f]{32}$", var.cloudflare_zone_id))
    error_message = "cloudflare_zone_id must be empty or the 32 character hex zone id."
  }
}

variable "environment" {
  description = "Environment baked into every resource name: elek-<environment>-<kind>."
  type        = string
  default     = "dev"

  validation {
    condition     = can(regex("^[a-z0-9]([a-z0-9-]*[a-z0-9])?$", var.environment))
    error_message = "environment must be lowercase alphanumeric with hyphens (dev, prod, ...)."
  }
}

variable "base_domain" {
  description = "Public parent domain of the hostnames. The hosts default to api./admin./admin-api.<base_domain>."
  type        = string
  default     = "example.com"
}

variable "api_hostname" {
  description = "Public host of the API Worker. Defaults to api.<base_domain>."
  type        = string
  default     = null
}

variable "admin_hostname" {
  description = "Public host of the admin SPA Worker. Defaults to admin.<base_domain>."
  type        = string
  default     = null
}

variable "admin_api_hostname" {
  description = "Public host of the admin API Worker. Defaults to admin-api.<base_domain>; the admin SPA routes /api/* to it on admin_hostname, see .agents/docs/infrastructure.md."
  type        = string
  default     = null
}

variable "tenants_file" {
  description = "Tenant declaration, one D1 database per entry. Relative to this directory or absolute."
  type        = string
  default     = "tenants.yaml"
}

variable "wrangler_command" {
  description = "Command prefix used for the operations the provider cannot model (D1 migrations, Vectorize indexes, Worker secrets). Quote it if it contains spaces."
  type        = string
  default     = "npx --yes wrangler"
}

# ---------------------------------------------------------------------------
# DNS
# ---------------------------------------------------------------------------

variable "dns_mode" {
  description = <<-EOT
    Who owns the DNS records of api_hostname, admin_hostname and admin_api_hostname.

    "wrangler" (default): nobody here. Each wrangler.jsonc attaches the hostname
    as a Workers Custom Domain (`"routes": [{ "pattern": ..., "custom_domain": true }]`),
    and Cloudflare creates the proxied record for the Worker itself. Creating it
    here as well would fight with the deploy.

    "workers_dev": OpenTofu creates proxied CNAMEs to
    <worker>.<workers_dev_subdomain>.workers.dev, for setups that keep the
    Workers off custom domains.
  EOT
  type        = string
  default     = "wrangler"

  validation {
    condition     = contains(["wrangler", "workers_dev"], var.dns_mode)
    error_message = "dns_mode must be \"wrangler\" or \"workers_dev\"."
  }
}

variable "workers_dev_subdomain" {
  description = "Account workers.dev subdomain, the CNAME target. Required when dns_mode = \"workers_dev\"."
  type        = string
  default     = ""
}

# ---------------------------------------------------------------------------
# Worker secrets
# ---------------------------------------------------------------------------
# The Cloudflare provider has no Worker-secret resource, so these are uploaded
# with `wrangler secret put` (see main.tf). Leave a value empty to skip that
# secret: a new environment has no Workers to upload to yet, see README.md
# "First deploy of an environment". The values never reach the state file, only
# a SHA-256 digest used to detect a changed secret.

variable "admin_api_session_secret" {
  description = "SESSION_SECRET of the admin API Worker: HMAC key for the session cookie."
  type        = string
  default     = ""
  sensitive   = true
}

variable "admin_api_d1_api_token" {
  description = "CLOUDFLARE_D1_API_TOKEN of the admin API Worker: scoped D1 Read + D1 Write token for tenant databases."
  type        = string
  default     = ""
  sensitive   = true
}

variable "api_cloudflare_api_token" {
  description = "CLOUDFLARE_API_TOKEN of the API Worker / its container: scoped D1 + Vectorize token."
  type        = string
  default     = ""
  sensitive   = true
}
