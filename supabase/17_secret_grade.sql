-- SSS CARD BATTLE - the Secret grade (between S and SS) with its first two cards, in the Madoka pack. Run after 15_madoka_cards.sql.
-- Publish the matching data.js first: a browser cannot draw a card it does not know.
-- Secret takes 0.45% from grade B. Every other grade keeps its odds, and the total stays 100%.
begin;

update public.rarities set rank = 8 where id = 'Celestial';
update public.rarities set rank = 7 where id = 'Astral';
insert into public.rarities (id, rank, sell_coins, sell_shards) values ('Secret', 6, 350, 240);

insert into public.card_templates (id, rarity, pack) values ('homura_nocturne','Secret','madoka'),('madoka_dawn','Secret','madoka');
insert into public.card_stats (template_id, hp, atk, spd, skill, trait) values
  ('homura_nocturne',510,139,35,'burst','ambush'),('madoka_dawn',522,133,34,'swift','lead');

update public.pack_odds set weight = 83.55 where pack = 'madoka' and rarity = 'Epic';
insert into public.pack_odds (pack, rarity, weight) values ('madoka','Secret',0.45);

commit;
select o.rarity, r.rank, o.weight, (select count(*) from public.card_templates t where t.pack = o.pack and t.rarity = o.rarity) as cards
  from public.pack_odds o join public.rarities r on r.id = o.rarity where o.pack = 'madoka' order by r.rank;