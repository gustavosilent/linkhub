-- LinkHub initial schema. Apply with `supabase db push` or paste into the SQL editor.
-- Every table has RLS enabled. The service-role key (server only) bypasses RLS and is
-- used solely to record clicks and to resolve public redirects.

create extension if not exists pgcrypto;

-- ───────────────────────── pages ─────────────────────────
create table public.pages (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  parent_id   uuid references public.pages(id) on delete cascade,  -- null = artist page; set = release page
  slug        text not null check (slug ~ '^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$'),
  title       text not null check (char_length(title) between 1 and 120),
  bio         text check (bio is null or char_length(bio) <= 500),
  artwork_url text check (
    artwork_url is null
    or artwork_url ~ '^https://(coverartarchive\.org|([a-z0-9-]+\.)*archive\.org)/[^\s]*$'
  ),
  mbid        uuid,
  published   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- keep in sync with RESERVED_SLUGS in src/lib/slug.ts
  constraint pages_slug_not_reserved check (
    parent_id is not null or slug <> all (array[
      'api','auth','dashboard','login','logout','r','_next','admin','static','assets',
      'public','favicon','robots','sitemap','privacy','terms','about','help','support','new'
    ])
  )
);

create unique index pages_root_slug_key  on public.pages (slug) where parent_id is null;
create unique index pages_child_slug_key on public.pages (parent_id, slug) where parent_id is not null;
create index pages_owner_idx on public.pages (owner_id);

-- ───────────────────────── links ─────────────────────────
create table public.links (
  id         uuid primary key default gen_random_uuid(),
  page_id    uuid not null references public.pages(id) on delete cascade,
  label      text not null check (char_length(label) between 1 and 80),
  url        text not null check (url ~ '^https://[^\s]+$' and char_length(url) <= 2048),
  platform   text not null default 'other',
  position   integer not null default 0,
  source     text not null default 'manual' check (source in ('discovered', 'manual')),
  hidden     boolean not null default false,
  created_at timestamptz not null default now()
);
create index links_page_idx on public.links (page_id, position);

-- ───────────────────────── clicks (privacy-friendly: no IP, no user agent) ─────────────────────────
create table public.clicks (
  id            bigint generated always as identity primary key,
  link_id       uuid not null references public.links(id) on delete cascade,
  page_id       uuid not null references public.pages(id) on delete cascade,
  ts            timestamptz not null default now(),
  country       text check (country is null or country ~ '^[A-Z]{2}$'),
  referrer_host text check (referrer_host is null or char_length(referrer_host) <= 253),
  device        text not null default 'other' check (device in ('mobile', 'tablet', 'desktop', 'other'))
);
create index clicks_page_ts_idx on public.clicks (page_id, ts desc);

-- ───────────────────────── triggers ─────────────────────────
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger pages_touch before update on public.pages
  for each row execute function public.touch_updated_at();

create function public.pages_validate() returns trigger
language plpgsql set search_path = '' as $$
declare
  parent record;
  n integer;
begin
  if tg_op = 'UPDATE' then
    if new.owner_id <> old.owner_id or new.parent_id is distinct from old.parent_id then
      raise exception 'owner_id and parent_id are immutable';
    end if;
  end if;

  if new.parent_id is not null then
    select p.owner_id, p.parent_id into parent from public.pages p where p.id = new.parent_id;
    if not found or parent.parent_id is not null or parent.owner_id <> new.owner_id then
      raise exception 'invalid parent page';
    end if;
  end if;

  if tg_op = 'INSERT' then
    select count(*) into n from public.pages where owner_id = new.owner_id;
    if n >= 100 then raise exception 'page limit reached (100)'; end if;
  end if;
  return new;
end $$;

create trigger pages_validate_trg before insert or update on public.pages
  for each row execute function public.pages_validate();

create function public.links_limit() returns trigger
language plpgsql set search_path = '' as $$
declare n integer;
begin
  select count(*) into n from public.links where page_id = new.page_id;
  if n >= 100 then raise exception 'link limit reached (100 per page)'; end if;
  return new;
end $$;

create trigger links_limit_trg before insert on public.links
  for each row execute function public.links_limit();

-- ───────────────────────── RLS ─────────────────────────
alter table public.pages  enable row level security;
alter table public.links  enable row level security;
alter table public.clicks enable row level security;

-- pages: public can read published; owners have full access to their own.
create policy pages_select on public.pages for select
  using (published or owner_id = (select auth.uid()));
create policy pages_insert on public.pages for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy pages_update on public.pages for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy pages_delete on public.pages for delete to authenticated
  using (owner_id = (select auth.uid()));

-- links: public can read visible links of published pages; owners manage their own.
create policy links_select on public.links for select
  using (
    exists (
      select 1 from public.pages p
      where p.id = links.page_id
        and (p.owner_id = (select auth.uid()) or (p.published and not links.hidden))
    )
  );
create policy links_insert on public.links for insert to authenticated
  with check (exists (select 1 from public.pages p where p.id = page_id and p.owner_id = (select auth.uid())));
create policy links_update on public.links for update to authenticated
  using (exists (select 1 from public.pages p where p.id = page_id and p.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.pages p where p.id = page_id and p.owner_id = (select auth.uid())));
create policy links_delete on public.links for delete to authenticated
  using (exists (select 1 from public.pages p where p.id = page_id and p.owner_id = (select auth.uid())));

-- clicks: owners may read their own; nobody but the service role may write.
create policy clicks_select on public.clicks for select to authenticated
  using (exists (select 1 from public.pages p where p.id = clicks.page_id and p.owner_id = (select auth.uid())));
revoke insert, update, delete on public.clicks from anon, authenticated;

-- Anonymous users never write anything.
revoke insert, update, delete on public.pages, public.links from anon;

-- Aggregated stats. SECURITY INVOKER so the clicks RLS policy applies to the caller.
create function public.click_stats(p_days integer default 30)
returns table (page_id uuid, link_id uuid, day date, clicks bigint)
language sql stable security invoker set search_path = '' as $$
  select c.page_id, c.link_id, (c.ts at time zone 'utc')::date as day, count(*) as clicks
  from public.clicks c
  where c.ts >= now() - make_interval(days => least(greatest(p_days, 1), 365))
  group by c.page_id, c.link_id, (c.ts at time zone 'utc')::date
$$;
revoke execute on function public.click_stats(integer) from public, anon;
grant execute on function public.click_stats(integer) to authenticated;
