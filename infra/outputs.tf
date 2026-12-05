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

output "data_database_id" {
  description = "Id of elek-<env>-data, the DATA_DB binding of both Workers."
  value       = cloudflare_d1_database.data.id
}

output "data_database_name" {
  description = "Name of elek-<env>-data."
  value       = cloudflare_d1_database.data.name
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

output "assets_hostname" {
  description = "Public host of the assets bucket (R2 custom domain)."
  value       = local.assets_hostname
}

output "assets_bucket_name" {
  description = "Name of elek-<env>-assets, the R2 bucket behind the API's presigned URLs and S3_PUBLIC_URL."
  value       = cloudflare_r2_bucket.assets.name
}

output "secrets_store_id" {
  description = "Id of the account Secrets Store, bound by both Workers as store_id."
  value       = var.secrets_store_id
}
