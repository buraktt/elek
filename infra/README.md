# Infrastructure

OpenTofu (HCL) root module for the elek Cloudflare stack. It owns the **data
plane**: the control and data D1 databases with their schemas, the two Vectorize
indexes, the R2 assets bucket with its custom domain, and optionally the public
DNS records.

Worker code, Worker routes, custom domains and Worker secret values are not here.
`wrangler deploy` owns the Worker scripts and routes, and
`scripts/secrets-store-sync.sh` fills the account Secrets Store from `secrets/<env>/`. The split is
documented in
[`.agents/docs/infrastructure.md`](../.agents/docs/infrastructure.md); this file
explains the module.

## Layout

| Path | What it declares |
| --- | --- |
| `versions.tf` | `required_version >= 1.6.0`, the `cloudflare` provider pin (`~> 5.29`), the `s3` state backend on R2 (bucket and region fixed; `key` and `endpoints` come from `-backend-config`) |
| `main.tf` | Provider, naming, control and data databases, Vectorize indexes, R2 assets bucket and domain, DNS |
| `variables.tf` | Account, token and zone; `environment`; hostnames; `dns_mode`; `wrangler_command` |
| `outputs.tf` | Environment, database ids and names, index names, hostnames, assets bucket, Worker names, DNS record ids |
| `environments/staging.tfvars`, `environments/prod.tfvars` | Non-secret values per environment (committed) |
| `terraform.tfvars.example` | Template for local runs; `terraform.tfvars` is git ignored |

## Usage

OpenTofu is pinned in `mise.toml`, so from the repository root:

```bash
mise install                 # installs tofu 1.13 and wrangler
mise run infra-install       # tofu init -backend=false: provider only, for fmt and validate
```

Plan and apply need the state backend and the Cloudflare values. CI does this in
`.github/workflows/deploy.yml`; locally, write the backend file once per
environment and pass the Cloudflare values as `TF_VAR_*`:

```bash
cat > "$TMPDIR/backend-staging.hcl" <<'EOF'
key       = "infra/staging/terraform.tfstate"
endpoints = { s3 = "https://<account-id>.r2.cloudflarestorage.com" }
EOF
export AWS_ACCESS_KEY_ID=<r2-access-key-id> AWS_SECRET_ACCESS_KEY=<r2-secret-access-key>
export TF_VAR_cloudflare_api_token=<token> TF_VAR_cloudflare_account_id=<account-id> TF_VAR_cloudflare_zone_id=<zone-id>
tofu -chdir=infra init -reconfigure -backend-config="$TMPDIR/backend-staging.hcl"
tofu -chdir=infra plan -var-file=environments/staging.tfvars
mise run infra-up -- -var-file=environments/staging.tfvars
```

The `mise` tasks:

| Task | Command |
| --- | --- |
| `mise run infra-install` | `tofu init -backend=false` (provider only, no state backend) |
| `mise run infra-up -- -var-file=environments/<env>.tfvars` | `tofu apply -auto-approve` |
| `mise run infra-validate` | `tofu fmt -check -recursive` and, after `infra-install`, `tofu validate` |

### State

State is not stored in the repository. It lives in the R2 bucket
`elek-tofu-state`, with one key per environment: `infra/staging/terraform.tfstate`
and `infra/prod/terraform.tfstate`. The `s3` backend in `versions.tf` reads the
R2 access key from `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`.

Local `terraform.tfstate` and `.terraform/` are git ignored. Never commit a state
file: it contains resource ids.

**Bootstrap (once per account):** the state bucket must exist before the first
`tofu init` with the backend. OpenTofu cannot store its own bucket, so create it
by hand:

```bash
npx wrangler r2 bucket create elek-tofu-state
```

Then create an R2 API token that can read and write `elek-tofu-state`, and store
its keys as the GitHub secrets `TOFU_STATE_ACCESS_KEY_ID` and
`TOFU_STATE_SECRET_ACCESS_KEY`.

### Environments

`environment` is baked into every resource name (`elek-<env>-<kind>`), the
database names and the Vectorize index names. The `environments/<env>.tfvars`
files set `environment`, `base_domain` and the hostnames:

| File | Environment | Hosts |
| --- | --- | --- |
| `environments/staging.tfvars` | `staging` | `api-staging.elek.app`, `sifter-staging.elek.app`, `assets-staging.elek.app` |
| `environments/prod.tfvars` | `prod` | `api.elek.app`, `sifter.elek.app`, `assets.elek.app` |

Each environment has its own state key, so a plan for one never touches the other.

## What is created

| Resource | Name | How |
| --- | --- | --- |
| Control D1 database | `elek-<env>-control` | `cloudflare_d1_database`, bound as `CONTROL_DB` |
| Control schema | every `migrations/d1/NNNN_control*.sql` | `terraform_data` + `wrangler d1 execute --file`, trigger hash of the files |
| Data D1 database | `elek-<env>-data` | `cloudflare_d1_database`, bound as `DATA_DB` |
| Data schema | every `migrations/d1/NNNN_data*.sql` | `terraform_data` + `wrangler d1 execute --file`, trigger hash of the files |
| Vectorize index | `elek-<env>-votes` (1536, `dot-product`) | `terraform_data` + `wrangler vectorize create` (no provider resource, see below) |
| Vectorize index | `elek-<env>-questions` (1024, `cosine`) | same |
| R2 bucket | `elek-<env>-assets` | `cloudflare_r2_bucket`; presigned uploads from the API |
| R2 custom domain | `assets-staging.elek.app` / `assets.elek.app` | `cloudflare_r2_custom_domain` on `assets_hostname` |
| DNS records | `api.`, `admin.`, `admin-api.` hostnames | `cloudflare_dns_record`, only when `dns_mode = "workers_dev"` |

Vectors are product-wide: both indexes exist once per environment and hold the
vectors of every user. The module never creates an index or namespace per user.

### Migrations

The Cloudflare provider creates a D1 database but cannot execute SQL against it,
so every schema step is a `terraform_data` resource with a `local-exec`
provisioner running `wrangler d1 execute ... --remote --yes --file`. The
provided command prefix defaults to `npx --yes wrangler` and is configurable
(`wrangler_command`). Every migration uses `CREATE ... IF NOT EXISTS`, so a
re-run is safe; the `triggers_replace` hash of the file makes a changed
migration re-apply. The end state is the same `migrations/d1/*.sql` the scripts
use, so nothing needs a second migration mechanism. Rules for writing them are
in [`migrations/d1/README.md`](../migrations/d1/README.md).

### Worker secrets

Not managed here, on purpose: the secret values never go through OpenTofu, so they
never reach the state. Cloudflare allows one Secrets Store per account, so the
store is not a resource either: its id is the `secrets_store_id` input of each
environment. Both environments share the store and namespace their secrets as
`ELEK_<ENV>_<NAME>` (`ELEK_STAGING_JWT_PRIVATE_KEY`); the Mailjet values are the
same for both and stay unprefixed. `scripts/secrets-store-sync.sh <env>` writes
the values from `secrets/<env>/` and `secrets/shared/` once the infrastructure is
applied.

The R2 S3 credentials stay operator-supplied: API tokens created for R2 return
401 from the S3 API (verified with the documented bucket-scoped policy), so the
sync script is what fills `ELEK_<ENV>_S3_ACCESS_KEY_ID` and its secret.

### DNS

`dns_mode` decides who owns the three hostnames:

- `"wrangler"` (default): nobody here. Each `wrangler.jsonc` attaches the
  hostname as a Workers Custom Domain
  (`"routes": [{ "pattern": "admin.example.com", "custom_domain": true }]`), and
  Cloudflare creates the proxied record for the Worker itself. Declaring the
  record here as well would make `tofu apply` and `wrangler deploy` fight over
  the same record.
- `"workers_dev"`: OpenTofu creates proxied CNAMEs to
  `<worker>.<workers_dev_subdomain>.workers.dev` for `api.`, `admin.` and
  `admin-api.<base_domain>`. Needs `cloudflare_zone_id` and
  `workers_dev_subdomain`.

The hostnames themselves are `api_hostname`, `admin_hostname`,
`admin_api_hostname` and `assets_hostname`. They are exported as outputs so the
`wrangler.jsonc` route patterns can be kept in sync.

## Deploy order

The deploy workflow (`.github/workflows/deploy.yml`) runs on each push to
`staging` or `main`:

1. `mise run check` (the gate).
2. `tofu init` with the state backend, then `mise run infra-up` with
   `environments/<env>.tfvars`. This creates the databases, applies the schemas,
   creates the indexes, the R2 bucket and the DNS records.
3. `tofu output` gives the D1 ids. `scripts/wrangler-bind.mjs` writes them and the
   account id into the Worker configs in the CI checkout.
4. `mise run api-deploy`, `admin-api-deploy` and `admin-deploy`, each with
   `--env <env>`.
5. Operator: `scripts/secrets-store-sync.sh <env>`, from `secrets/<env>/`.

Because step 2 runs before the Workers, a new environment needs no manual
two-pass deploy: the D1 ids exist before the configs are bound. The Workers need
to exist before their secrets are set, which step 4 handles.

## Provider limits

Verified against `cloudflare/cloudflare` **5.29.0** (`tofu providers schema`):

- There is **no Vectorize index resource** (the provider has 289 resources,
  none of them `cloudflare_vectorize_index`; older 4.x does not have one
  either). The indexes are therefore created with `wrangler vectorize create`,
  guarded by `wrangler vectorize get` so repeated applies are no-ops.
- There is **no Worker-secret resource**; see above.
- Worker scripts, routes and custom domains are not created here at all: the API
  Worker, the admin Worker and the admin API Worker are deployed by
  `wrangler deploy`, which owns them.

When the provider ships those resources, each `terraform_data` block becomes one
resource declaration and nothing else moves.

## Migrating an environment from per-user databases

Environments created before the shared data database have one D1 database per
user, declared in the state as `cloudflare_d1_database.tenant[...]`, with
`terraform_data.tenant_schema[...]` and `terraform_data.tenant_registry[...]`
(see `tofu state list`). Their rows move into `elek-<env>-data` in this order:

1. **Detach the old resources from the state.** Run `tofu state rm` on every
   address from `tofu state list` that names a per-user database or its schema or
   registry entry. Without this step the next `tofu apply` plans to destroy those
   databases and their data. The databases stay in Cloudflare.
2. `mise run infra-up` creates `elek-<env>-data` and applies every
   `migrations/d1/NNNN_data*.sql` file in order.
3. `mise run db-merge-tenants -- --env <env> --dry-run`, then the same command
   without `--dry-run`. It reads the legacy databases listed in the control
   registry and inserts their rows into `elek-<env>-data`. It never modifies or
   deletes a source, and a repeated run inserts nothing twice. Re-run
   `migrations/d1/0002_data_question_moderation.sql` afterwards: the merge copies
   rows verbatim, so moderation labels that an older import folded into
   `target_label` are repaired only by that idempotent file.
4. After the merge and before the Workers deploy, drop the registry and the
   admin session column that referenced it:
   ```bash
   npx wrangler d1 execute elek-<env>-control --remote --command "ALTER TABLE admin_sessions DROP COLUMN tenant_key"
   npx wrangler d1 execute elek-<env>-control --remote --command "DROP TABLE IF EXISTS tenants"
   ```
5. Deploy the Workers: `mise run api-deploy`, `mise run admin-deploy`, and
   `mise run admin-api-deploy`.
6. Once the Workers run against `elek-<env>-data`, delete the old per-user
   databases (`elek-<env>-u-<key>`) by hand with `npx wrangler d1 delete <name>`.
   They are no longer in the state, so `tofu` will not touch them.

## Outputs

`tofu output` prints `environment`, `control_database_id`,
`control_database_name`, `data_database_id`, `data_database_name`,
`vectorize_index_names`, `questions_index_name`, `votes_index_name`,
`assets_hostname`, `assets_bucket_name`, `api_hostname`, `admin_hostname`,
`admin_api_hostname`, `dns_record_ids`, `api_worker_name`, `admin_worker_name` and
`admin_api_worker_name`.

## Verification

```bash
cd infra
tofu init -backend=false
tofu fmt -check -recursive
tofu validate
```

`tofu validate` only checks the configuration. A plan with dummy values runs
without Cloudflare access, because no data source is read at plan time:

```bash
tofu plan -input=false -var-file=environments/staging.tfvars \
  -var 'cloudflare_api_token=abcdefghijklmnopqrstuvwxyz0123456789ABCD' \
  -var 'cloudflare_account_id=0123456789abcdef0123456789abcdef' \
  -var 'cloudflare_zone_id=0123456789abcdef0123456789abcdef'
```

The provider validates the token shape (at least 40 characters), so a short
placeholder fails before the plan. `tofu apply` needs a real token and runs in
the deploy workflow, not in `mise run check`.

## Destroy

`tofu destroy` removes the control and data databases (and their data), the
R2 bucket (only when it is empty), the R2 custom domain and the DNS records. The
Vectorize indexes are **not** deleted by a destroy, because they hold data the
module cannot back up: remove them with
`npx wrangler vectorize delete <name> --force` when the environment is really
gone.
