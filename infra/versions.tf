# OpenTofu root module for the elek Cloudflare stack.
#
# The topology, the database-per-user rule and the naming (elek-<env>-<kind>)
# are defined in .agents/docs/infrastructure.md; README.md explains this module.

terraform {
  required_version = ">= 1.6.0"

  required_providers {
    cloudflare = {
      source = "cloudflare/cloudflare"
      # 5.x renamed the DNS record resource (cloudflare_record ->
      # cloudflare_dns_record) and is the version this module is written for.
      # Bump deliberately: `tofu init -upgrade` then re-run the verification in
      # README.md.
      version = "~> 5.29"
    }
  }

  # State is not stored in the repository. The dev and prod environments need
  # one state each; point OpenTofu at the R2 bucket before the first real apply
  # (see README.md, "State"):
  #
  # backend "s3" {
  #   bucket = "elek-tofu-state"
  #   key    = "infra/dev/terraform.tfstate"
  #   region = "auto"
  #
  #   endpoints = {
  #     s3 = "https://<account-id>.r2.cloudflarestorage.com"
  #   }
  #
  #   skip_credentials_validation = true
  #   skip_region_validation      = true
  #   skip_requesting_account_id  = true
  #   skip_s3_checksum            = true
  #   use_path_style              = true
  # }
}
