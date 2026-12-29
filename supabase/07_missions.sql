-- SSS CARD BATTLE - daily missions for opening cards, and 3,000 starting coins. Run after 05_duel.sql.
-- Progress is counted from the server's own record of pulls, so a browser cannot report it.
-- (open_pack keeps a player's last 50 pulls, so goals must stay at 50 or below.)
begin;

alter table public.players alter column coins set default 3000; -- was 1500; existing players keep what they have

create table public.missions (goal int primary key check (goal between 1 and 50), reward int not null check (reward > 0));
insert into public.missions values (3, 300), (8, 500), (15, 1500);

create table public.mission_claims (
  user_id uuid not null references public.players on delete cascade,
  day date not null, goal int not null references public.missions,
  primary key (user_id, day, goal) -- one payment per mission per day, whatever the browser sends
);
alter table public.missions enable row level security;
alter table public.mission_claims enable row level security;
revoke all on public.missions, public.mission_claims from public, anon, authenticated;

-- A mission day starts at midnight in Thailand
create function app.mission_day() returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Bangkok')::date
$$;
create function app.mission_start(d date) returns timestamptz language sql stable set search_path = '' as $$
  select d::timestamp at time zone 'Asia/Bangkok'
$$;
create function app.opened_today(uid uuid) returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.pulls where user_id = uid and at >= app.mission_start(app.mission_day())
$$;

-- Every answer that carries the player's state now carries the missions too
alter function app.state(uuid) rename to base_state;
create function app.state(uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select app.base_state(uid) || jsonb_build_object('missions', jsonb_build_object(
    'opened', app.opened_today(uid),
    'resetAt', app.ms(app.mission_start(app.mission_day() + 1)),
    'list', (select jsonb_agg(jsonb_build_object('goal', m.goal, 'reward', m.reward, 'claimed', exists (
        select 1 from public.mission_claims c where c.user_id = uid and c.day = app.mission_day() and c.goal = m.goal)) order by m.goal)
      from public.missions m)))
$$;

create function public.claim_mission(p_goal int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.players := app.me(); m public.missions;
begin
  if me.user_id is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if not app.allow(me.user_id, 'mission', 30, 60) then return app.fail('ทำรายการเร็วเกินไป รอสักครู่'); end if;
  select * into m from public.missions where goal = p_goal;
  if m.goal is null then return app.fail('ไม่พบภารกิจนี้'); end if;
  if app.opened_today(me.user_id) < m.goal then return app.fail('ภารกิจยังไม่สำเร็จ'); end if;
  insert into public.mission_claims (user_id, day, goal) values (me.user_id, app.mission_day(), m.goal) on conflict do nothing;
  if not found then return app.fail('รับรางวัลนี้ไปแล้ววันนี้'); end if;
  delete from public.mission_claims where user_id = me.user_id and day < app.mission_day();
  update public.players set coins = coins + m.reward where user_id = me.user_id;
  return jsonb_build_object('ok', true, 'coins', m.reward, 'state', app.state(me.user_id));
end $$;

revoke all on function app.mission_day(), app.mission_start(date), app.opened_today(uuid), app.state(uuid), public.claim_mission(int) from public, anon, authenticated;
grant execute on function public.claim_mission(int) to authenticated;

commit;
select goal, reward from public.missions order by goal;