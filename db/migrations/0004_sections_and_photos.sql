-- Optional heading that groups links on a page, and a photo gallery per page.
-- Additive only: the previous version of the app keeps working after this runs.
alter table public.links add column section text check (section is null or char_length(section) between 1 and 40);

create table public.photos (
  id         uuid primary key default gen_random_uuid(),
  page_id    uuid not null references public.pages(id) on delete cascade,
  url        text not null check (url ~ '^https://[a-z0-9-]+\.public\.blob\.vercel-storage\.com/page-images/[0-9a-f-]{36}/[A-Za-z0-9._-]+$'),
  caption    text check (caption is null or char_length(caption) between 1 and 120),
  position   integer not null default 0,
  removed_at timestamptz,
  created_at timestamptz not null default now()
);
create index photos_page_idx on public.photos (page_id, position);

create function public.photos_limit() returns trigger
language plpgsql set search_path = '' as $$
declare n integer;
begin
  select count(*) into n from public.photos where page_id = new.page_id;
  if n >= 24 then raise exception 'photo limit reached (24 per page)'; end if;
  return new;
end $$;
create trigger photos_limit_trg before insert on public.photos for each row execute function public.photos_limit();
create trigger photos_protect_removed before insert or update on public.photos for each row execute function public.protect_removed();

alter table public.photos enable row level security;
create policy photos_select on public.photos for select to app_anon, app_user
  using (exists (
    select 1 from public.pages p where p.id = photos.page_id and (
      p.owner_id = (select app.current_user_id())
      or (p.published and p.removed_at is null and not app.is_suspended(p.owner_id) and photos.removed_at is null))));
create policy photos_insert on public.photos for insert to app_user with check (exists (
  select 1 from public.pages p where p.id = page_id and p.owner_id = (select app.current_user_id()) and not app.is_suspended(p.owner_id)));
create policy photos_update on public.photos for update to app_user
  using (exists (select 1 from public.pages p where p.id = page_id and p.owner_id = (select app.current_user_id())))
  with check (exists (select 1 from public.pages p where p.id = page_id and p.owner_id = (select app.current_user_id()) and not app.is_suspended(p.owner_id)));
create policy photos_delete on public.photos for delete to app_user
  using (exists (select 1 from public.pages p where p.id = page_id and p.owner_id = (select app.current_user_id())));
create policy photos_admin_select on public.photos for select to app_admin using (true);
create policy photos_admin_update on public.photos for update to app_admin using (true) with check (true);

grant select on public.photos to app_anon;
grant select, insert, update, delete on public.photos to app_user;
grant select, update (removed_at) on public.photos to app_admin;
