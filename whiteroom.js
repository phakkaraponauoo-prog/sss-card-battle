// WHITE ROOM — first-person controls, chat, player list and emotes.
// Loaded on demand by whiteroom-launcher.js.
import { WhiteRoomScene, EYE, clampToRoom } from './whiteroom-scene.js?v=3';
import { RoomNet, cleanText, NAME_MAX, CHAT_MAX, EMOTES } from './whiteroom-net.js?v=5';
import { Showcase } from './whiteroom-showcase.js?v=4';
import { createShowcaseUI } from './whiteroom-showcase-ui.js?v=4';
import { createDuel } from './whiteroom-duel.js?v=6';
import { createPlay } from './whiteroom-play.js?v=2';
import { createHosts } from './whiteroom-host.js?v=4';

const SPEED = 4.2, JUMP = 5, GRAVITY = 14;
const GREET_RANGE = 4.5;
const EMOTE_LABEL = { wave: 'โบกมือ', bow: 'โค้ง', clap: 'ปรบมือ', dance: 'เต้น', cheer: 'เย้!' };
// Haru's model asks for its maker to be named wherever it is used
const CREDIT = 'ฮารุดัดแปลงจากโมเดล <a href="https://sketchfab.com/3d-models/maid-style-anime-11feebc8120f4a7fa678be8e1667f4fd" target="_blank" rel="noopener">Maid Style Anime</a> โดย neutralize (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>)';
const STATUS = {
  connecting: 'กำลังเชื่อมต่อ…', online: '', offline: 'อินเทอร์เน็ตหลุด กำลังรอเชื่อมต่อใหม่',
  unreachable: 'เชื่อมต่อห้องไม่ได้ ลองออกแล้วเข้าใหม่', full: 'ห้องเต็มทุกห้อง ลองใหม่ภายหลัง',
};

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text; // names and chat are always plain text
  return node;
};

export function openWhiteRoom({ name, room, onClose } = {}) {
  const root = el('div', 'wr');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'WHITE ROOM');
  root.innerHTML = `
    <canvas class="wr-canvas"></canvas>
    <div class="wr-tags"></div>
    <div class="wr-cross" hidden></div>
    <div class="wr-top">
      <button class="wr-btn" data-act="exit">กลับสู่เกมการ์ด</button>
      <span class="wr-status" role="status"></span>
      <button class="wr-btn" data-act="friends">เพื่อน <b data-friend-badge class="fr-badge" hidden></b></button>
      <button class="wr-btn" data-act="cards" hidden>โชว์การ์ด</button>
      <button class="wr-btn" data-act="list" aria-expanded="false" hidden></button>
    </div>
    <div class="wr-list" hidden></div>
    <button class="wr-greet" data-act="greet" hidden></button>
    <div class="wr-hint" hidden></div>
    <div class="wr-log" aria-live="polite"></div>
    <div class="wr-bottom" hidden>
      <form class="wr-chat"><input maxlength="${CHAT_MAX}" placeholder="พิมพ์ข้อความ (Enter)" aria-label="ข้อความแชต" enterkeyhint="send" autocomplete="off" /></form>
      <div class="wr-emotes">${EMOTES.map((e, i) => `<button class="wr-btn" data-emote="${e}" title="กด ${i + 1}">${EMOTE_LABEL[e]}</button>`).join('')}</div>
    </div>
    <div class="wr-stick" hidden><i></i></div>
    <button class="wr-jump" data-act="jump" hidden>กระโดด</button>
    <form class="wr-gate">
      <h2>WHITE ROOM</h2>
      <label>ชื่อที่ผู้เล่นอื่นจะเห็น<input name="name" maxlength="${NAME_MAX}" autocomplete="off" required /></label>
      <button class="wr-enter" type="submit">เข้าห้อง</button>
      <p>ผู้เล่นเชื่อมต่อถึงกันโดยตรง คนในห้องจึงอาจเห็นที่อยู่ IP ของกันได้ ถ้าต่อตรงไม่ได้ ข้อความจะส่งผ่านเซิร์ฟเวอร์สาธารณะ อย่าแชร์ข้อมูลส่วนตัวในแชต</p>
      <p class="wr-credit">${CREDIT}</p>
    </form>`;
  document.body.append(root);
  const $ = sel => root.querySelector(sel);
  const canvas = $('.wr-canvas'), tags = $('.wr-tags'), chatInput = $('.wr-chat input');
  const touch = matchMedia('(pointer: coarse)').matches;
  const prevOverflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = 'hidden';

  let scene;
  try { scene = new WhiteRoomScene(canvas); }
  catch (err) { document.documentElement.style.overflow = prevOverflow; root.remove(); throw err; }

  const ac = new AbortController();
  const on = (target, type, fn, opts = {}) => target.addEventListener(type, fn, { signal: ac.signal, ...opts });
  const players = new Map(); // id -> { name, holo, tag, bubble, bubbleUntil, muted, greetedAt }
  const keys = new Set();
  const me = { x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, yaw: 0, pitch: 0, camYaw: 0, camPitch: 0, bob: 0 };
  const stick = { x: 0, y: 0 };
  let net = null, netState = '', myName = '', entered = false, closed = false, focusId = null, jumpQueued = false, raf = 0, last = performance.now();

  const showcase = new Showcase({
    scene, server: window.GameEngine,
    poseOf(id) {
      if (id === net?.id) return { x: me.x, y: me.y, z: me.z, yaw: me.camYaw };
      const g = players.get(id)?.holo.group;
      return g?.visible ? { x: g.position.x, y: g.position.y, z: g.position.z, yaw: g.rotation.y } : null;
    },
    onRevoked: () => cardsUI.revoked(),
  });
  const cardsUI = createShowcaseUI({
    root, engine: window.GameEngine, showcase, log, getNet: () => net,
    onOpen() { keys.clear(); if (document.pointerLockElement === canvas) document.exitPointerLock(); },
  });

  const duel = createDuel({
    root, scene, showcase, engine: window.GameEngine, me, players, log, getNet: () => net,
    onSeat() { keys.clear(); stick.x = stick.y = 0; cardsUI.closeAll(); if (document.pointerLockElement === canvas) document.exitPointerLock(); },
  });

  const play = createPlay({
    root, scene, engine: window.GameEngine, me, players, log, touch,
    onFish() { keys.clear(); stick.x = stick.y = 0; cardsUI.closeAll(); },
  });

  const host = createHosts({ root, scene, me, players, busy: () => duel.seated || play.fishing });

  // ---------- Text on screen ----------
  function log(text, name) {
    const line = el('div', name ? '' : 'wr-sys');
    if (name) line.append(el('b', '', name), ' ');
    line.append(text);
    $('.wr-log').append(line);
    while ($('.wr-log').children.length > 6) $('.wr-log').firstChild.remove();
    setTimeout(() => line.remove(), 14000);
  }

  function showStatus() {
    const alone = netState === 'online' && players.size === 0;
    $('.wr-status').textContent = alone ? 'ยังไม่มีผู้เล่นอื่นในห้องตอนนี้' : STATUS[netState] ?? '';
  }

  function renderList() {
    showStatus();
    const btn = $('[data-act=list]'), list = $('.wr-list');
    btn.textContent = `ออนไลน์ ${players.size + 1}`;
    if (list.hidden) return;
    list.replaceChildren();
    const mine = el('div', 'wr-row');
    mine.append(el('span', '', `${myName} (คุณ)`));
    list.append(mine);
    for (const [id, p] of players) {
      const row = el('div', 'wr-row');
      const greet = el('button', 'wr-btn', 'ทักทาย');
      greet.onclick = () => greetPlayer(id);
      const mute = el('button', 'wr-btn', p.muted ? 'เลิกซ่อนแชต' : 'ซ่อนแชต');
      mute.onclick = () => { p.muted = !p.muted; if (p.muted) p.bubbleUntil = 0; renderList(); };
      row.append(el('span', '', p.name), greet, mute);
      list.append(row);
    }
    const credit = el('p', 'wr-credit'); credit.innerHTML = CREDIT; list.append(credit);
  }

  // ---------- Network events ----------
  const events = {
    session(id) {
      if (showcase.selfId) showcase.remove(showcase.selfId);
      showcase.selfId = id;
      queueMicrotask(() => { cardsUI.sessionChanged(); duel.setRoom(net.roomNo); });
    },
    show(id, state) { showcase.announce(id, state); },
    duel() { duel.poke(); },
    status(state) { netState = state; showStatus(); },
    join(id) {
      const tag = el('div', 'wr-tag');
      const bubble = el('div', 'wr-bubble');
      const name = el('div', 'wr-name', 'Player');
      bubble.hidden = true;
      tag.hidden = true;
      tag.append(bubble, name);
      tags.append(tag);
      players.set(id, { name: 'Player', known: false, holo: scene.addPlayer(id), tag, bubble, nameEl: name, bubbleUntil: 0, muted: false, greetedAt: -1e9, iGreetedAt: -1e9 });
      renderList();
    },
    profile(id, name) {
      const p = players.get(id);
      p.name = name;
      p.nameEl.textContent = name;
      if (!p.known) { p.known = true; log(`${name} เข้ามาในห้อง`); host.welcome(id, name); }
      renderList();
    },
    leave(id) {
      const p = players.get(id);
      if (!p) return;
      showcase.remove(id);
      p.holo.leaving = true; // fades out, then the scene removes it
      p.tag.remove();
      players.delete(id);
      if (p.known) log(`${p.name} ออกจากห้อง`);
      renderList();
    },
    move(id, pose, viaRelay) { players.get(id).holo.push(pose, performance.now(), viaRelay); },
    chat(id, text) {
      const p = players.get(id);
      if (p.muted) return;
      p.bubble.textContent = text;
      p.bubbleUntil = performance.now() + 4000 + text.length * 60;
      log(text, p.name);
    },
    emote(id, name) { players.get(id).holo.play(name, performance.now()); },
    greet(id) {
      const p = players.get(id), now = performance.now();
      p.greetedAt = now;
      p.holo.play('wave', now);
      if (now - p.iGreetedAt < 8000) { p.holo.sparkle(); log(`คุณกับ ${p.name} ทักทายกันแล้ว`); }
      else log(`${p.name} ทักทายคุณ`);
    },
  };

  // ---------- Player actions ----------
  function doEmote(name) { if (net?.emote(name)) log(`คุณ: ${EMOTE_LABEL[name]}`); }
  function greetPlayer(id) {
    const p = players.get(id), now = performance.now();
    if (!p || now - p.iGreetedAt < 1500 || !net.greet(id)) return;
    p.iGreetedAt = now;
    if (now - p.greetedAt < 8000) { p.holo.sparkle(); log(`คุณกับ ${p.name} ทักทายกันแล้ว`); }
    else log(`คุณทักทาย ${p.name}`);
  }
  function lockPointer() {
    if (touch || !entered || document.pointerLockElement === canvas) return;
    try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch {} // dragging still works without it
  }
  function updateHint() {
    const locked = document.pointerLockElement === canvas;
    $('.wr-cross').hidden = !entered || touch;
    $('.wr-hint').hidden = !entered || touch || locked;
    $('.wr-hint').textContent = 'คลิกในห้องเพื่อหันกล้อง • WASD เดิน • Space กระโดด • Enter แชต • 1–5 ท่าทาง • E ทักทาย • F นั่งโต๊ะ ตกปลา หรือกดน้ำ • คลิกการ์ดที่ลอยอยู่เพื่อดูรายละเอียด';
  }

  on($('.wr-gate'), 'submit', e => {
    e.preventDefault();
    myName = cleanText($('.wr-gate input').value, NAME_MAX);
    if (!myName) return;
    entered = true;
    $('.wr-gate').remove();
    for (const sel of ['[data-act=list]', '[data-act=cards]', '.wr-bottom']) $(sel).hidden = false;
    $('.wr-stick').hidden = $('.wr-jump').hidden = !touch;
    // Spread arrivals out so players do not appear inside one another
    const angle = Math.random() * Math.PI * 2;
    me.x = Math.sin(angle) * 5; me.z = Math.cos(angle) * 5;
    me.yaw = me.camYaw = angle; // face the centre
    net = new RoomNet(events, { room });
    net.setPose(me.x, me.y, me.z, me.yaw, me.pitch);
    net.connect(myName);
    host.enter(myName);
    renderList();
    updateHint();
    canvas.focus();
    lockPointer();
  });

  on($('.wr-chat'), 'submit', e => {
    e.preventDefault();
    const text = cleanText(chatInput.value, CHAT_MAX);
    if (text) {
      if (!net.chat(text)) { log('ส่งข้อความเร็วเกินไป รอสักครู่'); return; }
      log(text, myName);
    }
    chatInput.value = '';
    chatInput.blur();
    lockPointer();
  });

  on(root, 'click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.emote) doEmote(btn.dataset.emote);
    if (btn.dataset.act === 'exit') close();
    if (btn.dataset.act === 'greet' && focusId) greetPlayer(focusId);
    if (btn.dataset.act === 'friends') { keys.clear(); window.GameFriends.open(); }
    if (btn.dataset.act === 'cards') cardsUI.toggle();
    if (btn.dataset.act === 'list') {
      const list = $('.wr-list');
      list.hidden = !list.hidden;
      btn.setAttribute('aria-expanded', String(!list.hidden));
      renderList();
    }
    if (btn.type !== 'submit') btn.blur(); // so Space jumps instead of pressing the button again
  });

  // ---------- Keyboard (physical keys, so WASD also works on a Thai layout) ----------
  on(window, 'keydown', e => {
    if (!entered || e.isComposing) return;
    if (document.activeElement === chatInput) { if (e.code === 'Escape') chatInput.blur(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' && (cardsUI.closeAll() || play.escape())) return;
    if (e.target.closest?.('input')) return; // sliders use the arrow keys themselves
    if (!duel.seated && !e.repeat && play.key(e.code, true)) { e.preventDefault(); return; }
    if (play.fishing && e.code === 'Space') { e.preventDefault(); return; }
    if (e.code === 'Enter') {
      if (e.target.closest?.('button')) return;
      e.preventDefault(); keys.clear(); document.exitPointerLock?.(); chatInput.focus(); return;
    }
    if (e.code === 'Space') { if (e.target.closest?.('button')) return; e.preventDefault(); if (!e.repeat) jumpQueued = true; }
    if (e.repeat) return;
    if (duel.key(e.code)) return;
    if (e.code === 'KeyE' && focusId) greetPlayer(focusId);
    const n = /^Digit([1-5])$/.exec(e.code);
    if (n) doEmote(EMOTES[n[1] - 1]);
    keys.add(e.code);
  });
  on(window, 'keyup', e => { keys.delete(e.code); play.key(e.code, false); });
  on(window, 'blur', () => { keys.clear(); stick.x = stick.y = 0; play.release(); });

  // ---------- Looking around ----------
  const turn = (dx, dy, k) => {
    me.yaw -= dx * k;
    me.pitch = Math.max(-1.45, Math.min(1.45, me.pitch - dy * k));
  };
  on(document, 'pointerlockchange', updateHint);
  on(document, 'mousemove', e => {
    // Some browsers report one huge jump right after locking the pointer
    if (document.pointerLockElement === canvas && Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) turn(e.movementX, e.movementY, 0.0022);
  });
  // Pressing on a floating card opens its details instead of turning the camera
  let look = null, tap = null;
  const cardAt = e => document.pointerLockElement === canvas ? showcase.pick(0, 0)
    : showcase.pick(e.clientX / scene.width * 2 - 1, 1 - e.clientY / scene.height * 2);
  on(canvas, 'pointerdown', e => {
    if (!entered) return;
    chatInput.blur();
    if (e.pointerType === 'mouse' && play.press(true)) return;
    const locked = document.pointerLockElement === canvas;
    if (host.tap(locked ? 0 : e.clientX / scene.width * 2 - 1, locked ? 0 : 1 - e.clientY / scene.height * 2)) return;
    const hit = cardAt(e);
    tap = hit && { hit, x: e.clientX, y: e.clientY, at: performance.now() };
    if (e.pointerType === 'mouse' && !hit) { cardsUI.closeAll(); lockPointer(); }
    if (!look) { look = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch {} }
  });
  on(canvas, 'pointermove', e => {
    if (!look || e.pointerId !== look.id || document.pointerLockElement === canvas) return;
    turn(e.clientX - look.x, e.clientY - look.y, e.pointerType === 'mouse' ? 0.004 : 0.006);
    look.x = e.clientX; look.y = e.clientY;
  });
  on(window, 'pointerup', e => { if (e.pointerType === 'mouse') play.press(false); });
  on(canvas, 'pointerup', e => {
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 8 && performance.now() - tap.at < 600) cardsUI.inspect(tap.hit);
    tap = null;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) on(canvas, type, e => { if (look?.id === e.pointerId) look = null; });

  // ---------- Touch: thumb stick on the left, jump on the right ----------
  const pad = $('.wr-stick'), knob = $('.wr-stick i');
  let padId = null;
  const movePad = e => {
    const r = pad.getBoundingClientRect(), R = r.width / 2;
    let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    stick.x = x; stick.y = y;
    knob.style.transform = `translate(${x * R * 0.6}px, ${y * R * 0.6}px)`;
  };
  on(pad, 'pointerdown', e => { padId = e.pointerId; try { pad.setPointerCapture(padId); } catch {} movePad(e); });
  on(pad, 'pointermove', e => { if (e.pointerId === padId) movePad(e); });
  for (const type of ['pointerup', 'pointercancel']) on(pad, type, e => {
    if (e.pointerId !== padId) return;
    padId = null; stick.x = stick.y = 0; knob.style.transform = '';
  });
  on($('.wr-jump'), 'pointerdown', () => { jumpQueued = true; });
  on(root, 'contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });

  // ---------- Frame loop ----------
  function step(dt) {
    let fx = stick.x, fz = stick.y;
    if (keys.has('KeyW') || keys.has('ArrowUp')) fz -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) fz += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) fx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) fx += 1;
    const len = Math.max(1, Math.hypot(fx, fz));
    const sin = Math.sin(me.yaw), cos = Math.cos(me.yaw);
    const speed = SPEED * play.boost.speed; // some drinks help for a while
    const tx = (fx * cos + fz * sin) / len * speed, tz = (fz * cos - fx * sin) / len * speed;
    const ease = 1 - Math.exp(-dt * 12);
    me.vx += (tx - me.vx) * ease;
    me.vz += (tz - me.vz) * ease;
    me.x = clampToRoom(me.x + me.vx * dt);
    me.z = clampToRoom(me.z + me.vz * dt);
    duel.block();
    play.block();
    if (jumpQueued && me.y === 0) me.vy = JUMP * play.boost.jump;
    jumpQueued = false;
    me.vy -= GRAVITY * dt;
    me.y += me.vy * dt;
    if (me.y <= 0) { me.y = 0; me.vy = 0; }
  }

  function updateTags(now) {
    let best = null, bestScore = 0.16; // nearest to the crosshair, in view widths
    for (const [id, p] of players) {
      const at = p.holo.group.visible ? scene.project(p.holo, Math.max(1.98, showcase.topOf(id))) : null;
      p.tag.hidden = !at;
      if (!at) continue;
      p.bubble.hidden = now > p.bubbleUntil;
      const scale = Math.max(0.72, Math.min(1.1, 4.5 / at.distance));
      p.tag.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -100%) scale(${scale.toFixed(3)})`;
      p.tag.style.zIndex = String(1000 - Math.round(at.distance * 10));
      const score = Math.abs(at.x / scene.width - 0.5);
      if (at.distance < GREET_RANGE && score < bestScore) { best = id; bestScore = score; }
    }
    if (best !== focusId || best) {
      focusId = best;
      const btn = $('.wr-greet');
      btn.hidden = !best;
      if (best) {
        const label = `${touch ? '' : '[E] '}ทักทาย ${players.get(best).name}`;
        if (btn.textContent !== label) btn.textContent = label;
      }
    }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (entered) { if (!duel.seated && !play.fishing) step(dt); net.setPose(me.x, me.y, me.z, me.yaw, me.pitch); }
    if (duel.seated && document.pointerLockElement !== canvas) { // a swipe may glance around, but the view always comes back to the table
      const home = duel.home, back = look ? 0 : 1 - Math.exp(-dt * 6);
      me.yaw = home + Math.max(-0.5, Math.min(0.5, me.yaw - home)) * (1 - back);
      me.pitch = -0.12 + Math.max(-0.35, Math.min(0.35, me.pitch + 0.12)) * (1 - back);
    }
    const k = 1 - Math.exp(-dt * 30);
    me.camYaw += (me.yaw - me.camYaw) * k;
    me.camPitch += (me.pitch - me.camPitch) * k;
    scene.camera.position.set(me.x, EYE + me.y - (duel.seated ? duel.sitDrop : 0), me.z);
    scene.camera.rotation.set(me.camPitch, me.camYaw, 0);
    showcase.update(dt);
    duel.update(performance.now(), dt);
    play.update(performance.now(), dt);
    host.update(performance.now(), dt);
    scene.render(performance.now(), dt);
    updateTags(performance.now());
  }

  function close() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    ac.abort();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    cardsUI.leave();
    duel.close();
    play.close();
    host.close();
    const done = net ? net.close() : Promise.resolve();
    showcase.dispose();
    scene.dispose();
    root.remove();
    document.documentElement.style.overflow = prevOverflow;
    onClose?.(done);
  }

  const nameInput = $('.wr-gate input');
  nameInput.value = name; // the account's name; it is changed on the account, not here
  nameInput.readOnly = true;
  raf = requestAnimationFrame(frame);
  return { close, me, players, scene, showcase, duel, play, host, get net() { return net; } };
}
