// WHITE ROOM — the card duel tables: two seats, four cards each, five moves.
// The server owns the whole duel (supabase/05_duel.sql and 13_duel_tactics.sql). This file draws it and sends the player's choice.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.188.0/+esm';
import { FloatingCard, cardArt } from './whiteroom-showcase.js?v=4';

const { RARITIES, BY_ID } = window.GameData;
const TABLE = { w: 1.9, d: 1.5, h: 0.74, clear: 1.75 }; // clear: how close a standing player can walk
const SEAT_Z = 1.14, SIT_DROP = 0.42, REACH = 2.9;
const REVEAL_MS = 1500; // both moves are shown this long before the next round
// Every move has an answer: defend > attack > dodge > skill > defend
const MOVES = { attack: 'ต่อสู้', defend: 'ป้องกัน', dodge: 'หลบหลีก', swap: 'สลับการ์ด' };
const HINTS = { attack: 'ชนะหลบหลีก • ได้ 1 พลัง', defend: 'ชนะต่อสู้ • สวนกลับ', dodge: 'ชนะสกิล • สวนกลับ', swap: 'ใบใหม่เจ็บครึ่งเดียว' };
const SKILLS = {
  burst: { cost: 2, tag: 'ระเบิดพลัง', hint: 'ตีแรงมาก ทะลุป้องกัน' },
  drain: { cost: 2, tag: 'ดูดพลังชีวิต', hint: 'ทะลุป้องกันและฟื้นเลือด' },
  swift: { cost: 1, tag: 'จู่โจมไว', hint: 'ทะลุป้องกัน ใช้พลังน้อย' },
  heal: { cost: 2, tag: 'ฟื้นฟู', hint: 'ฟื้นเลือด 32% และเจ็บครึ่งเดียว' },
  foresee: { cost: 2, tag: 'พยากรณ์', hint: 'หลบทุกท่าและสวนกลับ' },
};
const TRAITS = {
  crit: ['คริติคอล', 'ต่อสู้มีโอกาส 20% แรงขึ้น 50%'], guard: ['ผิวแกร่ง', 'เจ็บน้อยลง 10%'], evade: ['พลิ้วไหว', 'มีโอกาส 12% หลบต่อสู้ได้เอง'],
  drain: ['กระหายเลือด', 'ต่อสู้แล้วฟื้นเลือดเล็กน้อย'], ambush: ['ซุ่มโจมตี', 'โจมตีครั้งแรกแรงขึ้น 30%'], lead: ['ผู้นำ', 'ลงสนามครั้งแรกได้ 1 พลัง'],
};
const NOTES = { counter: 'สวนกลับ!', riposte: 'หลบแล้วสวน!', foresee: 'อ่านทางออก!', evade: 'พลิ้วหลบ!', crit: 'คริติคอล!', ambush: 'ซุ่มโจมตี!', tired: 'ป้องกันไม่ทัน' };
const STRIKES = ['attack', 'burst', 'drain', 'swift'];

// What a card brings to the table. The same sorting as card_stats in the database, which has the last word.
export function duelCard(id, stats) {
  const { skill: k = {}, passive: p = {} } = BY_ID[id];
  const press = (v, middle) => Math.round(middle * (v / middle) ** 0.35);
  return {
    hp: press(stats.hp, 460), atk: press(stats.atk, 120),
    skill: k.kind === 'heal' ? 'heal' : k.kind === 'buff_team' ? 'swift' : ['predict', 'evade_team'].includes(k.kind) ? 'foresee' : k.kind === 'aoe' && k.heal ? 'drain' : 'burst',
    trait: p.teamAtkAura || p.foresightStart ? 'lead' : p.ambush ? 'ambush' : p.drain ? 'drain' : p.evadeChance ? 'evade' : p.fierceBonus || p.selfBurn || (p.crit && !p.guard) ? 'crit' : p.guard || p.dangerSense ? 'guard' : 'crit',
  };
}
const REASON = { ko: '', left: 'อีกฝ่ายออกจากโต๊ะ', idle: 'ไม่เลือกท่าครบ 3 ตา', limit: 'ครบ 40 ตา ตัดสินจากเลือดที่เหลือ' };
const side = i => (i === 0 ? 1 : -1); // seat 1 is on the +z side
// Where the tables stand. On the server table n of room r is number r + 10 n (supabase/44_more_tables.sql)
const TABLES = [{ x: 0, z: 0 }, { x: 7, z: -6 }, { x: 7, z: 6 }];
const NEAR = 9, WATCH = 4.5; // NEAR: worth asking the server often. WATCH: close enough to see the score

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

function buildTable(shadow) {
  const group = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 vN; void main() { vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vN; void main() { float l = dot(normalize(vN), normalize(vec3(0.35, 1.0, 0.55))); gl_FragColor = vec4(vec3(0.86 + 0.14 * clamp(l * 0.5 + 0.5, 0.0, 1.0)), 1.0); }',
  });
  const add = (geo, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); group.add(m); return geo; };
  const geos = [
    add(new THREE.BoxGeometry(TABLE.w, 0.05, TABLE.d), 0, TABLE.h - 0.025, 0),
    add(new THREE.BoxGeometry(0.3, TABLE.h - 0.09, 0.3), 0, (TABLE.h - 0.05) / 2 + 0.02, 0),
    add(new THREE.BoxGeometry(0.95, 0.04, 0.75), 0, 0.02, 0),
  ];
  const stool = new THREE.CylinderGeometry(0.23, 0.2, SIT_DROP, 32);
  geos.push(stool);
  for (const i of [0, 1]) add(stool, 0, SIT_DROP / 2, side(i) * SEAT_Z);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), shadow);
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0.008;
  geos.push(ground.geometry);
  group.add(ground);
  return { group, dispose() { group.removeFromParent(); mat.dispose(); geos.forEach(g => g.dispose()); } };
}

// Thin rings that spread over the floor from under the table
function buildWin(scene) {
  const group = new THREE.Group();
  group.visible = false;
  const geo = new THREE.RingGeometry(0.988, 1, 128);
  const mats = [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: 0x00cfe8, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  const rings = mats.map(m => { const r = new THREE.Mesh(geo, m); r.rotation.x = -Math.PI / 2; r.position.y = 0.014; group.add(r); return r; });
  scene.add(group);
  return {
    show(age) { // seconds since the win, or below zero for nothing
      group.visible = age >= 0 && age < 4;
      if (!group.visible) return;
      rings.forEach((r, n) => {
        const t = Math.min(1, Math.max(0, (age - n * 0.4) / 2.6));
        r.scale.setScalar(1 + (1 - (1 - t) ** 3) * 4);
        mats[n].opacity = t > 0 && t < 1 ? 0.85 * (1 - t) : 0;
      });
    },
    dispose() { group.removeFromParent(); geo.dispose(); mats.forEach(m => m.dispose()); },
  };
}
// me: the player's own pose. getNet(): the room connection. players: id -> { holo }.
// at: where this table stands. elsewhere(): whether the player sits at another table.
function createTable({ root, scene, showcase, engine, me, players, getNet, log, onSeat, at, number, elsewhere }) {
  const call = window.GameServer.call;
  const space = new THREE.Group(); // everything on this table is placed relative to its middle
  space.position.set(at.x, 0, at.z);
  scene.scene.add(space);
  const away = () => Math.hypot(me.x - at.x, me.z - at.z);
  const table = buildTable(scene.shared.shadowMat);
  space.add(table.group);
  const glow = buildWin(space);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const hud = el('div', 'wr-score'); hud.hidden = true;
  const sit = el('button', 'wr-sit'); sit.hidden = true; sit.type = 'button';
  const box = el('section', 'wr-duel'); box.hidden = true; box.setAttribute('aria-label', 'ประชันการ์ด');
  const pops = el('div', 'wr-tags');
  const banner = el('div', 'wr-win'); banner.hidden = true; banner.setAttribute('role', 'status');
  root.append(pops, hud, banner, sit, box);

  let state = null, room = 0, seat = -1, closed = false, timer = 0, soon = 0, busy = false;
  let picking = true, picks = [], drawn = '', skew = 0, swapping = false;
  let reveal = null;                 // { last, start } while a finished round is shown
  let win = null;                    // { i, start } while the winner is celebrated
  const shown = { cur: [0, 0], hp: [[], []] };
  const cards = [[], []];            // FloatingCard per seat, by position in the team
  const leaving = [];

  // ---------- Talking to the server ----------
  async function send(fn, args) {
    const res = await call(fn, { p_room: room, ...args });
    const view = res.ok ? res : res.view;
    if (view) apply(view);
    return res;
  }
  async function refresh() {
    clearTimeout(timer);
    if (closed || !room) return;
    await send('duel_get', { p_room_id: seat >= 0 ? getNet().id : null });
    if (!closed) timer = setTimeout(refresh, seat >= 0 ? 2000 : away() < NEAR && !elsewhere() ? 5000 : 15000);
  }
  // Another player says something changed at the table: look now instead of waiting for the next check
  function poke() { if (!soon && (seat >= 0 || (away() < NEAR && !elsewhere()))) soon = setTimeout(() => { soon = 0; refresh(); }, 120); }
  async function act(fn, args) {
    if (busy) return { ok: false };
    busy = true; draw();
    const res = await send(fn, args);
    busy = false;
    if (res.ok) getNet().pokeDuel(); else if (res.message) log(res.message);
    draw(true);
    return res;
  }

  function apply(view) {
    if (closed || view.room !== room || (state && view.version < state.version)) return;
    const before = state;
    state = view;
    skew = Date.now() - view.serverNow;
    const mine = view.you - 1;
    if (mine !== seat) { if (mine < 0) stopWin(); seat = mine; picking = true; takeSeat(); }
    // A newly finished round is played out before the table moves on
    const fresh = view.last && before && view.phase !== 'wait' && (before.last?.round !== view.last.round || before.phase === 'wait');
    if (fresh && before.phase === 'fight') startReveal(view.last);
    else if (!reveal) settle();
    if (view.phase === 'fight' && before?.phase !== 'fight') { picking = false; swapping = false; reveal = null; settle(); }
    if (before && view.round !== before.round) swapping = false;
    if (view.phase !== 'done') stopWin();
    if (view.phase === 'done' && before?.phase === 'fight') { if (reveal) reveal.then = celebrate; else celebrate(); }
    draw();
  }
  function settle() {
    [0, 1].forEach(i => {
      const s = state?.seats[i];
      shown.cur[i] = s?.cur || 0;
      shown.hp[i] = (s?.team || []).map(c => c.hp);
    });
    syncCards();
  }
  function startReveal(last) {
    const now = reveal = { last, start: performance.now() };
    // A swapped-in card stands up first, then takes the blow
    if (last.played) [0, 1].forEach(i => { shown.cur[i] = last.played[i]; });
    const later = (ms, fn) => setTimeout(() => { if (!closed && reveal === now) fn(); }, ms);
    [0, 1].forEach(i => {
      const a = last.act[i], skill = SKILLS[a];
      pop(i, skill ? BY_ID[last.cards[i]].skill.name : MOVES[a], `wr-move ${skill ? 'skill' : a}`, -0.12);
      const note = NOTES[last.note?.[i]];
      later(450, () => {
        if (last.dmg[i]) pop(i, `-${last.dmg[i]}`, 'wr-hit', 0.14);
        else if (note || last.dodged[i]) pop(i, note || 'หลบได้!', 'wr-dodged', 0.14);
        if (note && last.dmg[i]) pop(i, note, 'wr-dodged', seat >= 0 && phone.matches ? -0.26 : 0.27); // on a phone the score is right above the card
      });
      if (last.heal?.[i]) later(750, () => pop(i, `+${last.heal[i]}`, 'wr-heal', 0.02));
    });
    later(500, () => { [0, 1].forEach(i => { const c = shown.cur[i], hp = state.seats[i]?.team?.[c]?.hp; if (hp !== undefined) shown.hp[i][c] = hp; }); drawScore(); });
    later(REVEAL_MS, () => { reveal = null; settle(); draw(true); now.then?.(); });
  }

  // ---------- The winner's moment: their card steps to the middle, rings spread over the floor, one line of text ----------
  function celebrate() {
    const r = state?.result;
    if (!r || (seat < 0 && (elsewhere() || away() > NEAR))) return;
    log(resultText(r));
    const i = r.winner - 1;
    const head = !r.winner ? 'เสมอกัน' : i === seat ? 'ชนะ' : seat >= 0 ? 'แพ้' : 'ผู้ชนะ';
    banner.className = `wr-win${r.winner && (i === seat || seat < 0) ? '' : ' quiet'}`;
    banner.replaceChildren(el('i'), el('b', '', head), el('span', '', !r.winner ? '' : i === seat ? (REASON[r.reason] || 'ประชันครั้งนี้เป็นของคุณ') : seat >= 0 ? `${r.name || 'ผู้เล่น'} ชนะครั้งนี้` : r.name || 'ผู้เล่น'), el('i'));
    banner.hidden = false;
    win = { i, start: performance.now() };
    root.classList.add('wr-celebrate');
    draw(true);
    setTimeout(() => root.classList.remove('wr-celebrate'), 1600);
    const mine = win;
    setTimeout(() => { if (win === mine && seat < 0) stopWin(); }, 5000); // players keep it until they choose what is next
  }
  function stopWin() {
    if (!win) return;
    win = null;
    banner.hidden = true;
    glow.show(-1);
    root.classList.remove('wr-celebrate');
  }
  const resultText = r => !r ? '' : `${r.winner ? `${r.name || 'ผู้เล่น'} ชนะการประชัน` : 'การประชันเสมอกัน'}${REASON[r.reason] ? ` (${REASON[r.reason]})` : ''}`;

  // ---------- Sitting ----------
  function takeSeat() {
    root.classList.toggle('wr-seated', seat >= 0);
    Object.assign(me, { vx: 0, vz: 0, vy: 0, y: 0 });
    if (seat >= 0) {
      const yaw = seat === 0 ? 0 : Math.PI;
      Object.assign(me, { x: at.x, z: at.z + side(seat) * SEAT_Z, yaw, camYaw: yaw, pitch: -0.12 });
      onSeat();
    } else if (away() < TABLE.clear) me.z = at.z + Math.sign(me.z - at.z || 1) * (TABLE.clear + 0.3);
  }
  function freeSeat() {
    if (!state || seat >= 0 || away() > REACH) return -1;
    const near = me.z >= at.z ? 0 : 1;
    if (state.phase === 'fight') return -1;
    return [near, 1 - near].find(i => !state.seats[i]?.rid) ?? -1;
  }
  async function sitDown() {
    const i = freeSeat();
    if (i < 0) return;
    await act('duel_sit', { p_seat: i + 1, p_room_id: getNet().id });
  }
  sit.onclick = sitDown;

  // ---------- Buttons and text ----------
  const button = (text, fn, cls = 'wr-btn') => { const b = el('button', cls, text); b.type = 'button'; b.disabled = busy; b.onclick = fn; return b; };
  const leaveBtn = text => button(text, () => act('duel_leave', {}));

  function drawPicker() {
    const own = Object.entries(engine.getState().owned).sort(([a, x], [b, y]) => engine.calcStats(b, y).power - engine.calcStats(a, x).power);
    picks = picks.filter(id => own.some(([k]) => k === id));
    const head = el('p', 'wr-duel-line', own.length < 4 ? `ต้องมีการ์ดต่างกันอย่างน้อย 4 แบบ (ตอนนี้มี ${own.length})` : `เลือกการ์ด 4 ใบ ตามลำดับที่จะลงสู้ (${picks.length}/4)`);
    const grid = el('div', 'wr-picks wr-duel-picks');
    own.forEach(([id, c]) => {
      const b = el('button', 'wr-pick'), at = picks.indexOf(id), s = duelCard(id, engine.calcStats(id, c));
      b.type = 'button';
      b.setAttribute('aria-pressed', String(at >= 0));
      const img = el('img'); img.src = cardArt(id, c.shiny).front; img.alt = '';
      b.append(img, el('span', '', BY_ID[id].name), el('small', '', `HP ${s.hp} • ATK ${s.atk}`), el('small', 'wr-kind', `สกิล${SKILLS[s.skill].tag}`), el('small', 'wr-kind', TRAITS[s.trait][0]));
      b.title = `สกิล: ${SKILLS[s.skill].hint}\n${TRAITS[s.trait][0]}: ${TRAITS[s.trait][1]}`;
      if (at >= 0) b.append(el('i', 'wr-order', String(at + 1)));
      b.onclick = () => { if (at >= 0) picks.splice(at, 1); else if (picks.length < 4) picks.push(id); draw(true); };
      grid.append(b);
    });
    const go = button('พร้อมประชัน', async () => { if ((await act('duel_ready', { p_cards: picks })).ok) { picking = false; draw(true); } }, 'wr-enter');
    go.disabled = busy || picks.length !== 4;
    const row = el('div', 'wr-duel-row');
    row.append(leaveBtn('ลุกจากโต๊ะ'), go);
    return [head, grid, row];
  }

  function draw(force) {
    drawScore();
    const mine = seat >= 0 && state?.seats[seat];
    box.hidden = !mine;
    if (!mine) { drawn = ''; return; }
    const other = state.seats[1 - seat];
    const mode = reveal ? 'reveal' : state.phase === 'fight' ? 'fight' : state.phase === 'done' && !picking ? 'done' : mine.ready ? 'ready' : 'pick';
    const key = [mode, busy, swapping, state.round, mine.mine, other?.chosen, other?.name, picks].join('|');
    if (!force && key === drawn) return;
    drawn = key;
    const scroll = box.querySelector('.wr-duel-picks')?.scrollTop || 0;
    if (mode === 'pick') box.replaceChildren(...drawPicker());
    if (mode === 'ready') { const row = el('div', 'wr-duel-row'); row.append(leaveBtn('ลุกจากโต๊ะ')); box.replaceChildren(el('p', 'wr-duel-line', other?.rid ? `รอ ${other.name} เลือกการ์ด…` : 'พร้อมแล้ว รอคู่แข่งมานั่งอีกฝั่ง'), row); }
    if (mode === 'fight' || mode === 'reveal') {
      const cur = Math.min(3, state.seats[seat].cur), card = mine.team[cur], locked = busy || mode === 'reveal' || !!mine.mine;
      // Two taps, because one slip of the thumb next to the moves would lose the duel
      const quit = button('ยอมแพ้', () => {
        if (quit.dataset.sure) { act('duel_leave', {}); return; }
        quit.dataset.sure = '1'; quit.textContent = 'แตะอีกครั้งเพื่อยอมแพ้';
        setTimeout(() => { delete quit.dataset.sure; quit.textContent = 'ยอมแพ้'; }, 3000);
      }, 'wr-btn wr-quit');
      if (swapping && !locked) {
        const row = el('div', 'wr-moves');
        mine.team.forEach((c, n) => {
          if (n === cur || c.hp <= 0) return;
          const b = button(BY_ID[c.cardId].name, () => { swapping = false; act('duel_act', { p_round: state.round, p_act: `swap${n}` }); }, 'wr-act swap');
          b.append(el('small', '', `HP ${c.hp}/${c.maxHp} • ${SKILLS[c.skill].tag}`));
          row.append(b);
        });
        box.replaceChildren(el('p', 'wr-duel-line', 'เลือกการ์ดที่จะลงแทน'), row, button('กลับ', () => { swapping = false; draw(true); }));
      } else {
        const row = el('div', 'wr-moves five');
        const add = (move, label, hint, off, fn) => {
          const b = button(label, fn || (() => act('duel_act', { p_round: state.round, p_act: move })), `wr-act ${move}`);
          b.append(el('small', '', hint));
          b.disabled = locked || !!off;
          b.setAttribute('aria-pressed', String(mode === 'fight' && !!mine.mine?.startsWith(move)));
          row.append(b);
        };
        const skill = SKILLS[card.skill], spare = mine.team.some((c, n) => n !== cur && c.hp > 0);
        add('attack', MOVES.attack, HINTS.attack);
        add('defend', MOVES.defend, mine.tired ? 'เพิ่งป้องกันไป รอบนี้กันได้น้อย' : HINTS.defend);
        add('dodge', MOVES.dodge, HINTS.dodge);
        add('skill', BY_ID[card.cardId].skill.name, `${skill.hint} • ใช้ ${skill.cost} พลัง`, mine.en < skill.cost);
        add('swap', MOVES.swap, HINTS.swap, !spare, () => { swapping = true; draw(true); });
        const text = mode === 'reveal' ? 'ผลของตานี้' : mine.mine ? 'รออีกฝ่ายเลือกท่า…' : `เลือกท่า • พลังงาน ${mine.en}/3`;
        box.replaceChildren(el('p', 'wr-duel-line', text), row, quit);
      }
    }
    if (mode === 'done') {
      const row = el('div', 'wr-duel-row');
      row.append(leaveBtn('ลุกจากโต๊ะ'), button('ประชันอีกครั้ง', () => { picking = true; stopWin(); draw(true); }, 'wr-enter'));
      box.replaceChildren(row); // the result itself is in the banner
    }
    const grid = box.querySelector('.wr-duel-picks');
    if (grid) grid.scrollTop = scroll;
  }

  // Names, health and time left; also for anyone watching nearby
  function drawScore() {
    const live = state && state.phase !== 'wait' && state.seats.every(s => s?.team?.length) && (seat >= 0 ? !(picking && state.phase === 'done') : away() < WATCH && !elsewhere()); // choosing cards for the next duel hides the old score
    hud.hidden = !live;
    if (!live) return;
    const order = seat === 1 ? [1, 0] : [0, 1]; // the player's own side is always on the left
    hud.replaceChildren(...order.flatMap((i, n) => {
      const s = state.seats[i], cur = Math.min(3, shown.cur[i]), c = s.team[cur], hp = shown.hp[i][cur] ?? 0;
      const col = el('div', 'wr-side');
      const bar = el('div', 'wr-hp'), fill = el('i');
      fill.style.width = `${Math.max(0, hp / c.maxHp * 100)}%`;
      if (hp / c.maxHp < 0.3) fill.className = 'low';
      bar.append(fill);
      const top = el('div', 'wr-side-top'), pips = el('span', 'wr-en');
      pips.setAttribute('aria-label', `พลังงาน ${s.en} จาก 3`);
      for (let k = 0; k < 3; k++) pips.append(el('i', k < s.en ? 'on' : ''));
      top.append(el('b', '', i === seat ? 'คุณ' : s.name || 'ออกไปแล้ว'), pips);
      const info = el('small', '', `HP ${hp}/${c.maxHp} • เหลือ ${shown.hp[i].filter(x => x > 0).length} ใบ • ${TRAITS[c.trait]?.[0] || ''}`);
      info.title = TRAITS[c.trait]?.[1] || '';
      col.append(top, el('span', '', BY_ID[c.cardId].name), bar, info);
      return n ? [el('div', 'wr-clock'), col] : [col];
    }));
    tickClock();
  }
  function tickClock() {
    const clock = hud.querySelector('.wr-clock');
    if (!clock || !state) return;
    const left = state.phase === 'fight' && state.deadline ? Math.max(0, Math.ceil((state.deadline + skew - Date.now()) / 1000)) : null;
    const text = left === null ? 'จบ' : String(Math.min(20, left));
    if (clock.textContent !== text) clock.textContent = text;
  }

  // ---------- Cards on the table ----------
  const keyOf = c => `${c.cardId}|${c.shiny}|${c.level}|${c.fuse}|${c.evo}`;
  function syncCards() {
    [0, 1].forEach(i => {
      const team = state?.seats[i]?.team || [];
      for (let n = 0; n < 4; n++) {
        const want = team[n] && shown.hp[i][n] > 0 ? keyOf(team[n]) : null, have = cards[i][n];
        if (have && have.key !== want) { leaving.push(have); cards[i][n] = null; }
        if (want && !cards[i][n]) {
          const card = new FloatingCard(showcase.lib, team[n], 0.6, false);
          card.key = want;
          card.lay = n !== shown.cur[i] ? 1 : 0; // 1 = lying on the table, 0 = standing in play
          space.add(card.outer);
          cards[i][n] = card;
        }
      }
    });
  }

  const point = new THREE.Vector3(), flat = new THREE.Quaternion(), up = new THREE.Quaternion(), euler = new THREE.Euler();
  // The two cards in play stand side by side as seen from where the viewer is, each toward its owner's side
  const spread = { x: -0.44, z: 0.1 };
  let flip = 1, fit = 1; // fit shrinks the pair on a narrow phone screen
  // On a phone the score and the buttons take most of the screen: the cards are sized and moved to stay in the gap between them
  const phone = matchMedia('(max-width: 720px), (pointer: coarse), (max-height: 480px)'), gap = { top: 0, bottom: 0, at: -1e9, shift: 0 };
  function measure(now) {
    if (now - gap.at < 150) return;
    gap.at = now;
    const top = root.getBoundingClientRect().top, h = scene.height;
    gap.top = hud.hidden || win ? 56 : hud.getBoundingClientRect().bottom - top;
    const boxTop = box.hidden ? h : box.getBoundingClientRect().top - top;
    gap.bottom = Math.min(boxTop, banner.hidden ? h : banner.getBoundingClientRect().top - top);
    root.style.setProperty('--duel-h', `${Math.round(h - boxTop)}px`);
  }
  function frameCards(dt) {
    const { camera, width: w, height: h } = scene;
    if (seat < 0 && elsewhere()) return false; // the view belongs to the table the player sits at
    if (seat < 0 || !phone.matches) { if (camera.view?.enabled) camera.clearViewOffset(); gap.shift = 0; return false; }
    measure(performance.now());
    const f = h / 2 / Math.tan(camera.fov * Math.PI / 360), room = Math.max(90, gap.bottom - gap.top - 14); // f: pixels per metre at 1 m
    const wide = Math.min(1, (w / 2 - 10) * 1.04 / (0.68 * f));
    fit = Math.min(wide, Math.max(0.28, room * 1.04 / (0.76 * f)));
    spread.x = -0.44 * wide; spread.z = 0.1;
    const y = h / 2 - f * Math.tan(Math.atan((1.24 - 0.06 * fit - camera.position.y) / SEAT_Z) + 0.12); // where the pair is without a shift, at the resting pitch
    const want = Math.max(-0.45 * h, Math.min(0.45 * h, y - (gap.top + gap.bottom) / 2));
    gap.shift += (want - gap.shift) * Math.min(1, dt * 8);
    camera.setViewOffset(w, h, 0, gap.shift, w, h);
    return true;
  }
  function aim(cam, dt) {
    if (frameCards(dt)) return;
    const { fov, aspect } = scene.camera;
    fit = seat >= 0 ? Math.min(1, Math.tan(fov * Math.PI / 360) * aspect * 1.05 / 0.7) : 1;
    if (seat >= 0) { spread.x = -0.44 * fit; spread.z = 0.1; return; }
    const d = Math.hypot(cam.x, cam.z) || 1, rx = cam.z / d, rz = -cam.x / d;
    flip += ((rz >= 0 ? 1 : -1) - flip) * Math.min(1, dt * 5);
    spread.x = rx * 0.44 * flip; spread.z = rz * 0.44 * flip;
  }
  const spot = i => [spread.x * side(i), 1.24, spread.z * side(i)];
  function pop(i, text, cls, lift) {
    const node = el('div', `wr-pop ${cls}`, text);
    const [x, y, z] = spot(i);
    node.at = [x, y + lift * Math.min(1, fit * 1.4), z];
    pops.append(node);
    setTimeout(() => node.remove(), REVEAL_MS);
  }

  const cam = new THREE.Vector3();
  let close = false;
  function update(now, dt) {
    const t = (Date.now() / 1000) % 3600;
    cam.copy(scene.camera.position).sub(space.position);
    if (close !== away() < NEAR) { close = !close; if (close && !elsewhere()) refresh(); } // walked up to it: see what is going on now
    aim(cam, dt);
    const age = reveal ? (now - reveal.start) / 1000 : 9;
    const since = win ? (now - win.start) / 1000 : 99, ease = v => { const q = Math.min(1, Math.max(0, v)); return q * q * (3 - 2 * q); };
    const lift = win && win.i >= 0 ? ease(since / 0.9) : 0, turn = ease((since - 0.1) / 1.9);
    glow.show(win && win.i >= 0 && !calm ? since : -1);
    [0, 1].forEach(i => cards[i].forEach((c, n) => {
      if (!c) return;
      c.grow = Math.min(1, c.grow + dt * 2.5);
      const beaten = win && win.i >= 0 && win.i !== i; // the losing side lies down
      c.lay += ((n !== shown.cur[i] || beaten ? 1 : 0) - c.lay) * Math.min(1, dt * 6);
      const k = c.lay, s = side(i), [ax, ay, az] = spot(i);
      const lunge = age < 0.7 ? Math.sin(Math.min(1, age / 0.7) * Math.PI) : 0;
      const move = n === shown.cur[i] && reveal ? reveal.last.act[i] : null;
      const strike = STRIKES.includes(move), reach = strike ? (move === 'burst' ? -1.05 : -0.85) * lunge : move === 'dodge' ? 0.45 * lunge : 0; // toward or away from the other card
      const x = ax * (1 + reach), z = az * (1 + reach);
      const y = ay + Math.sin(t * 1.6 + i * 2) * 0.02 + (move === 'dodge' ? 0.12 : move === 'heal' || move === 'foresee' ? 0.16 : 0) * lunge;
      c.outer.position.set(x + ((n - 1.5) * 0.31 * s - x) * k, y + (TABLE.h + 0.012 - y) * k, z + (s * 0.4 - z) * k);
      up.setFromEuler(euler.set(0, Math.atan2(cam.x - x, cam.z - z), 0));
      flat.setFromEuler(euler.set(-Math.PI / 2, 0, i === 0 ? 0 : Math.PI));
      c.outer.quaternion.slerpQuaternions(up, flat, k);
      const height = 0.6 * fit + (0.38 - 0.6 * fit) * k;
      c.outer.scale.setScalar(Math.max(0.001, height / 1.5 * c.grow * (move === 'defend' ? 1 - 0.08 * lunge : 1)));
      c.inner.rotation.set(0, (1 - k) * Math.sin(t * 0.8 + i) * 0.12, 0);
      if (lift && win.i === i && n === shown.cur[i]) { // the winning card: to the middle, facing the viewer, with one slow turn
        c.outer.position.lerp(point.set(0, 1.33, 0), lift);
        c.outer.quaternion.slerp(up.setFromEuler(euler.set(0, Math.atan2(cam.x, cam.z), 0)), lift);
        c.inner.rotation.y = c.inner.rotation.y * (1 - lift) + (calm ? 0 : turn * Math.PI * 2);
      } else if (lift) c.outer.scale.multiplyScalar(Math.max(0.001, 1 - lift)); // everything else leaves the table
      for (const extra of c.extras) extra.visible = k < 0.4;
      c.plate.visible = k < 0.4;
    }));
    for (let i = leaving.length - 1; i >= 0; i--) {
      const c = leaving[i];
      c.grow -= dt * 2.5;
      c.outer.scale.multiplyScalar(0.92);
      c.outer.position.y += dt * 0.4;
      if (c.grow <= 0) { c.dispose(); leaving.splice(i, 1); }
    }
    for (const node of pops.children) {
      point.set(...node.at).add(space.position).project(scene.camera);
      node.style.transform = `translate(${((point.x + 1) / 2 * scene.width).toFixed(1)}px, ${((1 - point.y) / 2 * scene.height).toFixed(1)}px) translate(-50%, -100%)`;
      node.hidden = point.z > 1;
    }
    const free = freeSeat();
    if (sit.hidden !== free < 0) sit.hidden = free < 0;
    if (free >= 0) { const text = `${matchMedia('(pointer: coarse)').matches ? '' : '[F] '}นั่งประชันการ์ด`; if (sit.textContent !== text) sit.textContent = text; }
    if ((update.at = (update.at || 0) + dt) > 0.5) { update.at = 0; drawScore(); }
  }

  return {
    at,
    get seated() { return seat >= 0; },
    get home() { return seat === 1 ? Math.PI : 0; }, // the way a seated player faces
    get free() { return freeSeat() >= 0; },
    // Seated players are drawn sitting, as long as they really are at their stool
    holds(id, pos) {
      const i = state ? state.seats.findIndex(s => s?.rid === id) : -1;
      return i >= 0 && Math.hypot(pos.x - at.x, pos.z - at.z - side(i) * SEAT_Z) < 0.4;
    },
    // Keeps standing players out of the table
    block() {
      const x = me.x - at.x, z = me.z - at.z, d = Math.hypot(x, z);
      if (d < TABLE.clear) { const k = TABLE.clear / (d || 1); me.x = at.x + x * k; me.z = at.z + (d ? z * k : TABLE.clear); }
    },
    key(code) {
      if (code === 'KeyF') { sitDown(); return true; }
      if (seat < 0) return false;
      const move = { Digit1: 'attack', Digit2: 'defend', Digit3: 'dodge', Digit4: 'skill', Digit5: 'swap' }[code];
      if (move) { if (swapping) { swapping = false; draw(true); } else box.querySelector(`.wr-act.${move}`)?.click(); } // a disabled button ignores this
      return true;
    },
    setRoom(r) { const n = r + 10 * number; if (n !== room) { stopWin(); room = n; state = null; seat = -1; settle(); takeSeat(); } refresh(); },
    poke, update,
    close() {
      closed = true;
      clearTimeout(timer); clearTimeout(soon);
      if (seat >= 0) { call('duel_leave', { p_room: room }).then(() => {}); getNet()?.pokeDuel(); }
      for (const c of [...cards.flat(), ...leaving]) c?.dispose();
      scene.camera.clearViewOffset();
      table.dispose(); glow.dispose(); space.removeFromParent();
    },
  };
}

// All the tables in the room, used by the room as if they were one
export function createDuel(options) {
  const { players } = options;
  const tables = TABLES.map((at, number) => createTable({ ...options, at, number, elsewhere: () => tables.some((t, n) => n !== number && t.seated) }));
  const mine = () => tables.find(t => t.seated);
  return {
    tables,
    get seated() { return !!mine(); },
    get home() { return mine()?.home ?? 0; },
    sitDrop: SIT_DROP,
    block() { tables.forEach(t => t.block()); },
    key(code) { return (mine() || tables.find(t => t.free) || tables[0]).key(code); },
    setRoom(n) { tables.forEach(t => t.setRoom(n)); },
    poke() { tables.forEach(t => t.poke()); },
    update(now, dt) {
      tables.forEach(t => t.update(now, dt));
      for (const [id, p] of players) p.holo.sitting = tables.some(t => t.holds(id, p.holo.group.position));
    },
    close() { tables.forEach(t => t.close()); },
  };
}
