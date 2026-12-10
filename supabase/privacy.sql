-- Apply once to an existing AirTrail database. No flight records are deleted.
begin;
create schema if not exists airtrail_private;
revoke all on schema airtrail_private from public, anon, authenticated;

alter table public.airtrail_flights enable row level security;
revoke select on public.airtrail_flights from anon;
drop policy if exists airtrail_public_read on public.airtrail_flights;
drop policy if exists airtrail_owner_read on public.airtrail_flights;
create policy airtrail_owner_read on public.airtrail_flights for select to authenticated
  using ((select auth.uid())='f6b50ef8-ae81-4d9d-a9a3-516dedb4256f'::uuid);

create table if not exists public.airtrail_summary (
  id integer primary key check (id=1),
  data jsonb not null
);
alter table public.airtrail_summary enable row level security;
revoke all on public.airtrail_summary from public, anon, authenticated;
grant select on public.airtrail_summary to anon, authenticated;
drop policy if exists airtrail_summary_read on public.airtrail_summary;
create policy airtrail_summary_read on public.airtrail_summary for select to anon,authenticated using (true);

-- Internal trigger only: no API role can invoke this SECURITY DEFINER function.
-- Explicit allowlist of aggregate fields; never copy raw data or stable flight IDs.
create or replace function airtrail_private.refresh_summary() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  -- Serialize writers before rebuilding the one-row summary.
  perform pg_advisory_xact_lock(917281);
  with flights as (
    select (data->>'year')::integer as year, data->>'route' as route,
      nullif(data->>'trip','') as trip,
      case
        when lower(data->>'trip') like '%business%' then 'Business'
        when lower(data->>'trip') ~ '(moving|leaving)' then 'Relocation'
        when lower(data->>'trip') ~ '(home|christmas at)' then 'Visit Home'
        when lower(data->>'trip') ~ '(birthday|wedding|parents)' then 'Social'
        when coalesce(data->>'trip','')='' then 'Other'
        else 'Holiday'
      end as type,
      coalesce((data->>'distance')::numeric,0) as distance,
      case when data->>'duration' ~ '^\d{1,2}h [0-5]\dm$'
        then split_part(data->>'duration','h',1)::integer*60
          + trim(split_part(split_part(data->>'duration','h',2),'m',1))::integer
        else 0 end as minutes
    from public.airtrail_flights
  ), groups as (
    select year, route, type as "tripType", count(*) as count,
      sum(distance) as distance, sum(minutes) as minutes,
      max(minutes) as "longestMinutes"
    from flights group by year,route,type
  ), trips as (
    select year,type,count(distinct trip) as count
    from flights group by grouping sets ((year,type),(year),(type),())
  )
  insert into public.airtrail_summary(id,data)
  select 1,jsonb_build_object(
    'groups',coalesce((select jsonb_agg(to_jsonb(g) order by year,route,"tripType") from groups g),'[]'::jsonb),
    'trips',coalesce((select jsonb_agg(to_jsonb(t)) from trips t),'[]'::jsonb))
  on conflict(id) do update set data=excluded.data;
  return null;
end;
$$;
revoke all on function airtrail_private.refresh_summary() from public,anon,authenticated;
drop trigger if exists airtrail_summary_refresh on public.airtrail_flights;
create trigger airtrail_summary_refresh after insert or update or delete
  on public.airtrail_flights for each statement execute function airtrail_private.refresh_summary();
-- Fire the statement trigger without modifying any private record.
update public.airtrail_flights set data=data where false;
commit;
