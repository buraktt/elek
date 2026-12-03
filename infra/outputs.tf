# Outputs the deploy scripts and the worker wrangler.jsonc files read, for
# example `tofu output -raw control_database_id`.

output "environment" {
  description = "Environment every name is derived from."
  value       = var.environment
}

output "control_database_id" {
  description = "Id of elek-<env>-control, the CONTROL_DB binding of both Workers."
  value       = cloudflare_d1_database.control.id
}

output "control_database_name" {
  description = "Name of the control database."
  value       = cloudflare_d1_database.control.name
}

output "tenant_database_ids" {
  description = "Tenant key -> id of elek-<env>-u-<key>. Resolve tenant databases through `tenants`, never by name."
  value       = { for key, database in cloudflare_d1_database.tenant : key => database.id }
}

output "tenant_database_names" {
  description = "Tenant key -> database name."
  value       = { for key, database in cloudflare_d1_database.tenant : key => database.name }
}

output "vectorize_index_names" {
  description = "Vectorize index kind -> name, product-wide."
  value       = { for kind, index in local.vectorize_indexes : kind => "${local.name_prefix}-${kind}" }
}

output "questions_index_name" {
  description = "Name of elek-<env>-questions (1024 dimensions, cosine)."
  value       = "${local.name_prefix}-questions"
}

output "votes_index_name" {
  description = "Name of elek-<env>-votes (1536 dimensions, dot-product)."
  value       = "${local.name_prefix}-votes"
}

output "api_hostname" {
  description = "Public host of the API Worker."
  value       = local.api_hostname
}

output "admin_hostname" {
  description = "Public host of the admin SPA Worker."
  value       = local.admin_hostname
}

output "admin_api_hostname" {
  description = "Public host of the admin API Worker."
  value       = local.admin_api_hostname
}

output "dns_record_ids" {
  description = "Record kind -> DNS record id. Empty unless dns_mode = \"workers_dev\"."
  value       = { for kind, record in cloudflare_dns_record.host : kind => record.id }
}

output "api_worker_name" {
  description = "Name of the API Worker, deployed with wrangler."
  value       = local.api_worker_name
}

output "admin_worker_name" {
  description = "Name of the admin SPA Worker, deployed with wrangler."
  value       = local.admin_worker_name
}

output "admin_api_worker_name" {
  description = "Name of the admin API Worker, deployed with wrangler."
  value       = local.admin_api_worker_name
}
