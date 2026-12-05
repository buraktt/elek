# Non-secret inputs of the production environment. The account, token and zone
# are not here: they come from TF_VAR_* (see infra/README.md).

environment = "prod"
base_domain = "elek.app"

api_hostname       = "api.elek.app"
admin_hostname     = "sifter.elek.app"
admin_api_hostname = "sifter.elek.app"
assets_hostname    = "assets.elek.app"
