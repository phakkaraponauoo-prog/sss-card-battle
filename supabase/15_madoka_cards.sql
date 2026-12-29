-- SSS CARD BATTLE - eight more Madoka Magica cards, so both packs hold 18, and Sayaka and Mami raised to SS. Run after 13_duel_tactics.sql.
-- Publish the matching data.js first: a browser cannot draw a card it does not know.
-- Pack odds per grade do not change; within a grade every card is equally likely.
begin;

insert into public.card_templates (id, rarity, pack) values
  ('walpurgis_night','Astral','madoka'),
  ('kriemhild_gretchen','Mythic','madoka'),('homulilly_witch','Mythic','madoka'),('oktavia_mermaid','Mythic','madoka'),('mami_ribbon','Mythic','madoka'),
  ('charlotte_witch','Legendary','madoka'),('nagisa_bebe','Legendary','madoka'),
  ('gertrud_witch','Epic','madoka');
insert into public.card_stats (template_id, hp, atk, spd, skill, trait) values
  ('walpurgis_night',555,146,33,'burst','crit'),
  ('kriemhild_gretchen',495,126,32,'heal','guard'),('homulilly_witch',480,131,34,'burst','ambush'),('oktavia_mermaid',490,127,33,'drain','evade'),('mami_ribbon',478,127,35,'foresee','lead'),
  ('charlotte_witch',412,111,32,'burst','drain'),('nagisa_bebe',398,107,33,'swift','evade'),
  ('gertrud_witch',344,85,30,'drain','crit');

-- Copies that players already own rise with the card
update public.card_templates set rarity = 'Astral' where id in ('sayaka_octavia', 'mami_finale');
update public.card_stats s set hp = v.hp, atk = v.atk, spd = v.spd from (values ('sayaka_octavia', 538, 141, 35), ('mami_finale', 542, 147, 35)) v(id, hp, atk, spd) where s.template_id = v.id;
-- Cards of S and above start sell-locked. Do the same for copies pulled as grade A, so nobody sells one by habit.
update public.player_cards set locked = true where template_id = 'sayaka_octavia';

commit;
select pack, count(*) as cards, (select count(*) from public.card_stats) as with_stats from public.card_templates group by pack order by pack;