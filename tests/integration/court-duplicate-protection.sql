-- ONLY an empty disposable PostgreSQL database. Never run the fixture in Supabase.
-- psql -v ON_ERROR_STOP=1 "$DISPOSABLE_TEST_DATABASE_URL" -f tests/integration/court-duplicate-protection.sql
create role anon;
create role authenticated;
create role service_role;
grant usage on schema public to service_role, authenticated, anon;
create table public.courts (
  id uuid primary key default gen_random_uuid(), club_id uuid not null,
  label text not null, surface text not null default 'standard', is_indoor boolean default false,
  is_active boolean not null default true
);
grant all on public.courts to service_role;
-- Reproduce both original failures before installing the protection.
insert into public.courts(club_id,label) values
 ('00000000-0000-4000-8000-000000000001','Terrain 1'),
 ('00000000-0000-4000-8000-000000000001','Terrain 3');
do $$ declare next_label text; begin
 select 'Terrain ' || (count(*) + 1)::text into next_label from public.courts;
 if next_label <> 'Terrain 3' then raise exception 'Fixture did not reproduce count+1 collision'; end if;
end $$;
-- Baseline really allows a duplicate. Remove only the synthetic fixture row.
insert into public.courts(id,club_id,label) values
 ('00000000-0000-4000-8000-000000000099','00000000-0000-4000-8000-000000000001',' terrain  1 ');
delete from public.courts where id = '00000000-0000-4000-8000-000000000099';

\ir ../../supabase/migrations/20261228130000_unique_club_court_labels.sql

set role service_role;
do $$ declare id_created uuid; variant text; existing_id uuid; begin
  id_created := public.create_numbered_club_court('00000000-0000-4000-8000-000000000001');
  if (select label from public.courts where id = id_created) <> 'Terrain 2' then raise exception 'Gap allocation failed'; end if;
  id_created := public.create_numbered_club_court('00000000-0000-4000-8000-000000000001');
  if (select label from public.courts where id = id_created) <> 'Terrain 4' then raise exception 'Next allocation failed'; end if;
  foreach variant in array array['Terrain 1',' terrain 1 ', 'TERRAIN 1', E'Terrain\t1', 'Terrain  1', 'Terrain' || chr(160) || '1'] loop
    begin
      insert into public.courts(club_id,label) values ('00000000-0000-4000-8000-000000000001',variant);
      raise exception 'Duplicate accepted: %', variant;
    exception when unique_violation then null;
    end;
  end loop;
  select id into existing_id from public.courts where label = 'Terrain 4';
  begin
    update public.courts set label = ' TERRAIN  1 ' where id = existing_id;
    raise exception 'Duplicate rename accepted';
  exception when unique_violation then null;
  end;
  -- No-op rename remains valid.
  update public.courts set label = ' terrain 4 ' where id = existing_id;
  update public.courts set is_active = false where label = 'Terrain 1';
  begin
    insert into public.courts(club_id,label) values ('00000000-0000-4000-8000-000000000001','Terrain 1');
    raise exception 'Inactive name reused';
  exception when unique_violation then null;
  end;
  -- Different clubs may use the same name.
  perform public.create_numbered_club_court('00000000-0000-4000-8000-000000000002');
  if (select count(*) from public.courts where label = 'Terrain 1') <> 2 then raise exception 'Cross-club reuse failed'; end if;
  begin
    insert into public.courts(club_id,label) values ('00000000-0000-4000-8000-000000000001', E' \t ');
    raise exception 'Blank name accepted';
  exception when check_violation then null;
  end;
end $$;
reset role;
set role authenticated;
do $$ begin
  begin
    perform public.create_numbered_club_court('00000000-0000-4000-8000-000000000001');
    raise exception 'Client bypassed staff authorization';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
set role anon;
do $$ begin
  begin
    perform public.create_numbered_club_court('00000000-0000-4000-8000-000000000001');
    raise exception 'Anonymous allocator access';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
select 'PASS: normalized uniqueness, rename, inactive names, numbering gaps and allocator permissions' as result;
