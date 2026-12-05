# Infrastructure

OpenTofu (HCL) root module for the elek Cloudflare stack. It owns the **data
plane, DNS and Worker secrets**: the control and data D1 databases with their
schemas, the two Vectorize indexes, optionally the public DNS records, and the
Worker secrets.

Worker code, Worker routes and custom domains stay in each worker's
`wrangler.jsonc`, because Worker scripts and their routes are owned by
`wrangler deploy`, not by the provider.
The split is documented in
[`.agents/docs/infrastructure.md`](../.agents/docs/infrastructure.md); this file
explains the module.

## Layout

| Path | What it declares |
| --- | --- |
| `versions.tf` | `required_version >= 1.6.0`, the `cloudflare` provider pin (`~> 5.29`), the commented R2 state backend |
| `main.tf` | Provider, naming, control and data databases, Vectorize indexes, DNS, Worker secrets |
| `variables.tf` | Account/token/zone, `environment`, hostnames, `dns_mode`, the three Worker secrets |
| `outputs.tf` | Environment, database ids and names, index names, hostnames, Worker names, DNS record ids |
| `terraform.tfvars.example` | Copy to `terraform.tfvars` (ignored by git) |

## Usage

OpenTofu is pinned in `mise.toml`, so from the repository root:

```bash
mise install                       # installs tofu 1.13
cd infra
cp terraform.tfvars.example terraform.tfvars   # fill in account, token, zone
tofu init                          # downloads the cloudflare provider
tofu plan
tofu apply
```

The `mise` tasks wrap the same commands:

| Task | Command |
| --- | --- |
| `mise run infra-install` | `tofu init -backend=false` (provider only, no state backend) |
| `mise run infra-preview` | `tofu plan` |
| `mise run infra-up` | `tofu apply -auto-approve` |

The three connection values can also come from the environment as
`TF_VAR_cloudflare_api_token`, `TF_VAR_cloudflare_account_id` and
`TF_VAR_cloudflare_zone_id`, which is how CI should do it.

### State

State is not stored in the repository. Point OpenTofu at the R2 bucket once per
environment; uncomment the `backend "s3"` block in `versions.tf` and provide the
R2 credentials:

```bash
export AWS_ACCESS_KEY_ID=<r2-access-key-id> AWS_SECRET_ACCESS_KEY=<r2-secret-access-key>
tofu init            # with the backend block; `-backend=false` still works for fmt/validate
```

Each environment needs its own state key (`infra/dev/terraform.tfstate`,
`infra/prod/terraform.tfstate`). `tofu`'s local `terraform.tfstate` and
`.terraform/` are git ignored; `terraform.tfstate` must never be committed, it
contains resource ids and secret digests.

### Environments

`environment` is baked into every resource name (`elek-<env>-<kind>`), into the
database names, and into the Vectorize index names. Use one state per
environment and set `environment = "prod"` for the production state.

## What is created

| Resource | Name | How |
| --- | --- | --- |
| Control D1 database | `elek-<env>-control` | `cloudflare_d1_database`, bound as `CONTROL_DB` |
| Control schema | every `migrations/d1/NNNN_control*.sql` | `terraform_data` + `wrangler d1 execute --file`, trigger hash of the files |
| Data D1 database | `elek-<env>-data` | `cloudflare_d1_database`, bound as `DATA_DB` |
| Data schema | every `migrations/d1/NNNN_data*.sql` | `terraform_data` + `wrangler d1 execute --file`, trigger hash of the files |
| Vectorize index | `elek-<env>-votes` (1536, `dot-product`) | `terraform_data` + `wrangler vectorize create` (no provider resource, see below) |
| Vectorize index | `elek-<env>-questions` (1024, `cosine`) | same |
| DNS records | `api.`, `admin.`, `admin-api.` hostnames | `cloudflare_dns_record`, only when `dns_mode = "workers_dev"` |
| Worker secrets | `SESSION_SECRET` and `CLOUDFLARE_API_TOKEN` on `elek-<env>-admin-api`; `CLOUDFLARE_API_TOKEN` on `elek-<env>-api` | `terraform_data` + `wrangler secret put`, value on stdin |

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

There is no Worker-secret resource in the provider, so `terraform_data` runs
`printf '%s' "$ELEK_WORKER_SECRET" | wrangler secret put <NAME> --name <worker>`.
The value is passed through the provisioner environment, never on a command
line, and it is **not** written to the state: only a SHA-256 digest is stored as
a trigger, which re-uploads the secret when the value changes.

An empty variable skips that secret, so a new environment applies before the
Workers exist. Secrets are read from `TF_VAR_*` or `terraform.tfvars`, never from
the repository.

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

The hostnames themselves are `api_hostname`, `admin_hostname` and
`admin_api_hostname`, defaulting to `api.`/`admin.`/`admin-api.<base_domain>`,
and are exported as outputs so the `wrangler.jsonc` route patterns can be kept
in sync.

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

## First deploy of an environment

Databases need to exist before their ids can be copied into the worker configs,
and secrets can only be uploaded to Workers that exist, so a new environment is
deployed in two passes:

1. `tofu apply` with the three secret variables empty (they are skipped). This
   creates the control and data databases, applies the schemas, creates the
   indexes and the DNS records (if enabled).
2. Copy `tofu output -raw control_database_id`,
   `tofu output -raw data_database_id` and
   `tofu output -raw questions_index_name` / `votes_index_name` into the worker
   `wrangler.jsonc` files, then `mise run api-deploy`, `mise run admin-deploy`
   and `mise run admin-api-deploy`.
3. Set the three secret variables and run `tofu apply` again; the uploads now
   find their Workers.

## Outputs

`tofu output` prints `environment`, `control_database_id`,
`control_database_name`, `data_database_id`, `data_database_name`,
`vectorize_index_names`, `questions_index_name`, `votes_index_name`,
`api_hostname`, `admin_hostname`, `admin_api_hostname`, `dns_record_ids`,
`api_worker_name`, `admin_worker_name` and `admin_api_worker_name`.

## Verification

```bash
cd infra
tofu init -backend=false
tofu fmt -check -recursive
tofu validate
```

`tofu validate` only checks the configuration. A full plan is possible without
Cloudflare credentials — no data source is read at plan time — with dummy values:

```bash
tofu plan -input=false \
  -var 'cloudflare_api_token=abcdefghijklmnopqrstuvwxyz0123456789ABCD' \
  -var 'cloudflare_account_id=0123456789abcdef0123456789abcdef'
```

The provider validates the token shape (at least 40 characters), so a short
placeholder fails before the plan. `tofu apply` needs a real token and is not part of CI.

## Destroy

`tofu destroy` removes the control and data databases (and their data), the DNS
records and the secret state. The Vectorize indexes are **not** deleted by a
destroy, because they hold data the module cannot back up: remove them with
`npx wrangler vectorize delete <name> --force` when the environment is really
gone.
