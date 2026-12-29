-- SSS CARD BATTLE - the card duel table in White Room. Run after 03_friends.sql.
-- Two seats, four cards each. Every round both players secretly choose attack, defend or dodge; the
-- database resolves the round. A player's choice is never shown until both have chosen.
-- Duels give no coins or cards, so two accounts cannot farm each other.
begin;

create table public.card_stats (
  template_id text primary key references public.card_templates, hp int not null, atk int not null, spd int not null
);
insert into public.card_stats values
  ('sunny_web',540,144,36),('nephis_crown',550,146,34),('cassie_priestess',525,138,35),('shadow_bond',560,142,35),
  ('sunny_assassin',475,128,35),('sunny_storm',485,132,34),('nephis_web',485,122,32),('nephis_ruin',470,132,33),
  ('nephis_seraph',495,126,33),('cassie_foresight',460,118,34),('sunny_lord',405,112,32),('cassie_fate',385,102,31),
  ('cassie_dawn',395,104,31),('forgotten_trio',415,110,31),('phantom_escape',345,84,32),('cassie_web',320,78,27),
  ('cohort_support',340,76,29),('sunny_escape',345,86,32),('madoka_homura_bond',580,154,37),('madoka_goddess',545,144,35),
  ('homura_devil',540,148,36),('homura_ribbon',480,130,35),('mami_finale',485,128,33),('sayaka_octavia',405,108,32),
  ('kyoko_rosso',410,114,33),('madoka_magical',335,82,30),('homura_moemura',340,84,31),('kyubey_incubator',325,78,32);

-- One table per White Room. Arrays hold seat 1 and seat 2.
create table public.duels (
  room int primary key check (room between 1 and 5),
  phase text not null default 'wait' check (phase in ('wait', 'fight', 'done')),
  p uuid[] not null default array[null, null]::uuid[],
  rid text[] not null default array[null, null]::text[],
  seen timestamptz[] not null default array[now(), now()],
  ready boolean[] not null default '{f,f}',
  teams jsonb not null default '[[],[]]',
  cur int[] not null default '{0,0}',
  act text[] not null default array[null, null]::text[],
  charge boolean[] not null default '{f,f}',
  miss int[] not null default '{0,0}',
  round int not null default 0,
  deadline timestamptz,
  last jsonb,
  result jsonb,
  version bigint not null default 0,
  changed_at timestamptz not null default now()
);
insert into public.duels (room) select generate_series(1, 5);
alter table public.card_stats enable row level security;
alter table public.duels enable row level security;
revoke all on public.card_stats, public.duels from public, anon, authenticated;

-- ---------- Rules ----------
create function app.duel_name(uid uuid) returns text language sql stable security definer set search_path = '' as $$
  select username from public.players where user_id = uid
$$;

-- winner: 1 or 2, or 0 for a draw
create function app.duel_end(d public.duels, winner int, why text) returns public.duels language plpgsql security definer set search_path = '' as $$
begin
  d.phase := 'done';
  d.result := jsonb_build_object('winner', winner, 'name', case when winner > 0 then app.duel_name(d.p[winner]) end, 'reason', why);
  d.ready := '{f,f}';
  d.deadline := null;
  d.changed_at := now();
  return d;
end $$;

create function app.duel_drop(d public.duels, i int) returns public.duels language plpgsql security definer set search_path = '' as $$
begin
  if d.phase = 'fight' then d := app.duel_end(d, 3 - i, 'left'); end if;
  d.p[i] := null; d.rid[i] := null; d.ready[i] := false;
  if d.phase = 'wait' then d.teams := jsonb_set(d.teams, array[(i - 1)::text], '[]'); end if;
  return d;
end $$;

-- Attack: 130% of ATK. Defend: takes only 30% and strengthens the next attack. Dodge: avoids an attack completely
-- (30-75%, from the SPD difference) and strengthens the next attack, but a failed dodge takes 115%.
create function app.duel_resolve(d public.duels) returns public.duels language plpgsql security definer set search_path = '' as $$
declare i int; j int; c jsonb[]; dmg int[] := '{0,0}'; dodged boolean[] := '{f,f}'; ko boolean[] := '{f,f}'; v numeric; left_hp int; was boolean[] := d.charge;
begin
  c := array[d.teams->0->d.cur[1], d.teams->1->d.cur[2]];
  for i in 1..2 loop
    j := 3 - i;
    if d.act[i] = 'attack' then
      v := (c[i]->>'atk')::numeric * 1.3 * (0.9 + app.rnd()::numeric * 0.2) * case when was[i] then 1.35 else 1 end
        * (1 + greatest(0, d.round - 15) * 0.1); -- long duels hit harder every round, so they always end
      d.charge[i] := false;
      if d.act[j] = 'defend' then v := v * 0.3;
      elsif d.act[j] = 'dodge' then
        dodged[j] := app.rnd() * 100 < least(75, greatest(30, 50 + ((c[j]->>'spd')::int - (c[i]->>'spd')::int) * 1.5));
        v := case when dodged[j] then 0 else v * 1.15 end;
      end if;
      dmg[j] := round(v);
    end if;
  end loop;
  for i in 1..2 loop
    if d.act[i] = 'defend' or dodged[i] then d.charge[i] := true; end if;
    left_hp := greatest(0, (c[i]->>'hp')::int - dmg[i]);
    d.teams := jsonb_set(d.teams, array[(i - 1)::text, d.cur[i]::text, 'hp'], to_jsonb(left_hp));
    if left_hp = 0 then ko[i] := true; d.cur[i] := d.cur[i] + 1; d.charge[i] := false; end if;
  end loop;
  d.last := jsonb_build_object('round', d.round, 'act', d.act, 'dmg', dmg, 'dodged', dodged, 'ko', ko, 'charged', was,
    'cards', jsonb_build_array(c[1]->>'cardId', c[2]->>'cardId'));
  d.act := array[null, null]::text[];
  d.changed_at := now();
  if d.cur[1] > 3 and d.cur[2] > 3 then return app.duel_end(d, 0, 'ko'); end if;
  if d.cur[1] > 3 then return app.duel_end(d, 2, 'ko'); end if;
  if d.cur[2] > 3 then return app.duel_end(d, 1, 'ko'); end if;
  if d.round >= 40 then -- two players who only defend: the one with more health left wins
    v := (select sum((x->>'hp')::int) from jsonb_array_elements(d.teams->0) x) - (select sum((x->>'hp')::int) from jsonb_array_elements(d.teams->1) x);
    return app.duel_end(d, case when v > 0 then 1 when v < 0 then 2 else 0 end, 'limit');
  end if;
  d.round := d.round + 1;
  d.deadline := now() + interval '20 seconds';
  return d;
end $$;

-- Applies everything that time alone changes. Runs whenever anyone looks at the table.
create function app.duel_tick(d public.duels) returns public.duels language plpgsql security definer set search_path = '' as $$
declare i int;
begin
  for i in 1..2 loop
    if d.p[i] is not null and d.seen[i] < now() - interval '30 seconds' then d := app.duel_drop(d, i); end if;
  end loop;
  if d.phase = 'fight' and d.deadline < now() then
    for i in 1..2 loop
      if d.act[i] is null then d.act[i] := 'defend'; d.miss[i] := d.miss[i] + 1; end if;
    end loop;
    if d.miss[1] >= 3 or d.miss[2] >= 3 then
      return app.duel_end(d, case when d.miss[1] >= 3 and d.miss[2] >= 3 then 0 when d.miss[1] >= 3 then 2 else 1 end, 'idle');
    end if;
    d := app.duel_resolve(d);
  end if;
  if d.phase = 'done' and d.changed_at < now() - interval '60 seconds' then
    d.phase := 'wait'; d.teams := '[[],[]]'; d.last := null; d.result := null; d.ready := '{f,f}';
  end if;
  return d;
end $$;

create function app.duel_open(r int) returns public.duels language plpgsql security definer set search_path = '' as $$
declare d public.duels;
begin
  select * into d from public.duels where room = r for update;
  if d.room is not null then d := app.duel_tick(d); end if;
  return d;
end $$;

create function app.duel_save(d public.duels) returns void language sql security definer set search_path = '' as $$
  update public.duels set phase = d.phase, p = d.p, rid = d.rid, seen = d.seen, ready = d.ready, teams = d.teams, cur = d.cur, act = d.act,
    charge = d.charge, miss = d.miss, round = d.round, deadline = d.deadline, last = d.last, result = d.result, changed_at = d.changed_at,
    version = version + case when (phase, p, rid, ready, round, act, teams, result) is distinct from (d.phase, d.p, d.rid, d.ready, d.round, d.act, d.teams, d.result) then 1 else 0 end
  where room = d.room
$$;

-- What one player may see: never the other player's choice, nor their cards before the duel starts
create function app.duel_view(r int, uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('ok', true, 'room', d.room, 'phase', d.phase, 'version', d.version, 'round', d.round, 'serverNow', app.ms(now()),
    'deadline', app.ms(d.deadline), 'last', d.last, 'result', d.result, 'you', coalesce(array_position(d.p, uid), 0),
    'seats', (select jsonb_agg(case when d.p[i] is null and d.phase = 'wait' then null else jsonb_build_object(
        'name', app.duel_name(d.p[i]), 'rid', d.rid[i], 'ready', d.ready[i], 'chosen', d.act[i] is not null,
        'mine', case when d.p[i] = uid then d.act[i] end, 'cur', d.cur[i], 'charge', d.charge[i],
        'team', case when d.phase <> 'wait' or d.p[i] = uid then d.teams->(i - 1) else '[]' end) end order by i) from generate_series(1, 2) i))
  from public.duels d where d.room = r
$$;

-- ---------- Functions the game may call ----------
create function public.duel_get(p_room int, p_room_id text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); d public.duels; i int;
begin
  if uid is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  d := app.duel_open(p_room);
  if d.room is null then return app.fail('ไม่พบโต๊ะนี้'); end if;
  i := array_position(d.p, uid);
  if i is not null then
    d.seen[i] := now();
    if p_room_id ~ '^[0-9a-f]{20}$' then d.rid[i] := p_room_id; end if;
  end if;
  perform app.duel_save(d);
  return app.duel_view(p_room, uid);
end $$;

create function public.duel_sit(p_room int, p_seat int, p_room_id text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); d public.duels; o record;
begin
  if app.duel_name(uid) is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if not app.allow(uid, 'duel_sit', 20, 60) then return app.fail('ทำรายการเร็วเกินไป รอสักครู่'); end if;
  if p_seat is null or p_seat not in (1, 2) or p_room_id is null or p_room_id !~ '^[0-9a-f]{20}$' then return app.fail('คำขอไม่ถูกต้อง'); end if;
  for o in select room from public.duels where uid = any (p) and room <> p_room order by room loop -- one seat per player
    d := app.duel_open(o.room);
    if array_position(d.p, uid) is not null then d := app.duel_drop(d, array_position(d.p, uid)); end if;
    perform app.duel_save(d);
  end loop;
  d := app.duel_open(p_room);
  if d.room is null then return app.fail('ไม่พบโต๊ะนี้'); end if;
  if array_position(d.p, uid) is null then
    if d.p[p_seat] is not null then return app.fail('ที่นั่งนี้มีคนแล้ว'); end if;
    if d.phase = 'done' then d.phase := 'wait'; d.teams := '[[],[]]'; d.last := null; d.result := null; end if;
    d.p[p_seat] := uid; d.rid[p_seat] := p_room_id; d.seen[p_seat] := now(); d.ready[p_seat] := false;
  end if;
  perform app.duel_save(d);
  return app.duel_view(p_room, uid);
end $$;

create function public.duel_leave(p_room int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); d public.duels := app.duel_open(p_room); i int := array_position(d.p, uid);
begin
  if uid is null or d.room is null then return app.fail('ไม่พบโต๊ะนี้'); end if;
  if i is not null then d := app.duel_drop(d, i); end if;
  perform app.duel_save(d);
  return app.duel_view(p_room, uid);
end $$;

-- Four different cards the player owns right now. Strength is copied from the server's own data.
create function public.duel_ready(p_room int, p_cards text[]) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); d public.duels := app.duel_open(p_room); i int := array_position(d.p, uid); team jsonb;
begin
  if i is null then return app.fail('ต้องนั่งที่โต๊ะก่อน'); end if;
  if d.phase = 'fight' then return app.fail('กำลังประชันอยู่'); end if;
  if coalesce(cardinality(p_cards), 0) <> 4 or (select count(distinct x) from unnest(p_cards) x) <> 4 then return app.fail('เลือกการ์ดที่ไม่ซ้ำกัน 4 ใบ'); end if;
  select jsonb_agg(jsonb_build_object('cardId', c.template_id, 'rarity', t.rarity, 'level', c.level, 'fuse', c.fuse, 'evo', c.evo, 'shiny', c.shiny,
      'hp', round(s.hp * m.k), 'maxHp', round(s.hp * m.k), 'atk', round(s.atk * m.k),
      'spd', round(s.spd + (c.level - 1) * 0.5 + c.fuse * 1.5 + case when c.evo then 4 else 0 end)) order by x.ord) into team
    from unnest(p_cards) with ordinality x(id, ord)
    join lateral (select * from public.card_instances where owner_id = uid and template_id = x.id and status = 'owned'
      order by shiny desc, evo desc, level desc, fuse desc, acquired_at limit 1) c on true
    join public.card_templates t on t.id = c.template_id join public.card_stats s on s.template_id = c.template_id
    cross join lateral (select (1 + (c.level - 1) * 0.11) * (1 + c.fuse * 0.16) * case when c.evo then 1.35 else 1 end * case when c.shiny then 1.25 else 1 end as k) m;
  if coalesce(jsonb_array_length(team), 0) <> 4 then return app.fail('มีการ์ดที่ไม่ได้อยู่ในคลังของคุณ'); end if;
  if d.phase = 'done' then d.phase := 'wait'; d.teams := '[[],[]]'; d.last := null; d.result := null; end if;
  d.teams := jsonb_set(d.teams, array[(i - 1)::text], team);
  d.ready[i] := true; d.seen[i] := now(); d.changed_at := now();
  if d.p[1] is not null and d.p[2] is not null and d.ready[1] and d.ready[2] then
    d.phase := 'fight'; d.round := 1; d.cur := '{0,0}'; d.act := array[null, null]::text[]; d.charge := '{f,f}'; d.miss := '{0,0}';
    d.deadline := now() + interval '25 seconds';
  end if;
  perform app.duel_save(d);
  return app.duel_view(p_room, uid);
end $$;

create function public.duel_act(p_room int, p_round int, p_act text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); d public.duels := app.duel_open(p_room); i int := array_position(d.p, uid); refusal text;
begin
  if i is null then return app.fail('ต้องนั่งที่โต๊ะก่อน'); end if;
  refusal := case when d.phase <> 'fight' then 'การประชันจบแล้ว' when p_round is distinct from d.round then 'ตานี้จบไปแล้ว'
    when d.act[i] is not null then 'เลือกท่าไปแล้ว' when p_act is null or p_act not in ('attack', 'defend', 'dodge') then 'คำขอไม่ถูกต้อง' end;
  if refusal is null then
    d.act[i] := p_act; d.miss[i] := 0; d.seen[i] := now();
    if d.act[1] is not null and d.act[2] is not null then d := app.duel_resolve(d); end if;
  end if;
  perform app.duel_save(d);
  if refusal is not null then return app.fail(refusal) || jsonb_build_object('view', app.duel_view(p_room, uid)); end if;
  return app.duel_view(p_room, uid);
end $$;

do $$ declare f regprocedure; begin
  for f in select oid::regprocedure from pg_proc where proname like 'duel\_%' and pronamespace in ('app'::regnamespace, 'public'::regnamespace) loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;
grant execute on function public.duel_get(int, text), public.duel_sit(int, int, text), public.duel_leave(int), public.duel_ready(int, text[]), public.duel_act(int, int, text) to authenticated;

commit;
select count(*) as tables, (select count(*) from public.card_stats) as cards from public.duels;
