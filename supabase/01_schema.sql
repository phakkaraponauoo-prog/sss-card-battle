-- SSS CARD BATTLE - server-side accounts, card inventory, economy and showcase.
-- The browser may only call the functions granted at the bottom. It cannot read or write any table.
-- Functions return {"ok": false, ...} instead of raising, so rate-limit hits and audit rows are kept.
begin;

create extension if not exists pgcrypto with schema extensions;
create schema if not exists app;
revoke all on schema app from public, anon, authenticated;

-- ---------- Official catalogue ----------
create table public.rarities (
  id text primary key, rank int not null, sell_coins int not null, sell_shards int not null
);
insert into public.rarities values
  ('Common',1,7,5),('Rare',2,17,12),('Epic',3,40,28),('Legendary',4,96,65),
  ('Mythic',5,220,150),('Astral',6,560,380),('Celestial',7,1400,950);

create table public.card_templates (
  id text primary key,
  rarity text not null references public.rarities,
  pack text not null,
  showcase_eligible boolean not null default true
);
insert into public.card_templates (id, rarity, pack) values
  ('sunny_web','Astral','shadow_slave'),('nephis_crown','Astral','shadow_slave'),
  ('cassie_priestess','Astral','shadow_slave'),('shadow_bond','Astral','shadow_slave'),
  ('sunny_assassin','Mythic','shadow_slave'),('sunny_storm','Mythic','shadow_slave'),
  ('nephis_web','Mythic','shadow_slave'),('nephis_ruin','Mythic','shadow_slave'),
  ('nephis_seraph','Mythic','shadow_slave'),('cassie_foresight','Mythic','shadow_slave'),
  ('sunny_lord','Legendary','shadow_slave'),('cassie_fate','Legendary','shadow_slave'),
  ('cassie_dawn','Legendary','shadow_slave'),('forgotten_trio','Legendary','shadow_slave'),
  ('phantom_escape','Epic','shadow_slave'),('cassie_web','Epic','shadow_slave'),
  ('cohort_support','Epic','shadow_slave'),('sunny_escape','Epic','shadow_slave'),
  ('madoka_homura_bond','Celestial','madoka'),('madoka_goddess','Astral','madoka'),
  ('homura_devil','Astral','madoka'),('homura_ribbon','Mythic','madoka'),
  ('mami_finale','Mythic','madoka'),('sayaka_octavia','Legendary','madoka'),
  ('kyoko_rosso','Legendary','madoka'),('madoka_magical','Epic','madoka'),
  ('homura_moemura','Epic','madoka'),('kyubey_incubator','Epic','madoka');

create table public.pack_odds (
  pack text not null, rarity text not null references public.rarities, weight numeric not null check (weight > 0),
  primary key (pack, rarity)
);
insert into public.pack_odds values
  ('shadow_slave','Epic',84.1),('shadow_slave','Legendary',15),('shadow_slave','Mythic',0.6),('shadow_slave','Astral',0.3),
  ('madoka','Epic',84),('madoka','Legendary',15),('madoka','Mythic',0.6),('madoka','Astral',0.3),('madoka','Celestial',0.1);

create table public.stages (
  id text primary key, ord int unique not null, reward int not null, first_bonus int not null, drop_item text
);
insert into public.stages values
  ('1-1',1,120,100,'silverBell'),('1-2',2,160,120,null),('1-3',3,220,160,null),('1-4',4,300,220,null),('1-5',5,650,550,null),
  ('2-1',6,240,200,null),('2-2',7,320,260,null),('2-3',8,420,340,null),('2-4',9,560,460,null),('2-5',10,950,800,null);

-- ---------- Players and their cards ----------
create table public.players (
  user_id uuid primary key references auth.users on delete cascade,
  username text not null,
  coins int not null default 1500 check (coins >= 0),
  shards int not null default 150 check (shards >= 0),
  last_bonus_at timestamptz,
  deck text[] not null default '{}',
  items jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create unique index players_username_key on public.players (lower(username));

-- One row per physical copy. Rarity always comes from card_templates, never from a client.
create table public.card_instances (
  id uuid primary key default gen_random_uuid(),
  template_id text not null references public.card_templates,
  owner_id uuid not null references public.players on delete cascade,
  level int not null default 1 check (level between 1 and 30),
  fuse int not null default 0 check (fuse between 0 and 5),
  evo boolean not null default false,
  shiny boolean not null default false,
  status text not null default 'owned' check (status in ('owned', 'listed')),
  acquired_from text not null,
  acquired_at timestamptz not null default now()
);
create index card_instances_owner on public.card_instances (owner_id, template_id);

-- Settings shared by all copies of one card: the player's own sell lock, and tiredness
create table public.player_cards (
  user_id uuid not null references public.players on delete cascade,
  template_id text not null references public.card_templates,
  locked boolean not null default false,
  fatigue int not null default 0 check (fatigue between 0 and 100),
  fatigue_at timestamptz not null default now(),
  primary key (user_id, template_id)
);

create table public.pulls (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.players on delete cascade,
  template_id text not null references public.card_templates,
  shiny boolean not null,
  at timestamptz not null default now()
);
create index pulls_user on public.pulls (user_id, id desc);

create table public.cleared_stages (
  user_id uuid not null references public.players on delete cascade,
  stage_id text not null references public.stages,
  at timestamptz not null default now(),
  primary key (user_id, stage_id)
);

-- At most one battle in progress per player
create table public.stage_runs (
  user_id uuid primary key references public.players on delete cascade,
  id uuid not null default gen_random_uuid(),
  stage_id text not null references public.stages,
  team text[] not null,
  started_at timestamptz not null default now()
);

create table public.auctions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.players on delete cascade,
  instance_id uuid references public.card_instances on delete set null,
  template_id text not null references public.card_templates,
  shiny boolean not null,
  price int not null check (price between 100 and 999999),
  fee int not null,
  status text not null default 'active' check (status in ('active', 'refunded')),
  listed_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
create index auctions_user on public.auctions (user_id, listed_at desc);

create table public.market_offers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.players on delete cascade,
  template_id text not null references public.card_templates,
  shiny boolean not null, seller text not null, price int not null, expires_at timestamptz not null
);
create index market_offers_user on public.market_offers (user_id);

-- ---------- Showcase and audit ----------
-- room_id is the player's id inside White Room. It is unique, so nobody can attach a showcase to someone else's hologram.
create table public.showcases (
  user_id uuid primary key references public.players on delete cascade,
  room_id text unique not null check (room_id ~ '^[0-9a-f]{20}$'),
  mode text not null check (mode in ('single', 'collection', 'featured')),
  instance_ids uuid[] not null,
  updated_at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  user_id uuid, action text not null, target text, reason text not null, at timestamptz not null default now()
);
create index audit_log_user on public.audit_log (user_id, at desc);

create table public.rate_limits (
  user_id uuid not null, action text not null, window_start timestamptz not null default now(), hits int not null default 1,
  primary key (user_id, action)
);

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- A card that is sold, listed or moves to another owner leaves every showcase in the same transaction
create function app.revoke_showcase() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.owner_id = old.owner_id and new.status = 'owned' then return null; end if;
  update public.showcases set instance_ids = array_remove(instance_ids, old.id), updated_at = now()
    where user_id = old.owner_id and old.id = any (instance_ids);
  delete from public.showcases where user_id = old.owner_id and cardinality(instance_ids) = 0;
  return null;
end $$;
create trigger card_leaves_showcase after update of owner_id, status or delete on public.card_instances
  for each row execute function app.revoke_showcase();

-- ---------- Internal helpers ----------
create function app.rnd() returns double precision language sql volatile set search_path = '' as $$
  select ('x' || encode(extensions.gen_random_bytes(6), 'hex'))::bit(48)::bigint / 281474976710656.0
$$;

create function app.ms(t timestamptz) returns bigint language sql immutable set search_path = '' as $$
  select (extract(epoch from t) * 1000)::bigint
$$;

create function app.tired(f int, at timestamptz) returns int language sql stable set search_path = '' as $$
  select greatest(0, f - floor(extract(epoch from now() - at) / 15)::int)
$$;

create function app.fail(message text) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('ok', false, 'message', message)
$$;

create function app.allow(uid uuid, act text, max_hits int, seconds int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  insert into public.rate_limits as r (user_id, action) values (uid, act)
  on conflict (user_id, action) do update set
    hits = case when r.window_start < now() - make_interval(secs => seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => seconds) then now() else r.window_start end
  returning hits into n;
  if n = max_hits + 1 then insert into public.audit_log (user_id, action, reason) values (uid, act, 'rate_limited'); end if;
  return n <= max_hits;
end $$;

create function app.give(uid uuid, tpl text, is_shiny boolean, source text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  insert into public.card_instances (template_id, owner_id, shiny, acquired_from) values (tpl, uid, is_shiny, source) returning id into new_id;
  -- Rank 5 and above start sell-locked, as in the original game
  insert into public.player_cards (user_id, template_id, locked)
    select uid, tpl, source = 'pack' and r.rank >= 5 from public.card_templates t join public.rarities r on r.id = t.rarity where t.id = tpl
    on conflict do nothing;
  return new_id;
end $$;

-- When the last copy is gone, forget its settings and take it out of the team
create function app.tidy(uid uuid, tpl text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.card_instances where owner_id = uid and template_id = tpl and status = 'owned') then return; end if;
  delete from public.player_cards where user_id = uid and template_id = tpl;
  update public.players set deck = array_remove(deck, tpl) where user_id = uid;
end $$;

create function app.settle(uid uuid) returns int language plpgsql security definer set search_path = '' as $$
declare a record; n int := 0;
begin
  for a in update public.auctions set status = 'refunded'
           where user_id = uid and status = 'active' and expires_at <= now() returning * loop
    update public.card_instances set status = 'owned' where id = a.instance_id;
    insert into public.player_cards (user_id, template_id) values (uid, a.template_id) on conflict do nothing;
    update public.players set coins = coins + a.fee where user_id = uid;
    n := n + 1;
  end loop;
  return n;
end $$;

create function app.state(uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'username', p.username, 'coins', p.coins, 'shards', p.shards, 'items', p.items, 'deck', to_jsonb(p.deck),
    'lastBonusAt', coalesce(app.ms(p.last_bonus_at), 0), 'serverNow', app.ms(now()),
    'owned', coalesce((
      select jsonb_object_agg(b.template_id, jsonb_build_object(
        'instanceId', b.id, 'copies', b.copies, 'level', b.level, 'fuse', b.fuse, 'evo', b.evo, 'shiny', b.shiny,
        'locked', coalesce(c.locked, false), 'fatigue', app.tired(coalesce(c.fatigue, 0), coalesce(c.fatigue_at, now())), 'fatigueUpdatedAt', app.ms(now())))
      from (select distinct on (template_id) *, count(*) over (partition by template_id) as copies
            from public.card_instances where owner_id = uid and status = 'owned'
            order by template_id, shiny desc, evo desc, level desc, fuse desc, acquired_at) b
      left join public.player_cards c on c.user_id = uid and c.template_id = b.template_id), '{}'),
    'clearedStages', coalesce((select jsonb_object_agg(stage_id, true) from public.cleared_stages where user_id = uid), '{}'),
    'recentPulls', coalesce((select jsonb_agg(jsonb_build_object('id', x.template_id, 'rarity', t.rarity, 'isShiny', x.shiny, 'at', app.ms(x.at)) order by x.id desc)
      from (select * from public.pulls where user_id = uid order by id desc limit 20) x join public.card_templates t on t.id = x.template_id), '[]'),
    'myAuctions', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'cardId', a.template_id, 'isShiny', a.shiny, 'price', a.price, 'fee', a.fee,
        'listedAt', app.ms(a.listed_at), 'expiresAt', app.ms(a.expires_at), 'status', a.status) order by a.listed_at desc)
      from (select * from public.auctions where user_id = uid order by listed_at desc limit 20) a), '[]'),
    'marketAuctions', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'cardId', m.template_id, 'isShiny', m.shiny, 'seller', m.seller,
        'price', m.price, 'expiresAt', app.ms(m.expires_at), 'sold', false) order by m.expires_at)
      from public.market_offers m where m.user_id = uid and m.expires_at > now()), '[]'))
  from public.players p where p.user_id = uid
$$;

-- Locks the caller's row, so two requests from one player can never run at the same time
create function app.me() returns public.players language plpgsql security definer set search_path = '' as $$
declare p public.players;
begin
  select * into p from public.players where user_id = auth.uid() for update;
  return p;
end $$;

-- ---------- Functions the game may call ----------
create function public.create_player(p_username text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); clean text := btrim(coalesce(p_username, ''));
begin
  if uid is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if not app.allow(uid, 'create_player', 10, 60) then return app.fail('ลองบ่อยเกินไป รอสักครู่'); end if;
  if clean !~ '^[A-Za-z0-9_ก-๙]{3,16}$' then return app.fail('ชื่อต้องยาว 3-16 ตัว ใช้ไทย อังกฤษ ตัวเลข และ _ เท่านั้น'); end if;
  if exists (select 1 from public.players where user_id = uid) then return app.fail('บัญชีนี้มีผู้เล่นแล้ว'); end if;
  begin
    insert into public.players (user_id, username) values (uid, clean);
  exception when unique_violation then return app.fail('ชื่อนี้มีคนใช้แล้ว'); end;
  return jsonb_build_object('ok', true, 'state', app.state(uid));
end $$;

create function public.get_state() returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.players := app.me(); n int;
begin
  if me.user_id is null then return jsonb_build_object('ok', false, 'needsPlayer', auth.uid() is not null); end if;
  n := app.settle(me.user_id);
  return jsonb_build_object('ok', true, 'refunded', n, 'state', app.state(me.user_id));
end $$;

create function public.open_pack(p_pack text, p_qty int default 1) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.players := app.me(); n int := least(10, greatest(1, coalesce(p_qty, 1))); price constant int := 300;
  roll numeric; o record; rar text; tpl text; is_shiny boolean; is_new boolean; pulls jsonb := '[]';
begin
  if me.user_id is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if not app.allow(me.user_id, 'open_pack', 40, 60) then return app.fail('เปิดซองเร็วเกินไป รอสักครู่'); end if;
  if not exists (select 1 from public.pack_odds where pack = p_pack) then return app.fail('ไม่พบซองการ์ด'); end if;
  if me.coins < price * n then return app.fail('เหรียญไม่พอ'); end if;
  update public.players set coins = coins - price * n where user_id = me.user_id;
  for i in 1..n loop
    roll := app.rnd() * (select sum(weight) from public.pack_odds where pack = p_pack);
    for o in select * from public.pack_odds where pack = p_pack order by weight desc loop
      rar := o.rarity; roll := roll - o.weight; exit when roll < 0;
    end loop;
    select id into tpl from public.card_templates where pack = p_pack and rarity = rar order by id
      offset floor(app.rnd() * (select count(*) from public.card_templates where pack = p_pack and rarity = rar))::int limit 1;
    is_shiny := app.rnd() < 0.001;
    is_new := not exists (select 1 from public.card_instances where owner_id = me.user_id and template_id = tpl and status = 'owned');
    perform app.give(me.user_id, tpl, is_shiny, 'pack');
    insert into public.pulls (user_id, template_id, shiny) values (me.user_id, tpl, is_shiny);
    pulls := pulls || jsonb_build_object('id', tpl, 'isNew', is_new, 'isShiny', is_shiny, 'rarity', rar,
      'rank', (select rank from public.rarities where id = rar));
  end loop;
  delete from public.pulls where user_id = me.user_id and id <= coalesce((select id from public.pulls where user_id = me.user_id order by id desc offset 50 limit 1), 0);
  return jsonb_build_object('ok', true, 'qty', n, 'state', app.state(me.user_id),
    'pulls', (select jsonb_agg(x order by (x->>'rank')::int desc) from jsonb_array_elements(pulls) x));
end $$;

create function public.sell_card(p_card text, p_include_last boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.players := app.me(); total int; n int; gain int;
begin
  if me.user_id is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if not app.allow(me.user_id, 'sell', 60, 60) then return app.fail('ทำรายการเร็วเกินไป รอสักครู่'); end if;
  select count(*) into total from public.card_instances where owner_id = me.user_id and template_id = p_card and status = 'owned';
  if total = 0 then return app.fail('ไม่พบการ์ด'); end if;
  if exists (select 1 from public.player_cards where user_id = me.user_id and template_id = p_card and locked) then
    return app.fail('การ์ดถูกล็อกอยู่ กรุณาปลดล็อกก่อน'); end if;
  if total = 1 and not coalesce(p_include_last, false) then return app.fail('ไม่มีใบซ้ำให้ขาย'); end if;
  n := greatest(1, total - 1);
  -- Sells the plainest copies and keeps the best one
  delete from public.card_instances where id in (select id from public.card_instances
    where owner_id = me.user_id and template_id = p_card and status = 'owned' order by shiny, evo, level, fuse, acquired_at desc limit n);
  select r.sell_coins * n into gain from public.card_templates t join public.rarities r on r.id = t.rarity where t.id = p_card;
  update public.players set coins = coins + gain where user_id = me.user_id;
  perform app.tidy(me.user_id, p_card);
  return jsonb_build_object('ok', true, 'count', n, 'gain', gain, 'mode', 'coins', 'removed', total = 1, 'state', app.state(me.user_id));
end $$;

create function public.set_lock(p_card text, p_locked boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.players := app.me();
begin
  if me.user_id is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if not app.allow(me.user_id, 'settings', 60, 60) then return app.fail('ทำรายการเร็วเกินไป รอสักครู่'); end if;
  update public.player_cards set locked = coalesce(p_locked, false) where user_id = me.user_id and template_id = p_card;
  if not found then return app.fail('ไม่พบการ์ด'); end if;
  return jsonb_build_object('ok', true, 'state', app.state(me.user_id));
end $$;

create function public.set_deck(p_deck text[]) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.players := app.me(); n int := coalesce(cardinality(p_deck), 0);
begin
  if me.user_id is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if not app.allow(me.user_id, 'settings', 60, 60) then return app.fail('ทำรายการเร็วเกินไป รอสักครู่'); end if;
  if n > 4 or n <> (select count(distinct template_id) from public.card_instances
    where owner_id = me.user_id and status = 'owned' and template_id = any (p_deck)) then return app.fail('ทีมไม่ถูกต้อง'); end if;
  update public.players set deck = p_deck where user_id = me.user_id;
  return jsonb_build_object('ok', true, 'state', app.state(me.user_id));
end $$;

-- One card, or every tired card when p_card is null
create function public.rest_cards(p_card text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.players := app.me(); n int; cost int;
begin
  if me.user_id is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  select count(*) into n from public.player_cards where user_id = me.user_id and (p_card is null or template_id = p_card) and app.tired(fatigue, fatigue_at) > 0;
  if n = 0 then return app.fail('การ์ดพร้อมรบเต็มร้อยอยู่แล้ว'); end if;
  cost := case when p_card is null then least(150, n * 50) else 50 end;
  if me.coins < cost then return app.fail(format('เหรียญไม่พอ (ต้องใช้ %s เหรียญ)', cost)); end if;
  update public.players set coins = coins - cost where user_id = me.user_id;
  update public.player_cards set fatigue = 0, fatigue_at = now() where user_id = me.user_id and (p_card is null or template_id = p_card);
  return jsonb_build_object('ok', true, 'count', n, 'cost', cost, 'state', app.state(me.user_id));
end $$;

create function public.claim_bonus() returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.players := app.me(); wait int;
begin
  if me.user_id is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  wait := ceil(extract(epoch from me.last_bonus_at + interval '12 hours' - now()) / 60);
  if wait > 0 then return app.fail(format('รับ Welcome Pack ไปแล้ว! รออีก %s ชม. %s นาที', wait / 60, wait % 60)); end if;
  update public.players set last_bonus_at = now(), coins = coins + 500 where user_id = me.user_id;
  return jsonb_build_object('ok', true, 'coins', 500, 'state', app.state(me.user_id));
end $$;

-- Battles still play out in the browser. The server checks the team, stage order and tiredness, and pays once per run.
create function public.start_stage(p_stage text, p_team text[]) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.players := app.me(); s public.stages; run uuid; n int := coalesce(cardinality(p_team), 0);
begin
  if me.user_id is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if not app.allow(me.user_id, 'stage', 30, 60) then return app.fail('เริ่มด่านบ่อยเกินไป รอสักครู่'); end if;
  select * into s from public.stages where id = p_stage;
  if s.id is null then return app.fail('ไม่พบด่านนี้'); end if;
  if s.ord not in (1, 6) and not exists (select 1 from public.cleared_stages c join public.stages q on q.id = c.stage_id where c.user_id = me.user_id and q.ord = s.ord - 1) then
    return app.fail('ต้องผ่านด่านก่อนหน้าก่อน'); end if;
  if n not between 1 and 4 or n <> (select count(distinct c.template_id) from public.card_instances c
      left join public.player_cards k on k.user_id = c.owner_id and k.template_id = c.template_id
      where c.owner_id = me.user_id and c.status = 'owned' and c.template_id = any (p_team) and app.tired(coalesce(k.fatigue, 0), coalesce(k.fatigue_at, now())) < 100) then
    return app.fail('ทีมไม่ถูกต้อง หรือมีการ์ดหมดแรง'); end if;
  insert into public.stage_runs as r (user_id, stage_id, team) values (me.user_id, p_stage, p_team)
    on conflict (user_id) do update set id = gen_random_uuid(), stage_id = excluded.stage_id, team = excluded.team, started_at = now() returning r.id into run;
  update public.player_cards set fatigue = least(100, app.tired(fatigue, fatigue_at) + 10), fatigue_at = now() where user_id = me.user_id and template_id = any (p_team);
  return jsonb_build_object('ok', true, 'run', run, 'state', app.state(me.user_id));
end $$;

create function public.finish_stage(p_run uuid, p_won boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.players := app.me(); r public.stage_runs; s public.stages; is_first boolean; pay int := 0; got text;
begin
  if me.user_id is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  delete from public.stage_runs where user_id = me.user_id and id = p_run returning * into r;
  if r.id is null then return app.fail('ไม่พบการต่อสู้นี้'); end if;
  if not coalesce(p_won, false) then return jsonb_build_object('ok', true, 'coins', 0, 'isFirst', false, 'state', app.state(me.user_id)); end if;
  if now() - r.started_at < interval '2 seconds' then
    insert into public.audit_log (user_id, action, target, reason) values (me.user_id, 'finish_stage', r.stage_id, 'too_fast');
    return app.fail('ผลการต่อสู้ไม่ถูกต้อง'); end if;
  if now() - r.started_at > interval '2 hours' then return app.fail('การต่อสู้หมดเวลาแล้ว'); end if;
  select * into s from public.stages where id = r.stage_id;
  insert into public.cleared_stages (user_id, stage_id) values (me.user_id, s.id) on conflict do nothing;
  is_first := found;
  if is_first then pay := s.reward + s.first_bonus; elsif app.rnd() < 0.10 then pay := s.reward; end if;
  if s.drop_item is not null and not me.items ? s.drop_item then got := s.drop_item; end if;
  update public.players set coins = coins + pay, items = case when got is null then items else items || jsonb_build_object(got, true) end where user_id = me.user_id;
  update public.player_cards set fatigue = least(100, app.tired(fatigue, fatigue_at) + 15), fatigue_at = now() where user_id = me.user_id and template_id = any (r.team);
  return jsonb_build_object('ok', true, 'coins', pay, 'isFirst', is_first, 'droppedItem', got, 'state', app.state(me.user_id));
end $$;

create function public.list_auction(p_card text, p_price int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.players := app.me(); c public.card_instances; fee constant int := 3000;
begin
  if me.user_id is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if not app.allow(me.user_id, 'auction', 20, 60) then return app.fail('ทำรายการเร็วเกินไป รอสักครู่'); end if;
  if p_price is null or p_price not between 100 and 999999 then return app.fail('ราคาต้องอยู่ระหว่าง 100 ถึง 999,999 เหรียญ'); end if;
  select * into c from public.card_instances where owner_id = me.user_id and template_id = p_card and status = 'owned' order by shiny, evo, level, fuse, acquired_at desc limit 1;
  if c.id is null then return app.fail('ไม่พบการ์ดในคลัง'); end if;
  if exists (select 1 from public.player_cards where user_id = me.user_id and template_id = p_card and locked) then return app.fail('การ์ดถูกล็อกอยู่ กรุณาปลดล็อกก่อนลงประมูล'); end if;
  if me.coins < fee then return app.fail('เหรียญไม่พอค่าธรรมเนียมลงประมูล (ต้องใช้ 3,000 เหรียญ)'); end if;
  update public.players set coins = coins - fee where user_id = me.user_id;
  update public.card_instances set status = 'listed' where id = c.id;
  insert into public.auctions (user_id, instance_id, template_id, shiny, price, fee) values (me.user_id, c.id, p_card, c.shiny, p_price, fee);
  perform app.tidy(me.user_id, p_card);
  return jsonb_build_object('ok', true, 'state', app.state(me.user_id));
end $$;

create function public.refresh_market(p_force boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.players := app.me(); t record; s boolean; v numeric;
  sellers constant text[] := array['NightmareBroker','ValorMerchant','SongTrader','ShadowCollector','SpireDealer','WeaverMarket'];
begin
  if me.user_id is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if coalesce(p_force, false) or (select count(*) from public.market_offers where user_id = me.user_id and expires_at > now()) = 0 then
    if not app.allow(me.user_id, 'market', 15, 60) then return app.fail('รีเฟรชบ่อยเกินไป รอสักครู่'); end if;
    delete from public.market_offers where user_id = me.user_id;
    for t in select c.id, r.sell_coins from public.card_templates c join public.rarities r on r.id = c.rarity order by app.rnd() limit 4 loop
      s := app.rnd() < 0.05;
      v := greatest(350, round(t.sell_coins * (6.5 + app.rnd() * 3.5))) * case when s then 2.5 else 1 end;
      insert into public.market_offers (user_id, template_id, shiny, seller, price, expires_at)
        values (me.user_id, t.id, s, sellers[1 + floor(app.rnd() * 6)::int], round(v / 10) * 10, now() + make_interval(hours => 4 + floor(app.rnd() * 20)::int));
    end loop;
  end if;
  return jsonb_build_object('ok', true, 'state', app.state(me.user_id));
end $$;

create function public.buy_market(p_offer uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.players := app.me(); m public.market_offers;
begin
  if me.user_id is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  select * into m from public.market_offers where id = p_offer and user_id = me.user_id and expires_at > now();
  if m.id is null then return app.fail('ไม่พบรายการประมูลนี้แล้ว'); end if;
  if me.coins < m.price then return app.fail('เหรียญไม่พอสำหรับซื้อการ์ดใบนี้'); end if;
  delete from public.market_offers where id = m.id;
  update public.players set coins = coins - m.price where user_id = me.user_id;
  perform app.give(me.user_id, m.template_id, m.shiny, 'market');
  return jsonb_build_object('ok', true, 'item', jsonb_build_object('cardId', m.template_id, 'isShiny', m.shiny, 'price', m.price), 'state', app.state(me.user_id));
end $$;

-- ---------- Showcase: ownership is checked per card instance ----------
create function public.set_showcase(p_room_id text, p_mode text, p_instances uuid[]) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.players := app.me(); i uuid; c public.card_instances; why text; n int := coalesce(cardinality(p_instances), 0);
begin
  if me.user_id is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if not app.allow(me.user_id, 'showcase', 12, 30) then return app.fail('เปลี่ยนการ์ดโชว์บ่อยเกินไป รอสักครู่'); end if;
  if p_room_id is null or p_room_id !~ '^[0-9a-f]{20}$' or p_mode is null or p_mode not in ('single', 'collection', 'featured')
     or n < 1 or n > (case when p_mode = 'collection' then 5 else 1 end) or n <> (select count(distinct x) from unnest(p_instances) x) then
    insert into public.audit_log (user_id, action, reason) values (me.user_id, 'showcase', 'malformed');
    return app.fail('คำขอไม่ถูกต้อง'); end if;
  foreach i in array p_instances loop
    select * into c from public.card_instances where id = i;
    why := case when c.id is null then 'not_found' when c.owner_id <> me.user_id then 'not_owner' when c.status <> 'owned' then 'not_available'
      when not (select showcase_eligible from public.card_templates where id = c.template_id) then 'not_eligible' end;
    if why is not null then
      insert into public.audit_log (user_id, action, target, reason) values (me.user_id, 'showcase', i::text, why);
      return app.fail('โชว์การ์ดใบนี้ไม่ได้'); -- same reply for every reason, so it cannot be used to probe other players' cards
    end if;
  end loop;
  begin
    insert into public.showcases (user_id, room_id, mode, instance_ids) values (me.user_id, p_room_id, p_mode, p_instances)
      on conflict (user_id) do update set room_id = excluded.room_id, mode = excluded.mode, instance_ids = excluded.instance_ids, updated_at = now();
  exception when unique_violation then
    insert into public.audit_log (user_id, action, target, reason) values (me.user_id, 'showcase', p_room_id, 'room_id_taken');
    return app.fail('คำขอไม่ถูกต้อง'); end;
  return jsonb_build_object('ok', true);
end $$;

create function public.hide_showcase() returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  delete from public.showcases where user_id = auth.uid();
  return jsonb_build_object('ok', true);
end $$;

-- What other players in the room may see. They ask the server; nothing about the cards is taken from the owner's browser.
create function public.get_showcases(p_room_ids text[]) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if coalesce(cardinality(p_room_ids), 0) not between 1 and 20 then return app.fail('คำขอไม่ถูกต้อง'); end if;
  if not app.allow(auth.uid(), 'get_showcases', 60, 30) then return app.fail('ขอข้อมูลบ่อยเกินไป รอสักครู่'); end if;
  return jsonb_build_object('ok', true, 'showcases', coalesce((
    select jsonb_object_agg(s.room_id, jsonb_build_object('owner', p.username, 'mode', s.mode, 'cards', (
      select jsonb_agg(jsonb_build_object('instanceId', c.id, 'cardId', c.template_id, 'rarity', t.rarity, 'level', c.level, 'fuse', c.fuse, 'evo', c.evo, 'shiny', c.shiny) order by x.ord)
      from unnest(s.instance_ids) with ordinality x(id, ord)
      join public.card_instances c on c.id = x.id and c.owner_id = s.user_id and c.status = 'owned'
      join public.card_templates t on t.id = c.template_id)))
    from public.showcases s join public.players p on p.user_id = s.user_id where s.room_id = any (p_room_ids)), '{}'));
end $$;

-- For the owner, in the Supabase dashboard: players with repeated rejected showcase requests. Nobody is banned automatically.
create view app.suspicious_players as
  select l.user_id, p.username, count(*) as rejected, count(*) filter (where l.reason = 'not_owner') as others_cards,
    count(*) filter (where l.reason = 'not_found') as fake_cards, max(l.at) as last_at
  from public.audit_log l left join public.players p on p.user_id = l.user_id
  where l.at > now() - interval '7 days' group by 1, 2 having count(*) >= 5;

-- ---------- Permissions: nothing by default, then exactly these functions for signed-in players ----------
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema app from public, anon, authenticated;
grant execute on function
  public.create_player(text), public.get_state(), public.open_pack(text, int), public.sell_card(text, boolean),
  public.set_lock(text, boolean), public.set_deck(text[]), public.rest_cards(text), public.claim_bonus(),
  public.start_stage(text, text[]), public.finish_stage(uuid, boolean), public.list_auction(text, int),
  public.refresh_market(boolean), public.buy_market(uuid), public.set_showcase(text, text, uuid[]),
  public.hide_showcase(), public.get_showcases(text[])
to authenticated;

commit;
select count(*) as cards, (select count(*) from public.stages) as stages from public.card_templates;
