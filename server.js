// SSS CARD BATTLE — accounts and server connection.
// Coins, cards, pack rolls, sales and rewards are decided by the database (see supabase/01_schema.sql).
// This file sends requests and mirrors the answers into GameEngine's state. Editing that state in the
// browser changes only what this browser shows.
(() => {
  const E = window.GameEngine;
  const { PACKS, STAGES } = window.GameData;
  // The publishable key is meant to be public. It can only call the functions granted in the schema.
  const URL = 'https://cppgqhohahaalsnbubqx.supabase.co';
  const KEY = 'sb_publishable_VPhjpxGKoY9-lKvoEecVGg_MeQKe2j9';
  const OFFLINE = 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง';
  const db = window.supabase?.createClient(URL, KEY, { auth: { detectSessionInUrl: false } });

  // Tell friends at once when the page closes. This is best effort: silence for 90 seconds has the same result.
  let token = null;
  db?.auth.onAuthStateChange((_event, session) => { token = session?.access_token || null; });
  addEventListener('pagehide', () => {
    if (token) fetch(`${URL}/rest/v1/rpc/go_offline`, {
      method: 'POST', keepalive: true, body: '{}',
      headers: { apikey: KEY, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    }).catch(() => {});
  });

  // ---------- Requests, one at a time so answers are applied in order ----------
  let queue = Promise.resolve();
  let syncedAt = 0;

  function apply(server) {
    const skew = Date.now() - server.serverNow; // timers on screen use this device's clock
    const shift = list => list.map(a => ({ ...a, expiresAt: a.expiresAt + skew }));
    for (const card of Object.values(server.owned)) card.fatigueUpdatedAt = Date.now();
    if (server.missions) server.missions.resetAt += skew;
    for (const m of server.mails || []) m.at += skew;
    Object.assign(E.getState(), server, {
      myAuctions: shift(server.myAuctions),
      marketAuctions: shift(server.marketAuctions),
    });
    syncedAt = Date.now();
  }

  function call(fn, args) {
    const run = queue.then(async () => {
      if (!db) return { ok: false, message: OFFLINE };
      try {
        const { data, error, status } = await db.rpc(fn, args);
        if (error) {
          console.warn('[server]', fn, status, error.message);
          if (status === 401 || status === 403) showGate('login', 'กรุณาล็อกอินใหม่');
          return { ok: false, message: OFFLINE };
        }
        if (data.state) apply(data.state);
        return data;
      } catch (err) {
        console.warn('[server]', fn, err);
        return { ok: false, message: OFFLINE };
      }
    });
    queue = run.catch(() => {});
    return run;
  }

  // ---------- Server-backed versions of the engine's actions (all return promises) ----------
  async function openPack(packId, qty = 1) {
    const res = await call('open_pack', { p_pack: packId, p_qty: qty });
    return res.ok ? { ...res, pack: PACKS.find(p => p.id === packId) } : res;
  }

  async function toggleDeck(cardId) {
    const deck = [...E.getState().deck];
    const at = deck.indexOf(cardId);
    if (at >= 0) {
      if (deck.length <= 1) return { ok: false, message: 'ทีมต้องมีการ์ดอย่างน้อย 1 ใบ' };
      deck.splice(at, 1);
    } else {
      if (deck.length >= 4) return { ok: false, message: 'ทีมเต็ม 4 ใบแล้ว (กดการ์ดในทีมเพื่อถอดออกก่อน)' };
      deck.push(cardId);
    }
    return call('set_deck', { p_deck: deck });
  }

  // Called while drawing, so it fills the team at once and saves in the background
  function autoFillDeck() {
    const st = E.getState();
    const owned = Object.keys(st.owned);
    if (!st.deck.length && owned.length) {
      st.deck = owned.sort((a, b) => E.calcStats(b).power - E.calcStats(a).power).slice(0, 4);
      call('set_deck', { p_deck: st.deck });
    }
    return st.deck;
  }

  let runStartedAt = 0;
  async function startStage(stageId, team) {
    const res = await call('start_stage', { p_stage: stageId, p_team: team });
    runStartedAt = Date.now();
    return res;
  }
  async function finishStage(run, won, stageId) {
    // The server refuses wins reported within 2 seconds of the start
    const wait = won ? 2300 - (Date.now() - runStartedAt) : 0;
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    const res = await call('finish_stage', { p_run: run, p_won: won });
    const stage = STAGES.find(s => s.id === stageId);
    return { ...res, coins: res.coins || 0, droppedItem: res.droppedItem ? stage?.dropItemName || res.droppedItem : null };
  }

  let refreshing = false;
  async function refresh() {
    if (refreshing) return;
    refreshing = true;
    const res = await call('get_state');
    refreshing = false;
    if (res.ok) E.onChange?.(res);
    return res;
  }
  // Runs with every redraw: when one of the player's auctions has just ended, ask the server to return the card
  function resolveExpiredAuctions() {
    const ended = E.getState().myAuctions.some(a => a.status === 'active' && a.expiresAt < Date.now() - 1000);
    if (ended && Date.now() - syncedAt > 10000) refresh();
    return [];
  }

  window.GameServer = { call };
  Object.assign(E, {
    openPack, toggleDeck, autoFillDeck, startStage, finishStage, resolveExpiredAuctions, refresh,
    sellCard: (cardId, _mode, includeLast) => call('sell_card', { p_card: cardId, p_include_last: !!includeLast }),
    toggleLock: cardId => call('set_lock', { p_card: cardId, p_locked: !E.getState().owned[cardId]?.locked }),
    restCard: cardId => call('rest_cards', { p_card: cardId }),
    restAllCards: () => call('rest_cards', { p_card: null }),
    listCardForAuction: (cardId, price) => call('list_auction', { p_card: cardId, p_price: Math.floor(Number(price) || 0) }),
    ensureMarketAuctions: force => call('refresh_market', { p_force: !!force }),
    buyMarketAuction: offerId => call('buy_market', { p_offer: offerId }),
    claimBonus: () => call('claim_bonus'),
    claimMission: goal => call('claim_mission', { p_goal: goal }),
    claimMail: id => call('claim_mail', { p_id: id }),
    // White Room showcase. roomId is the player's id in the room; cards are named by their own instance ids.
    setShowcase: (roomId, mode, instanceIds) => call('set_showcase', { p_room_id: roomId, p_mode: mode, p_instances: instanceIds }),
    hideShowcase: () => call('hide_showcase'),
    getShowcases: roomIds => call('get_showcases', { p_room_ids: roomIds }),
  });

  // Another tab or device may have played in the meantime
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && E.getState().username && Date.now() - syncedAt > 30000) refresh();
  });

  // ---------- Sign-in screen ----------
  const TEXT = {
    login: { title: 'เข้าสู่ระบบ', button: 'เข้าสู่ระบบ', swap: 'ยังไม่มีบัญชี? สมัครใหม่' },
    signup: { title: 'สมัครบัญชีใหม่', button: 'สมัครและเริ่มเล่น', swap: 'มีบัญชีแล้ว? เข้าสู่ระบบ' },
    name: { title: 'ตั้งชื่อผู้เล่น', button: 'เริ่มเล่น', swap: 'ใช้บัญชีอื่น' },
    loading: { title: 'กำลังเชื่อมต่อ…' },
    retry: { title: 'เชื่อมต่อไม่ได้', button: 'ลองใหม่', swap: 'ใช้บัญชีอื่น' },
  };
  const AUTH_ERRORS = {
    invalid_credentials: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
    user_already_exists: 'อีเมลนี้มีบัญชีแล้ว ให้เข้าสู่ระบบแทน',
    email_exists: 'อีเมลนี้มีบัญชีแล้ว ให้เข้าสู่ระบบแทน',
    weak_password: 'รหัสผ่านเดาง่ายเกินไป ลองให้ยาวขึ้น',
    email_address_invalid: 'รูปแบบอีเมลไม่ถูกต้อง',
    validation_failed: 'รูปแบบอีเมลไม่ถูกต้อง',
    over_request_rate_limit: 'ลองบ่อยเกินไป รอสักครู่แล้วลองใหม่',
  };
  let gate = null, mode = 'loading';

  function showGate(next, message = '') {
    mode = next;
    if (!gate) {
      gate = document.createElement('div');
      gate.className = 'auth-gate';
      gate.innerHTML = `
        <form class="auth-box">
          <div class="auth-brand"><span class="sb-logo-box">SSS</span><span class="sb-wordmark">CARD BATTLE</span></div>
          <h1></h1>
          <label data-for="login signup">อีเมล<input name="email" type="email" autocomplete="email" maxlength="200" /></label>
          <label data-for="login signup">รหัสผ่าน<input name="password" type="password" minlength="8" maxlength="72" /></label>
          <label data-for="signup name">ชื่อผู้เล่น<input name="username" autocomplete="nickname" minlength="3" maxlength="16" />
            <small>3-16 ตัว ใช้ไทย อังกฤษ ตัวเลข และ _ ผู้เล่นอื่นจะเห็นชื่อนี้</small></label>
          <p class="auth-error" role="alert"></p>
          <button class="buy-cta" type="submit"></button>
          <button class="auth-swap" type="button"></button>
          <p class="auth-note" data-for="signup">รหัสผ่านอย่างน้อย 8 ตัว และอย่าใช้ซ้ำกับเว็บอื่น อีเมลใช้ล็อกอินเท่านั้น ผู้เล่นอื่นไม่เห็น ระบบบัญชีเริ่มสะสมการ์ดใหม่ ไม่ได้ดึงการ์ดเดิมในเครื่องนี้มา</p>
        </form>`;
      document.body.append(gate);
      gate.querySelector('form').addEventListener('submit', submit);
      gate.querySelector('.auth-swap').addEventListener('click', async () => {
        if (mode === 'login' || mode === 'signup') return showGate(mode === 'login' ? 'signup' : 'login');
        await db?.auth.signOut({ scope: 'local' });
        showGate('login');
      });
    }
    const t = TEXT[mode];
    gate.querySelector('h1').textContent = t.title;
    gate.querySelectorAll('[data-for]').forEach(el => {
      const used = el.dataset.for.split(' ').includes(mode);
      el.hidden = !used;
      const input = el.querySelector('input');
      if (input) { input.disabled = !used; input.required = used; }
    });
    gate.querySelector('[name=password]').autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
    const [ok, swap] = [gate.querySelector('[type=submit]'), gate.querySelector('.auth-swap')];
    ok.hidden = !t.button; ok.textContent = t.button || ''; ok.disabled = false;
    swap.hidden = !t.swap; swap.textContent = t.swap || '';
    gate.querySelector('.auth-error').textContent = message;
  }

  async function submit(e) {
    e.preventDefault();
    const form = e.target, button = form.querySelector('[type=submit]');
    const value = n => form.elements[n].value.trim();
    const fail = message => { form.querySelector('.auth-error').textContent = message; button.disabled = false; };
    if (!db) return location.reload();
    button.disabled = true;
    form.querySelector('.auth-error').textContent = '';
    if (mode === 'retry') return enter();
    if (mode === 'login' || mode === 'signup') {
      const credentials = { email: value('email'), password: form.elements.password.value };
      const { data, error } = await (mode === 'login' ? db.auth.signInWithPassword(credentials) : db.auth.signUp(credentials));
      if (error) return fail(AUTH_ERRORS[error.code] || (error.status ? `ทำรายการไม่สำเร็จ (${error.code || error.status})` : OFFLINE));
      if (!data.session) return fail('สมัครแล้ว แต่ต้องยืนยันอีเมลก่อนเข้าสู่ระบบ');
      form.elements.password.value = '';
      if (mode === 'login') return enter();
    }
    const res = await call('create_player', { p_username: value('username') });
    if (!res.ok) { showGate('name', res.message); return; }
    enter();
  }

  async function enter() {
    if (!gate) showGate('loading');
    const res = await call('get_state');
    if (res.ok) {
      gate?.remove();
      gate = null;
      document.getElementById('sb-user-name').textContent = E.getState().username;
      E.onChange?.(res);
      document.dispatchEvent(new Event('sss:login'));
    } else if (res.needsPlayer) showGate('name');
    else if (mode !== 'login') showGate('retry', res.message);
  }

  document.getElementById('sb-logout').addEventListener('click', async () => {
    await call('go_offline');
    await db.auth.signOut({ scope: 'local' });
    location.reload(); // clears every trace of the account from the page
  });

  async function start() {
    showGate('loading');
    if (!db) return showGate('retry', OFFLINE);
    const { data } = await db.auth.getSession();
    if (data.session) enter(); else showGate('login');
  }
  // ui.js sets E.onChange while loading, just after this file
  document.addEventListener('DOMContentLoaded', start);
})();
