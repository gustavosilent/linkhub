-- Moderation (takedown and suspension), the daily email budget, and the "lost" page address.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'app_admin') then create role app_admin nologin noinherit; end if;
end $$;
grant app_admin to linkhub_app with inherit false, set true;
grant usage on schema public, app to app_admin;

alter table public.pages add column removed_at timestamptz;
alter table public.links add column removed_at timestamptz;

create table public.suspended_users (
  user_id uuid primary key references public."user"(id) on delete cascade,
  at      timestamptz not null default now()
);

-- Lets public policies hide a suspended owner without giving visitors access to the table.
create function app.is_suspended(uid uuid) returns boolean language sql stable security definer set search_path = '' as
  $$ select exists (select 1 from public.suspended_users s where s.user_id = uid) $$;
revoke execute on function app.is_suspended(uuid) from public;
grant execute on function app.is_suspended(uuid) to app_anon, app_user, app_admin;

-- Owners cannot undo a takedown.
create function public.protect_removed() returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user = 'app_user' and (
    (tg_op = 'INSERT' and new.removed_at is not null) or (tg_op = 'UPDATE' and new.removed_at is distinct from old.removed_at)
  ) then
    raise exception 'only a moderator can change removed_at';
  end if;
  return new;
end $$;
create trigger pages_protect_removed before insert or update on public.pages for each row execute function public.protect_removed();
create trigger links_protect_removed before insert or update on public.links for each row execute function public.protect_removed();

-- ───────────── visitors and owners ─────────────
drop policy pages_select on public.pages;
create policy pages_select on public.pages for select to app_anon, app_user
  using ((published and removed_at is null and not app.is_suspended(owner_id)) or owner_id = (select app.current_user_id()));

drop policy links_select on public.links;
create policy links_select on public.links for select to app_anon, app_user
  using (exists (
    select 1 from public.pages p where p.id = links.page_id and (
      p.owner_id = (select app.current_user_id())
      or (p.published and p.removed_at is null and not app.is_suspended(p.owner_id) and not links.hidden and links.removed_at is null))));

alter policy pages_insert on public.pages with check (owner_id = (select app.current_user_id()) and not app.is_suspended(owner_id));
alter policy pages_update on public.pages with check (owner_id = (select app.current_user_id()) and not app.is_suspended(owner_id));
alter policy links_insert on public.links with check (exists (
  select 1 from public.pages p where p.id = page_id and p.owner_id = (select app.current_user_id()) and not app.is_suspended(p.owner_id)));
alter policy links_update on public.links with check (exists (
  select 1 from public.pages p where p.id = page_id and p.owner_id = (select app.current_user_id()) and not app.is_suspended(p.owner_id)));

-- ───────────── moderator: reads everything, changes only removed_at and suspensions ─────────────
create policy pages_admin_select on public.pages for select to app_admin using (true);
create policy pages_admin_update on public.pages for update to app_admin using (true) with check (true);
create policy links_admin_select on public.links for select to app_admin using (true);
create policy links_admin_update on public.links for update to app_admin using (true) with check (true);
create policy clicks_admin_select on public.clicks for select to app_admin using (true);
grant select on public.pages, public.links, public.clicks to app_admin;
grant update (removed_at) on public.pages, public.links to app_admin;
grant select (id, email, "createdAt") on public."user" to app_admin;
grant select, insert, delete on public.suspended_users to app_admin;
grant select on public.suspended_users to linkhub_app;

-- ───────────── daily email budget (src/lib/mail-quota.ts) ─────────────
create table public.mail_usage (day date primary key, total integer not null, signups integer not null);
grant select, insert, update on public.mail_usage to linkhub_app;
grant select on public.mail_usage to app_admin;

-- ───────────── reserved address for the "lost at sea" page ─────────────
alter table public.pages drop constraint pages_slug_not_reserved;
alter table public.pages add constraint pages_slug_not_reserved check (
  parent_id is not null or slug <> all (array[
    'api','auth','dashboard','login','logout','r','_next','admin','static','assets',
    'public','favicon','robots','sitemap','privacy','terms','about','help','support','new','lost'
  ])
);
