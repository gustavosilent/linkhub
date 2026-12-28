-- Square profile picture shown above the page title (separate from the background image).
-- Same Blob store and URL rules as background_url.
alter table public.pages add column profile_url text
  check (
    profile_url is null
    or profile_url ~ '^https://[a-z0-9-]+\.public\.blob\.vercel-storage\.com/page-images/[0-9a-f-]{36}/[A-Za-z0-9._-]+$'
  );
