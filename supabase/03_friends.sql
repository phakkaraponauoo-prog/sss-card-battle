-- SSS CARD BATTLE - friends, online status, notices and White Room invites. Run after 01_schema.sql.
-- Players are addressed by username only; account ids never leave the database.
-- Online status is shown to accepted friends and nobody else.
begin;

-- One row per pair of players (low id first), so a duplicate or crossed request cannot exist
create table public.friendships (
  a uuid not null references public.players on delete cascade,
  b uuid not null references public.players on delete cascade,
  requester uuid not null,
  status text not null check (status in ('pending', 'accepted', 'declined')),
  changed_at timestamptz not null default now(),
  primary key (a, b),
  check (a < b and requester in (a, b))
);
create index friendships_b on public.friendships (b);

create table public.notices (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.players on delete cascade,
  from_id uuid not null references public.players on delete cascade,
  kind text not null check (kind in ('request', 'accepted', 'declined', 'invite')),
  room int,
  at timestamptz not null default now(),
  unique (user_id, from_id, kind)
);

create table public.presence (
  user_id uuid primary key references public.players on delete cascade,
  seen_at timestamptz not null default now(),
  activity text not null default 'game' check (activity in ('game', 'room')),
  away boolean not null default false,
  online boolean not null default true
);

alter table public.friendships enable row level security;
alter table public.notices enable row level security;
alter table public.presence enable row level security;
revoke all on public.friendships, public.notices, public.presence from public, anon, authenticated;

-- ---------- Helpers ----------
create function app.player_named(name text) returns public.players language sql stable security definer set search_path = '' as $$
  select * from public.players where lower(username) = lower(btrim(name))
$$;

create function app.notify(target uuid, sender uuid, what text, room_no int default null) returns void language sql security definer set search_path = '' as $$
  insert into public.notices (user_id, from_id, kind, room) values (target, sender, what, room_no)
  on conflict (user_id, from_id, kind) do update set at = now(), room = excluded.room
$$;

-- none, friend, incoming (they asked me), outgoing (I asked them)
create function app.relation(me uuid, other uuid) returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select case when status = 'accepted' then 'friend' when status = 'declined' then 'none' when requester = me then 'outgoing' else 'incoming' end
    from public.friendships where a = least(me, other) and b = greatest(me, other)), 'none')
$$;

-- Heartbeats arrive about every 20 seconds, or once a minute from a background tab.
-- A browser that crashes or loses its connection therefore turns offline after 90 seconds of silence.
create function app.status_of(uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select case
    when p.user_id is null then jsonb_build_object('status', 'offline', 'lastSeen', null)
    when not p.online or p.seen_at < now() - interval '90 seconds' then jsonb_build_object('status', 'offline', 'lastSeen', app.ms(p.seen_at))
    else jsonb_build_object('status', case when p.away then 'away' else 'online' end, 'activity', p.activity) end
  from (select 1) x left join public.presence p on p.user_id = uid
$$;

-- ---------- Functions the game may call ----------
create function public.heartbeat(p_activity text, p_away boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); news jsonb;
begin
  if not exists (select 1 from public.players where user_id = uid) then return app.fail('กรุณาล็อกอินก่อน'); end if;
  insert into public.presence as p (user_id, activity, away) values (uid, case when p_activity = 'room' then 'room' else 'game' end, coalesce(p_away, false))
    on conflict (user_id) do update set seen_at = now(), activity = excluded.activity, away = excluded.away, online = true;
  -- Each notice is handed over once. Ones that arrived while the player was away wait here.
  with taken as (delete from public.notices where user_id = uid returning *)
  select jsonb_agg(jsonb_build_object('kind', t.kind, 'from', q.username, 'room', t.room, 'at', app.ms(t.at)) order by t.at) into news
    from taken t join public.players q on q.user_id = t.from_id
    where (t.kind <> 'invite' or t.at > now() - interval '5 minutes')
      and (t.kind <> 'request' or app.relation(uid, t.from_id) = 'incoming');
  return jsonb_build_object('ok', true, 'serverNow', app.ms(now()), 'notices', coalesce(news, '[]'),
    'requests', (select count(*) from public.friendships where status = 'pending' and requester <> uid and uid in (a, b)));
end $$;

-- Best effort when a page closes; the 90 second rule covers every other case
create function public.go_offline() returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  update public.presence set online = false, seen_at = now() where user_id = auth.uid();
  return jsonb_build_object('ok', true);
end $$;

create function public.friends_list() returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  return (
    with mine as (
      select p.username, f.status, f.requester, f.changed_at, app.status_of(p.user_id) as s
      from public.friendships f join public.players p on p.user_id = case when f.a = uid then f.b else f.a end
      where uid in (f.a, f.b) and f.status <> 'declined')
    select jsonb_build_object('ok', true, 'serverNow', app.ms(now()),
      'friends', coalesce(jsonb_agg(jsonb_build_object('username', username) || s
        order by (s->>'status' = 'offline'), (s->>'status' = 'away'), (s->>'lastSeen')::bigint desc nulls last, lower(username)) filter (where status = 'accepted'), '[]'),
      'incoming', coalesce(jsonb_agg(username order by changed_at desc) filter (where status = 'pending' and requester <> uid), '[]'),
      'outgoing', coalesce(jsonb_agg(username order by changed_at desc) filter (where status = 'pending' and requester = uid), '[]'))
    from mine);
end $$;

create function public.search_players(p_query text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); q text := lower(btrim(coalesce(p_query, '')));
begin
  if uid is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if char_length(q) not between 2 and 16 then return app.fail('พิมพ์ชื่ออย่างน้อย 2 ตัว'); end if;
  if not app.allow(uid, 'search', 30, 60) then return app.fail('ค้นหาบ่อยเกินไป รอสักครู่'); end if;
  return jsonb_build_object('ok', true, 'players', coalesce((
    select jsonb_agg(jsonb_build_object('username', x.username, 'relation', app.relation(uid, x.user_id)) order by char_length(x.username), lower(x.username))
    from (select * from public.players where user_id <> uid and starts_with(lower(username), q) order by char_length(username), lower(username) limit 10) x), '[]'));
end $$;

create function public.friend_request(p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t public.players := app.player_named(p_name); f public.friendships;
begin
  if not exists (select 1 from public.players where user_id = uid) then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if not app.allow(uid, 'friend_request', 15, 60) then return app.fail('ส่งคำขอบ่อยเกินไป รอสักครู่'); end if;
  if t.user_id is null then return app.fail('ไม่พบผู้เล่นชื่อนี้'); end if;
  if t.user_id = uid then return app.fail('เพิ่มตัวเองเป็นเพื่อนไม่ได้'); end if;
  if (select count(*) from public.friendships where requester = uid and status = 'pending') >= 50 then return app.fail('มีคำขอที่รอตอบมากเกินไป'); end if;
  if (select count(*) from public.friendships where uid in (a, b) and status = 'accepted') >= 200 then return app.fail('รายชื่อเพื่อนเต็ม 200 คนแล้ว'); end if;
  insert into public.friendships (a, b, requester, status) values (least(uid, t.user_id), greatest(uid, t.user_id), uid, 'pending') on conflict do nothing;
  if found then perform app.notify(t.user_id, uid, 'request'); return jsonb_build_object('ok', true, 'relation', 'outgoing'); end if;
  select * into f from public.friendships where a = least(uid, t.user_id) and b = greatest(uid, t.user_id) for update;
  if f.status = 'accepted' then return app.fail('เป็นเพื่อนกันอยู่แล้ว'); end if;
  if f.status = 'pending' and f.requester = uid then return app.fail('ส่งคำขอไปแล้ว รออีกฝ่ายตอบ'); end if;
  if f.status = 'pending' then return public.friend_respond(t.username, true); end if; -- both asked: that is a yes
  if f.requester = uid and f.changed_at > now() - interval '24 hours' then return app.fail('ผู้เล่นนี้ยังไม่รับคำขอ ลองใหม่ภายหลัง'); end if;
  update public.friendships set status = 'pending', requester = uid, changed_at = now() where a = f.a and b = f.b;
  perform app.notify(t.user_id, uid, 'request');
  return jsonb_build_object('ok', true, 'relation', 'outgoing');
end $$;

create function public.friend_respond(p_name text, p_accept boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t public.players := app.player_named(p_name); yes boolean := coalesce(p_accept, false);
begin
  if uid is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if yes and (select count(*) from public.friendships where uid in (a, b) and status = 'accepted') >= 200 then return app.fail('รายชื่อเพื่อนเต็ม 200 คนแล้ว'); end if;
  update public.friendships set status = case when yes then 'accepted' else 'declined' end, changed_at = now()
    where a = least(uid, t.user_id) and b = greatest(uid, t.user_id) and status = 'pending' and requester = t.user_id;
  if not found then return app.fail('ไม่พบคำขอนี้แล้ว'); end if;
  delete from public.notices where user_id = uid and from_id = t.user_id and kind = 'request';
  perform app.notify(t.user_id, uid, case when yes then 'accepted' else 'declined' end);
  return jsonb_build_object('ok', true, 'relation', case when yes then 'friend' else 'none' end);
end $$;

-- Ends a friendship, or takes back a request I sent. The other player is not notified.
create function public.friend_remove(p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t public.players := app.player_named(p_name);
begin
  if uid is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  delete from public.friendships where a = least(uid, t.user_id) and b = greatest(uid, t.user_id)
    and (status = 'accepted' or (status = 'pending' and requester = uid));
  if not found then return app.fail('ไม่พบรายการนี้แล้ว'); end if;
  delete from public.notices where (user_id = t.user_id and from_id = uid) or (user_id = uid and from_id = t.user_id);
  return jsonb_build_object('ok', true, 'relation', 'none');
end $$;

create function public.player_profile(p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t public.players := app.player_named(p_name); rel text; best record; total int; kinds int;
begin
  if uid is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if not app.allow(uid, 'profile', 60, 60) then return app.fail('เปิดโปรไฟล์บ่อยเกินไป รอสักครู่'); end if;
  if t.user_id is null then return app.fail('ไม่พบผู้เล่นชื่อนี้'); end if;
  rel := case when t.user_id = uid then 'self' else app.relation(uid, t.user_id) end;
  select count(*), count(distinct template_id) into total, kinds from public.card_instances where owner_id = t.user_id;
  select c.template_id, c.shiny, c.level, r.id as rarity into best from public.card_instances c
    join public.card_templates ct on ct.id = c.template_id join public.rarities r on r.id = ct.rarity
    where c.owner_id = t.user_id order by r.rank desc, c.shiny desc, c.evo desc, c.level desc, c.acquired_at limit 1;
  return jsonb_build_object('ok', true, 'serverNow', app.ms(now()), 'username', t.username, 'relation', rel, 'cards', total, 'kinds', kinds,
    'featured', case when best.template_id is null then null else jsonb_build_object('cardId', best.template_id, 'rarity', best.rarity, 'shiny', best.shiny, 'level', best.level) end)
    || case when rel in ('friend', 'self') then app.status_of(t.user_id) else '{}' end;
end $$;

create function public.invite_friend(p_name text, p_room int default 1) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t public.players := app.player_named(p_name);
begin
  if uid is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if t.user_id is null or app.relation(uid, t.user_id) <> 'friend' then return app.fail('ชวนได้เฉพาะเพื่อน'); end if;
  if app.status_of(t.user_id)->>'status' = 'offline' then return app.fail('เพื่อนออฟไลน์อยู่'); end if;
  if not app.allow(uid, 'invite', 10, 60) then return app.fail('ชวนบ่อยเกินไป รอสักครู่'); end if;
  perform app.notify(t.user_id, uid, 'invite', least(5, greatest(1, coalesce(p_room, 1))));
  return jsonb_build_object('ok', true);
end $$;

revoke all on function app.player_named(text), app.notify(uuid, uuid, text, int), app.relation(uuid, uuid), app.status_of(uuid),
  public.heartbeat(text, boolean), public.go_offline(), public.friends_list(), public.search_players(text), public.friend_request(text),
  public.friend_respond(text, boolean), public.friend_remove(text), public.player_profile(text), public.invite_friend(text, int)
from public, anon, authenticated;
grant execute on function
  public.heartbeat(text, boolean), public.go_offline(), public.friends_list(), public.search_players(text), public.friend_request(text),
  public.friend_respond(text, boolean), public.friend_remove(text), public.player_profile(text), public.invite_friend(text, int)
to authenticated;

commit;
select count(*) as friend_functions from pg_proc where pronamespace = 'public'::regnamespace and proname in
  ('heartbeat','go_offline','friends_list','search_players','friend_request','friend_respond','friend_remove','player_profile','invite_friend');
