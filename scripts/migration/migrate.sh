#!/usr/bin/env bash
# Runs migrate.mjs with the Neon and Blob credentials from Vercel, so they never need copying into a file.
# Supabase settings come from .env.migration.local. Usage: bash scripts/migration/migrate.sh [--dry-run] [--reset]
set -euo pipefail
cd "$(dirname "$0")/../.."
exec vercel env run -e development -- sh -c '
  export TARGET_DATABASE_URL="${TARGET_DATABASE_URL:-$DATABASE_URL_UNPOOLED}"
  export BLOB_PUBLIC_HOST="${BLOB_PUBLIC_HOST:-ckylc8fwmzu3wfiw.public.blob.vercel-storage.com}"
  exec node --env-file=.env.migration.local scripts/migration/migrate.mjs "$@"
' sh "$@"
