// WHITE ROOM — things to do between duels: a fishing pond and a free drinks machine.
// The server picks every fish and pays for it (supabase/42_fishing.sql); this file draws the pond and plays the pulling game.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.188.0/+esm';

const POND = { x: -7.4, z: -7.4, r: 2.1, edge: 2.45, reach: 4.1 };
const SHOP = { x: -11.5, z: 5, w: 1.1, d: 0.98, reach: 2.6 }; // stands against the left wall, facing the room
const BITE_MS = 1700; // how long the float stays under
const DRINK_MS = 30000;

// name, where its label is on assets/drinks_goods.jpg (left, top, width, height as parts of the picture), what it does for a while, the help itself, how much it fizzes (1 unless given)
export const DRINKS = {
  water: ['天然水', [0.003, 0.685, 0.158, 0.295], 'น้ำแร่เย็นชื่นใจ', undefined, 0.15],
  ocean: ['ラムネ', [0.005, 0.022, 0.19, 0.296], 'รามูเนะ • กระโดดสูงขึ้น 30 วิ', { jump: 1.4 }],
  citrus: ['みかん', [0.205, 0.022, 0.19, 0.296], 'ส้ม • เดินเร็วขึ้น 30 วิ', { speed: 1.5 }],
  berry: ['ベリー', [0.405, 0.022, 0.19, 0.296], 'เบอร์รี • หวานอมเปรี้ยว'],
  acai: ['ぶどう', [0.605, 0.022, 0.19, 0.296], 'องุ่น • ลอยตัวเบา 30 วิ', { jump: 1.2, speed: 1.2 }],
  green: ['メロン', [0.805, 0.022, 0.19, 0.296], 'เมลอน • เดินเร็วขึ้น 30 วิ', { speed: 1.5 }],
};
const canPicture = id => { const [x, y, w, h] = DRINKS[id][1]; return `background:url(assets/drinks_goods.jpg?v=3) ${x / (1 - w) * 100}% ${y / (1 - h) * 100}% / ${100 / w}% ${100 / h}%`; };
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

const hiss = (ctx, seconds, shape) => {
  const n = Math.floor(ctx.sampleRate * seconds), buffer = ctx.createBuffer(1, n, ctx.sampleRate), data = buffer.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * shape(i / n, i);
  const src = ctx.createBufferSource(); src.buffer = buffer; return src;
};
const filter = (ctx, type, frequency, q = 0.7) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = frequency; f.Q.value = q; return f; };
// Gas rushing out, then bubbles that pop less and less often
export function fizz(ctx, at, amount) {
  let pop = 0;
  const src = hiss(ctx, 1.5, k => { if (Math.random() < 0.004 * (1 - k)) pop = 1; pop *= 0.985; return 0.85 * Math.exp(-k * 16) + (0.1 + 0.5 * pop) * (1 - k) ** 2; });
  const gain = ctx.createGain(); gain.gain.value = 0.2 * amount;
  src.connect(filter(ctx, 'highpass', 3800)).connect(gain).connect(ctx.destination); src.start(at);
}
// Each gulp is a short rising "glug" with a wet click; a content breath follows the last one
export function gulps(ctx, at, count) {
  for (let i = 0; i < count; i++) {
    const t = at + i * 0.31 + Math.random() * 0.03, low = 205 + Math.random() * 40 - i * 6;
    for (const [delay, from, to, long, level] of [[0, low, low * 2.5, 0.085, 0.3], [0.1, low * 1.35, low * 0.8, 0.1, 0.2]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), s = t + delay;
      o.type = 'triangle'; o.frequency.setValueAtTime(from, s); o.frequency.exponentialRampToValueAtTime(to, s + long);
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(level, s + long * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, s + long * 1.5);
      o.connect(g).connect(ctx.destination); o.start(s); o.stop(s + long * 1.6);
    }
    const wet = hiss(ctx, 0.05, k => (1 - k) ** 3), g = ctx.createGain(); g.gain.value = 0.22;
    wet.connect(filter(ctx, 'bandpass', 950 + Math.random() * 300, 3)).connect(g).connect(ctx.destination); wet.start(t + 0.07);
  }
  const s = at + count * 0.31 + 0.22, out = ctx.createGain(); out.gain.value = 0.85;
  for (const [f, q, v] of [[760, 5, 1], [1250, 6, 0.7], [2700, 4, 0.25]]) {
    const air = hiss(ctx, 0.6, k => Math.min(1, k * 9) * (1 - k) ** 1.6), g = ctx.createGain(); g.gain.value = v;
    air.connect(filter(ctx, 'bandpass', f, q)).connect(g).connect(out); air.start(s);
  }
  out.connect(ctx.destination);
}

// ---------- Sound: made on the spot, so almost nothing is downloaded ----------
function createSound() {
  let ctx = null;
  const samples = {};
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
    // ---------- A drink: the can lands, opens, fizzes, goes down in gulps ----------
    load(...names) { if (ready()) for (const n of names) samples[n] ||= fetch(`assets/drinks_${n}.wav?v=1`).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(n)))).then(b => ctx.decodeAudioData(b)).catch(() => null); },
    async play(name, volume, rate = 1) {
      const buffer = await samples[name];
      if (!buffer || !ready()) return;
      const src = ctx.createBufferSource(), gain = ctx.createGain();
      src.buffer = buffer; src.playbackRate.value = rate; gain.gain.value = volume;
      src.connect(gain).connect(ctx.destination); src.start();
    },
    fizz(amount) { if (ready()) fizz(ctx, ctx.currentTime, amount); },
    gulps(count) { if (ready()) gulps(ctx, ctx.currentTime, count); },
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

  // ---------- Drinks machine: a packed 3D model (assets/drinks_machine.bin), loaded after the room is already open ----------
  const vm = new THREE.Group(); vm.position.set(SHOP.x, 0, SHOP.z); vm.rotation.y = Math.PI / 2; group.add(vm);
  const under = new THREE.Mesh(scene.shared.shadowGeo, scene.shared.shadowMat); under.rotation.x = -Math.PI / 2; under.scale.set(2.3, 1.9, 1); under.position.set(0, 0.01, 0.12); vm.add(under);
  let gone = false;
  const picture = name => { const t = new THREE.TextureLoader().load(`assets/drinks_${name}.jpg?v=3`); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; mats.push(t); return t; };
  const goods = picture('goods');
  // The model needs light and something to mirror; nothing else in the room reacts to either
  const studio = new THREE.Scene(), pmrem = new THREE.PMREMGenerator(scene.renderer), box = new THREE.BoxGeometry(1, 1, 1);
  const wall = (c, x, y, z, w, h, d) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(c, c, c), side: THREE.DoubleSide })); m.position.set(x, y, z); m.scale.set(w, h, d); studio.add(m); };
  wall(0.55, 0, 0, 0, 20, 12, 20); wall(1.5, 0, 5.8, 0, 9, 0.1, 5); wall(2.2, 9.8, 1, 4, 0.1, 5, 2); wall(0.12, 0, -5.8, 0, 20, 0.1, 20);
  const mirror = pmrem.fromScene(studio, 0.08); pmrem.dispose(); studio.children.forEach(m => m.material.dispose()); box.dispose(); mats.push(mirror);
  const sun = new THREE.DirectionalLight(0xffffff, 1.25); sun.position.set(4, 7, 6); sun.target = vm; group.add(sun);
  const shiny = (map, roughness, metalness, more) => { const m = new THREE.MeshStandardMaterial({ map, roughness, metalness, envMap: mirror.texture, envMapIntensity: 0.9, side: THREE.DoubleSide, ...more }); mats.push(m); return m; };
  const screen = picture('screen');
  const look = {
    Shell_Charcoal: shiny(picture('dark'), 0.4, 0.05), Shell_Cream: shiny(picture('cream'), 0.45, 0), Metal_Hardware: shiny(picture('metal'), 0.38, 0.45),
    Console_UI: shiny(screen, 0.3, 0, { emissive: 0xffffff, emissiveMap: screen, emissiveIntensity: 0.42 }), LED_Cyan: new THREE.MeshBasicMaterial({ color: 0x16cfe6, toneMapped: false, side: THREE.DoubleSide }),
    Products_Atlas: shiny(goods, 0.4, 0.1, { emissive: 0xffffff, emissiveMap: goods, emissiveIntensity: 0.4 }),
    Showcase_Glass: shiny(null, 0.03, 0, { color: 0xdff6ff, transparent: true, opacity: 0.12, depthWrite: false }),
  };
  mats.push(look.LED_Cyan);
  fetch('assets/drinks_machine.bin?v=2').then(r => { if (!r.ok) throw new Error(`machine ${r.status}`); return r.arrayBuffer(); }).then(data => {
    if (gone) return;
    const size = new DataView(data).getInt32(0, true), parts = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size)));
    let at = 4 + size;
    const take = (Type, n) => { const a = new Type(data, at, n); at = Math.ceil((at + a.byteLength) / 4) * 4; return a; };
    for (const { name, v, i } of parts) {
      const geo = new THREE.BufferGeometry(), pos = take(Int16Array, v * 3);
      geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pos, n => n / 32767 * 2.5), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(take(Int8Array, v * 3), 3, true));
      geo.setAttribute('uv', new THREE.BufferAttribute(take(Uint16Array, v * 2), 2, true));
      geo.setIndex(new THREE.BufferAttribute(take(Uint16Array, i), 1));
      const m = new THREE.Mesh(geo, look[name]); if (name === 'Showcase_Glass') m.renderOrder = 2;
      vm.add(m); geos.push(geo);
    }
  }).catch(err => console.warn('[white-room]', err.message)); // the button still works without the model

  // The can in the player's hand carries the same label as the one behind the glass
  const can = { group: new THREE.Group() }, skin = shiny(goods, 0.3, 0.15, { emissive: 0xffffff, emissiveMap: goods, emissiveIntensity: 0.25 }), tin = shiny(null, 0.25, 0.9, { color: 0xd5dde2 });
  const wrap = new THREE.CylinderGeometry(0.033, 0.033, 0.11, 10, 1, true, -Math.PI / 3, Math.PI * 2 / 3), cap = new THREE.CylinderGeometry(0.027, 0.033, 0.008, 30), plain = wrap.attributes.uv.clone(); geos.push(wrap, cap);
  for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(wrap, skin); m.rotation.y = k * Math.PI * 2 / 3; can.group.add(m); }
  for (const s of [1, -1]) { const m = new THREE.Mesh(cap, tin); m.position.y = s * 0.059; if (s < 0) m.rotation.x = Math.PI; can.group.add(m); }
  can.label = ([x, y, w, h]) => { const uv = wrap.attributes.uv; for (let n = 0; n < uv.count; n++) uv.setXY(n, x + plain.getX(n) * w, y + (1 - plain.getY(n)) * h); uv.needsUpdate = true; };
  can.group.visible = false; group.add(can.group);


  // ---------- Signs ----------
  const sign = (text, x, y, z) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d'); g.font = '700 58px "Noto Sans Thai", "Sarabun", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#00677d'; g.fillText(text, 256, 66);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }), s = new THREE.Sprite(mat);
    s.position.set(x, y, z); s.scale.set(2, 0.5, 1); group.add(s); mats.push(mat, map);
  };
  sign('บ่อตกปลา', POND.x, 1.75, POND.z);
  scene.scene.add(group);
  return { group, water, bob, rod, line, can, dispose() { gone = true; group.removeFromParent(); geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose()); } };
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
  const shopBtn = el('button', 'wr-sit-like', `${touch ? '' : '[F] '}กดน้ำ`); shopBtn.type = 'button';
  const shop = el('div', 'wr-pond'); shop.append(shopBtn);
  const menu = el('section', 'wr-fish'); menu.hidden = true; menu.setAttribute('aria-label', 'ตู้กดน้ำ');
  const boostLine = el('div', 'wr-boost'); boostLine.hidden = true;
  root.append(go, shop, box, menu, book, boostLine);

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

  // ---------- Drinks machine: free, nothing is saved ----------
  let sip = null, until = 0; // sip: the can being drunk now. until: when the help from the last drink ends
  const boost = { jump: 1, speed: 1 };
  const atShop = () => (phase === 'idle' || phase === 'result') && Math.hypot(me.x - SHOP.x - SHOP.d / 2, me.z - SHOP.z) < SHOP.reach;
  function openMenu() {
    if (!menu.hidden) { menu.hidden = true; return; }
    if (sip || !atShop()) return;
    document.exitPointerLock?.();
    sound.load('drop', 'open');
    const grid = el('div', 'wr-drinks');
    Object.entries(DRINKS).forEach(([id, [name, , what]], i) => {
      const b = button('', () => drink(id), 'wr-drink'), art = el('div', 'wr-can'); art.style.cssText = canPicture(id);
      b.append(art, el('b', '', `${touch ? '' : `${i + 1}. `}${name}`), el('small', '', what));
      grid.append(b);
    });
    menu.replaceChildren(el('p', 'wr-vm-head', '自動販売機 • ตู้กดน้ำฟรี'), grid, row(button('ปิด', () => { menu.hidden = true; })));
    menu.hidden = false;
  }
  function drink(id) {
    if (sip || !atShop()) return;
    menu.hidden = true;
    sip = { id, start: performance.now(), step: 0 };
    world.can.label(DRINKS[id][1]);
    sound.note(880, 0.08); setTimeout(() => !closed && sound.note(1174.7, 0.08), 90);
  }
  const hand = new THREE.Vector3(), tilt = new THREE.Quaternion(), smooth = v => { const q = clamp(v, 0, 1); return q * q * (3 - 2 * q); };
  function drawDrink(now) {
    const can = world.can.group;
    can.visible = !!sip;
    if (sip) {
      const t = (now - sip.start) / 1000, cam = scene.camera;
      if (t < 1.1) { // drops into the tray
        const fall = clamp((t - 0.35) / 0.3, 0, 1);
        can.visible = t > 0.35;
        can.position.set(SHOP.x + SHOP.d / 2 + 0.06, 0.52 - 0.2 * fall * fall, SHOP.z + 0.2); can.quaternion.setFromAxisAngle(hand.set(0, 1, 0), Math.PI / 2); can.scale.setScalar(1.5);
        if (fall === 1 && sip.step === 0) { sip.step = 1; sound.play('drop', 0.75); }
      } else { // in the hand, then up to the mouth
        const up = smooth((t - 1.6) / 0.5) * (1 - smooth((t - 3) / 0.4)), away = smooth((t - 3.3) / 0.4);
        hand.set((0.2 - 0.17 * up) * Math.min(1, cam.aspect * 1.2), -0.24 + 0.1 * up - 0.4 * away, -0.52 + 0.14 * up).applyQuaternion(cam.quaternion);
        can.position.copy(cam.position).add(hand);
        can.quaternion.copy(cam.quaternion).multiply(tilt.setFromAxisAngle(hand.set(1, 0, 0), 0.25 + 0.4 * up)); can.scale.setScalar(1);
        if (t > 1.2 && sip.step === 1) { sip.step = 2; sound.play('open', 0.4); sound.fizz(DRINKS[sip.id][4] ?? 1); }
        if (t > 1.95 && sip.step === 2) { sip.step = 3; sound.gulps(3); }
        if (t > 3.7) {
          const [name, , what, help] = DRINKS[sip.id];
          log(`คุณดื่ม ${name} (${what})`);
          Object.assign(boost, { jump: 1, speed: 1 }, help); until = help ? now + DRINK_MS : 0;
          boostLine.dataset.what = what.split(' • ').pop().replace(' 30 วิ', '');
          sip = null; can.visible = false;
        }
      }
    }
    const left = until - now;
    if (until && left <= 0) { until = 0; Object.assign(boost, { jump: 1, speed: 1 }); }
    boostLine.hidden = !until;
    if (until) { const text = `${boostLine.dataset.what} • ${Math.ceil(left / 1000)} วิ`; if (boostLine.textContent !== text) boostLine.textContent = text; }
  }
  shopBtn.onclick = openMenu;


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
    drawDrink(now);
    shopBtn.hidden = !atShop() || !menu.hidden || !!sip;
    if (!menu.hidden && !atShop()) menu.hidden = true;
  }

  return {
    update, stop, boost,
    get fishing() { return phase !== 'idle' && phase !== 'result'; },
    get phase() { return phase; }, get fight() { return fight; }, world,
    // The pond and the machine are not for walking on
    block() {
      const dx = me.x - POND.x, dz = me.z - POND.z, d = Math.hypot(dx, dz);
      if (d < POND.edge) { const k = POND.edge / Math.max(d, 0.001); me.x = POND.x + dx * k; me.z = POND.z + dz * k; }
      const front = SHOP.x + SHOP.d / 2 + 0.35, side = SHOP.w / 2 + 0.35, off = me.z - SHOP.z;
      if (me.x < front && Math.abs(off) < side) { if (front - me.x < side - Math.abs(off)) me.x = front; else me.z = SHOP.z + Math.sign(off || 1) * side; }
    },
    // Space, F and the mouse. Returns true when the key was used here
    key(code, down) {
      if (code === 'Space') { if (phase === 'fight') { holding = down; return true; } if (down && (phase === 'bite' || phase === 'wait')) { hook(); return true; } return phase === 'casting' || phase === 'hooking' || phase === 'landing'; }
      if (!down) return false;
      if (code === 'KeyF' && (phase === 'result' || phase === 'idle') && near()) { start(); return true; }
      if (code === 'KeyF' && (atShop() || !menu.hidden)) { openMenu(); return true; }
      const pick = !menu.hidden && /^Digit([1-6])$/.exec(code);
      if (pick) { drink(Object.keys(DRINKS)[pick[1] - 1]); return true; }
      if (/^(Key[WASD]|Arrow)/.test(code)) { if (phase === 'result') stop(); else if (phase === 'wait') { stop(); log('เก็บเบ็ดแล้ว'); } }
      return false;
    },
    press(down) {
      if (phase === 'fight') { holding = down; return true; }
      if (down && phase === 'bite') { hook(); return true; }
      return false;
    },
    escape() { if (closeBook()) return true; if (!menu.hidden) { menu.hidden = true; return true; } if (phase === 'wait' || phase === 'result') { stop(); return true; } return false; },
    release() { holding = false; },
    close() { closed = true; turnId++; sound.close(); world.dispose(); if (earned) engine.onChange?.({}); },
  };
}
