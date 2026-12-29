-- SSS CARD BATTLE - mailbox with coin gifts, and easier ways to find friends. Run after 09_player_market.sql.
-- To send a gift later, run in the SQL editor:  select app.send_mail('หัวข้อ', 'ข้อความ', 1000);
-- It reaches the players who already have an account at that moment. New accounts do not get old gifts,
-- so opening spare accounts to collect them is pointless.
begin;

create table public.mails (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 1 and 60),
  body text not null default '' check (char_length(body) <= 300),
  coins int not null default 0 check (coins between 0 and 100000),
  sent_at timestamptz not null default now()
);
create table public.mail_claims (
  user_id uuid not null references public.players on delete cascade,
  mail_id bigint not null references public.mails on delete cascade,
  claimed_at timestamptz not null default now(),
  primary key (user_id, mail_id) -- one payment per mail, whatever the browser sends
);
alter table public.mails enable row level security;
alter table public.mail_claims enable row level security;
revoke all on public.mails, public.mail_claims from public, anon, authenticated;

create function app.send_mail(p_title text, p_body text, p_coins int) returns bigint language sql security definer set search_path = '' as $$
  insert into public.mails (title, body, coins) values (p_title, p_body, p_coins) returning id
$$;

create or replace function app.state(uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select app.base_state(uid) || jsonb_build_object(
    'missions', jsonb_build_object(
      'opened', app.opened_today(uid),
      'resetAt', app.ms(app.mission_start(app.mission_day() + 1)),
      'list', (select jsonb_agg(jsonb_build_object('goal', m.goal, 'reward', m.reward, 'claimed', exists (
          select 1 from public.mission_claims c where c.user_id = uid and c.day = app.mission_day() and c.goal = m.goal)) order by m.goal)
        from public.missions m)),
    'mails', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'body', m.body, 'coins', m.coins, 'at', app.ms(m.sent_at),
        'claimed', exists (select 1 from public.mail_claims c where c.user_id = uid and c.mail_id = m.id)) order by m.id desc)
      from (select q.* from public.mails q join public.players p on p.user_id = uid and p.created_at <= q.sent_at order by q.id desc limit 20) m), '[]'))
$$;

create function public.claim_mail(p_id bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.players := app.me(); m public.mails;
begin
  if me.user_id is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if not app.allow(me.user_id, 'mail', 30, 60) then return app.fail('ทำรายการเร็วเกินไป รอสักครู่'); end if;
  select * into m from public.mails where id = p_id and sent_at >= me.created_at;
  if m.id is null or m.coins = 0 then return app.fail('ไม่พบของขวัญนี้'); end if;
  insert into public.mail_claims (user_id, mail_id) values (me.user_id, m.id) on conflict do nothing;
  if not found then return app.fail('รับของขวัญนี้ไปแล้ว'); end if;
  update public.players set coins = coins + m.coins where user_id = me.user_id;
  return jsonb_build_object('ok', true, 'coins', m.coins, 'state', app.state(me.user_id));
end $$;

-- ---------- Finding friends ----------
create or replace function public.friends_list() returns jsonb language plpgsql security definer set search_path = '' as $$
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
      'outgoing', coalesce(jsonb_agg(username order by changed_at desc) filter (where status = 'pending' and requester = uid), '[]'),
      -- People to add: whoever played most recently and has no friendship or request with me. Names only, never their status.
      'suggested', coalesce((select jsonb_agg(x.username) from (
        select p.username from public.players p left join public.presence s on s.user_id = p.user_id
        where p.user_id <> uid and not exists (select 1 from public.friendships f where f.a = least(uid, p.user_id) and f.b = greatest(uid, p.user_id))
        order by s.seen_at desc nulls last, p.created_at desc limit 12) x), '[]'))
    from mine);
end $$;

-- Finds the letters anywhere in a name, names that start with them first
create or replace function public.search_players(p_query text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); q text := lower(btrim(coalesce(p_query, '')));
begin
  if uid is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if char_length(q) not between 1 and 16 then return app.fail('พิมพ์ชื่อผู้เล่นก่อน'); end if;
  if not app.allow(uid, 'search', 30, 60) then return app.fail('ค้นหาบ่อยเกินไป รอสักครู่'); end if;
  return jsonb_build_object('ok', true, 'players', coalesce((
    select jsonb_agg(jsonb_build_object('username', x.username, 'relation', app.relation(uid, x.user_id)) order by x.first desc, char_length(x.username), lower(x.username))
    from (select *, starts_with(lower(username), q) as first from public.players where user_id <> uid and position(q in lower(username)) > 0
      order by first desc, char_length(username), lower(username) limit 10) x), '[]'));
end $$;

revoke all on function app.send_mail(text, text, int), app.state(uuid), public.claim_mail(bigint), public.friends_list(), public.search_players(text) from public, anon, authenticated;
grant execute on function public.claim_mail(bigint), public.friends_list(), public.search_players(text) to authenticated;

select app.send_mail('ของขวัญจาก SSS CARD BATTLE', 'ขอบคุณที่มาเล่นด้วยกัน กดรับเหรียญไปเปิดซองได้เลย', 5000);

commit;
select id, title, coins, (select count(*) from public.players where created_at <= sent_at) as players from public.mails;