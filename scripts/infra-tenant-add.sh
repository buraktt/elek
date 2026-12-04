#!/usr/bin/env bash
# Declare one tenant and provision its database.
#
# A tenant is one user and one D1 database. OpenTofu creates
# elek-<env>-u-<key>, applies migrations/d1/*_tenant*.sql and records the row
# in the control `tenants` table; this script edits tenants.yaml and runs the
# apply.
# Usage: mise run infra-tenant-add <userId> [email]
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

if [[ $# -lt 1 ]]; then
  echo "usage: $0 <userId> [email]" >&2
  exit 2
fi

tenant_key=$1
tenant_email=${2:-}

if [[ ! $tenant_key =~ ^[0-9A-Za-z]{27}$ ]]; then
  echo "tenant key \"${tenant_key}\" is not a 27 character ksuid" >&2
  exit 2
fi

if grep -q "^- key: ${tenant_key}$" infra/tenants.yaml; then
  echo "tenant ${tenant_key} is already declared" >&2
else
  {
    echo "- key: ${tenant_key}"
    [[ -n "$tenant_email" ]] && echo "  email: ${tenant_email}"
  } >>infra/tenants.yaml
fi

echo "Applying infra/tenants.yaml (creates the database, its schema and the registry row)"
"$(dirname "$0")/infra-up.sh"

# The environment is whatever the applied state says; it is never guessed.
env=$(cd infra && tofu output -raw environment)
database="elek-${env}-u-${tenant_key}"

# OpenTofu already applied the schema; the statements are idempotent and this
# repeat is the belt-and-braces check that the database is reachable (migrations
# already recorded in schema_migrations are skipped).
echo "Re-applying the tenant schema to ${database}"
scripts/tenant-migrate.sh "${database}" --remote

echo "Tenant ${tenant_key} is ready"
