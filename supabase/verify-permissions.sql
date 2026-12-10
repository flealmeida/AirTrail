begin;
set local role anon;
select count(*) as public_summary_count from public.airtrail_summary;
do $$ begin
  begin
    perform data from public.airtrail_flights;
    raise exception 'FAIL: anonymous private read allowed';
  exception when insufficient_privilege then null; end;
  begin
    update public.airtrail_summary set data='{}'::jsonb;
    raise exception 'FAIL: anonymous summary write allowed';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.airtrail_flights(data) values ('{"year":2099,"date":"2099-01-01","route":"Test (AAA) -> Test (BBB)","trip":"Permission test","duration":"1h 00m"}');
    raise exception 'FAIL: anonymous write allowed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$ declare n integer; begin
  select count(*) into n from public.airtrail_flights;
  if n<>0 then raise exception 'FAIL: non-owner read private rows'; end if;
  update public.airtrail_flights set data=data; get diagnostics n=row_count;
  if n<>0 then raise exception 'FAIL: non-owner updated rows'; end if;
  begin
    insert into public.airtrail_flights(data) values ('{"year":2099,"date":"2099-01-01","route":"Test (AAA) -> Test (BBB)","trip":"Permission test","duration":"1h 00m"}');
    raise exception 'FAIL: non-owner insert allowed';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','f6b50ef8-ae81-4d9d-a9a3-516dedb4256f',true);
do $$ begin
  if not exists(select 1 from public.airtrail_flights) then raise exception 'FAIL: owner cannot read flights';end if;
end $$;
insert into public.airtrail_flights(data) values ('{"year":2099,"date":"2099-01-01","route":"Test (AAA) -> Test (BBB)","trip":"Permission test","duration":"1h 00m","priceEur":0}');
do $$ declare n integer; begin
  update public.airtrail_flights set data=jsonb_set(data,'{trip}','"Owner update test"') where data->>'date'='2099-01-01' and data->>'route'='Test (AAA) -> Test (BBB)';
  get diagnostics n=row_count; if n<>1 then raise exception 'FAIL: owner update failed';end if;
end $$;
reset role;
do $$ declare payload jsonb; begin
  select data into payload from public.airtrail_summary where id=1;
  if payload::text ~ '"(date|trip|priceEur|priceOrig|departure|arrival|notes|updated_at)"' then
    raise exception 'FAIL: private fields in public summary';
  end if;
  if not exists(select 1 from jsonb_array_elements(payload->'groups') g where (g->>'year')::integer=2099) then
    raise exception 'FAIL: summary did not refresh after owner write';
  end if;
end $$;
rollback;
