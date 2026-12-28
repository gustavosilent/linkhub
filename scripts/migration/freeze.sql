-- Run in the Supabase SQL editor at cutover: makes LinkHub data read-only. Undo with unfreeze.sql.
revoke insert, update, delete on public.pages, public.links from authenticated, service_role;
revoke insert, update, delete on public.clicks from service_role;
