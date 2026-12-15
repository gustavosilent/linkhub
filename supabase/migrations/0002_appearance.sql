-- Page appearance: uploaded background image and one "featured" (highlighted) link per page.

alter table public.pages add column background_url text
  check (
    background_url is null
    or background_url ~ '^(https://[a-z0-9]{10,30}\.supabase\.co|http://127\.0\.0\.1:54321)/storage/v1/object/public/page-images/[0-9a-f-]{36}/[A-Za-z0-9._-]+$'
  );

alter table public.links add column featured boolean not null default false;
create unique index links_one_featured_idx on public.links (page_id) where featured;
