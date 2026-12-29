// SSS CARD BATTLE — friends list, online status, notices and White Room invites.
// Works over the card game and inside White Room. Rules live in supabase/03_friends.sql.
(() => {
  const { RARITIES, BY_ID } = window.GameData;
  const call = window.GameServer.call;
  const BEAT_MS = 20000;       // tells friends this player is here, and collects notices
  const LIST_MS = 10000;       // how often an open list is refreshed
  const AWAY_MS = 5 * 60000;   // no input for this long shows "away"

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text; // names are always plain text
    return node;
  };
  const button = (text, onClick, cls = 'btn btn-sm') => {
    const b = el('button', cls, text);
    b.type = 'button';
    b.onclick = async () => { b.disabled = true; try { await onClick(); } finally { b.disabled = false; } };
    return b;
  };

  // ---------- Notices ----------
  const toasts = el('div', 'fr-toasts');
  toasts.setAttribute('role', 'status');
  document.body.append(toasts);
  function notify(text, actions = []) {
    const t = el('div', 'fr-toast');
    t.append(el('span', '', text));
    if (actions.length) {
      const row = el('div', 'fr-actions');
      for (const [label, act] of actions) row.append(button(label, async () => { await act(); t.remove(); }));
      t.append(row);
    }
    const x = button('×', () => t.remove(), 'fr-x');
    x.setAttribute('aria-label', 'ปิดการแจ้งเตือน');
    t.append(x);
    toasts.append(t);
    while (toasts.children.length > 4) toasts.firstChild.remove();
    setTimeout(() => t.remove(), actions.length ? 20000 : 6000);
  }

  function showNotice(n) {
    if (n.kind === 'request') notify(`${n.from} ขอเป็นเพื่อน`, [['รับ', () => act('friend_respond', { p_name: n.from, p_accept: true }, `เป็นเพื่อนกับ ${n.from} แล้ว`)], ['ปฏิเสธ', () => act('friend_respond', { p_name: n.from, p_accept: false })]]);
    if (n.kind === 'accepted') notify(`${n.from} รับคำขอเป็นเพื่อนแล้ว`);
    if (n.kind === 'declined') notify(`${n.from} ไม่รับคำขอเป็นเพื่อน`);
    if (n.kind === 'invite') notify(`${n.from} ชวนคุณเข้า WHITE ROOM`, [['ไปที่ห้อง', () => joinRoom(n.room || 1)]]);
  }
  function joinRoom(room) {
    close();
    if (!window.WhiteRoom) window.openWhiteRoomAt(room);
    else if ((window.WhiteRoom.net?.roomNo || 1) === room) notify('คุณอยู่ในห้องนี้แล้ว');
    else notify(`เพื่อนอยู่ห้องที่ ${room} ออกจากห้องนี้ก่อนแล้วกดคำชวนใหม่`);
  }

  // Runs one request, reports a failure, then redraws whatever is open
  async function act(fn, args, done) {
    const res = await call(fn, args);
    if (!res.ok) notify(res.message);
    else if (done) notify(done);
    await redraw();
    return res;
  }

  // ---------- Heartbeat ----------
  let lastInput = Date.now(), started = false, beatTimer = 0, requests = 0;
  for (const type of ['pointerdown', 'pointermove', 'keydown', 'touchstart']) addEventListener(type, () => {
    const wasAway = Date.now() - lastInput > AWAY_MS;
    lastInput = Date.now();
    if (wasAway) beat();
  }, { passive: true, capture: true });

  async function beat() {
    if (!started) return;
    clearTimeout(beatTimer);
    beatTimer = setTimeout(beat, BEAT_MS);
    if (!navigator.onLine) return;
    const res = await call('heartbeat', { p_activity: window.WhiteRoom ? 'room' : 'game', p_away: Date.now() - lastInput > AWAY_MS });
    if (!res.ok) return;
    setRequests(res.requests);
    res.notices.forEach(showNotice);
    if (res.notices.length && !panel.hidden) redraw();
  }
  function setRequests(n) {
    requests = n;
    document.querySelectorAll('[data-friend-badge]').forEach(b => { b.textContent = n; b.hidden = !n; });
  }
  document.addEventListener('sss:login', () => { started = true; beat(); });
  document.addEventListener('sss:activity', () => beat());
  addEventListener('online', () => beat());
  addEventListener('pageshow', e => { if (e.persisted) beat(); });

  // ---------- Panel ----------
  const panel = el('div', 'fr-shade');
  panel.hidden = true;
  panel.innerHTML = `
    <section class="fr-panel" role="dialog" aria-label="เพื่อน">
      <header><button class="btn btn-sm" data-back hidden>กลับ</button><h2>เพื่อน</h2><button class="btn btn-sm" data-close>ปิด</button></header>
      <form class="fr-search"><input maxlength="16" placeholder="ค้นหาชื่อผู้เล่น" aria-label="ค้นหาชื่อผู้เล่น" autocomplete="off" /><button class="btn btn-primary btn-sm" type="submit">ค้นหา</button></form>
      <div class="fr-body"></div>
    </section>`;
  document.body.append(panel);
  const $ = s => panel.querySelector(s);
  const body = $('.fr-body');
  let view = { name: 'list' }, listTimer = 0, drawNo = 0;

  const STATUS = { online: 'ออนไลน์', away: 'ไม่อยู่หน้าจอ', offline: 'ออฟไลน์' };
  function statusText(f, now) {
    if (f.status === 'offline') {
      if (!f.lastSeen) return 'ออฟไลน์';
      const min = Math.floor((now - f.lastSeen) / 60000);
      const ago = min < 1 ? 'เมื่อสักครู่' : min < 60 ? `${min} นาทีที่แล้ว` : min < 1440 ? `${Math.floor(min / 60)} ชม. ที่แล้ว` : `${Math.floor(min / 1440)} วันที่แล้ว`;
      return `ออฟไลน์ • เล่นล่าสุด ${ago}`;
    }
    return `${STATUS[f.status]} • ${f.activity === 'room' ? 'อยู่ใน WHITE ROOM' : 'กำลังเล่นเกมการ์ด'}`;
  }

  function person(name, status, sub, actions = []) {
    const row = el('div', 'fr-row');
    const open = el('button', 'fr-who');
    open.type = 'button';
    const face = el('span', 'fr-face', Array.from(name)[0].toUpperCase());
    if (status) { const dot = el('i', `fr-dot ${status}`); face.append(dot); }
    const text = el('span', 'fr-text');
    text.append(el('b', '', name));
    if (sub) text.append(el('small', '', sub));
    open.append(face, text);
    open.onclick = () => go({ name: 'profile', who: name });
    row.append(open);
    if (actions.length) { const box = el('div', 'fr-actions'); box.append(...actions); row.append(box); }
    return row;
  }
  const section = (title, rows) => { const s = el('section', 'fr-section'); s.append(el('h3', '', title), ...rows); return s; };

  const requestBtn = name => button('เพิ่มเพื่อน', () => act('friend_request', { p_name: name }, `ส่งคำขอเป็นเพื่อนถึง ${name} แล้ว`));
  const answerBtns = name => [button('รับ', () => act('friend_respond', { p_name: name, p_accept: true }), 'btn btn-primary btn-sm'), button('ปฏิเสธ', () => act('friend_respond', { p_name: name, p_accept: false }))];
  const cancelBtn = name => button('ยกเลิกคำขอ', () => act('friend_remove', { p_name: name }));
  const inviteBtn = name => button('ชวนเข้า WHITE ROOM', () => act('invite_friend', { p_name: name, p_room: window.WhiteRoom?.net?.roomNo || 1 }, `ชวน ${name} แล้ว`));
  const actionsFor = (relation, name) => relation === 'none' ? [requestBtn(name)] : relation === 'outgoing' ? [cancelBtn(name)] : relation === 'incoming' ? answerBtns(name) : [];

  async function listView() {
    const res = await call('friends_list');
    if (!res.ok) return [el('p', 'fr-note', res.message)];
    setRequests(res.incoming.length);
    const on = res.friends.filter(f => f.status !== 'offline'), off = res.friends.filter(f => f.status === 'offline');
    const rows = list => list.map(f => person(f.username, f.status, statusText(f, res.serverNow), f.status === 'offline' ? [] : [inviteShort(f.username)]));
    const out = [];
    if (res.incoming.length) out.push(section(`คำขอเป็นเพื่อน (${res.incoming.length})`, res.incoming.map(n => person(n, '', '', answerBtns(n)))));
    out.push(section(`ออนไลน์ (${on.length})`, on.length ? rows(on) : [el('p', 'fr-note', res.friends.length ? 'ยังไม่มีเพื่อนออนไลน์' : 'ยังไม่มีเพื่อน กดเพิ่มเพื่อนจากรายชื่อด้านล่าง หรือค้นหาชื่อด้านบน')]));
    const more = (res.suggested || []).map(n => person(n, '', '', [requestBtn(n)]));
    if (off.length) out.push(section(`ออฟไลน์ (${off.length})`, rows(off)));
    if (res.outgoing.length) out.push(section(`คำขอที่ส่งไป (${res.outgoing.length})`, res.outgoing.map(n => person(n, '', 'รออีกฝ่ายตอบ', [cancelBtn(n)]))));
    if (more.length) out.push(section('ผู้เล่นที่แอดได้', more));
    return out;
  }
  const inviteShort = name => { const b = inviteBtn(name); b.textContent = 'ชวน'; b.title = 'ชวนเข้า WHITE ROOM'; return b; };

  async function searchView({ query }) {
    const res = await call('search_players', { p_query: query });
    if (!res.ok) return [el('p', 'fr-note', res.message)];
    const words = { friend: 'เป็นเพื่อนกันแล้ว', outgoing: 'ส่งคำขอแล้ว', incoming: 'ขอเป็นเพื่อนกับคุณ', none: '' };
    return [section(`ผลค้นหา "${query}"`, res.players.length ? res.players.map(p => person(p.username, '', words[p.relation], actionsFor(p.relation, p.username)))
      : [el('p', 'fr-note', 'ไม่พบผู้เล่นชื่อนี้')])];
  }

  async function profileView({ who }) {
    const p = await call('player_profile', { p_name: who });
    if (!p.ok) return [el('p', 'fr-note', p.message)];
    const box = el('div', 'fr-profile');
    const stat = (k, v) => { const d = el('div', 'fr-stat'); d.append(el('span', '', k), el('strong', '', v)); return d; };
    const relation = { friend: 'เพื่อน', outgoing: 'ส่งคำขอแล้ว รอตอบ', incoming: 'ขอเป็นเพื่อนกับคุณ', none: 'ยังไม่ได้เป็นเพื่อน', self: 'คุณ' }[p.relation];
    box.append(person(p.username, p.status || '', p.status ? statusText(p, p.serverNow) : 'เห็นสถานะได้เมื่อเป็นเพื่อนกัน'));
    box.querySelector('.fr-who').disabled = true;
    box.append(stat('ความสัมพันธ์', relation), stat('การ์ดทั้งหมด', `${p.cards} ใบ (${p.kinds} แบบ)`));
    const card = p.featured && BY_ID[p.featured.cardId];
    if (card) {
      const r = RARITIES[p.featured.rarity];
      box.append(stat('ความหายากสูงสุด', `${r.grade} • ${r.label}`));
      const show = el('figure', 'fr-card'), img = el('img');
      img.src = (p.featured.shiny && (card.shinyPoster || card.shinyImg)) || card.img || window.GameVFX.fallbackArt(card);
      img.alt = '';
      const cap = el('figcaption');
      cap.append(el('small', '', 'การ์ดเด่น'), el('b', '', card.name), el('small', '', `Lv.${p.featured.level}${p.featured.shiny ? ' • SHINY' : ''}`));
      show.append(img, cap);
      box.append(show);
    }
    const acts = el('div', 'fr-actions');
    acts.append(...actionsFor(p.relation, p.username));
    if (p.relation === 'friend') {
      if (p.status !== 'offline') acts.append(inviteBtn(p.username));
      const remove = el('button', 'btn btn-sm', 'ลบเพื่อน');
      remove.type = 'button';
      remove.onclick = async () => { // a second press confirms
        if (!remove.dataset.sure) { remove.dataset.sure = '1'; remove.textContent = `ยืนยันลบ ${p.username}`; remove.classList.add('fr-danger'); return; }
        remove.disabled = true;
        view = { name: 'list' };
        await act('friend_remove', { p_name: p.username }, `ลบ ${p.username} ออกจากเพื่อนแล้ว`);
      };
      acts.append(remove);
    }
    box.append(acts);
    return [box];
  }

  async function redraw() {
    if (panel.hidden) return;
    const no = ++drawNo;
    clearTimeout(listTimer);
    const nodes = await { list: listView, search: searchView, profile: profileView }[view.name](view);
    if (no !== drawNo || panel.hidden) return; // a newer view replaced this one while it loaded
    $('[data-back]').hidden = view.name === 'list';
    $('h2').textContent = view.name === 'profile' ? 'โปรไฟล์' : 'เพื่อน';
    $('.fr-search').hidden = view.name === 'profile';
    const top = body.scrollTop;
    body.replaceChildren(...nodes);
    body.scrollTop = top;
    if (view.name === 'list') listTimer = setTimeout(redraw, LIST_MS);
  }
  let previous = { name: 'list' };
  function go(next) {
    if (next.name === 'profile') previous = view.name === 'profile' ? previous : view;
    view = next;
    body.replaceChildren(el('p', 'fr-note', 'กำลังโหลด…'));
    return redraw();
  }
  let opener = null;
  function open() {
    if (!started) return;
    opener = document.activeElement;
    document.exitPointerLock?.();
    panel.hidden = false;
    $('.fr-search input').value = '';
    go({ name: 'list' });
    $('[data-close]').focus();
  }
  function close() {
    if (panel.hidden) return;
    panel.hidden = true;
    clearTimeout(listTimer);
    opener?.focus?.();
  }
  $('[data-close]').onclick = close;
  $('[data-back]').onclick = () => go(view.name === 'profile' ? previous : { name: 'list' });
  panel.addEventListener('pointerdown', e => { if (e.target === panel) close(); });
  // Keys pressed here must not walk or jump in White Room behind the panel
  panel.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') close(); });
  $('.fr-search').onsubmit = e => {
    e.preventDefault();
    const query = $('.fr-search input').value.trim();
    go(query ? { name: 'search', query } : { name: 'list' });
  };

  for (const id of ['sb-friends-btn', 'btn-friends']) document.getElementById(id).addEventListener('click', open);
  window.GameFriends = { open, close, badge: () => requests };
})();
