// WHITE ROOM — the Card Showcase menu and the card detail window.
import { MODES, SIZE, cardArt } from './whiteroom-showcase.js?v=3';

const { RARITIES, BY_ID } = window.GameData;
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

// engine: GameEngine. getNet(): the live room connection. log(text): a line in the room's log.
export function createShowcaseUI({ root, engine, showcase, getNet, log, onOpen }) {
  const panel = el('section', 'wr-panel');
  panel.hidden = true;
  panel.setAttribute('aria-label', 'โชว์การ์ด');
  panel.innerHTML = `
    <header><h2>โชว์การ์ด</h2><button class="wr-btn" data-x>ปิด</button></header>
    <div class="wr-modes" role="group" aria-label="รูปแบบการโชว์">${Object.entries(MODES).map(([k, m]) => `<button class="wr-btn" data-mode="${k}">${m.label}</button>`).join('')}</div>
    <p class="wr-pick-note"></p>
    <div class="wr-picks"></div>
    <label>หมุนการ์ด<input type="range" data-spin min="0" max="360" step="5" value="0" /></label>
    <label>ขนาด<input type="range" data-size min="${SIZE.min * 100}" max="${SIZE.max * 100}" step="5" value="100" /></label>
    <p class="wr-panel-msg" role="status"></p>
    <footer><button class="wr-btn" data-hide disabled>ซ่อนการ์ด</button><button class="wr-enter" data-show disabled>โชว์การ์ด</button></footer>`;
  const detail = el('section', 'wr-detail');
  detail.hidden = true;
  detail.setAttribute('role', 'dialog');
  detail.setAttribute('aria-label', 'รายละเอียดการ์ด');
  root.append(panel, detail);
  const $ = s => panel.querySelector(s);

  let mode = 'single', picked = [], active = null, busy = false; // active = { mode, ids } while something is shown
  const say = text => { $('.wr-panel-msg').textContent = text; };

  function draw() {
    panel.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    const cards = Object.entries(engine.getState().owned)
      .sort(([a], [b]) => RARITIES[BY_ID[b].rarity].rank - RARITIES[BY_ID[a].rarity].rank);
    const owned = new Set(cards.map(([, c]) => c.instanceId));
    picked = picked.filter(id => owned.has(id)).slice(0, MODES[mode].max);
    const max = MODES[mode].max;
    $('.wr-pick-note').textContent = !cards.length ? 'ยังไม่มีการ์ดในคลัง กลับไปเปิดซองก่อน'
      : max > 1 ? `เลือกได้สูงสุด ${max} ใบ (เลือกแล้ว ${picked.length})` : 'เลือกการ์ด 1 ใบ';
    const scroll = $('.wr-picks').scrollTop;
    $('.wr-picks').replaceChildren(...cards.map(([cardId, own]) => {
      const b = el('button', 'wr-pick');
      const on = picked.includes(own.instanceId);
      const img = el('img');
      img.src = cardArt(cardId, own.shiny).front; img.alt = ''; img.loading = 'lazy';
      b.setAttribute('aria-pressed', String(on));
      b.append(img, el('span', '', BY_ID[cardId].name), el('small', '', `${RARITIES[BY_ID[cardId].rarity].grade} • Lv.${own.level}${own.shiny ? ' • SHINY' : ''}`));
      b.onclick = () => {
        if (on) picked = picked.filter(x => x !== own.instanceId);
        else picked = max === 1 ? [own.instanceId] : [...picked, own.instanceId].slice(-max);
        draw();
      };
      return b;
    }));
    $('.wr-picks').scrollTop = scroll;
    $('[data-show]').disabled = busy || !picked.length;
    $('[data-show]').textContent = active ? 'เปลี่ยนการ์ดที่โชว์' : 'โชว์การ์ด';
    $('[data-hide]').disabled = busy || !active;
  }

  const look = () => [Number($('[data-spin]').value) * Math.PI / 180, Number($('[data-size]').value) / 100];
  function announce(version) {
    const net = getNet(), [spin, size] = look();
    showcase.announce(net.id, [version, spin, size]);
    net.setShow([version, spin, size]);
  }
  let version = 0;
  const nextVersion = () => { version = Math.max(version + 1, Date.now()); return version; };

  // The server checks that every card belongs to this account before anyone can see it
  async function publish() {
    const res = await engine.setShowcase(getNet().id, active.mode, active.ids);
    if (res.ok) announce(nextVersion());
    return res;
  }
  async function hide() {
    active = null;
    announce(0);
    return engine.hideShowcase();
  }

  $('[data-show]').onclick = async () => {
    const before = active;
    busy = true; say('กำลังตรวจสอบการ์ด…');
    active = { mode, ids: [...picked] };
    draw();
    const res = await publish();
    if (!res.ok) active = before;
    busy = false;
    say(res.ok ? 'กำลังโชว์ให้ทุกคนในห้องเห็น' : res.message);
    if (res.ok) log('คุณกำลังโชว์การ์ด');
    draw();
  };
  $('[data-hide]').onclick = async () => { busy = true; draw(); await hide(); busy = false; say('ซ่อนการ์ดแล้ว'); draw(); };
  panel.querySelectorAll('[data-mode]').forEach(b => { b.onclick = () => { mode = b.dataset.mode; draw(); }; });
  let lookTimer = 0;
  for (const s of ['[data-spin]', '[data-size]']) $(s).oninput = () => {
    if (!active) return;
    showcase.announce(getNet().id, [version, ...look()]); // at once here, a few times a second for everyone else
    if (!lookTimer) lookTimer = setTimeout(() => { lookTimer = 0; if (active) getNet().setShow([version, ...look()]); }, 150);
  };

  function closeAll() {
    const was = !panel.hidden || !detail.hidden;
    panel.hidden = detail.hidden = true;
    return was;
  }
  $('[data-x]').onclick = closeAll;

  function inspect({ card, owner }) {
    const c = BY_ID[card.cardId], r = RARITIES[card.rarity], s = engine.calcStats(card.cardId, card);
    detail.replaceChildren();
    const img = el('img'); img.src = cardArt(card.cardId, card.shiny).front; img.alt = c.name;
    const info = el('div');
    const row = (k, v) => { const d = el('div', 'wr-stat'); d.append(el('span', '', k), el('strong', '', v)); return d; };
    info.append(el('h2', '', c.name), el('p', 'wr-owner', `เจ้าของ: ${owner}`),
      row('ความหายาก', `${r.grade} • ${r.label}${card.shiny ? ' • SHINY' : ''}`), row('เลเวล', String(card.level)),
      row('ขั้นวิวัฒนาการ', `${card.evo ? 'EVO แล้ว' : 'ยังไม่ EVO'}${card.fuse ? ` • ★${card.fuse}` : ''}`), row('ธาตุ', c.element),
      row('HP / ATK / SPD', `${s.hp} / ${s.atk} / ${s.spd}`));
    for (const [title, a] of [['สกิล', c.skill], ['Passive', c.passive]]) if (a) info.append(el('h3', '', `${title}: ${a.name}`), el('p', '', a.desc || ''));
    if (c.credit) info.append(el('p', 'wr-credit', c.credit));
    const x = el('button', 'wr-btn', 'ปิด');
    x.onclick = () => { detail.hidden = true; };
    detail.append(x, img, info);
    panel.hidden = true;
    detail.hidden = false;
    onOpen();
    x.focus();
  }

  return {
    inspect, closeAll,
    toggle() {
      if (!panel.hidden) { panel.hidden = true; return; }
      detail.hidden = true; panel.hidden = false;
      say(''); draw(); onOpen();
      engine.refresh().then(() => { if (!panel.hidden) draw(); });
    },
    // A new connection has a new room id, so the server must link the showcase to it again
    async sessionChanged() { if (active && !(await publish()).ok) { active = null; draw(); } },
    revoked() {
      active = null;
      getNet().setShow([0, 0, 1]);
      log('การ์ดที่โชว์ไม่อยู่ในคลังแล้ว จึงถูกนำออกจากห้อง');
      draw();
    },
    leave() { if (active) { active = null; engine.hideShowcase(); } },
  };
}
