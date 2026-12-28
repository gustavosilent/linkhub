#!/usr/bin/env bash
# Full backup of the Supabase project: database (public, auth, storage), bucket files, counts and checksums,
# followed by a test restore into a throwaway container. Needs Docker. Run: bash scripts/migration/backup.sh
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."

ENV_FILE="${ENV_FILE:-.env.migration.local}"
[ -f "$ENV_FILE" ] || { echo "Missing $ENV_FILE (see scripts/migration/README.md)"; exit 1; }
set -a; . "$ENV_FILE"; set +a
: "${SUPABASE_DB_URL:?is missing or empty in $ENV_FILE. Add SUPABASE_DB_URL='postgresql://...' (Supabase > Connect > Session pooler)}"
: "${SUPABASE_URL:?is missing or empty in $ENV_FILE. Add SUPABASE_URL='https://<ref>.supabase.co'}"
# pg_dump needs a session connection: drop ORM-only parameters and move the pooler from transaction (6543) to session mode.
SUPABASE_DB_URL="$(printf %s "$SUPABASE_DB_URL" | sed -E \
  -e ':a' -e 's/([?&])(pgbouncer|connection_limit)=[^&]*(&|$)/\1/' -e 'ta' \
  -e 's/[?&]$//' -e 's/(\.pooler\.supabase\.com):6543/\1:5432/')"
export SUPABASE_DB_URL
case "$SUPABASE_DB_URL" in *.neon.tech*)
  echo "SUPABASE_DB_URL points at Neon (the new, empty database). Copy the Session pooler string from the Supabase dashboard."; exit 1;;
esac
IMAGE="${PG_IMAGE:-postgres:17-alpine}"   # must not be older than the Supabase server

OUT="${BACKUP_ROOT:-$HOME/linkhub-backups}/$(date +%Y%m%dT%H%M%S)"
mkdir -p "$OUT/files"
echo "Backing up to $OUT"

# The connection string goes in through the environment, so it never appears in a host process list.
pg() { docker run --rm -i -e SUPABASE_DB_URL -v "$OUT:/backup" "$IMAGE" sh -c "$1"; }

pg 'pg_dump "$SUPABASE_DB_URL" -n public -n auth -n storage -Fc -f /backup/database.dump'
pg 'pg_dump "$SUPABASE_DB_URL" -n public -n auth -n storage -f /backup/database.sql'

COUNTS="select 'auth.users', count(*) from auth.users
  union all select 'public.pages', count(*) from public.pages
  union all select 'public.links', count(*) from public.links
  union all select 'public.clicks', count(*) from public.clicks
  union all select 'storage.objects', count(*) from storage.objects order by 1"
echo "$COUNTS" | pg 'psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -At -F " "' > "$OUT/counts.txt"

echo "select name from storage.objects where bucket_id = 'page-images' order by name" \
  | pg 'psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -At' > "$OUT/files.txt"
while IFS= read -r name; do
  [ -n "$name" ] || continue
  case "$name" in *..*|/*) echo "Refusing unsafe object name: $name"; exit 1;; esac
  mkdir -p "$OUT/files/$(dirname "$name")"
  curl -fsS "${SUPABASE_URL%/}/storage/v1/object/public/page-images/$name" -o "$OUT/files/$name" </dev/null
done < "$OUT/files.txt"

(cd "$OUT" && find . -type f ! -name SHA256SUMS -exec shasum -a 256 {} + > SHA256SUMS)

echo "Test restore into a throwaway container..."
TMP="linkhub-restore-$$"
docker run -d --name "$TMP" -e POSTGRES_PASSWORD=restore -v "$OUT:/backup:ro" "$IMAGE" >/dev/null
trap 'docker rm -f "$TMP" >/dev/null' EXIT
until docker exec "$TMP" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; do sleep 1; done
docker exec -i "$TMP" psql -U postgres -q -v ON_ERROR_STOP=1 <<'SQL'
create role anon; create role authenticated; create role service_role; create role supabase_auth_admin;
create role supabase_storage_admin; create role dashboard_user; create schema extensions;
SQL
# Supabase-only extensions and grants are expected to fail here; the row counts are what must match.
docker exec "$TMP" pg_restore -U postgres -d postgres /backup/database.dump >/dev/null 2>"$OUT/restore-warnings.log" || true
echo "$COUNTS" | docker exec -i "$TMP" psql -U postgres -At -F " " | diff "$OUT/counts.txt" - \
  || { echo "RESTORE CHECK FAILED: see $OUT/restore-warnings.log"; exit 1; }

echo "Backup verified:"; cat "$OUT/counts.txt"
echo "$OUT"
echo "It contains user emails: keep it private and delete it once Supabase is decommissioned."
