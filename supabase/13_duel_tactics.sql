-- SSS CARD BATTLE - more choices at the duel table: energy, card skills, traits and swapping. Run after 11_mailbox.sql.
-- Every move has an answer: defend beats attack, skill beats defend, dodge beats skill, attack beats dodge.
-- The numbers were tuned by solving the game for perfect play, so repeating any one move loses.
begin;

alter table public.card_stats
  add column skill text not null default 'burst' check (skill in ('burst', 'drain', 'swift', 'heal', 'foresee')),
  add column trait text not null default 'guard' check (trait in ('crit', 'guard', 'evade', 'drain', 'ambush', 'lead'));
update public.card_stats s set skill = v.skill, trait = v.trait from (values
  ('sunny_web','burst','drain'),('nephis_crown','drain','crit'),('cassie_priestess','heal','lead'),('shadow_bond','burst','drain'),
  ('sunny_assassin','burst','drain'),('sunny_storm','burst','ambush'),('nephis_web','drain','guard'),('nephis_ruin','burst','crit'),
  ('nephis_seraph','drain','guard'),('cassie_foresight','foresee','lead'),('sunny_lord','burst','ambush'),('cassie_fate','burst','evade'),
  ('cassie_dawn','drain','lead'),('forgotten_trio','swift','guard'),('phantom_escape','foresee','evade'),('cassie_web','heal','guard'),
  ('cohort_support','swift','guard'),('sunny_escape','foresee','evade'),('madoka_homura_bond','drain','lead'),('madoka_goddess','drain','lead'),
  ('homura_devil','burst','drain'),('homura_ribbon','burst','ambush'),('mami_finale','burst','crit'),('sayaka_octavia','drain','drain'),
  ('kyoko_rosso','burst','crit'),('madoka_magical','swift','guard'),('homura_moemura','foresee','evade'),('kyubey_incubator','foresee','guard')
) v(id, skill, trait) where s.template_id = v.id;

-- en: energy per player, 0 to 3. tired: defended last round, so a second defend in a row is weak.
alter table public.duels add column en int[] not null default '{1,1}', add column tired boolean[] not null default '{f,f}';
update public.duels set phase = 'wait', teams = '[[],[]]', ready = '{f,f}', act = array[null, null]::text[], last = null, result = null,
  deadline = null, cur = '{0,0}', round = 0, version = version + 1;

create function app.duel_cost(skill text) returns int language sql immutable set search_path = '' as $$
  select case when skill = 'swift' then 1 else 2 end
$$;

-- A card enters play. "lead" cards bring one energy the first time.
create function app.duel_enter(d public.duels, i int) returns public.duels language plpgsql security definer set search_path = '' as $$
declare path text[] := array[(i - 1)::text, d.cur[i]::text];
begin
  if d.teams #>> (path || 'trait'::text) = 'lead' and d.teams #>> (path || 'new'::text) = 'true' then d.en[i] := least(3, d.en[i] + 1); end if;
  d.teams := jsonb_set(d.teams, path || 'new'::text, 'false');
  return d;
end $$;

-- attack  120% ATK, +1 energy
-- defend  takes 20% of an attack and strikes back for 80% ATK; does not stop skills; weak (70%, no strike) twice in a row
-- dodge   avoids any striking skill, strikes back for 80% ATK and gains energy; avoids an attack only 10-45% of the time
-- skill   costs energy. burst 210%; drain 145% and heals 60% of it; swift 150% for one energy;
--         heal 32% of max HP and takes half damage; foresee avoids everything and strikes back for 130%
-- swapN   brings in card N, which takes half damage this round
create or replace function app.duel_resolve(d public.duels) returns public.duels language plpgsql security definer set search_path = '' as $$
declare
  i int; j int; k int; c jsonb[]; m text[] := d.act; dmg numeric[] := '{0,0}'; heal numeric[] := '{0,0}'; gain int[] := '{0,0}'; dodged boolean[] := '{f,f}'; ko boolean[] := '{f,f}';
  note text[] := array['', '']; v numeric; atk numeric[]; late numeric := 1 + greatest(0, d.round - 20) * 0.1; -- long duels hit harder every round, so they always end
  was boolean[] := d.tired; left_hp int; played jsonb; path text[];
begin
  for i in 1..2 loop
    if m[i] like 'swap_' then d.cur[i] := right(m[i], 1)::int; m[i] := 'swap'; d := app.duel_enter(d, i); end if;
  end loop;
  c := array[d.teams->0->d.cur[1], d.teams->1->d.cur[2]];
  atk := array[(c[1]->>'atk')::numeric * late, (c[2]->>'atk')::numeric * late];
  for i in 1..2 loop
    if m[i] = 'skill' then
      gain[i] := gain[i] - app.duel_cost(c[i]->>'skill');
      m[i] := c[i]->>'skill';
    end if;
  end loop;
  for i in 1..2 loop
    j := 3 - i;
    if m[i] = 'heal' then heal[i] := heal[i] + (c[i]->>'maxHp')::numeric * 0.32; end if;
    continue when m[i] not in ('attack', 'burst', 'drain', 'swift');
    v := atk[i] * case m[i] when 'attack' then 1.2 when 'burst' then 2.1 when 'drain' then 1.45 else 1.5 end * (0.9 + app.rnd()::numeric * 0.2);
    if m[i] = 'attack' then
      gain[i] := gain[i] + 1;
      if c[i]->>'trait' = 'crit' and app.rnd() < 0.2 then v := v * 1.5; note[i] := 'crit'; end if;
    end if;
    if c[i]->>'trait' = 'ambush' and (c[i]->>'fresh')::boolean then v := v * 1.3; note[i] := 'ambush'; end if;
    if c[j]->>'trait' = 'guard' then v := v * 0.9; end if;
    if m[j] = 'foresee' then
      v := 0; dodged[j] := true; note[j] := 'foresee'; dmg[i] := dmg[i] + atk[j] * 1.3;
    elsif m[j] = 'swap' then v := v * 0.5;
    elsif m[j] = 'defend' and m[i] = 'attack' then
      if was[j] then v := v * 0.7; note[j] := 'tired';
      else v := v * 0.2; note[j] := 'counter'; dmg[i] := dmg[i] + atk[j] * 0.8; end if;
    elsif m[j] = 'dodge' and m[i] <> 'attack' then
      v := 0; dodged[j] := true; note[j] := 'riposte'; gain[j] := gain[j] + 1; dmg[i] := dmg[i] + atk[j] * 0.8;
    elsif m[j] = 'dodge' then
      dodged[j] := app.rnd() * 100 < least(45, greatest(10, 30 + ((c[j]->>'spd')::int - (c[i]->>'spd')::int) * 1.5));
      if dodged[j] then v := 0; gain[j] := gain[j] + 1; end if;
    elsif m[j] = 'heal' then v := v * 0.5;
    end if;
    if v > 0 and m[i] = 'attack' and c[j]->>'trait' = 'evade' and app.rnd() < 0.12 then v := 0; dodged[j] := true; note[j] := 'evade'; end if;
    dmg[j] := dmg[j] + v;
    heal[i] := heal[i] + case when m[i] = 'drain' then v * 0.6 when m[i] = 'attack' and c[i]->>'trait' = 'drain' then v * 0.12 else 0 end;
  end loop;
  played := jsonb_build_array(d.cur[1], d.cur[2]);
  for i in 1..2 loop
    path := array[(i - 1)::text, d.cur[i]::text];
    left_hp := least((c[i]->>'maxHp')::int, greatest(0, (c[i]->>'hp')::int - round(dmg[i])::int + round(heal[i])::int));
    d.teams := jsonb_set(d.teams, path || 'hp'::text, to_jsonb(left_hp));
    if m[i] <> 'swap' then d.teams := jsonb_set(d.teams, path || 'fresh'::text, 'false'); end if;
    d.en[i] := least(3, greatest(0, d.en[i] + gain[i]));
    d.tired[i] := m[i] = 'defend' and not was[i];
    if left_hp = 0 then
      ko[i] := true; d.tired[i] := false;
      select min(x.n) - 1 into k from jsonb_array_elements(d.teams->(i - 1)) with ordinality x(card, n) where (x.card->>'hp')::int > 0;
      d.cur[i] := coalesce(k, 4);
      if k is not null then d := app.duel_enter(d, i); end if;
    end if;
  end loop;
  d.last := jsonb_build_object('round', d.round, 'act', m, 'dmg', array[round(dmg[1])::int, round(dmg[2])::int], 'heal', array[round(heal[1])::int, round(heal[2])::int],
    'dodged', dodged, 'ko', ko, 'note', note, 'played', played, 'cards', jsonb_build_array(c[1]->>'cardId', c[2]->>'cardId'));
  d.act := array[null, null]::text[];
  d.changed_at := now();
  if d.cur[1] > 3 and d.cur[2] > 3 then return app.duel_end(d, 0, 'ko'); end if;
  if d.cur[1] > 3 then return app.duel_end(d, 2, 'ko'); end if;
  if d.cur[2] > 3 then return app.duel_end(d, 1, 'ko'); end if;
  if d.round >= 40 then -- the one with more health left wins
    v := (select sum((x->>'hp')::int) from jsonb_array_elements(d.teams->0) x) - (select sum((x->>'hp')::int) from jsonb_array_elements(d.teams->1) x);
    return app.duel_end(d, case when v > 0 then 1 when v < 0 then 2 else 0 end, 'limit');
  end if;
  d.round := d.round + 1;
  d.deadline := now() + interval '20 seconds';
  return d;
end $$;

create or replace function app.duel_save(d public.duels) returns void language sql security definer set search_path = '' as $$
  update public.duels set phase = d.phase, p = d.p, rid = d.rid, seen = d.seen, ready = d.ready, teams = d.teams, cur = d.cur, act = d.act,
    en = d.en, tired = d.tired, miss = d.miss, round = d.round, deadline = d.deadline, last = d.last, result = d.result, changed_at = d.changed_at,
    version = version + case when (phase, p, rid, ready, round, act, teams, result) is distinct from (d.phase, d.p, d.rid, d.ready, d.round, d.act, d.teams, d.result) then 1 else 0 end
  where room = d.room
$$;

create or replace function app.duel_view(r int, uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('ok', true, 'room', d.room, 'phase', d.phase, 'version', d.version, 'round', d.round, 'serverNow', app.ms(now()),
    'deadline', app.ms(d.deadline), 'last', d.last, 'result', d.result, 'you', coalesce(array_position(d.p, uid), 0),
    'seats', (select jsonb_agg(case when d.p[i] is null and d.phase = 'wait' then null else jsonb_build_object(
        'name', app.duel_name(d.p[i]), 'rid', d.rid[i], 'ready', d.ready[i], 'chosen', d.act[i] is not null,
        'mine', case when d.p[i] = uid then d.act[i] end, 'cur', d.cur[i], 'en', d.en[i], 'tired', d.tired[i],
        'team', case when d.phase <> 'wait' or d.p[i] = uid then d.teams->(i - 1) else '[]' end) end order by i) from generate_series(1, 2) i))
  from public.duels d where d.room = r
$$;

-- Differences between grades are pressed together here (power 0.35), so a rare team is favoured but can lose
create or replace function public.duel_ready(p_room int, p_cards text[]) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); d public.duels := app.duel_open(p_room); i int := array_position(d.p, uid); team jsonb;
begin
  if i is null then return app.fail('ต้องนั่งที่โต๊ะก่อน'); end if;
  if d.phase = 'fight' then return app.fail('กำลังประชันอยู่'); end if;
  if coalesce(cardinality(p_cards), 0) <> 4 or (select count(distinct x) from unnest(p_cards) x) <> 4 then return app.fail('เลือกการ์ดที่ไม่ซ้ำกัน 4 ใบ'); end if;
  select jsonb_agg(jsonb_build_object('cardId', c.template_id, 'rarity', t.rarity, 'level', c.level, 'fuse', c.fuse, 'evo', c.evo, 'shiny', c.shiny,
      'hp', round(460 * power(s.hp * m.k / 460, 0.35)), 'maxHp', round(460 * power(s.hp * m.k / 460, 0.35)), 'atk', round(120 * power(s.atk * m.k / 120, 0.35)),
      'spd', round(s.spd + (c.level - 1) * 0.5 + c.fuse * 1.5 + case when c.evo then 4 else 0 end),
      'skill', s.skill, 'trait', s.trait, 'new', true, 'fresh', true) order by x.ord) into team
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
    d.phase := 'fight'; d.round := 1; d.cur := '{0,0}'; d.act := array[null, null]::text[]; d.en := '{1,1}'; d.tired := '{f,f}'; d.miss := '{0,0}'; d.last := null;
    d := app.duel_enter(d, 1); d := app.duel_enter(d, 2);
    d.deadline := now() + interval '30 seconds';
  end if;
  perform app.duel_save(d);
  return app.duel_view(p_room, uid);
end $$;

create or replace function public.duel_act(p_room int, p_round int, p_act text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); d public.duels := app.duel_open(p_room); i int := array_position(d.p, uid); refusal text; mine jsonb;
begin
  if i is null then return app.fail('ต้องนั่งที่โต๊ะก่อน'); end if;
  mine := d.teams->(i - 1);
  refusal := case when d.phase <> 'fight' then 'การประชันจบแล้ว' when p_round is distinct from d.round then 'ตานี้จบไปแล้ว'
    when d.act[i] is not null then 'เลือกท่าไปแล้ว'
    when p_act is null or p_act !~ '^(attack|defend|dodge|skill|swap[0-3])$' then 'คำขอไม่ถูกต้อง'
    when p_act = 'skill' and d.en[i] < app.duel_cost(mine->d.cur[i]->>'skill') then 'พลังงานไม่พอใช้สกิล'
    when p_act like 'swap_' and (right(p_act, 1)::int = d.cur[i] or (mine->right(p_act, 1)::int->>'hp')::int <= 0) then 'สลับไปใบนี้ไม่ได้' end;
  if refusal is null then
    d.act[i] := p_act; d.miss[i] := 0; d.seen[i] := now();
    if d.act[1] is not null and d.act[2] is not null then d := app.duel_resolve(d); end if;
  end if;
  perform app.duel_save(d);
  if refusal is not null then return app.fail(refusal) || jsonb_build_object('view', app.duel_view(p_room, uid)); end if;
  return app.duel_view(p_room, uid);
end $$;

alter table public.duels drop column charge;
revoke all on function app.duel_cost(text), app.duel_enter(public.duels, int) from public, anon, authenticated;

commit;
select skill, count(*) as cards from public.card_stats group by skill order by skill;