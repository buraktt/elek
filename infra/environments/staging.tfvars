# Non-secret inputs of the staging environment. The account, token and zone are
# not here: they come from TF_VAR_* (see infra/README.md).

environment = "staging"
base_domain = "elek.app"

# The account has one Secrets Store (a beta limit); both environments share it.
secrets_store_id = "8c6a1dedda664be282dc143ae73ebbd9"

api_hostname       = "api-staging.elek.app"
admin_hostname     = "sifter-staging.elek.app"
admin_api_hostname = "sifter-staging.elek.app"
assets_hostname    = "assets-staging.elek.app"
