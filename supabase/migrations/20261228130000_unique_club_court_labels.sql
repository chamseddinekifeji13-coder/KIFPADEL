-- No automatic deletion/merge/rename: an existing conflict aborts everything.
begin;

create function public.normalized_court_label(p_label text) returns text
language sql immutable strict parallel safe set search_path = '' as $$
  select lower(btrim(regexp_replace(replace(p_label, chr(160), ' '), '[[:space:]]+', ' ', 'g')));
$$;

-- Freeze writes during preflight/index creation, so another writer cannot introduce
-- a duplicate between the check and the constraint. Reads remain possible.
lock table public.courts in share row exclusive mode;
do $$ begin
  if exists (
    select 1 from public.courts
    group by club_id, public.normalized_court_label(label) having count(*) > 1
  ) then
    raise exception 'Duplicate court labels in the same club. Run the court duplicate report and resolve conflicts manually before retrying.';
  end if;
  if exists (select 1 from public.courts where public.normalized_court_label(label) = '') then
    raise exception 'Empty court labels exist. Rename them manually before retrying.';
  end if;
end $$;

create unique index courts_club_normalized_label_uidx
  on public.courts (club_id, public.normalized_court_label(label));
alter table public.courts add constraint courts_label_not_blank
  check (public.normalized_court_label(label) <> '');

-- Used by trusted server actions only, AFTER club-staff authorization.
-- Serializes automatic name allocation per club. The unique index is the final
-- guard for ALL writers, including renames and initial court provisioning.
create function public.create_numbered_club_court(p_club_id uuid) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_number int;
  v_id uuid;
  v_constraint text;
  v_attempt int;
begin
  if p_club_id is null then raise exception 'Club required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_club_id::text, 0));
  for v_attempt in 1..10 loop
    select candidate into v_number
    from generate_series(1, (select count(*)::int + 1 from public.courts where club_id = p_club_id)) candidate
    where not exists (
      select 1 from public.courts c where c.club_id = p_club_id
        and public.normalized_court_label(c.label) = 'terrain ' || candidate::text
    ) order by candidate limit 1;
    begin
      insert into public.courts(club_id, label, surface, is_indoor, is_active)
        values(p_club_id, 'Terrain ' || v_number::text, 'standard', false, true)
        returning id into v_id;
      return v_id;
    exception when unique_violation then
      get stacked diagnostics v_constraint = CONSTRAINT_NAME;
      if v_constraint <> 'courts_club_normalized_label_uidx' then raise; end if;
      -- Concurrent direct rename/insert: refresh the candidates and try again.
    end;
  end loop;
  raise exception 'Court name allocation busy; retry later' using errcode = '40001';
end;
$$;
revoke all on function public.create_numbered_club_court(uuid) from public, anon, authenticated;
grant execute on function public.create_numbered_club_court(uuid) to service_role;
comment on index public.courts_club_normalized_label_uidx is
  'Court names unique per club, including inactive courts; ignores case and repeated whitespace, not accents.';
commit;
