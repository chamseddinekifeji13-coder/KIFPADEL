-- Run ONLY against an empty disposable PostgreSQL database (not a Supabase project).
-- psql -v ON_ERROR_STOP=1 "$DISPOSABLE_TEST_DATABASE_URL" -f tests/integration/player-demographics.sql
-- Minimal auth/profile fixture, then the real migration. Fails on existing schemas/roles.
set time zone 'Africa/Tunis';
create role anon;
create role authenticated;
create role service_role;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('test.user_id', true), '')::uuid;
$$;
create function public.is_super_admin() returns boolean language sql stable as $$
  select coalesce(current_setting('test.super_admin', true), '') = 'true';
$$;
grant usage on schema public, auth to authenticated, anon;
grant execute on function auth.uid(), public.is_super_admin() to authenticated, anon;
create table public.profiles (
  id uuid primary key, display_name text, avatar_url text, league text,
  sport_rating int, trust_score int, gender text, reliability_status text,
  created_at timestamptz default now(), federation_license_status text,
  city text default 'Tunis', suspended_at timestamptz
);
alter table public.profiles enable row level security;
grant select, update on public.profiles to authenticated;
create policy profiles_directory on public.profiles for select to authenticated using (true);
create policy profiles_update_self on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
insert into public.profiles(id, display_name) values
 ('00000000-0000-4000-8000-000000000001', 'Alice'),
 ('00000000-0000-4000-8000-000000000002', 'Bob');

\ir ../../supabase/migrations/20260718130000_player_directory_federation_license.sql
\ir ../../supabase/migrations/20261228120000_player_locality_private_age.sql

set role authenticated;
set test.user_id = '00000000-0000-4000-8000-000000000001';
select public.update_my_player_demographics('La Marsa', 'Tunis', (current_date - interval '30 years')::date, true);
do $$ begin
  if (select count(*) from public.player_private_demographics) <> 1 then raise exception 'Own date not accessible'; end if;
  if (select age_range from public.player_directory where display_name = 'Alice') <> '25-34' then raise exception 'Wrong public range'; end if;
end $$;

set test.user_id = '00000000-0000-4000-8000-000000000002';
do $$ begin
  if exists(select from public.player_private_demographics) then raise exception 'Birth date leaked to another player'; end if;
  if (select age_range from public.player_directory where display_name = 'Alice') <> '25-34' then raise exception 'Opt-in range not visible'; end if;
  if (select city from public.player_directory where display_name = 'Alice') <> 'La Marsa' then raise exception 'Locality not visible'; end if;
  if exists(select from information_schema.columns where table_name in ('profiles', 'player_directory') and column_name in ('birth_date','age')) then raise exception 'Private fields in public profile/directory'; end if;
  update public.player_private_demographics set birth_date = '1980-01-01' where player_id = '00000000-0000-4000-8000-000000000001';
  if found then raise exception 'Cross-player update allowed'; end if;
  begin
    insert into public.player_private_demographics values ('00000000-0000-4000-8000-000000000001', '1980-01-01', false);
    raise exception 'Cross-player insert allowed';
  exception when insufficient_privilege then null;
  end;
end $$;

set test.user_id = '00000000-0000-4000-8000-000000000001';
select public.update_my_player_demographics('La Marsa', 'Tunis', (current_date - interval '30 years')::date, false);
do $$ begin
  if public.player_public_age_range(auth.uid()) is not null then raise exception 'Opt-out ignored'; end if;
  begin
    perform public.update_my_player_demographics('Corrupted city', 'Tunis', current_date + 1, false);
    raise exception 'Future birth date accepted';
  exception when check_violation then null;
  end;
  if (select city from public.profiles where id = auth.uid()) <> 'La Marsa' then raise exception 'Partial save, rollback failed'; end if;
  begin
    perform public.update_my_player_demographics('City', 'Tunis', (current_date - interval '17 years')::date, true);
    raise exception 'Minor range sharing accepted';
  exception when check_violation then null;
  end;
  begin
    perform public.update_my_player_demographics('City', 'Invalid', null, false);
    raise exception 'Invalid governorate accepted';
  exception when check_violation then null;
  end;
  begin
    perform public.update_my_player_demographics(repeat('a', 81), 'Tunis', null, false);
    raise exception 'Long city accepted';
  exception when raise_exception then
    if sqlerrm <> 'Invalid city' then raise; end if;
  end;
end $$;
-- Exact adult boundaries, calculated afresh rather than stored.
do $$ declare years int; expected text; actual text; begin
  for years, expected in select * from (values
    (18,'18-24'),(24,'18-24'),(25,'25-34'),(34,'25-34'),(35,'35-44'),(44,'35-44'),
    (45,'45-54'),(54,'45-54'),(55,'55-64'),(64,'55-64'),(65,'65+'),(120,'65+')
  ) as boundaries(y,r) loop
    perform public.update_my_player_demographics('La Marsa','Tunis',(current_date - make_interval(years => years))::date,true);
    actual := public.player_public_age_range(auth.uid());
    if actual is distinct from expected then raise exception 'Age %: expected %, got %', years, expected, actual; end if;
  end loop;
end $$;
select public.update_my_player_demographics(null, null, null, false);
do $$ begin
  if exists(select from public.player_private_demographics where birth_date is not null) then raise exception 'Date removal failed'; end if;
  if public.player_public_age_range(auth.uid()) is not null then raise exception 'Age inferred after removal'; end if;
end $$;
select public.update_my_player_demographics('La Marsa','Tunis',(current_date - interval '30 years')::date,true);

set test.user_id = '00000000-0000-4000-8000-000000000002';
set test.super_admin = 'true';
do $$ begin
  if (select count(*) from public.player_private_demographics) <> 1 then raise exception 'Super admin cannot read private date'; end if;
end $$;
set test.super_admin = 'false';
reset role;
update public.profiles set suspended_at = now() where display_name = 'Alice';
set role authenticated;
do $$ begin
  if public.player_public_age_range('00000000-0000-4000-8000-000000000001') is not null then raise exception 'Suspended age leaked'; end if;
end $$;
set test.user_id = '';
do $$ begin
  if exists(select from public.player_directory) then raise exception 'Directory accessible without identity'; end if;
  begin
    perform public.update_my_player_demographics('City','Tunis',null,false);
    raise exception 'Save without identity permitted';
  exception when raise_exception then
    if sqlerrm <> 'Authentication required' then raise; end if;
  end;
end $$;
reset role;
set role anon;
do $$ begin
  begin
    perform * from public.player_private_demographics;
    raise exception 'Anonymous private-table access';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from public.player_directory;
    raise exception 'Anonymous directory access';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.player_public_age_range('00000000-0000-4000-8000-000000000001');
    raise exception 'Anonymous age function access';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
select 'PASS: birth date RLS, adult opt-in ranges, locality, atomic save, removal and anonymous denial' as result;
