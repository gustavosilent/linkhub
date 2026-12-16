-- Square profile picture shown above the page title (separate from the background image).
-- Same storage bucket and URL rules as background_url.

alter table public.pages add column profile_url text
  check (
    profile_url is null
    or profile_url ~ '^(https://[a-z0-9]{10,30}\.supabase\.co|http://127\.0\.0\.1:54321)/storage/v1/object/public/page-images/[0-9a-f-]{36}/[A-Za-z0-9._-]+$'
  );
