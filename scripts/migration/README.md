# Moving LinkHub from Supabase to Neon

Do these in order. Nothing here deletes anything in Supabase.

## 0. Credentials file

Create `.env.migration.local` in the repo root (gitignored). Single-quote every value.

```bash
SUPABASE_DB_URL='postgresql://...'    # Supabase > Connect > Session pooler (the direct one is IPv6 only)
SUPABASE_URL='https://<ref>.supabase.co'
SUPABASE_CA_CERT='/path/to/prod-ca.crt'   # Supabase > Database settings > SSL certificate
# For the migration step:
TARGET_DATABASE_URL='postgresql://...'    # Neon OWNER, unpooled, of the branch to fill
BLOB_READ_WRITE_TOKEN='...'
BLOB_PUBLIC_HOST='<store>.public.blob.vercel-storage.com'
```

## 1. Back up (Docker running)

```bash
bash scripts/migration/backup.sh
```

Writes to `~/linkhub-backups/<timestamp>/` and test-restores it. If `pg_dump` reports a version mismatch, set `PG_IMAGE=postgres:<server version>-alpine`.

## 2. Rehearse on a Neon branch

First enable preview branching (Neon integration > project connection > create a database branch for Preview). Without it, previews use the **production** database. Push the branch, then point `TARGET_DATABASE_URL` at its Neon branch (`preview/<git-branch>`):

```bash
MIGRATION_DATABASE_URL='<same branch url>' APP_DB_PASSWORD='<app password>' npm run db:migrate
bash scripts/migration/migrate.sh --dry-run
bash scripts/migration/migrate.sh
```

`migrate.sh` takes the Neon and Blob credentials from Vercel and targets the **production** Neon database, which nothing uses before cutover. To fill another branch, set `TARGET_DATABASE_URL` in your shell first.

`bash scripts/migration/migrate.sh --verify` compares Neon and Blob with Supabase at any time, without writing.

Then test a preview deployment of the branch.

## 3. Cut over

Do not merge to `main` before step 3: merging deploys the new code to production.

Also needed by then: `RESEND_API_KEY` and `EMAIL_FROM` in Vercel for Production and Preview.

1. Supabase: disable new sign-ups (Authentication settings) and run `freeze.sql` in the SQL editor.
2. Run `backup.sh` again.
3. Point `TARGET_DATABASE_URL` at Neon production; `npm run db:migrate`, then `migrate.mjs` (add `--reset` if production already holds rehearsal data; it erases the target first).
4. Deploy to production and test sign-in, a public page, a smart link and an upload.

Everyone has to sign in again. Clicks during the freeze are not recorded.

## Rollback

1. In Vercel, promote the last Supabase-based deployment.
2. Run `unfreeze.sql` and re-enable sign-ups.

Changes made on Neon after the cutover are not copied back automatically.

## Afterwards (about 2 weeks stable)

Remove `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` from Vercel, pause or delete the Supabase project, and delete the local backups and `.env.migration.local`.
