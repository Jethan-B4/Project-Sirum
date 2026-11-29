-- =============================================================================
-- Sirum: keep-alive ping function
--
-- Purpose
--   A tiny PUBLIC function that runs a real query (`select now()`) and exposes
--   nothing. It exists so the app (and future uptime checks) can verify that
--   the Supabase project is reachable and the API layer is alive without
--   touching any RLS-protected table — a ping against documents/settings
--   would only return a permission error for anonymous callers.
--
-- Security notes
--   * `set search_path = ''` prevents search-path hijacking.
--   * EXECUTE is revoked from PUBLIC, then granted only to the API roles the
--     app can hold: `anon` (signed out) and `authenticated` (signed in).
--   * Returns only the server timestamp — no table data, no user info.
-- =============================================================================

create or replace function public.keep_alive()
returns timestamptz
language sql
stable
set search_path = ''
as $$ select now() $$;

revoke all on function public.keep_alive() from public;
grant execute on function public.keep_alive() to anon, authenticated;
