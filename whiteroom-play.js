// WHITE ROOM — things to do between duels: a fishing pond, a piano floor and a tower to jump up.
// The server picks every fish and pays for it (supabase/42_fishing.sql); this file draws the pond and plays the pulling game.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.188.0/+esm';

const POND = { x: -7.4, z: -7.4, r: 2.1, edge: 2.45, reach: 4.1 };
const PIANO = { x: 8.6, w: 2.5, step: 0.96, notes: [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3, 784, 880] };
const TOWER = { x: 7.2, z: -8.2, r: 2, size: 0.62, rise: 0.6, count: 9 };
const BITE_MS = 1700; // how long the float stays under
const BEST_KEY = 'sss_tower_best';

export const FISH = {
  mote: ['ปลาละอองขาว', '#eaf6f8', '#9fcbd5'], glass: ['ปลาแก้วใส', '#c9f4fb', '#5cc3d6'], ripple: ['ปลาวงคลื่น', '#8bdcf0', '#1f93b5'],
  ember: ['ปลาสะเก็ดไฟ', '#ffb27a', '#d9552b'], shade: ['ปลาเงา', '#4a4d63', '#17192a'], ribbon: ['ปลาริบบิ้นแดง', '#f7dfe6', '#c81e3a'],
  bell: ['ปลากระดิ่งเงิน', '#dfe4ec', '#7c879a'], hourglass: ['ปลานาฬิกาทราย', '#f2dfb0', '#a97824'], soulgem: ['ปลาโซลเจม', '#d9b8ff', '#7c3aed'],
  thorn: ['ปลามงกุฎหนาม', '#77808f', '#23262f'], star: ['ปลาดาวเปลี่ยนแสง', '#fff3b8', '#e0a100'], whale: ['วาฬแห่งกฎวัฏจักร', '#ffd3e6', '#d9608f'],
};
const EXTRA = { // one mark per kind, so every fish can be told apart by shape too
  mote: '<circle cx="52" cy="33" r="2.6"/><circle cx="66" cy="42" r="2"/><circle cx="78" cy="33" r="2.4"/>',
  glass: '<path d="M44 31Q62 24 84 31" fill="none" stroke-width="2.4"/>',
  ripple: '<path d="M52 24Q60 40 52 56M66 22Q75 40 66 58M80 25Q88 40 80 55" fill="none" stroke-width="2.6"/>',
  ember: '<path d="M52 14Q58 4 64 13Q70 1 77 14Q83 6 87 18L52 19Z"/>',
  shade: '<path d="M40 60Q60 78 92 58L84 72Q62 82 46 70Z"/>',
  ribbon: '<path d="M62 21L46 8L48 26ZM62 21L80 8L77 26Z"/><circle cx="62" cy="20" r="4.4"/>',
  bell: '<path d="M54 60Q54 50 62 50Q70 50 70 60L73 66H51Z"/><circle cx="62" cy="69" r="2.8"/>',
  hourglass: '<path d="M54 28H76L65 40L76 52H54L65 40Z"/>',
  soulgem: '<path d="M65 24Q79 34 75 48Q65 60 55 48Q51 34 65 24Z"/><path d="M61 32Q57 40 60 47" fill="none" stroke="#fff" stroke-width="2.4"/>',
  thorn: '<path d="M44 20L48 4L56 17L64 1L71 16L82 4L84 20Z"/>',
  star: '<path d="M64 24L69 36L82 37L72 45L76 58L64 50L52 58L56 45L46 37L59 36Z"/>',
  whale: '<path d="M52 14Q46 2 36 6M52 14Q56 1 67 5" fill="none" stroke-width="3"/><path d="M30 52Q62 66 96 48" fill="none" stroke-width="2.4"/>',
};
export function fishSvg(id, known = true) {
  const [, body, dark] = known ? FISH[id] : ['', '#d6e4e8', '#b9cdd3'], big = id === 'whale';
  const shape = big ? 'M8 42C14 14 78 8 104 36L124 16L128 34L118 42L128 54L104 50C76 72 20 72 8 42Z' : 'M12 40C30 14 78 14 104 36L128 18L121 40L128 62L104 44C78 66 30 66 12 40Z';
  return `<svg viewBox="0 0 136 80" aria-hidden="true"><path d="${shape}" fill="${body}" stroke="${dark}" stroke-width="2.6" stroke-linejoin="round"/>${known ? `<g fill="${dark}" stroke="${dark}">${EXTRA[id]}</g><circle cx="${big ? 26 : 32}" cy="36" r="4.4" fill="#fff"/><circle cx="${big ? 25 : 31}" cy="36" r="2.4" fill="#0b1a20"/>` : ''}</svg>`;
}

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- Sound: made on the spot, so nothing is downloaded ----------
function createSound() {
  let ctx = null;
  const ready = () => { try { ctx ||= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); return ctx.state !== 'closed'; } catch { return false; } };
  return {
    note(freq, volume) {
      if (volume < 0.01 || !ready()) return;
      const t = ctx.currentTime, out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, t);
      out.gain.exponentialRampToValueAtTime(volume, t + 0.008);
      out.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
      out.connect(ctx.destination);
      for (const [type, k, g] of [['triangle', 1, 1], ['sine', 2, 0.35], ['sine', 3, 0.12]]) {
        const o = ctx.createOscillator(), a = ctx.createGain();
        o.type = type; o.frequency.value = freq * k; a.gain.value = g;
        o.connect(a).connect(out); o.start(t); o.stop(t + 1.35);
      }
    },
    splash(volume = 0.16, seconds = 0.35) {
      if (!ready()) return;
      const n = Math.floor(ctx.sampleRate * seconds), buffer = ctx.createBuffer(1, n, ctx.sampleRate), data = buffer.getChannelData(0);
      for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
      const src = ctx.createBufferSource(), low = ctx.createBiquadFilter(), gain = ctx.createGain();
      src.buffer = buffer; low.type = 'lowpass'; low.frequency.value = 1100; gain.gain.value = volume;
      src.connect(low).connect(gain).connect(ctx.destination); src.start();
    },
    close() { ctx?.close().catch(() => {}); },
  };
}

const LIT = `varying vec3 vN; void main() { float l = dot(normalize(vN), normalize(vec3(0.35, 1.0, 0.55))); gl_FragColor = vec4(uColor * (0.86 + 0.14 * clamp(l * 0.5 + 0.5, 0.0, 1.0)), 1.0); }`;
const solid = (color = '#ffffff') => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace) } },
  vertexShader: 'varying vec3 vN; void main() { vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 uColor; ${LIT}`,
});

function buildWorld(scene) {
  const group = new THREE.Group(), geos = [], mats = [];
  const keep = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); group.add(m); if (!geos.includes(geo)) geos.push(geo); if (!mats.includes(mat)) mats.push(mat); return m; };
  const white = solid();

  // ---------- Pond ----------
  const rim = keep(new THREE.TorusGeometry(POND.r + 0.13, 0.13, 14, 72), white, POND.x, 0.07, POND.z);
  rim.rotation.x = -Math.PI / 2;
  const water = new THREE.ShaderMaterial({
    uniforms: { uTime: scene.shared.time, uR: { value: POND.r }, uBob: { value: new THREE.Vector3(0, 0, 0) } }, // uBob: x, z, how strongly the float stirs the water
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uTime; uniform float uR; uniform vec3 uBob; varying vec2 vP;
      float fish(vec2 p, float i) {
        float s = 0.16 + 0.05 * sin(i * 3.1), a = uTime * s + i * 2.4, r = uR * (0.36 + 0.12 * mod(i, 4.0));
        vec2 c = vec2(cos(a), sin(a * 1.0)) * r, d = vec2(-sin(a), cos(a)), q = p - c;
        vec2 l = vec2(dot(q, d), dot(q, vec2(-d.y, d.x)) + 0.03 * sin(uTime * 7.0 + i + dot(q, d) * 9.0));
        float body = length(l / vec2(0.2, 0.065)), tail = length((l + vec2(0.22, 0.0)) / vec2(0.07, 0.05 + 0.02 * sin(uTime * 8.0 + i)));
        return smoothstep(1.15, 0.8, min(body, tail));
      }
      void main() {
        float r = length(vP) / uR, wave = 0.0;
        wave += sin(vP.x * 5.0 + uTime * 1.1 + sin(vP.y * 3.0 + uTime * 0.7) * 1.4) * sin(vP.y * 5.6 - uTime * 0.9);
        vec3 col = mix(vec3(0.42, 0.86, 0.94), vec3(0.75, 0.96, 0.99), smoothstep(0.2, 1.0, r));
        float shade = 0.0; for (int i = 0; i < 5; i++) shade = max(shade, fish(vP, float(i)));
        col = mix(col, vec3(0.1, 0.45, 0.58), shade * 0.5);
        col += 0.05 * smoothstep(0.45, 0.95, wave);
        float d = length(vP - uBob.xy), ring = sin(d * 26.0 - uTime * 9.0) * exp(-d * 3.2) * uBob.z;
        col += 0.16 * ring;
        gl_FragColor = vec4(mix(col, vec3(1.0), 0.6 * smoothstep(0.93, 1.0, r)), 1.0);
      }`,
  });
  keep(new THREE.CircleGeometry(POND.r + 0.04, 72), water, POND.x, 0.05, POND.z).rotation.x = -Math.PI / 2;
  const floatRed = solid('#ff5a5f');
  const bob = new THREE.Group();
  const ball = new THREE.SphereGeometry(0.055, 18, 14), tip = new THREE.CylinderGeometry(0.008, 0.008, 0.12, 8);
  geos.push(ball, tip); mats.push(floatRed);
  bob.add(new THREE.Mesh(ball, floatRed));
  const stick = new THREE.Mesh(tip, white); stick.position.y = 0.09; bob.add(stick);
  bob.visible = false; group.add(bob);
  const rodGeo = new THREE.CylinderGeometry(0.003, 0.009, 1.5, 8); rodGeo.translate(0, 0.75, 0);
  const rod = keep(rodGeo, solid('#2f6672'), 0, 0, 0); rod.visible = false;
  const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(17 * 3), 3));
  const lineMat = new THREE.LineBasicMaterial({ color: 0x5f8c97, transparent: true, opacity: 0.8 });
  const line = new THREE.Line(lineGeo, lineMat); line.frustumCulled = false; line.visible = false; group.add(line);
  geos.push(lineGeo); mats.push(lineMat);

  // ---------- Piano floor ----------
  const tileGeo = new THREE.BoxGeometry(PIANO.w, 0.03, PIANO.step - 0.07);
  const tiles = PIANO.notes.map((_, i) => {
    const hue = 188 + i * 15, on = new THREE.Color().setHSL((hue % 360) / 360, 0.95, 0.62, THREE.LinearSRGBColorSpace);
    const m = keep(tileGeo, solid(), PIANO.x, 0.012, (i - (PIANO.notes.length - 1) / 2) * PIANO.step);
    return { mesh: m, on, rest: new THREE.Color(1, 1, 1).lerp(on, 0.24), glow: 0 };
  });

  // ---------- Tower ----------
  const padGeo = new THREE.CylinderGeometry(TOWER.size, TOWER.size * 0.86, 0.12, 40), padMat = solid('#e9fbfe'), topMat = solid('#ffe08a');
  const pads = Array.from({ length: TOWER.count }, (_, i) => {
    const a = i * 62 * Math.PI / 180 + 2.2, top = (i + 1) * TOWER.rise, x = TOWER.x + Math.sin(a) * TOWER.r, z = TOWER.z + Math.cos(a) * TOWER.r;
    keep(padGeo, i === TOWER.count - 1 ? topMat : padMat, x, top - 0.06, z);
    const ground = new THREE.Mesh(scene.shared.shadowGeo, scene.shared.shadowMat); ground.rotation.x = -Math.PI / 2; ground.position.set(x, 0.01, z); group.add(ground);
    return { x, z, top };
  });
  const starShape = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.11 : 0.25, a = i * Math.PI / 5 + Math.PI / 2; starShape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } starShape.closePath();
  const last = pads[pads.length - 1], star = keep(new THREE.ExtrudeGeometry(starShape, { depth: 0.07, bevelEnabled: false }), solid('#ffc93d'), last.x, last.top + 0.9, last.z);

  // ---------- Signs ----------
  const sign = (text, x, y, z) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d'); g.font = '700 58px "Noto Sans Thai", "Sarabun", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#00677d'; g.fillText(text, 256, 66);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }), s = new THREE.Sprite(mat);
    s.position.set(x, y, z); s.scale.set(2, 0.5, 1); group.add(s); mats.push(mat, map);
  };
  sign('บ่อตกปลา', POND.x, 1.75, POND.z); sign('พื้นเปียโน', PIANO.x + 1.4, 2.1, 0); sign('หอกระโดด', TOWER.x, 2.6, TOWER.z);
  scene.scene.add(group);
  return { group, water, bob, rod, line, tiles, pads, star, dispose() { group.removeFromParent(); geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose()); } };
}

// me: the player's own pose. players: id -> { holo }.
export function createPlay({ root, scene, engine, me, players, log, touch, onFish }) {
  const call = window.GameServer.call, world = buildWorld(scene), sound = createSound();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const go = el('div', 'wr-pond'); go.hidden = true;
  const castBtn = el('button', 'wr-sit-like', `${touch ? '' : '[F] '}ตกปลา`), bookBtn = el('button', 'wr-btn', 'สมุดปลา');
  castBtn.type = bookBtn.type = 'button'; go.append(castBtn, bookBtn);
  const box = el('section', 'wr-fish'); box.hidden = true; box.setAttribute('aria-label', 'ตกปลา');
  const book = el('section', 'wr-panel wr-book'); book.hidden = true; book.setAttribute('aria-label', 'สมุดปลา');
  const climb = el('div', 'wr-climb'); climb.hidden = true; climb.setAttribute('role', 'status');
  root.append(go, box, book, climb);

  // ---------- Fishing ----------
  let phase = 'idle', cast = null, biteAt = 0, info = null, closed = false, earned = 0, dip = 0, holding = false, fight = null, bobAt = new THREE.Vector2(), turnId = 0;
  const near = () => me.y === 0 && Math.hypot(me.x - POND.x, me.z - POND.z) < POND.reach;
  const say = (text, sub, ...nodes) => { const head = el('p', 'wr-fish-line', text); head.setAttribute('aria-live', 'polite'); box.replaceChildren(head, ...(sub ? [el('p', 'wr-fish-sub', sub)] : []), ...nodes); box.hidden = false; };
  const button = (text, fn, cls = 'wr-btn') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
  const row = (...nodes) => { const r = el('div', 'wr-duel-row'); r.append(...nodes); return r; };
  const money = () => (info ? `วันนี้ได้ ${info.today} / ${info.limit} เหรียญ` : '');

  function stop() {
    turnId++; phase = 'idle'; cast = fight = null; holding = false;
    box.hidden = true; world.bob.visible = world.rod.visible = world.line.visible = false;
    root.classList.remove('wr-fishing');
  }
  async function start() {
    if (phase !== 'idle' && phase !== 'result') return;
    if (!near()) return;
    closeBook();
    const turn = ++turnId;
    phase = 'casting'; root.classList.add('wr-fishing'); onFish();
    const a = Math.atan2(POND.x - me.x, POND.z - me.z), r = Math.random() * 1.1, b = Math.random() * 6.28;
    me.yaw = me.yaw + Math.atan2(Math.sin(a + Math.PI - me.yaw), Math.cos(a + Math.PI - me.yaw)); me.pitch = -0.32; // face the water
    bobAt.set(Math.cos(b) * r, Math.sin(b) * r);
    say('เหวี่ยงเบ็ด…', money());
    const res = await call('fish_cast');
    if (closed || turn !== turnId) return;
    if (!res.ok) { stop(); log(res.message); return; }
    cast = res.cast; biteAt = performance.now() + res.biteIn; phase = 'wait';
    sound.splash(0.12);
    say('รอปลากินเบ็ด…', touch ? 'พอทุ่นจมให้กดปุ่มทันที' : 'พอทุ่นจมให้กด Space หรือคลิกทันที', row(button('เก็บเบ็ด', stop)));
  }
  async function hook() {
    if (phase === 'wait') { stop(); log('ดึงเร็วไป ปลายังไม่กินเบ็ด'); return; }
    if (phase !== 'bite') return;
    const turn = turnId; phase = 'hooking';
    say('ติดแล้ว!');
    const res = await call('fish_hook', { p_cast: cast });
    if (closed || turn !== turnId) return;
    if (!res.ok) { stop(); log(res.message); return; }
    beginFight(res.pull);
  }
  function beginFight(pull) {
    phase = 'fight';
    const bar = el('div', 'wr-reel'), zone = el('i', 'zone'), pin = el('i', 'pin'), prog = el('div', 'wr-hp'), fill = el('i');
    bar.append(zone, pin); prog.append(fill);
    const hold = el('button', 'wr-enter wr-hold', 'กดค้างเพื่อดึง'); hold.type = 'button';
    hold.addEventListener('pointerdown', e => { e.preventDefault(); holding = true; try { hold.setPointerCapture(e.pointerId); } catch {} });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) hold.addEventListener(t, () => { holding = false; });
    const wide = 0.36 - pull * 0.032;
    zone.style.width = `${wide * 100}%`;
    fight = { pull, wide, at: 0.35, speed: 0, fish: 0.5, aim: 0.5, next: 0, got: 0.35, since: 0, zone, pin, fill };
    holding = false;
    say(['ดึงเบาๆ ตัวเล็ก', 'แรงใช้ได้', 'ตัวนี้แรงดี!', 'ตัวใหญ่! ระวังหลุด', 'ตัวใหญ่มาก!!'][pull - 1], touch ? 'กดค้างให้เข็มไปขวา ปล่อยให้ไปซ้าย คุมให้อยู่ในช่องสีฟ้า' : 'กด Space หรือเมาส์ค้างให้เข็มไปขวา ปล่อยให้ไปซ้าย คุมให้อยู่ในช่องสีฟ้า', bar, prog, hold);
  }
  function playFight(dt, now) {
    const f = fight; f.since += dt;
    if (now > f.next) { f.aim = clamp(f.fish + (Math.random() - 0.5) * (0.45 + f.pull * 0.13), f.wide / 2, 1 - f.wide / 2); f.next = now + 1500 - f.pull * 170 + Math.random() * 500; }
    f.fish += (f.aim - f.fish) * (1 - Math.exp(-dt * (1.1 + f.pull * 0.42)));
    f.speed += (holding ? 2.5 : -2.1) * dt; f.speed *= Math.exp(-dt * 2.4); f.at += f.speed * dt;
    if (f.at < 0 || f.at > 1) { f.at = clamp(f.at, 0, 1); f.speed *= -0.25; }
    const inside = Math.abs(f.at - f.fish) < f.wide / 2;
    f.got = clamp(f.got + dt * (inside ? 0.27 - f.pull * 0.022 : -0.17 - f.pull * 0.012), 0, 1);
    f.zone.style.left = `${(f.fish - f.wide / 2) * 100}%`; f.zone.classList.toggle('on', inside); f.pin.style.left = `${f.at * 100}%`; f.fill.style.width = `${f.got * 100}%`;
    f.fill.classList.toggle('low', f.got < 0.2);
    if (f.got >= 1) land(true); else if (f.got <= 0 || f.since > 45) land(false);
  }
  async function land(won) {
    const turn = turnId; phase = 'landing'; fight = null; holding = false;
    say(won ? 'ดึงขึ้นมาแล้ว!' : 'ปลาหลุด…');
    const res = await call('fish_land', { p_cast: cast, p_won: won });
    if (closed || turn !== turnId) return;
    phase = 'result';
    const again = button(`${touch ? '' : '[F] '}ตกอีกครั้ง`, start, 'wr-enter'), done = button('พอแล้ว', stop);
    if (!res.ok) { say(res.message, '', row(done, again)); return; }
    if (!res.landed) { say('ปลาหลุดไปแล้ว', 'คุมเข็มให้อยู่ในช่องสีฟ้านานขึ้นอีกนิด', row(done, again)); return; }
    info = res.fish; earned += res.coins;
    sound.splash(0.2, 0.5);
    const name = FISH[res.species][0], art = el('div', 'wr-catch'); art.innerHTML = fishSvg(res.species);
    const tags = [res.isNew && 'ชนิดใหม่!', res.record && 'สถิติใหม่ของคุณ!'].filter(Boolean).join(' • ');
    say(`${name} ${res.cm} ซม.`, `${res.coins ? `+${res.coins} เหรียญ` : 'วันนี้รับเหรียญครบแล้ว แต่ยังสะสมปลาได้'}${tags ? ` • ${tags}` : ''}`, art, el('p', 'wr-fish-sub', money()), row(done, again));
    log(`คุณตกได้ ${name} ${res.cm} ซม.${res.coins ? ` +${res.coins} เหรียญ` : ''}`);
    if (res.isNew || res.record) [523.3, 659.3, 784, 1046.5].forEach((f, i) => setTimeout(() => !closed && sound.note(f, 0.1), i * 110));
  }
  castBtn.onclick = start;

  // ---------- Fish album ----------
  function closeBook() { const open = !book.hidden; book.hidden = true; return open; }
  async function openBook() {
    if (closeBook()) return;
    book.replaceChildren(el('p', 'wr-pick-note', 'กำลังเปิดสมุด…')); book.hidden = false;
    const res = await call('fish_info');
    if (closed || book.hidden) return;
    if (!res.ok) { book.replaceChildren(el('p', 'wr-pick-note', res.message), button('ปิด', closeBook)); return; }
    info = res.fish;
    const head = el('header'), have = info.species.filter(s => s.caught).length;
    head.append(el('h2', '', `สมุดปลา ${have}/${info.species.length}`), button('ปิด', closeBook));
    const grid = el('div', 'wr-fishes');
    for (const s of info.species) {
      const c = el('div', `wr-fishcard${s.caught ? '' : ' unknown'}`), art = el('div'); art.innerHTML = fishSvg(s.id, !!s.caught);
      c.append(art, el('b', '', s.caught ? FISH[s.id][0] : '???'), el('small', '', s.caught ? `${s.caught} ตัว • ใหญ่สุด ${s.best} ซม.` : 'ยังไม่เคยตกได้'), el('small', '', `${s.coins} เหรียญ`));
      grid.append(c);
    }
    const top = el('ol', 'wr-topfish');
    info.top.forEach(t => { const li = el('li', t.you ? 'you' : ''); li.append(el('b', '', t.name), el('span', '', `${FISH[t.species][0]} ${t.cm} ซม.`)); top.append(li); });
    book.replaceChildren(head, el('p', 'wr-pick-note', money()), grid, el('h3', '', 'ปลาตัวใหญ่ประจำวัน'), info.top.length ? top : el('p', 'wr-pick-note', 'วันนี้ยังไม่มีใครตกได้ เป็นคนแรกเลย'));
  }
  bookBtn.onclick = openBook;

  // ---------- Piano: every player's steps are heard, because every browser knows where everyone stands ----------
  const onTile = new Map();
  function walkPiano(id, x, y, z) {
    const i = Math.round(z / PIANO.step + (PIANO.notes.length - 1) / 2);
    const now = y < 0.12 && Math.abs(x - PIANO.x) < PIANO.w / 2 && i >= 0 && i < PIANO.notes.length ? i : -1;
    if (now >= 0 && onTile.get(id) !== now) {
      world.tiles[now].glow = 1;
      sound.note(PIANO.notes[now], 0.2 * clamp(1.15 - Math.hypot(me.x - x, me.z - z) / 16, 0, 1));
    }
    onTile.set(id, now);
  }

  // ---------- Tower ----------
  let run = null, best = 0;
  try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch {}
  const secs = ms => (ms / 1000).toFixed(1);
  function floor(x, z, y) {
    let top = 0;
    for (const p of world.pads) if (p.top <= y + 0.02 && p.top > top && Math.hypot(x - p.x, z - p.z) < TOWER.size + 0.12) top = p.top;
    return top;
  }
  function watchClimb(now) {
    const level = me.grounded ? world.pads.findIndex(p => Math.abs(p.top - me.y) < 0.01) : -2;
    if (level === 0 && !run) run = { start: now, done: false };
    if (!run) return;
    if (level === -1) { // back on the floor
      if (!run.done && now - run.start > 700) log('ตกจากหอ ลองใหม่ได้เลย');
      run = null; climb.hidden = true; return;
    }
    if (run.done) return;
    climb.hidden = false;
    climb.textContent = `หอกระโดด ${secs(now - run.start)} วิ${best ? ` • ดีสุด ${secs(best)}` : ''}`;
    if (level !== world.pads.length - 1) return;
    const time = now - run.start, better = !best || time < best;
    run.done = true;
    if (better) { best = time; try { localStorage.setItem(BEST_KEY, String(Math.round(time))); } catch {} }
    climb.textContent = `ถึงยอดแล้ว! ${secs(time)} วิ${better ? ' • สถิติใหม่' : ` • ดีสุด ${secs(best)}`}`;
    log(climb.textContent);
    [392, 523.3, 659.3, 784].forEach((f, i) => setTimeout(() => !closed && sound.note(f, 0.11), i * 120));
  }

  // ---------- Every frame ----------
  const tipAt = new THREE.Vector3(), bobPos = new THREE.Vector3(), lean = new THREE.Euler(0, 0, 0, 'YXZ');
  function drawLine(now) {
    const show = phase !== 'idle' && phase !== 'result';
    world.rod.visible = world.line.visible = world.bob.visible = show;
    const stir = world.water.uniforms.uBob.value;
    stir.z += ((phase === 'bite' || phase === 'fight' ? 1 : show ? 0.3 : 0) - stir.z) * 0.12;
    if (!show) return;
    const t = now / 1000, cam = scene.camera, shake = phase === 'fight' && !calm ? 0.12 : 0;
    dip += ((phase === 'bite' ? 0.09 : phase === 'fight' ? 0.05 : 0) - dip) * 0.25;
    bobPos.set(POND.x + bobAt.x + Math.sin(t * 9) * shake, 0.085 + Math.sin(t * 2.2) * 0.008 - dip, POND.z + bobAt.y + Math.cos(t * 7) * shake);
    world.bob.position.copy(bobPos);
    stir.x = bobPos.x - POND.x; stir.y = -(bobPos.z - POND.z);
    world.rod.position.set(0.42, -0.42, -0.85).applyQuaternion(cam.quaternion).add(cam.position);
    lean.set(phase === 'fight' && holding ? -0.95 : -1.15, me.camYaw, 0.22);
    world.rod.rotation.copy(lean);
    tipAt.set(0, 1.5, 0).applyEuler(lean).add(world.rod.position);
    const p = world.line.geometry.attributes.position, sag = phase === 'fight' ? 0.03 : 0.35;
    for (let i = 0; i < 17; i++) { const k = i / 16; p.setXYZ(i, tipAt.x + (bobPos.x - tipAt.x) * k, tipAt.y + (bobPos.y + 0.1 - tipAt.y) * k - Math.sin(k * Math.PI) * sag, tipAt.z + (bobPos.z - tipAt.z) * k); }
    p.needsUpdate = true;
  }
  function update(now, dt) {
    if (phase === 'wait' && now >= biteAt) {
      phase = 'bite'; sound.splash(0.22, 0.25);
      if (touch) navigator.vibrate?.(80);
      say('ปลากินเบ็ดแล้ว!', '', button(touch ? 'ดึงเบ็ด!' : 'ดึงเบ็ด! [Space]', hook, 'wr-enter wr-hold bite'));
    }
    if (phase === 'bite' && now > biteAt + BITE_MS) { stop(); log('ช้าไปนิด ปลาหลุดไปแล้ว'); }
    if (phase === 'fight') playFight(dt, now);
    drawLine(now);
    go.hidden = phase !== 'idle' || !near() || root.classList.contains('wr-seated');
    if (go.hidden && phase === 'idle' && !near() && !book.hidden) closeBook();
    walkPiano('me', me.x, me.y, me.z);
    for (const [id, p] of players) if (p.holo.group.visible) { const g = p.holo.group.position; walkPiano(id, g.x, g.y, g.z); }
    for (const id of onTile.keys()) if (id !== 'me' && !players.has(id)) onTile.delete(id);
    for (const t of world.tiles) { t.glow = Math.max(0, t.glow - dt * 1.4); t.mesh.material.uniforms.uColor.value.copy(t.rest).lerp(t.on, t.glow); t.mesh.position.y = 0.012 - t.glow * 0.008; }
    world.star.visible = !run?.done; // taken by whoever stands on top = now / 900;
    watchClimb(now);
  }

  return {
    update, floor, stop,
    get fishing() { return phase !== 'idle' && phase !== 'result'; },
    get phase() { return phase; }, get fight() { return fight; }, world,
    // The pond is not for walking on
    block() {
      const dx = me.x - POND.x, dz = me.z - POND.z, d = Math.hypot(dx, dz);
      if (d < POND.edge) { const k = POND.edge / Math.max(d, 0.001); me.x = POND.x + dx * k; me.z = POND.z + dz * k; }
    },
    // Space, F and the mouse. Returns true when the key was used here
    key(code, down) {
      if (code === 'Space') { if (phase === 'fight') { holding = down; return true; } if (down && (phase === 'bite' || phase === 'wait')) { hook(); return true; } return phase === 'casting' || phase === 'hooking' || phase === 'landing'; }
      if (!down) return false;
      if (code === 'KeyF' && (phase === 'result' || phase === 'idle') && near()) { start(); return true; }
      if (/^(Key[WASD]|Arrow)/.test(code)) { if (phase === 'result') stop(); else if (phase === 'wait') { stop(); log('เก็บเบ็ดแล้ว'); } }
      return false;
    },
    press(down) {
      if (phase === 'fight') { holding = down; return true; }
      if (down && phase === 'bite') { hook(); return true; }
      return false;
    },
    escape() { if (closeBook()) return true; if (phase === 'wait' || phase === 'result') { stop(); return true; } return false; },
    release() { holding = false; },
    close() { closed = true; turnId++; sound.close(); world.dispose(); if (earned) engine.onChange?.({}); },
  };
}
