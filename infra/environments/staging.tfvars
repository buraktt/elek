# Non-secret inputs of the staging environment. The account, token and zone are
# not here: they come from TF_VAR_* (see infra/README.md).

environment = "staging"
base_domain = "elek.app"

api_hostname       = "api-staging.elek.app"
admin_hostname     = "sifter-staging.elek.app"
admin_api_hostname = "sifter-staging.elek.app"
assets_hostname    = "assets-staging.elek.app"
