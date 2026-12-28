-- Run as a superuser on a freshly migrated database. Aborts with an exception on the first failed expectation.
\set ON_ERROR_STOP on
insert into public."user" (id, name, email, "emailVerified") values
  ('00000000-0000-0000-0000-00000000000a','','a@example.test',true),
  ('00000000-0000-0000-0000-00000000000b','','b@example.test',true);

create function pg_temp.expect(label text, ok boolean) returns void language plpgsql as $$
begin if not ok then raise exception 'FAILED: %', label; end if; raise notice 'ok   - %', label; end $$;
create function pg_temp.fails(label text, stmt text) returns void language plpgsql as $$
begin
  begin execute stmt; exception when others then raise notice 'ok   - % (%)', label, sqlerrm; return; end;
  raise exception 'FAILED (expected an error): %', label;
end $$;
grant execute on function pg_temp.expect(text, boolean), pg_temp.fails(text, text) to public;

-- Seed as owner A (superuser bypasses RLS; seed directly)
insert into public.pages (id, owner_id, slug, title, published) values
  ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a','alice','Alice',true),
  ('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000a','draftband','Draft',false),
  ('10000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-00000000000b','bob','Bob',true);
insert into public.links (id, page_id, label, url, hidden) values
  ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Spotify','https://open.spotify.com/artist/1',false),
  ('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','Secret','https://example.com/secret',true),
  ('20000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000002','DraftLink','https://example.com/d',false);
insert into public.clicks (link_id, page_id) values
  ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001'),
  ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001');

-- ── anonymous visitor ──
set role app_anon; reset app.user_id;
select pg_temp.expect('anon sees only published pages', (select count(*) from public.pages) = 2);
select pg_temp.expect('anon cannot see draft', (select count(*) from public.pages where slug='draftband') = 0);
select pg_temp.expect('anon sees only visible links of published pages', (select count(*) from public.links) = 1);
select pg_temp.fails('anon cannot read clicks', $$select * from public.clicks$$);
select pg_temp.fails('anon cannot insert pages', $$insert into public.pages (owner_id, slug, title) values ('00000000-0000-0000-0000-00000000000a','x','x')$$);
select pg_temp.fails('anon cannot insert clicks', $$insert into public.clicks (link_id, page_id) values ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001')$$);
select pg_temp.fails('anon cannot call click_stats', $$select * from public.click_stats(30)$$);

-- ── owner A ──
set role app_user; set app.user_id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.expect('A sees own 2 pages + bob published', (select count(*) from public.pages) = 3);
select pg_temp.expect('A sees own hidden + draft links', (select count(*) from public.links where page_id in ('10000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002')) = 3);
select pg_temp.expect('A reads own clicks', (select count(*) from public.clicks) = 2);
select pg_temp.expect('click_stats aggregates', (select sum(clicks) from public.click_stats(30)) = 2);
select pg_temp.fails('A cannot insert page for B', $$insert into public.pages (owner_id, slug, title) values ('00000000-0000-0000-0000-00000000000b','evil','x')$$);
select pg_temp.fails('A cannot add link to B page', $$insert into public.links (page_id, label, url) values ('10000000-0000-0000-0000-000000000003','x','https://example.com')$$);
select pg_temp.fails('A cannot insert clicks (service role only)', $$insert into public.clicks (link_id, page_id) values ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001')$$);
select pg_temp.fails('lost is reserved', $$insert into public.pages (slug, title) values ('lost','x')$$);
select pg_temp.fails('reserved root slug rejected', $$insert into public.pages (slug, title) values ('dashboard','x')$$);
select pg_temp.fails('bad slug rejected', $$insert into public.pages (slug, title) values ('Bad Slug!','x')$$);
select pg_temp.fails('http (non-https) link rejected', $$insert into public.links (page_id, label, url) values ('10000000-0000-0000-0000-000000000001','x','http://example.com')$$);
select pg_temp.fails('javascript: link rejected', $$insert into public.links (page_id, label, url) values ('10000000-0000-0000-0000-000000000001','x','javascript:alert(1)')$$);
select pg_temp.fails('artwork on arbitrary host rejected', $$insert into public.pages (slug, title, artwork_url) values ('art','x','https://evil.example/a.png')$$);
select pg_temp.fails('artwork host spoof rejected', $$insert into public.pages (slug, title, artwork_url) values ('art2','x','https://coverartarchive.org.evil.example/a.png')$$);
insert into public.pages (slug, title, artwork_url) values ('art3','ok','https://coverartarchive.org/release-group/abc/front-500');
insert into public.pages (parent_id, slug, title) values ('10000000-0000-0000-0000-000000000001','album-one','Album One');
select pg_temp.expect('release page created under own root', (select count(*) from public.pages where slug='album-one') = 1);
select pg_temp.fails('duplicate release slug under same parent', $$insert into public.pages (parent_id, slug, title) values ('10000000-0000-0000-0000-000000000001','album-one','dup')$$);
select pg_temp.fails('release under someone else''s page rejected', $$insert into public.pages (parent_id, slug, title) values ('10000000-0000-0000-0000-000000000003','x','x')$$);
select pg_temp.fails('nested release (release of a release) rejected', $$insert into public.pages (parent_id, slug, title) select id, 'deep', 'deep' from public.pages where slug='album-one'$$);
select pg_temp.fails('owner_id immutable', $$update public.pages set owner_id='00000000-0000-0000-0000-00000000000b' where slug='alice'$$);
select pg_temp.fails('duplicate root slug (even vs other users)', $$insert into public.pages (slug, title) values ('bob','x')$$);
update public.pages set published = true where slug = 'draftband';
select pg_temp.expect('A can update own page', (select published from public.pages where slug='draftband'));
update public.pages set title = 'HACK' where slug = 'bob';
select pg_temp.expect('A update of B page is a silent no-op', (select title from public.pages where slug='bob') = 'Bob');
delete from public.pages where slug = 'bob';
select pg_temp.expect('A delete of B page is a silent no-op', (select count(*) from public.pages where slug='bob') = 1);

-- ── appearance ──
select pg_temp.fails('background_url on a foreign host rejected', $$update public.pages set background_url='https://evil.example/a.png' where slug='alice'$$);
select pg_temp.fails('background_url javascript: rejected', $$update public.pages set background_url='javascript:alert(1)' where slug='alice'$$);
update public.pages set background_url='https://abc123.public.blob.vercel-storage.com/page-images/00000000-0000-0000-0000-00000000000a/bg-1.jpg' where slug='alice';
select pg_temp.expect('valid blob background_url accepted', (select background_url is not null from public.pages where slug='alice'));
select pg_temp.fails('profile_url on a foreign host rejected', $$update public.pages set profile_url='https://evil.example/a.png' where slug='alice'$$);
update public.links set featured = true where id = '20000000-0000-0000-0000-000000000001';
select pg_temp.fails('second featured link on the same page rejected', $$update public.links set featured = true where id = '20000000-0000-0000-0000-000000000002'$$);
-- ── owner B ──
set app.user_id = '00000000-0000-0000-0000-00000000000b';
select pg_temp.expect('B reads no clicks of A', (select count(*) from public.clicks) = 0);
select pg_temp.expect('B click_stats is empty (RLS applies via invoker)', (select count(*) from public.click_stats(30)) = 0);

-- ── click writer: insert only ──
set role app_click_writer;
insert into public.clicks (link_id, page_id) values ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001');
select pg_temp.expect('click writer can insert', true);
select pg_temp.fails('click writer cannot read clicks', $$select * from public.clicks$$);
select pg_temp.fails('click writer cannot read pages', $$select * from public.pages$$);

-- ── app login role: nothing without SET ROLE ──
set session authorization linkhub_app;
select pg_temp.fails('login role cannot read pages directly', $$select * from public.pages$$);
select pg_temp.fails('login role cannot read links directly', $$select * from public.links$$);
set role app_anon;
select pg_temp.expect('login role can switch to anon', (select count(*) from public.pages) > 0);
select pg_temp.fails('anon cannot read users', $$select * from public."user"$$);
select pg_temp.fails('anon cannot read sessions', $$select * from public."session"$$);
reset session authorization;

-- ── limits ──
reset role; reset app.user_id;
insert into public.links (page_id, label, url) select '10000000-0000-0000-0000-000000000003', 'l'||g, 'https://example.com/'||g from generate_series(1,100) g;
select pg_temp.fails('101st link rejected', $$insert into public.links (page_id, label, url) values ('10000000-0000-0000-0000-000000000003','x','https://example.com/over')$$);
-- ── moderation ──
set role app_user; set app.user_id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.fails('owner cannot set removed_at', $$update public.links set removed_at = now() where id='20000000-0000-0000-0000-000000000001'$$);
select pg_temp.fails('owner cannot read suspensions', $$select * from public.suspended_users$$);
set role app_admin; reset app.user_id;
select pg_temp.expect('admin sees drafts and other owners', (select count(distinct owner_id) from public.pages) = 2);
select pg_temp.fails('admin cannot rewrite content', $$update public.links set url='https://evil.example' where id='20000000-0000-0000-0000-000000000001'$$);
select pg_temp.fails('admin cannot delete pages', $$delete from public.pages$$);
update public.links set removed_at = now() where id='20000000-0000-0000-0000-000000000001';
set role app_anon;
select pg_temp.expect('visitor does not see a removed link', (select count(*) from public.links where id='20000000-0000-0000-0000-000000000001') = 0);
set role app_user; set app.user_id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.fails('owner cannot restore a removed link', $$update public.links set removed_at = null where id='20000000-0000-0000-0000-000000000001'$$);
set role app_admin; reset app.user_id;
insert into public.suspended_users (user_id) values ('00000000-0000-0000-0000-00000000000a');
set role app_anon;
select pg_temp.expect('visitor sees nothing of a suspended owner', (select count(*) from public.pages where owner_id='00000000-0000-0000-0000-00000000000a') = 0);
set role app_user; set app.user_id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.fails('suspended owner cannot publish a new page', $$insert into public.pages (slug, title) values ('again','x')$$);
reset role; reset app.user_id;

-- ── sections and photos ──
delete from public.suspended_users;
set role app_user; set app.user_id = '00000000-0000-0000-0000-00000000000a';
update public.links set section = 'Groups' where id = '20000000-0000-0000-0000-000000000001';
select pg_temp.fails('over-long section rejected', $$update public.links set section = repeat('x', 41) where id = '20000000-0000-0000-0000-000000000001'$$);
insert into public.photos (id, page_id, url) values
  ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','https://abc123.public.blob.vercel-storage.com/page-images/00000000-0000-0000-0000-00000000000a/p-1.jpg');
select pg_temp.fails('photo on a foreign host rejected', $$insert into public.photos (page_id, url) values ('10000000-0000-0000-0000-000000000001','https://evil.example/a.png')$$);
select pg_temp.fails('A cannot add a photo to B page', $$insert into public.photos (page_id, url) values ('10000000-0000-0000-0000-000000000003','https://abc123.public.blob.vercel-storage.com/page-images/00000000-0000-0000-0000-00000000000a/p-2.jpg')$$);
set app.user_id = '00000000-0000-0000-0000-00000000000b';
delete from public.photos;
set role app_anon; reset app.user_id;
select pg_temp.expect('visitor sees a published photo (and B could not delete it)', (select count(*) from public.photos) = 1);
select pg_temp.fails('visitor cannot add photos', $$insert into public.photos (page_id, url) values ('10000000-0000-0000-0000-000000000001','https://abc123.public.blob.vercel-storage.com/page-images/00000000-0000-0000-0000-00000000000a/p-3.jpg')$$);
set role app_admin;
update public.photos set removed_at = now();
select pg_temp.fails('admin cannot rewrite a photo', $$update public.photos set caption = 'x'$$);
set role app_anon;
select pg_temp.expect('visitor does not see a removed photo', (select count(*) from public.photos) = 0);
set role app_user; set app.user_id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.fails('owner cannot restore a removed photo', $$update public.photos set removed_at = null$$);
reset role; reset app.user_id;
insert into public.photos (page_id, url) select '10000000-0000-0000-0000-000000000003', 'https://abc123.public.blob.vercel-storage.com/page-images/00000000-0000-0000-0000-00000000000b/'||g||'.jpg' from generate_series(1,24) g;
select pg_temp.fails('25th photo rejected', $$insert into public.photos (page_id, url) values ('10000000-0000-0000-0000-000000000003','https://abc123.public.blob.vercel-storage.com/page-images/00000000-0000-0000-0000-00000000000b/x.jpg')$$);

-- cascade
delete from public.pages where slug = 'alice';
select pg_temp.expect('deleting a root page cascades to releases, links and clicks',
  (select count(*) from public.pages where slug='album-one') = 0 and (select count(*) from public.clicks) = 0
  and (select count(*) from public.photos where page_id='10000000-0000-0000-0000-000000000001') = 0);
\echo ALL RLS CHECKS PASSED
