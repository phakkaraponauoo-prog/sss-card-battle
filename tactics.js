// Tactical stage battles: the rules of the WHITE ROOM duel table (supabase/13_duel_tactics.sql) against stage enemies.
// Only rules live here, with no drawing, so ui.js can also play battles in memory to set the difficulty.
window.StageTactics = (() => {
  // Every move has an answer: defend > attack > dodge > skill > defend
  const MOVES = {
    attack: { name: 'ต่อสู้', hint: 'ชนะหลบหลีก • ได้ 1 พลัง' },
    defend: { name: 'ป้องกัน', hint: 'ชนะต่อสู้ • สวนกลับ' },
    dodge: { name: 'หลบหลีก', hint: 'ชนะสกิล • สวนกลับ' },
    skill: { name: 'สกิล', hint: 'ชนะป้องกัน' },
    swap: { name: 'สลับการ์ด', hint: 'ใบใหม่เจ็บครึ่งเดียว' },
  };
  const SKILLS = {
    burst: { cost: 2, mult: 2.1, tag: 'ระเบิดพลัง', hint: 'ตีแรงมาก ทะลุป้องกัน' },
    drain: { cost: 2, mult: 1.45, tag: 'ดูดพลังชีวิต', hint: 'ทะลุป้องกันและฟื้นเลือด' },
    swift: { cost: 1, mult: 1.5, tag: 'จู่โจมไว', hint: 'ทะลุป้องกัน ใช้พลังน้อย' },
    heal: { cost: 2, tag: 'ฟื้นฟู', hint: 'ฟื้นเลือด 32% และเจ็บครึ่งเดียว' },
    foresee: { cost: 2, tag: 'พยากรณ์', hint: 'หลบทุกท่าและสวนกลับ' },
  };
  const TRAITS = {
    crit: ['คริติคอล', 'ต่อสู้มีโอกาส 20% แรงขึ้น 50%'], guard: ['ผิวแกร่ง', 'เจ็บน้อยลง 10%'], evade: ['พลิ้วไหว', 'มีโอกาส 12% หลบต่อสู้ได้เอง'],
    drain: ['กระหายเลือด', 'ต่อสู้แล้วฟื้นเลือดเล็กน้อย'], ambush: ['ซุ่มโจมตี', 'โจมตีครั้งแรกแรงขึ้น 30%'], lead: ['ผู้นำ', 'ลงสนามครั้งแรกได้ 1 พลัง'],
  };
  const NOTES = { counter: 'สวนกลับ!', riposte: 'หลบแล้วสวน!', foresee: 'อ่านทางออก!', evade: 'พลิ้วหลบ!', crit: 'คริติคอล!', ambush: 'ซุ่มโจมตี!', tired: 'ป้องกันไม่ทัน' };
  const MAX_EN = 3, LIMIT = 40;

  // The same sorting as card_stats in the database and duelCard in whiteroom-duel.js
  function kindOf(card) {
    const k = card.skill || {}, p = card.passive || {};
    return {
      skill: k.kind === 'heal' ? 'heal' : k.kind === 'buff_team' ? 'swift' : ['predict', 'evade_team'].includes(k.kind) ? 'foresee' : k.kind === 'aoe' && k.heal ? 'drain' : 'burst',
      trait: p.teamAtkAura || p.foresightStart ? 'lead' : p.ambush ? 'ambush' : p.drain ? 'drain' : p.evadeChance ? 'evade' : p.fierceBonus || p.selfBurn || (p.crit && !p.guard) ? 'crit' : p.guard || p.dangerSense ? 'guard' : 'crit',
    };
  }
  function enemyKind(nm) {
    const p = nm.passive || {};
    return {
      skill: nm.rarity === 'Epic' ? 'swift' : p.regen ? 'drain' : 'burst',
      trait: p.enBonus ? 'lead' : p.regen ? 'drain' : p.reflect || (p.guard && !p.crit) || p.guard >= 0.3 ? 'guard' : p.crit ? 'crit' : 'ambush',
    };
  }

  // allies come ready from ui.js. Together the enemies hold as much health as the player's team, then power scales them:
  // more in health than in attack, so a hard stage is long enough to think in.
  function create(allies, foes, power, rewind) {
    const mine = allies.map(u => ({ ...u, ...kindOf(window.GameData.BY_ID[u.id]), skillInfo: u.skill, fresh: true, entered: false }));
    const health = mine.reduce((s, u) => s + u.maxHp, 0), force = mine.reduce((s, u) => s + u.atk, 0) / mine.length, speed = mine.reduce((s, u) => s + u.spd, 0) / mine.length;
    const hpSum = foes.reduce((s, n) => s + n.hp, 0), atkMean = foes.reduce((s, n) => s + n.atk, 0) / foes.length;
    const team = foes.map((nm, i) => {
      const hp = Math.max(1, Math.round(health * nm.hp / hpSum * power ** 1.35));
      return { uid: 'enemy_' + i, side: 'enemy', id: nm.id, name: nm.name, hp, maxHp: hp, atk: Math.max(1, Math.round(force * nm.atk / atkMean * power ** 0.65)),
        spd: Math.round(speed + (nm.spd - 33) * 0.8), ...enemyKind(nm), skillInfo: nm.skill, fresh: true, entered: false };
    });
    const t = { sides: [mine, team].map(list => ({ team: list, cur: 0, en: 1, tired: false })), round: 1, over: false, winner: -1, ref: force * 3.2, rewind: rewind ? timeline(rewind) : null };
    enter(t, 0); enter(t, 1);
    return t;
  }
  const front = (t, i) => t.sides[i].team[t.sides[i].cur];
  const cost = u => SKILLS[u.skill].cost;
  const bench = (t, i) => t.sides[i].team.map((u, n) => n).filter(n => n !== t.sides[i].cur && t.sides[i].team[n].hp > 0);
  function enter(t, i) {
    const u = front(t, i);
    if (!u.entered && u.trait === 'lead') t.sides[i].en = Math.min(MAX_EN, t.sides[i].en + 1);
    u.entered = true;
  }

  // One round. chance(p) decides an event; with chance = null every event counts by its odds, which is how the test player looks ahead.
  function strike(t, act, chance) {
    const S = t.sides, c = [front(t, 0), front(t, 1)], late = 1 + Math.max(0, t.round - 20) * 0.1;
    const m = act.map((a, i) => (a === 'skill' ? c[i].skill : a));
    const dmg = [0, 0], heal = [0, 0], gain = [0, 0], dodged = [false, false], note = ['', ''];
    const roll = p => (chance ? (chance(p) ? 1 : 0) : p);
    for (const i of [0, 1]) if (act[i] === 'skill') gain[i] -= cost(c[i]);
    for (const i of [0, 1]) {
      const j = 1 - i, plain = m[i] === 'attack';
      if (m[i] === 'heal') heal[i] += c[i].maxHp * 0.32;
      if (!plain && !SKILLS[m[i]]?.mult) continue;
      let v = c[i].atk * late * (plain ? 1.2 : SKILLS[m[i]].mult) * (chance ? 0.9 + Math.random() * 0.2 : 1);
      if (plain) {
        gain[i]++;
        if (c[i].trait === 'crit') { const hit = roll(0.2); v *= 1 + hit * 0.5; if (chance && hit) note[i] = 'crit'; }
      }
      if (c[i].trait === 'ambush' && c[i].fresh) { v *= 1.3; note[i] = 'ambush'; }
      if (c[j].trait === 'guard') v *= 0.9;
      if (c[j].foresight || m[j] === 'foresee') { v = 0; dodged[j] = true; note[j] = 'foresee'; dmg[i] += c[j].atk * late * 1.3; }
      else if (c[j].evading) { v = 0; dodged[j] = true; note[j] = 'evade'; }
      else if (m[j] === 'swap') v *= 0.5;
      else if (m[j] === 'defend' && plain) {
        if (S[j].tired) { v *= 0.7; note[j] = 'tired'; } else { v *= 0.2; note[j] = 'counter'; dmg[i] += c[j].atk * late * 0.8; }
      } else if (m[j] === 'dodge' && !plain) { v = 0; dodged[j] = true; note[j] = 'riposte'; gain[j]++; dmg[i] += c[j].atk * late * 0.8; }
      else if (m[j] === 'dodge') {
        const hit = roll(Math.min(45, Math.max(10, 30 + (c[j].spd - c[i].spd) * 1.5)) / 100);
        v *= 1 - hit; gain[j] += hit; if (chance && hit) dodged[j] = true;
      } else if (m[j] === 'heal') v *= 0.5;
      if (v > 0 && plain && c[j].trait === 'evade') { const hit = roll(0.12); v *= 1 - hit; if (chance && hit) { dodged[j] = true; note[j] = 'evade'; } }
      dmg[j] += v;
      heal[i] += m[i] === 'drain' ? v * 0.6 : plain && c[i].trait === 'drain' ? v * 0.12 : 0;
    }
    return { act: m, dmg, heal, gain, dodged, note };
  }

  // ---------- Turning back time (duo passive of Madoka and Homura) ----------
  // ids: the cards it saves; back: how many rounds their health returns; least: the share of full health they get at the very least. One charge for a battle.
  function timeline({ ids, back, least = 0 }) { return { ids, back, least, left: 1, past: [] }; }
  function remember(line, team) { line.past.push(Object.fromEntries(team.filter(u => line.ids.includes(u.id)).map(u => [u.uid, u.hp]))); }
  function rewindGain(line, team) {
    const then = line && line.left && line.past[Math.max(0, line.past.length - line.back)];
    return then ? team.filter(u => line.ids.includes(u.id)).map(u => ({ uid: u.uid, before: u.hp, after: Math.max(then[u.uid], Math.round(u.maxHp * line.least)) })).filter(s => s.after > s.before) : [];
  }
  function turnBack(line, team) {
    const saved = rewindGain(line, team);
    if (!saved.length) return null;
    line.left = 0;
    for (const s of saved) team.find(u => u.uid === s.uid).hp = s.after;
    return saved;
  }

  // Plays both moves ('attack', 'defend', 'dodge', 'skill' or 'swap2' = bring in card 2) and moves the battle on
  function resolve(t, moves) {
    const S = t.sides;
    if (t.rewind) remember(t.rewind, S[0].team);
    let rewound = null;
    const act = moves.map((a, i) => {
      if (!a.startsWith('swap')) return a;
      S[i].cur = Number(a.slice(4)); enter(t, i);
      return 'swap';
    });
    const c = [front(t, 0), front(t, 1)], was = S.map(s => s.tired), played = S.map(s => s.cur), r = strike(t, act, p => Math.random() < p), ko = [false, false];
    r.dmg = r.dmg.map(Math.round); r.heal = r.heal.map(Math.round);
    for (const i of [0, 1]) {
      c[i].hp = Math.min(c[i].maxHp, Math.max(0, c[i].hp - r.dmg[i] + r.heal[i]));
      if (act[i] !== 'swap') c[i].fresh = false;
      if (r.act[1 - i] === 'attack' || SKILLS[r.act[1 - i]]?.mult) c[i].foresight = c[i].evading = false; // a prepared dodge is used up by one blow
      S[i].en = Math.max(0, Math.min(MAX_EN, S[i].en + r.gain[i]));
      S[i].tired = act[i] === 'defend' && !was[i];
      if (i === 0 && c[i].hp <= 0 && t.rewind && t.rewind.ids.includes(c[i].id)) rewound = turnBack(t.rewind, S[0].team);
      if (c[i].hp > 0) continue;
      ko[i] = true; S[i].tired = false;
      const next = S[i].team.findIndex(u => u.hp > 0);
      if (next >= 0) { S[i].cur = next; enter(t, i); }
    }
    const alive = S.map(s => s.team.some(u => u.hp > 0)), left = S.map(s => s.team.reduce((n, u) => n + u.hp, 0));
    if (!alive[0] || !alive[1]) { t.over = true; t.winner = alive[0] ? 0 : 1; }
    else if (t.round >= LIMIT) { t.over = true; t.winner = left[0] > left[1] ? 0 : 1; }
    const last = { ...r, round: t.round, ko, played, cards: c, rewound };
    if (!t.over) t.round++;
    return last;
  }

  // ---------- The enemy ----------
  // It weighs what both sides could do, never what the player is about to do
  function odds(t, i) {
    const s = t.sides[i], o = t.sides[1 - i], me = front(t, i), foe = front(t, 1 - i), threat = o.en >= cost(foe);
    const w = { attack: 3, defend: s.tired ? 0.5 : threat ? 1.6 : 2.6, dodge: threat ? 2.8 : 0.9, skill: s.en >= cost(me) ? (s.en >= MAX_EN ? 4.5 : 2.8) : 0, swap: 0 };
    if (me.trait === 'crit' || me.trait === 'ambush') w.attack += 0.8;
    if (me.trait === 'guard') w.defend += 0.6;
    if (me.hp < me.maxHp * 0.3 && bench(t, i).length) w.swap = 0.8;
    const sum = Object.values(w).reduce((a, b) => a + b, 0);
    for (const k in w) w[k] /= sum;
    return w;
  }
  function enemyMove(t) {
    const w = odds(t, 1);
    let r = Math.random();
    for (const k in w) if ((r -= w[k]) < 0) return k === 'swap' ? 'swap' + bench(t, 1)[0] : k;
    return 'attack';
  }

  // ---------- Test players, used only to set the difficulty ----------
  // Most look one round ahead against the enemy's habits; they differ in how much they value energy and safety.
  const STYLES = [{ en: 0.12, safe: 1 }, { en: 0.22, safe: 1 }, { en: 0.3, safe: 1.25 }, { en: 0.18, safe: 0.8 }, { en: 0.2, safe: 1, swap: 0.3 }, { plain: true }];
  function testMove(t, style) {
    const s = t.sides[0], me = front(t, 0), foe = front(t, 1), can = s.en >= cost(me);
    if (style.plain) return can ? 'skill' : 'attack';
    if (style.swap && me.hp < me.maxHp * style.swap) { const b = bench(t, 0).filter(n => s.team[n].hp > s.team[n].maxHp * 0.6); if (b.length) return 'swap' + b[0]; }
    const w = odds(t, 1);
    let best = 'attack', top = -Infinity;
    for (const a of can ? ['attack', 'defend', 'dodge', 'skill'] : ['attack', 'defend', 'dodge']) {
      let value = 0;
      for (const b in w) {
        if (!w[b]) continue;
        const r = strike(t, [a, b], null), dealt = Math.min(foe.hp, r.dmg[1]), took = Math.min(me.hp, r.dmg[0]);
        const back = Math.min(r.heal[0], me.maxHp - me.hp + took), gave = Math.min(r.heal[1], foe.maxHp - foe.hp + dealt);
        value += w[b] * ((dealt - gave - (took - back) * style.safe) / t.ref + (dealt >= foe.hp ? 0.25 : 0) - (took >= me.hp ? 0.25 : 0)
          + style.en * (Math.min(MAX_EN, s.en + r.gain[0]) - s.en - Math.min(MAX_EN, t.sides[1].en + r.gain[1]) + t.sides[1].en));
      }
      if (value > top) { top = value; best = a; }
    }
    return best;
  }
  function simulate(allies, foes, power, style, rewind) {
    const t = create(allies, foes, power, rewind);
    while (!t.over) resolve(t, [testMove(t, style), enemyMove(t)]);
    return t.winner === 0;
  }

  return { MOVES, SKILLS, TRAITS, NOTES, MAX_EN, STYLES, create, resolve, enemyMove, simulate, front, bench, cost, timeline, remember, rewindGain, turnBack };
})();
