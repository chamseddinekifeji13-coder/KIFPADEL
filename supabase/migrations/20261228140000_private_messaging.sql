begin;
create table public.message_threads (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('direct','announcement')),
  player_a uuid references public.profiles(id) on delete cascade,
  player_b uuid references public.profiles(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  scope text,
  club_id uuid references public.clubs(id) on delete cascade,
  created_at timestamptz not null default now(),
  check ((kind = 'direct' and player_a is not null and player_b is not null and player_a < player_b and scope is null)
    or (kind = 'announcement' and player_a is null and player_b is null and scope in ('all','admins','players','club'))),
  unique(player_a,player_b)
);
create table public.private_messages (
  id bigint generated always as identity primary key,
  thread_id uuid not null references public.message_threads(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  request_key uuid not null,
  request jsonb not null,
  created_at timestamptz not null default now(),
  unique(sender_id,request_key)
);
create index private_messages_thread_idx on public.private_messages(thread_id,id desc);
create index private_messages_sender_time_idx on public.private_messages(sender_id,created_at desc);
create table public.message_members (
  thread_id uuid not null references public.message_threads(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  last_read_id bigint not null default 0,
  primary key(thread_id,player_id)
);
create index message_members_player_idx on public.message_members(player_id,thread_id);
create table public.message_blocks (
  blocker uuid not null references public.profiles(id) on delete cascade,
  blocked uuid not null references public.profiles(id) on delete cascade,
  primary key(blocker,blocked), check(blocker <> blocked)
);
create table public.message_reports (
  id uuid primary key default gen_random_uuid(),
  message_id bigint references public.private_messages(id) on delete set null,
  reporter uuid references public.profiles(id) on delete set null,
  sender_id uuid references public.profiles(id) on delete set null,
  body_snapshot text not null,
  reason text not null check(char_length(trim(reason)) between 3 and 500),
  resolved boolean not null default false,
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique(message_id,reporter)
);
alter table public.message_threads enable row level security;
alter table public.private_messages enable row level security;
alter table public.message_members enable row level security;
alter table public.message_blocks enable row level security;
alter table public.message_reports enable row level security;
-- No direct client table access: every read/write goes through the checked RPCs.
revoke all on public.message_threads,public.private_messages,public.message_members,public.message_blocks,public.message_reports from public,anon,authenticated;
revoke all on sequence public.private_messages_id_seq from public,anon,authenticated;

create function public.messaging_actor() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v_id uuid := auth.uid(); begin
  if v_id is null or not exists(select 1 from public.profiles where id=v_id and suspended_at is null) then
    raise exception 'MSG_AUTH';
  end if;
  return v_id;
end $$;
revoke all on function public.messaging_actor() from public,anon,authenticated;

-- A club staff member may privately contact only their club players/staff,
-- except that everyone may contact the super administrator. Player/player is allowed.
create function public.messaging_pair_allowed(p_left uuid,p_right uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v_staff uuid; v_other uuid; begin
  if exists(select 1 from public.profiles where id in (p_left,p_right) and global_role::text='super_admin') then return true; end if;
  for v_staff,v_other in select p_left,p_right union all select p_right,p_left loop
    if exists(select 1 from public.club_memberships where user_id=v_staff and role::text in ('club_staff','club_manager','club_admin','platform_admin'))
      and not exists (
        select 1 from public.club_memberships cm join public.clubs c on c.id=cm.club_id
        where cm.user_id=v_staff and cm.role::text in ('club_staff','club_manager','club_admin','platform_admin') and c.is_active
          and (exists(select 1 from public.profiles where id=v_other and main_club_id=cm.club_id)
            or exists(select 1 from public.club_memberships member where member.user_id=v_other and member.club_id=cm.club_id))
      ) then return false;
    end if;
  end loop;
  return true;
end $$;
revoke all on function public.messaging_pair_allowed(uuid,uuid) from public,anon,authenticated;

create function public.messaging_read(p_op text, p_id uuid default null, p_query text default '', p_before bigint default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := public.messaging_actor(); v_data jsonb; begin
  if p_op = 'badge' then
    return jsonb_build_object('unread',(select count(*) from public.private_messages m join public.message_members mm on mm.thread_id=m.thread_id
      where mm.player_id=v_user and m.id>mm.last_read_id and m.sender_id<>v_user));
  elsif p_op = 'inbox' then
    select jsonb_build_object(
      'unread', (select count(*) from public.private_messages m join public.message_members mm on mm.thread_id=m.thread_id
        where mm.player_id=v_user and m.id>mm.last_read_id and m.sender_id<>v_user),
      'superAdmin',public.is_super_admin(),
      'threads',coalesce((select jsonb_agg(row_to_json(x)) from (
        select t.id,t.kind,t.scope,
          case when t.kind='direct' then coalesce(peer.display_name,'Joueur') else coalesce(author.display_name,'KIFPADEL') end as title,
          case when t.kind='direct' then case when t.player_a=v_user then t.player_b else t.player_a end else null end as peer_id,
          exists(select 1 from public.message_blocks b where b.blocker=v_user and b.blocked=peer.id) as blocked_by_me,
          exists(select 1 from public.message_blocks b where (b.blocker=v_user and b.blocked=peer.id) or (b.blocker=peer.id and b.blocked=v_user)) as blocked,
          coalesce(c.name,'') as club_name,
          (select count(*) from public.private_messages m where m.thread_id=t.id and m.id>mm.last_read_id and m.sender_id<>v_user) as unread,
          (select max(m.id)::text from public.private_messages m where m.thread_id=t.id) as latest_id,
          (select max(m.created_at) from public.private_messages m where m.thread_id=t.id) as updated_at
        from public.message_members mm join public.message_threads t on t.id=mm.thread_id
        left join public.profiles peer on peer.id=case when t.player_a=v_user then t.player_b else t.player_a end
        left join public.profiles author on author.id=t.created_by
        left join public.clubs c on c.id=t.club_id
        where mm.player_id=v_user and (p_before is null or (select max(m.id) from public.private_messages m where m.thread_id=t.id)<p_before)
        order by (select max(m.id) from public.private_messages m where m.thread_id=t.id) desc limit 50
      ) x),'[]'::jsonb),
      'clubs',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name)) from public.clubs c
        where c.is_active and (public.is_super_admin() or public.has_club_role(c.id,array['club_staff','club_manager','club_admin','platform_admin']))),'[]'::jsonb)
    ) into v_data;
    return v_data;
  elsif p_op='people' then
    if length(trim(p_query)) < 2 then return '[]'::jsonb; end if;
    select coalesce(jsonb_agg(row_to_json(x)),'[]'::jsonb) into v_data from (
      select p.id,p.display_name,
        case when p.global_role::text='super_admin' then 'super_admin'
          when exists(select 1 from public.club_memberships cm where cm.user_id=p.id and cm.role::text in ('club_staff','club_manager','club_admin','platform_admin')) then 'admin'
          else 'player' end as role
      from public.profiles p where p.id<>v_user and p.suspended_at is null and coalesce(trim(p.display_name),'')<>''
        and position(lower(left(trim(p_query),80)) in lower(p.display_name))>0
        and public.messaging_pair_allowed(v_user,p.id)
        and not exists(select 1 from public.message_blocks b where (b.blocker=v_user and b.blocked=p.id) or (b.blocker=p.id and b.blocked=v_user))
      order by p.display_name,p.id limit 30
    ) x;
    return v_data;
  elsif p_op='messages' then
    if not exists(select 1 from public.message_members where thread_id=p_id and player_id=v_user) then raise exception 'MSG_FORBIDDEN'; end if;
    select coalesce(jsonb_agg(to_jsonb(x)-'sort_id' order by x.sort_id),'[]'::jsonb) into v_data from (
      select m.id::text,m.id as sort_id,m.sender_id,m.body,m.created_at,coalesce(p.display_name,'Joueur') as sender_name
      from public.private_messages m left join public.profiles p on p.id=m.sender_id
      where m.thread_id=p_id and (p_before is null or m.id<p_before) order by m.id desc limit 50
    ) x;
    return v_data;
  elsif p_op='blocks' then
    select coalesce(jsonb_agg(jsonb_build_object('id',b.blocked,'display_name',coalesce(p.display_name,'Joueur'))),'[]'::jsonb)
      into v_data from public.message_blocks b left join public.profiles p on p.id=b.blocked where b.blocker=v_user;
    return v_data;
  elsif p_op='reports' then
    if not public.is_super_admin() then raise exception 'MSG_FORBIDDEN'; end if;
    select coalesce(jsonb_agg(row_to_json(x)),'[]'::jsonb) into v_data from (
      select r.id,r.body_snapshot,r.reason,r.resolved,r.created_at,p.display_name as sender_name
      from public.message_reports r left join public.profiles p on p.id=r.sender_id
      where not r.resolved order by r.created_at,r.id limit 100
    ) x; return v_data;
  end if;
  raise exception 'MSG_INVALID';
end $$;
revoke all on function public.messaging_read(text,uuid,text,bigint) from public,anon;
grant execute on function public.messaging_read(text,uuid,text,bigint) to authenticated;

create function public.messaging_write(p_op text,p_target uuid default null,p_body text default '',p_key uuid default null,p_scope text default null,p_cursor bigint default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.messaging_actor(); v_thread uuid; v_id bigint; v_peer uuid;
  v_old public.private_messages%rowtype; v_request jsonb; v_count int;
begin
  -- Serialize sender writes: rate limits and idempotency checks cannot race.
  perform pg_advisory_xact_lock(hashtextextended('messaging:'||v_user::text,0));
  if p_op in ('direct','reply','announce') then
    if p_key is null or length(trim(p_body)) not between 1 and 2000 then raise exception 'MSG_INVALID'; end if;
    v_request := jsonb_build_object('op',p_op,'target',p_target,'body',trim(p_body),'scope',p_scope);
    select * into v_old from public.private_messages where sender_id=v_user and request_key=p_key;
    if found then
      if v_old.request<>v_request then raise exception 'MSG_INVALID'; end if;
      return jsonb_build_object('threadId',v_old.thread_id,'messageId',v_old.id::text,'reused',true);
    end if;
    if (select count(*) from public.private_messages where sender_id=v_user and created_at>now()-interval '1 minute')>=30 then raise exception 'MSG_RATE'; end if;
    if p_op='direct' then
      if p_target is null or p_target=v_user or not exists(select 1 from public.profiles where id=p_target and suspended_at is null) then raise exception 'MSG_FORBIDDEN'; end if;
      v_peer := p_target;
      insert into public.message_threads(kind,player_a,player_b,created_by)
        values('direct',least(v_user,v_peer),greatest(v_user,v_peer),v_user)
        on conflict(player_a,player_b) do update set kind=excluded.kind returning id into v_thread;
      insert into public.message_members(thread_id,player_id) values(v_thread,v_user),(v_thread,v_peer) on conflict do nothing;
    elsif p_op='reply' then
      if not exists(select 1 from public.message_members where thread_id=p_target and player_id=v_user) then raise exception 'MSG_FORBIDDEN'; end if;
      select id,case when player_a=v_user then player_b else player_a end into v_thread,v_peer
        from public.message_threads where id=p_target and kind='direct';
      if not found or not exists(select 1 from public.profiles where id=v_peer and suspended_at is null) then raise exception 'MSG_FORBIDDEN'; end if;
    else
      if p_scope is null or p_scope not in ('all','admins','players','club') then raise exception 'MSG_INVALID'; end if;
      if p_scope='club' then
        if not exists(select 1 from public.clubs where id=p_target and is_active) or not
          (public.is_super_admin() or public.has_club_role(p_target,array['club_staff','club_manager','club_admin','platform_admin'])) then raise exception 'MSG_FORBIDDEN'; end if;
      elsif not public.is_super_admin() then raise exception 'MSG_FORBIDDEN';
      end if;
      if (select count(*) from public.private_messages m join public.message_threads t on t.id=m.thread_id
        where m.sender_id=v_user and t.kind='announcement' and m.created_at>now()-interval '1 hour')>=5 then raise exception 'MSG_RATE'; end if;
      insert into public.message_threads(kind,created_by,scope,club_id)
        values('announcement',v_user,p_scope,case when p_scope='club' then p_target else null end) returning id into v_thread;
      insert into public.message_members(thread_id,player_id)
        select v_thread,p.id from public.profiles p where p.suspended_at is null and (
          p.id=v_user or p_scope='all' or
          (p_scope='admins' and (p.global_role::text='super_admin' or exists(select 1 from public.club_memberships cm where cm.user_id=p.id and cm.role::text in ('club_staff','club_manager','club_admin','platform_admin')))) or
          (p_scope='players' and coalesce(p.global_role::text,'player')='player') or
          (p_scope='club' and (p.main_club_id=p_target or exists(select 1 from public.club_memberships cm where cm.user_id=p.id and cm.club_id=p_target and cm.role::text='player')))
        );
    end if;
    if v_peer is not null and not public.messaging_pair_allowed(v_user,v_peer) then raise exception 'MSG_FORBIDDEN'; end if;
    if v_peer is not null and exists(select 1 from public.message_blocks where (blocker=v_user and blocked=v_peer) or (blocker=v_peer and blocked=v_user)) then raise exception 'MSG_BLOCKED'; end if;
    insert into public.private_messages(thread_id,sender_id,body,request_key,request)
      values(v_thread,v_user,trim(p_body),p_key,v_request) returning id into v_id;
    select count(*) into v_count from public.message_members where thread_id=v_thread and player_id<>v_user;
    return jsonb_build_object('threadId',v_thread,'messageId',v_id::text,'recipients',v_count,'reused',false);
  elsif p_op='read' then
    if p_cursor is null or p_cursor<0 then raise exception 'MSG_INVALID'; end if;
    update public.message_members set last_read_id=greatest(last_read_id,least(p_cursor,coalesce((select max(id) from public.private_messages where thread_id=p_target),0)))
      where thread_id=p_target and player_id=v_user;
    if not found then raise exception 'MSG_FORBIDDEN'; end if;
  elsif p_op in ('block','unblock') then
    if p_target is null or p_target=v_user or not exists(select 1 from public.profiles where id=p_target) then raise exception 'MSG_INVALID'; end if;
    if p_op='block' then insert into public.message_blocks values(v_user,p_target) on conflict do nothing;
    else delete from public.message_blocks where blocker=v_user and blocked=p_target; end if;
  elsif p_op='report' then
    if p_cursor is null or length(trim(p_body)) not between 3 and 500 then raise exception 'MSG_INVALID'; end if;
    select * into v_old from public.private_messages where id=p_cursor;
    if not found or v_old.sender_id=v_user or not exists(select 1 from public.message_members where player_id=v_user and thread_id=v_old.thread_id) then raise exception 'MSG_FORBIDDEN'; end if;
    if (select count(*) from public.message_reports where reporter=v_user and created_at>now()-interval '1 hour')>=10 then raise exception 'MSG_RATE'; end if;
    insert into public.message_reports(message_id,reporter,sender_id,body_snapshot,reason)
      values(v_old.id,v_user,v_old.sender_id,v_old.body,trim(p_body)) on conflict(message_id,reporter) do nothing;
  elsif p_op='resolve' then
    if not public.is_super_admin() then raise exception 'MSG_FORBIDDEN'; end if;
    update public.message_reports set resolved=true,resolved_by=v_user,resolved_at=now() where id=p_target and not resolved;
  else raise exception 'MSG_INVALID'; end if;
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.messaging_write(text,uuid,text,uuid,text,bigint) from public,anon;
grant execute on function public.messaging_write(text,uuid,text,uuid,text,bigint) to authenticated;
comment on table public.message_members is 'Recipients snapshot. Read watermark is advanced only through the last displayed message; not a delivery receipt.';
commit;
