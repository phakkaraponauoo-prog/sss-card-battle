-- SSS CARD BATTLE - the auction house sells only what real players list. Run after 07_missions.sql.
-- Buying hands over the exact copy that was listed and pays its seller, in one transaction.
-- The 3,000 coin listing fee comes back only when nothing was sold. Keeping it on a sale also makes it
-- pointless to open spare accounts and pass their starting coins to one player.
begin;

alter table public.auctions drop constraint auctions_status_check;
alter table public.auctions add constraint auctions_status_check check (status in ('active', 'refunded', 'sold'));
alter table public.auctions add column buyer_id uuid references public.players on delete set null,
  add column sold_at timestamptz, add column seller_told boolean not null default false;
create index auctions_open on public.auctions (listed_at desc) where status = 'active';
create index auctions_buyer on public.auctions (buyer_id);

create or replace function app.base_state(uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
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
    -- What other players have for sale right now, newest first
    'marketAuctions', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'cardId', m.template_id, 'isShiny', m.shiny, 'seller', m.seller,
        'price', m.price, 'expiresAt', app.ms(m.expires_at), 'sold', false) order by m.listed_at desc)
      from (select a.*, s.username as seller from public.auctions a join public.players s on s.user_id = a.user_id
            where a.status = 'active' and a.expires_at > now() and a.user_id <> uid order by a.listed_at desc limit 60) m), '[]'))
  from public.players p where p.user_id = uid
$$;

-- The made-up sellers are gone
drop table public.market_offers;

create or replace function public.refresh_market(p_force boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.players := app.me();
begin
  if me.user_id is null then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if not app.allow(me.user_id, 'market', 40, 60) then return app.fail('รีเฟรชบ่อยเกินไป รอสักครู่'); end if;
  return jsonb_build_object('ok', true, 'state', app.state(me.user_id));
end $$;

create or replace function public.buy_market(p_offer uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); a public.auctions; seller uuid; purse int;
begin
  if not exists (select 1 from public.players where user_id = uid) then return app.fail('กรุณาล็อกอินก่อน'); end if;
  if not app.allow(uid, 'buy_market', 30, 60) then return app.fail('ทำรายการเร็วเกินไป รอสักครู่'); end if;
  select user_id into seller from public.auctions where id = p_offer;
  if seller = uid then return app.fail('ซื้อการ์ดของตัวเองไม่ได้'); end if;
  -- Both players are locked in one fixed order, so two people buying from each other cannot block one another
  perform 1 from public.players where user_id in (uid, seller) order by user_id for update;
  select * into a from public.auctions where id = p_offer and status = 'active' and expires_at > now() for update;
  if a.id is null then
    return app.fail('การ์ดใบนี้ขายไปแล้วหรือหมดเวลา') || jsonb_build_object('state', app.state(uid)); end if;
  select coins into purse from public.players where user_id = uid;
  if purse < a.price then return app.fail('เหรียญไม่พอสำหรับซื้อการ์ดใบนี้'); end if;

  update public.card_instances set owner_id = uid, status = 'owned', acquired_from = 'market', acquired_at = now()
    where id = a.instance_id and owner_id = a.user_id and status = 'listed';
  if not found then return app.fail('การ์ดใบนี้ขายไปแล้วหรือหมดเวลา'); end if;
  insert into public.player_cards (user_id, template_id) values (uid, a.template_id) on conflict do nothing;
  update public.players set coins = coins - a.price where user_id = uid;
  update public.players set coins = coins + a.price where user_id = a.user_id;
  update public.auctions set status = 'sold', buyer_id = uid, sold_at = now() where id = a.id;
  return jsonb_build_object('ok', true, 'item', jsonb_build_object('cardId', a.template_id, 'isShiny', a.shiny, 'price', a.price), 'state', app.state(uid));
end $$;

-- Also tells a seller, once, what was sold while they were away
create or replace function public.get_state() returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.players := app.me(); n int; sales jsonb;
begin
  if me.user_id is null then return jsonb_build_object('ok', false, 'needsPlayer', auth.uid() is not null); end if;
  n := app.settle(me.user_id);
  with told as (update public.auctions set seller_told = true where user_id = me.user_id and status = 'sold' and not seller_told returning template_id, price)
    select coalesce(jsonb_agg(jsonb_build_object('cardId', template_id, 'price', price)), '[]') into sales from told;
  return jsonb_build_object('ok', true, 'refunded', n, 'sales', sales, 'state', app.state(me.user_id));
end $$;

revoke all on function app.base_state(uuid), public.refresh_market(boolean), public.buy_market(uuid), public.get_state() from public, anon, authenticated;
grant execute on function public.refresh_market(boolean), public.buy_market(uuid), public.get_state() to authenticated;

commit;
select count(*) filter (where status = 'active') as active_listings, count(*) as all_listings from public.auctions;