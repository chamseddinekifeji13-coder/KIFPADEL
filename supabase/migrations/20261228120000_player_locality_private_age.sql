-- Birth dates must NOT be added to profiles: existing directory RLS permits other
-- authenticated players to read profiles directly. Keep dates in a private table.
begin;

alter table public.profiles add column if not exists governorate text;
alter table public.profiles add constraint profiles_governorate_valid check (
  governorate is null or governorate = any(array[
    'Ariana','Béja','Ben Arous','Bizerte','Gabès','Gafsa','Jendouba','Kairouan',
    'Kasserine','Kébili','Le Kef','Mahdia','La Manouba','Médenine','Monastir',
    'Nabeul','Sfax','Sidi Bouzid','Siliana','Sousse','Tataouine','Tozeur','Tunis','Zaghouan'
  ])
);

create table public.player_private_demographics (
  player_id uuid primary key references public.profiles(id) on delete cascade,
  birth_date date,
  share_age_range boolean not null default false,
  constraint adult_age_sharing_only check (
    not share_age_range or (birth_date is not null and
      extract(year from age((now() at time zone 'Africa/Tunis')::date, birth_date)) >= 18)
  ),
  constraint birth_date_valid check (
    birth_date is null or (birth_date <= (now() at time zone 'Africa/Tunis')::date
      and extract(year from age((now() at time zone 'Africa/Tunis')::date, birth_date)) between 0 and 120)
  )
);
alter table public.player_private_demographics enable row level security;
revoke all on public.player_private_demographics from public, anon, authenticated;
grant select, insert, update on public.player_private_demographics to authenticated;
grant all on public.player_private_demographics to service_role;
create policy demographics_read_self_or_super_admin on public.player_private_demographics
  for select to authenticated using (player_id = auth.uid() or public.is_super_admin());
create policy demographics_insert_self on public.player_private_demographics
  for insert to authenticated with check (player_id = auth.uid());
create policy demographics_update_self on public.player_private_demographics
  for update to authenticated using (player_id = auth.uid()) with check (player_id = auth.uid());

-- Only a coarse, opted-in adult range crosses the private/public boundary.
create function public.player_public_age_range(p_player_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when years between 18 and 24 then '18-24'
    when years between 25 and 34 then '25-34'
    when years between 35 and 44 then '35-44'
    when years between 45 and 54 then '45-54'
    when years between 55 and 64 then '55-64'
    when years between 65 and 120 then '65+'
    else null end
  from (
    select extract(year from age((now() at time zone 'Africa/Tunis')::date, d.birth_date)) as years
    from public.player_private_demographics d
    join public.profiles p on p.id = d.player_id
    where d.player_id = p_player_id and d.share_age_range
      and auth.uid() is not null and p.suspended_at is null
      and coalesce(trim(p.display_name), '') <> ''
  ) visible;
$$;
revoke all on function public.player_public_age_range(uuid) from public, anon;
grant execute on function public.player_public_age_range(uuid) to authenticated;

-- Invoker rights: own profile/private-row RLS still applies; no arbitrary target id.
create function public.update_my_player_demographics(
  p_city text, p_governorate text, p_birth_date date, p_share_age_range boolean
) returns void language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if length(coalesce(trim(p_city), '')) > 80 or coalesce(p_city, '') ~ '[[:cntrl:]]' then
    raise exception 'Invalid city';
  end if;
  update public.profiles set city = nullif(trim(p_city), ''), governorate = nullif(trim(p_governorate), '')
    where id = auth.uid();
  if not found then raise exception 'Profile missing'; end if;
  insert into public.player_private_demographics(player_id, birth_date, share_age_range)
    values(auth.uid(), p_birth_date, coalesce(p_share_age_range, false))
    on conflict(player_id) do update set birth_date = excluded.birth_date, share_age_range = excluded.share_age_range;
end;
$$;
revoke all on function public.update_my_player_demographics(text,text,date,boolean) from public, anon;
grant execute on function public.update_my_player_demographics(text,text,date,boolean) to authenticated;

create or replace view public.player_directory as
select id, display_name, avatar_url, league, sport_rating, trust_score, gender,
  reliability_status, created_at, (federation_license_status = 'verified') as federation_license_verified,
  city, governorate, public.player_public_age_range(id) as age_range
from public.profiles
where suspended_at is null and coalesce(trim(display_name), '') <> '' and auth.uid() is not null;
revoke all on public.player_directory from public, anon;
grant select on public.player_directory to authenticated;
comment on table public.player_private_demographics is 'Private birth date: only the player and super_admin can read it. Never expose via profiles.';
comment on view public.player_directory is 'Signed-in directory: locality and opted-in adult age ranges only. No birth dates, exact ages, emails or phones.';
commit;
