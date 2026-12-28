-- Disposable empty PostgreSQL database ONLY. Never run these fixtures on Supabase.
create role anon; create role authenticated; create role service_role;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.user_id',true),'')::uuid $$;
create table public.clubs(id uuid primary key,name text,is_active boolean default true);
create table public.profiles(id uuid primary key,display_name text,global_role text default 'player',suspended_at timestamptz,main_club_id uuid);
create table public.club_memberships(club_id uuid,user_id uuid,role text);
create function public.is_super_admin() returns boolean language sql stable as $$
 select exists(select 1 from public.profiles where id=auth.uid() and global_role='super_admin');
$$;
create function public.has_club_role(c uuid,roles text[]) returns boolean language sql stable as $$
 select exists(select 1 from public.club_memberships where club_id=c and user_id=auth.uid() and role=any(roles));
$$;
grant usage on schema public,auth to authenticated,anon;
-- Existing helpers may read fixture tables; real functions are SECURITY DEFINER.
grant select on public.profiles,public.club_memberships to authenticated;
insert into public.clubs values
 ('10000000-0000-4000-8000-000000000001','Club A',true),
 ('10000000-0000-4000-8000-000000000002','Club B',true);
insert into public.profiles(id,display_name,global_role,main_club_id) values
 ('00000000-0000-4000-8000-000000000001','Alice','player','10000000-0000-4000-8000-000000000001'),
 ('00000000-0000-4000-8000-000000000002','Bob','player','10000000-0000-4000-8000-000000000002'),
 ('00000000-0000-4000-8000-000000000003','Club admin','player',null),
 ('00000000-0000-4000-8000-000000000004','Super admin','super_admin',null),
 ('00000000-0000-4000-8000-000000000005','Other','player',null);
insert into public.club_memberships values
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003','club_manager');

\ir ../../supabase/migrations/20261228140000_private_messaging.sql

set role authenticated;
set test.user_id='00000000-0000-4000-8000-000000000001';
do $$ declare result jsonb; again jsonb; tid uuid; mid bigint; begin
 result:=public.messaging_write('direct','00000000-0000-4000-8000-000000000002','Hello Bob','20000000-0000-4000-8000-000000000001');
 tid:=(result->>'threadId')::uuid;mid:=(result->>'messageId')::bigint;
 perform set_config('test.thread',tid::text,false);perform set_config('test.message',mid::text,false);
 again:=public.messaging_write('direct','00000000-0000-4000-8000-000000000002','Hello Bob','20000000-0000-4000-8000-000000000001');
 if again->>'messageId'<>mid::text or (again->>'reused')::boolean<>true then raise exception 'Idempotence failed';end if;
 if (public.messaging_read('badge')->>'unread')::int<>0 then raise exception 'Own messages counted unread';end if;
 begin
  perform public.messaging_write('direct','00000000-0000-4000-8000-000000000002','Changed body','20000000-0000-4000-8000-000000000001');
  raise exception 'Key reused with different payload';
 exception when raise_exception then if sqlerrm<>'MSG_INVALID' then raise;end if;end;
 begin
  perform public.messaging_write('announce',null,'Unauthorized announcement','20000000-0000-4000-8000-000000000002','all');
  raise exception 'Player broadcast allowed';
 exception when raise_exception then if sqlerrm<>'MSG_FORBIDDEN' then raise;end if;end;
end $$;
set test.user_id='00000000-0000-4000-8000-000000000005';
do $$ begin
 begin
  perform public.messaging_read('messages',current_setting('test.thread')::uuid);
  raise exception 'Outsider read conversation';
 exception when raise_exception then if sqlerrm<>'MSG_FORBIDDEN' then raise;end if;end;
 begin
  perform * from public.private_messages;
  raise exception 'Direct table read';
 exception when insufficient_privilege then null;end;
 begin
  perform public.messaging_write('reply',current_setting('test.thread')::uuid,'Intrusion','20000000-0000-4000-8000-000000000003');
  raise exception 'Outsider sent reply';
 exception when raise_exception then if sqlerrm<>'MSG_FORBIDDEN' then raise;end if;end;
end $$;
set test.user_id='00000000-0000-4000-8000-000000000002';
do $$ declare result jsonb; begin
 if (public.messaging_read('badge')->>'unread')::int<>1 then raise exception 'Unread count missing';end if;
 if jsonb_array_length(public.messaging_read('messages',current_setting('test.thread')::uuid))<>1 then raise exception 'Cannot read participant message';end if;
 -- Sending a reply must not mark previously unseen messages read.
 result:=public.messaging_write('reply',current_setting('test.thread')::uuid,'Hello Alice','20000000-0000-4000-8000-000000000004');
 if (public.messaging_read('badge')->>'unread')::int<>1 then raise exception 'Reply wrongly cleared unread';end if;
 perform public.messaging_write('read',current_setting('test.thread')::uuid,p_cursor=>current_setting('test.message')::bigint);
 if (public.messaging_read('badge')->>'unread')::int<>0 then raise exception 'Read watermark failed';end if;
 perform public.messaging_write('report',p_body=>'Unwanted message',p_cursor=>current_setting('test.message')::bigint);
 perform public.messaging_write('report',p_body=>'Repeated report',p_cursor=>current_setting('test.message')::bigint);
 perform public.messaging_write('block','00000000-0000-4000-8000-000000000001');
 begin
  perform public.messaging_write('reply',current_setting('test.thread')::uuid,'Blocked reply','20000000-0000-4000-8000-000000000005');
  raise exception 'Blocked sender sent';
 exception when raise_exception then if sqlerrm<>'MSG_BLOCKED' then raise;end if;end;
 if jsonb_array_length(public.messaging_read('blocks'))<>1 then raise exception 'Block list missing';end if;
end $$;
set test.user_id='00000000-0000-4000-8000-000000000001';
do $$ begin
 begin
  perform public.messaging_write('reply',current_setting('test.thread')::uuid,'Other blocked direction','20000000-0000-4000-8000-000000000006');
  raise exception 'Symmetric block failed';
 exception when raise_exception then if sqlerrm<>'MSG_BLOCKED' then raise;end if;end;
end $$;
set test.user_id='00000000-0000-4000-8000-000000000003';
do $$ declare result jsonb; begin
 perform public.messaging_write('direct','00000000-0000-4000-8000-000000000001','Hello club player','20000000-0000-4000-8000-000000000030');
 begin
  perform public.messaging_write('direct','00000000-0000-4000-8000-000000000002','Other club player','20000000-0000-4000-8000-000000000031');
  raise exception 'Club admin DM escaped club scope';
 exception when raise_exception then if sqlerrm<>'MSG_FORBIDDEN' then raise;end if;end;
 if jsonb_array_length(public.messaging_read('people',p_query=>'Bob'))<>0 then raise exception 'Out of club recipient in staff search';end if;
 if jsonb_array_length(public.messaging_read('inbox')->'clubs')<>1 then raise exception 'Club capability scope wrong';end if;
 result:=public.messaging_write('announce','10000000-0000-4000-8000-000000000001','Club A announcement','20000000-0000-4000-8000-000000000007','club');
 if (result->>'recipients')::int<>1 then raise exception 'Club broadcast leaked to other club';end if;
 perform set_config('test.announcement',result->>'threadId',false);
 begin
  perform public.messaging_write('announce','10000000-0000-4000-8000-000000000002','Club B intrusion','20000000-0000-4000-8000-000000000008','club');
  raise exception 'Cross-club broadcast allowed';
 exception when raise_exception then if sqlerrm<>'MSG_FORBIDDEN' then raise;end if;end;
 begin
  perform public.messaging_read('reports');raise exception 'Club admin accessed reports';
 exception when raise_exception then if sqlerrm<>'MSG_FORBIDDEN' then raise;end if;end;
end $$;
set test.user_id='00000000-0000-4000-8000-000000000002';
do $$ begin
 begin
  perform public.messaging_read('messages',current_setting('test.announcement')::uuid);raise exception 'Other club read broadcast';
 exception when raise_exception then if sqlerrm<>'MSG_FORBIDDEN' then raise;end if;end;
end $$;
set test.user_id='00000000-0000-4000-8000-000000000001';
do $$ begin
 if jsonb_array_length(public.messaging_read('messages',current_setting('test.announcement')::uuid))<>1 then raise exception 'Club member missed broadcast';end if;
 begin
  perform public.messaging_write('reply',current_setting('test.announcement')::uuid,'Announcement reply','20000000-0000-4000-8000-000000000009');raise exception 'Announcement writable by member';
 exception when raise_exception then if sqlerrm<>'MSG_FORBIDDEN' then raise;end if;end;
end $$;
set test.user_id='00000000-0000-4000-8000-000000000004';
do $$ declare reports jsonb; result jsonb; begin
 reports:=public.messaging_read('reports');
 if jsonb_array_length(reports)<>1 or reports->0->>'body_snapshot'<>'Hello Bob' then raise exception 'Report snapshot/dedup failed';end if;
 perform public.messaging_write('resolve',(reports->0->>'id')::uuid);
 if public.messaging_read('reports')<>'[]'::jsonb then raise exception 'Report not resolved';end if;
 -- Super admin does NOT get silent access to private conversations.
 begin
  perform public.messaging_read('messages',current_setting('test.thread')::uuid);raise exception 'Admin read unrelated private chat';
 exception when raise_exception then if sqlerrm<>'MSG_FORBIDDEN' then raise;end if;end;
 result:=public.messaging_write('announce',null,'Official announcement','20000000-0000-4000-8000-000000000010','all');
 if (result->>'recipients')::int<>4 then raise exception 'Global recipients incorrect';end if;
 result:=public.messaging_write('direct','00000000-0000-4000-8000-000000000003','To club admin','20000000-0000-4000-8000-000000000011');
 if result->>'threadId' is null then raise exception 'Super-admin to admin failed';end if;
end $$;
-- Private recipients can unblock and resume; old watermark never hides newer arrivals.
set test.user_id='00000000-0000-4000-8000-000000000002';
select public.messaging_write('unblock','00000000-0000-4000-8000-000000000001');
set test.user_id='00000000-0000-4000-8000-000000000001';
select public.messaging_write('reply',current_setting('test.thread')::uuid,'New arrival','20000000-0000-4000-8000-000000000012');
set test.user_id='00000000-0000-4000-8000-000000000002';
do $$ declare messages jsonb; begin
 perform public.messaging_write('read',current_setting('test.thread')::uuid,p_cursor=>current_setting('test.message')::bigint);
 if (public.messaging_read('badge')->>'unread')::int<1 then raise exception 'Stale watermark hid a new arrival';end if;
 messages:=public.messaging_read('messages',current_setting('test.thread')::uuid,p_before=>current_setting('test.message')::bigint);
 if jsonb_array_length(messages)<>0 then raise exception 'Message pagination boundary incorrect';end if;
end $$;
-- Quotas and retries are checked inside the same serialized sender transaction.
set test.user_id='00000000-0000-4000-8000-000000000004';
do $$ declare i int; begin
 for i in 1..4 loop
   perform public.messaging_write('announce',null,'Announcement '||i,gen_random_uuid(),'admins');
 end loop;
 begin
   perform public.messaging_write('announce',null,'Over announcement quota',gen_random_uuid(),'all');
   raise exception 'Announcement quota bypassed';
 exception when raise_exception then if sqlerrm<>'MSG_RATE' then raise;end if;end;
end $$;
set test.user_id='00000000-0000-4000-8000-000000000005';
do $$ declare i int; begin
 for i in 1..30 loop
   perform public.messaging_write('direct','00000000-0000-4000-8000-000000000004','Message '||i,gen_random_uuid());
 end loop;
 begin
   perform public.messaging_write('direct','00000000-0000-4000-8000-000000000004','Over message quota',gen_random_uuid());
   raise exception 'Message quota bypassed';
 exception when raise_exception then if sqlerrm<>'MSG_RATE' then raise;end if;end;
end $$;
set test.user_id='';
do $$ begin
 begin perform public.messaging_read('inbox');raise exception 'No identity accepted';exception when raise_exception then if sqlerrm<>'MSG_AUTH' then raise;end if;end;
end $$;
reset role;
update public.profiles set suspended_at=now() where id='00000000-0000-4000-8000-000000000005';
set role authenticated;
set test.user_id='00000000-0000-4000-8000-000000000005';
do $$ begin
 begin perform public.messaging_read('inbox');raise exception 'Suspended account accepted';exception when raise_exception then if sqlerrm<>'MSG_AUTH' then raise;end if;end;
end $$;
reset role;
-- Synthetic fixture rows for pagination, not a way available to clients.
insert into public.private_messages(thread_id,sender_id,body,request_key,request)
 select current_setting('test.thread')::uuid,'00000000-0000-4000-8000-000000000001',
   'History '||i,gen_random_uuid(),'{}'::jsonb from generate_series(1,70) i;
set role authenticated;
set test.user_id='00000000-0000-4000-8000-000000000002';
do $$ declare page jsonb; previous jsonb; begin
 page:=public.messaging_read('messages',current_setting('test.thread')::uuid);
 if jsonb_array_length(page)<>50 then raise exception 'History page not capped';end if;
 if page->0 ? 'request' or page->0 ? 'sort_id' then raise exception 'Internal fields leaked';end if;
 previous:=public.messaging_read('messages',current_setting('test.thread')::uuid,p_before=>(page->0->>'id')::bigint);
 if jsonb_array_length(previous)<>23 then raise exception 'Older page count incorrect: %',jsonb_array_length(previous);end if;
 if (previous->-1->>'id')::bigint >= (page->0->>'id')::bigint then raise exception 'Pages overlap';end if;
end $$;
reset role;set role anon;
do $$ begin
 begin perform public.messaging_read('inbox');raise exception 'Anonymous RPC access';exception when insufficient_privilege then null;end;
 begin perform * from public.private_messages;raise exception 'Anonymous table access';exception when insufficient_privilege then null;end;
end $$;
reset role;
select 'PASS: private messaging auth, membership, roles, club isolation, broadcasts, unread, idempotency, blocks and reports' as result;
