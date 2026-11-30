begin;
set local role anon;
select count(*) as public_flight_count from public.airtrail_flights;
do $$ begin
  begin
    insert into public.airtrail_flights(data) values ('{"year":2099,"date":"2099-01-01","route":"Test (AAA) -> Test (BBB)","trip":"Permission test","duration":"1h 00m"}');
    raise exception 'FAIL: anonymous write allowed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$ declare n integer; begin
  update public.airtrail_flights set data=data; get diagnostics n=row_count;
  if n<>0 then raise exception 'FAIL: non-owner updated rows'; end if;
  begin
    insert into public.airtrail_flights(data) values ('{"year":2099,"date":"2099-01-01","route":"Test (AAA) -> Test (BBB)","trip":"Permission test","duration":"1h 00m"}');
    raise exception 'FAIL: non-owner insert allowed';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','f6b50ef8-ae81-4d9d-a9a3-516dedb4256f',true);
insert into public.airtrail_flights(data) values ('{"year":2099,"date":"2099-01-01","route":"Test (AAA) -> Test (BBB)","trip":"Permission test","duration":"1h 00m","priceEur":0}');
do $$ declare n integer; begin
  update public.airtrail_flights set data=jsonb_set(data,'{trip}','"Owner update test"') where data->>'date'='2099-01-01' and data->>'route'='Test (AAA) -> Test (BBB)';
  get diagnostics n=row_count; if n<>1 then raise exception 'FAIL: owner update failed';end if;
end $$;
rollback;
