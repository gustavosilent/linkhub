-- Rollback of freeze.sql: restores the write grants the old app needs.
grant insert, update, delete on public.pages, public.links to authenticated, service_role;
grant insert, update, delete on public.clicks to service_role;
