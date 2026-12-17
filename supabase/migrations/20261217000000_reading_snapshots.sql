-- One versioned reading backup per account. The existing normalized tables remain intact.
create table public.reading_snapshots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  updated_at timestamptz not null default now(),
  payload jsonb not null check (
    jsonb_typeof(payload) = 'object'
    and payload @> '{"format":"sirum-reading-data","version":1}'::jsonb
    and octet_length(payload::text) <= 33554432
  )
);

alter table public.reading_snapshots enable row level security;
revoke all on table public.reading_snapshots from public, anon, authenticated;
grant select, delete, insert (user_id, payload), update (payload)
  on table public.reading_snapshots to authenticated;

create policy reading_snapshot_owner on public.reading_snapshots
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create function public.advance_reading_revision() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.revision := gen_random_uuid();
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.advance_reading_revision() from public, anon, authenticated;
create trigger advance_reading_revision before update on public.reading_snapshots
  for each row execute function public.advance_reading_revision();
