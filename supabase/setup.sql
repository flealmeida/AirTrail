-- Run setup.sql (schema plus initial data) in your Supabase SQL Editor.
-- Public reads; only the specified account may insert or update. No deletes.
begin;
create table if not exists public.airtrail_flights (
  id uuid primary key default gen_random_uuid(),
  data jsonb not null,
  updated_at timestamptz not null default clock_timestamp(),
  constraint flight_required_fields check (
    jsonb_typeof(data) = 'object' and
    data ?& array['year','date','route','trip','duration'] and
    jsonb_typeof(data->'year') = 'number' and
    jsonb_typeof(data->'date') = 'string' and
    (data->>'date') ~ '^\d{4}-\d{2}-\d{2}$' and
    (data->>'date')::date::text = data->>'date' and
    (data->>'year')::integer = extract(year from (data->>'date')::date) and
    jsonb_typeof(data->'route') = 'string' and length(data->>'route') between 1 and 250 and
    jsonb_typeof(data->'trip') = 'string' and length(data->>'trip') <= 200 and
    jsonb_typeof(data->'duration') = 'string' and
    (data->>'duration' = '' or data->>'duration' ~ '^\d{1,2}h [0-5]\dm$')
  ),
  constraint flight_price check (not(data ? 'priceEur') or
    (jsonb_typeof(data->'priceEur')='number' and (data->>'priceEur')::numeric between 0 and 1000000)),
  constraint flight_distance check (not(data ? 'distance') or
    (jsonb_typeof(data->'distance')='number' and (data->>'distance')::numeric between 0 and 50000))
);
create unique index if not exists airtrail_flight_identity on public.airtrail_flights ((data->>'date'),(data->>'route'));
alter table public.airtrail_flights enable row level security;
revoke all on public.airtrail_flights from anon,authenticated;
grant select on public.airtrail_flights to anon,authenticated;
grant insert,update on public.airtrail_flights to authenticated;
drop policy if exists airtrail_public_read on public.airtrail_flights;
create policy airtrail_public_read on public.airtrail_flights for select to anon,authenticated using (true);
drop policy if exists airtrail_owner_insert on public.airtrail_flights;
create policy airtrail_owner_insert on public.airtrail_flights for insert to authenticated
  with check ((select auth.uid())='f6b50ef8-ae81-4d9d-a9a3-516dedb4256f'::uuid);
drop policy if exists airtrail_owner_update on public.airtrail_flights;
create policy airtrail_owner_update on public.airtrail_flights for update to authenticated
  using ((select auth.uid())='f6b50ef8-ae81-4d9d-a9a3-516dedb4256f'::uuid)
  with check ((select auth.uid())='f6b50ef8-ae81-4d9d-a9a3-516dedb4256f'::uuid);
create or replace function public.airtrail_touch() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=clock_timestamp(); return new; end $$;
drop trigger if exists airtrail_touch on public.airtrail_flights;
create trigger airtrail_touch before update on public.airtrail_flights for each row execute function public.airtrail_touch();

-- Stable seed IDs prevent reinserting a flight after its date or route is edited.
commit;
select count(*) as imported_flights from public.airtrail_flights;
