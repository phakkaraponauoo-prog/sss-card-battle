// WHITE ROOM — floating holographic cards.
// Players only announce "I am showing something" plus how it is turned and sized. Which cards, whose they
// are, and their level and rarity always come from the server, so a changed browser cannot fake them.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.188.0/+esm';

const { RARITIES, BY_ID, PACKS } = window.GameData;
const VFX = window.GameVFX;
const RECHECK_MS = 20000; // how often shown cards are checked again, so sold cards disappear for everyone
const EDGE = 11.6;        // keeps cards inside the walls

export const MODES = {
  single: { label: 'ใบเดียว', max: 1, height: 0.95, y: 1.3, ahead: 0.8, boost: 1 },
  collection: { label: 'คอลเลกชัน', max: 5, height: 0.62, y: 1.32, ahead: 0.85, boost: 0.7 },
  featured: { label: 'การ์ดเด่น', max: 1, height: 1.35, y: 1.5, ahead: 1.05, boost: 2.2 },
};
export const SIZE = { min: 0.6, max: 1.4 };

// Colours follow the rarity names players see in the game (Rare, Epic, Legend, Mythic, Ultimate)
const LOOK = {
  Common: { glow: '#94a3b8', power: 0, dots: 0 },
  Rare: { glow: '#94a3b8', power: 0.15, dots: 0 },
  Epic: { glow: '#2f80ff', power: 0.42, dots: 8 },
  Legendary: { glow: '#9333ea', power: 0.52, dots: 14 },
  Mythic: { glow: '#f5a300', power: 0.62, dots: 20 },
  Secret: { glow: '#14b8a6', power: 0.65, dots: 24 },
  Astral: { glow: '#dc143c', power: 0.68, dots: 26 },
  Celestial: { glow: '#ff3fa4', power: 0.8, dots: 34, foil: 1 },
};

// The same picture rules as the card game
export function cardArt(cardId, shiny) {
  const c = BY_ID[cardId];
  const back = c.backImg || (cardId === 'madoka_goddess' ? 'assets/madoka_pack_back.png?v=2'
    : cardId === 'homura_devil' ? 'assets/homura_devil_back.jpg'
      : (PACKS.find(p => p.only && c[p.only]) || PACKS[0]).cover);
  return {
    front: (shiny && (c.shinyPoster || c.shinyImg)) || c.img || VFX.fallbackArt(c),
    video: shiny ? c.shinyVideo || null : c.artVideo || null,
    back: (shiny && c.shinyBackPoster) || back,
  };
}

function roundedPlane(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  const geo = new THREE.ShapeGeometry(s, 5), p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return geo;
}

const UV_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// Artwork is drawn with its exact colours; the light passing over it is faint and only on top
const ART_FRAG = `
  uniform sampler2D uMap; uniform vec2 uCover; uniform float uTime; uniform float uReady; uniform float uFoil; uniform float uSheen;
  varying vec2 vUv;
  void main() {
    vec3 art = mix(vec3(0.86, 0.95, 0.97), texture2D(uMap, (vUv - 0.5) * uCover + 0.5).rgb, uReady);
    float band = vUv.x * 0.8 + vUv.y * 0.6 - fract(uTime * 0.16) * 3.0 + 0.7;
    art += uSheen * 0.16 * exp(-band * band * 40.0);
    if (uFoil > 0.5) {
      vec3 rainbow = 0.5 + 0.5 * cos(6.283 * (vUv.x * 0.9 + vUv.y * 1.3 - uTime * 0.12 + vec3(0.0, 0.33, 0.67)));
      float wave = 0.5 + 0.5 * sin((vUv.x - vUv.y) * 9.0 + uTime * 1.3);
      art = mix(art, 1.0 - (1.0 - art) * (1.0 - rainbow * 0.55), 0.2 * wave);
    }
    gl_FragColor = vec4(art, 1.0);
  }`;
const GLOW_FRAG = `
  uniform vec3 uColor; uniform float uPower; uniform float uTime; uniform float uFoil; varying vec2 vUv;
  void main() {
    vec2 q = abs(vUv - 0.5) * vec2(2.4, 3.6) - vec2(0.44, 0.69);
    float d = length(max(q, 0.0));
    vec3 c = uFoil > 0.5 ? 0.5 + 0.45 * cos(6.283 * (vUv.y * 0.8 + vUv.x * 0.5 - uTime * 0.18 + vec3(0.0, 0.33, 0.67))) : uColor;
    float a = uPower * pow(max(0.0, 1.0 - d / 0.5), 2.4) * (0.86 + 0.14 * sin(uTime * 2.0));
    gl_FragColor = vec4(c, a);
  }`;
const DOT_VERT = `
  uniform float uTime; varying float vA; varying float vHue;
  void main() {
    float life = fract(position.z + uTime * (0.1 + position.y * 0.12));
    float side = position.x * 2.0 - 1.0;
    vec3 p = vec3(side * 0.72 + sin(uTime + position.y * 9.0) * 0.05, life * 2.1 - 1.05, 0.12 * sin(position.y * 40.0));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vA = sin(life * 3.1416); vHue = position.y;
    gl_PointSize = (7.0 + position.y * 9.0) / -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const DOT_FRAG = `
  uniform vec3 uColor; uniform float uFoil; varying float vA; varying float vHue;
  void main() {
    vec2 p = abs(gl_PointCoord - 0.5);
    if (p.x + p.y > 0.5) discard;
    gl_FragColor = vec4(uFoil > 0.5 ? 0.5 + 0.45 * cos(6.283 * (vHue + vec3(0.0, 0.33, 0.67))) : uColor, vA * 0.8);
  }`;

function plateTexture(card) {
  const c = BY_ID[card.cardId], r = RARITIES[card.rarity];
  const canvas = document.createElement('canvas');
  canvas.width = 640; canvas.height = 150;
  const g = canvas.getContext('2d');
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.beginPath(); g.roundRect(2, 2, 636, 146, 26); g.fill();
  g.textAlign = 'center';
  const line = (text, y, size, weight, color) => {
    g.fillStyle = color;
    do { g.font = `${weight} ${size}px "Noto Sans Thai", sans-serif`; size -= 2; } while (g.measureText(text).width > 600 && size > 18);
    g.fillText(text, 320, y);
  };
  line(c.name, 66, 44, 800, '#0b2f38');
  line([r.grade, r.label, `Lv.${card.level}`, card.fuse ? `★${card.fuse}` : '', card.evo ? 'EVO' : '', card.shiny ? 'SHINY' : ''].filter(Boolean).join('  •  '), 120, 34, 700, '#3d5f68');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

export class FloatingCard {
  constructor(lib, card, boost, playVideo) {
    const look = LOOK[card.rarity];
    this.card = card;
    this.grow = 0;
    this.owned = []; // materials and textures only this card uses
    const keep = x => (this.owned.push(x), x);
    const color = { value: new THREE.Color(look.glow).convertLinearToSRGB() };
    const foil = { value: look.foil || 0 };
    this.outer = new THREE.Group();  // turns toward whoever is looking
    this.inner = new THREE.Group();  // the card itself, which can be rotated
    this.outer.add(this.inner);

    const art = cardArt(card.cardId, card.shiny);
    const face = (src, sheen, video) => {
      const mat = keep(new THREE.ShaderMaterial({
        vertexShader: UV_VERT, fragmentShader: ART_FRAG,
        uniforms: { uMap: { value: null }, uCover: { value: new THREE.Vector2(1, 1) }, uTime: lib.time, uReady: { value: 0 }, uFoil: sheen ? foil : { value: 0 }, uSheen: { value: sheen } },
      }));
      const use = (tex, w, h) => {
        mat.uniforms.uMap.value = tex;
        const k = (w / h) / (2 / 3);
        mat.uniforms.uCover.value.set(Math.min(1, 1 / k), Math.min(1, k));
        mat.uniforms.uReady.value = 1;
      };
      lib.load(src, tex => { if (!mat.uniforms.uReady.value) use(tex, tex.image.width, tex.image.height); });
      if (video) {
        const v = this.video = document.createElement('video');
        Object.assign(v, { muted: true, loop: true, playsInline: true, crossOrigin: 'anonymous', src: video });
        v.addEventListener('playing', () => {
          const tex = keep(new THREE.VideoTexture(v));
          tex.colorSpace = THREE.NoColorSpace;
          use(tex, v.videoWidth, v.videoHeight);
        }, { once: true });
        v.play().catch(() => {}); // the still picture stays when a clip cannot play
      }
      return mat;
    };
    const front = new THREE.Mesh(lib.face, face(art.front, 1, playVideo && art.video));
    const back = new THREE.Mesh(lib.face, face(art.back, 0.5));
    front.position.z = 0.012;
    back.position.z = -0.012; back.rotation.y = Math.PI;
    const frame = new THREE.Mesh(lib.frame, card.shiny ? lib.gold : lib.dark);
    this.targets = [front, back];
    for (const m of this.targets) m.userData.floating = this;
    this.inner.add(front, back, frame);

    const plate = new THREE.Mesh(lib.plate, keep(new THREE.MeshBasicMaterial({ map: keep(plateTexture(card)), transparent: true, depthWrite: false, toneMapped: false })));
    // Written straight to the canvas like every other surface in this room
    plate.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <colorspace_fragment>', ''); };
    plate.position.set(0, -0.93, 0.03);
    plate.renderOrder = 5;
    this.outer.add(plate);
    this.plate = plate;
    this.extras = []; // glow and particles

    if (look.power) {
      const glow = new THREE.Mesh(lib.glow, keep(new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, vertexShader: UV_VERT, fragmentShader: GLOW_FRAG,
        uniforms: { uColor: color, uPower: { value: Math.min(1, look.power * (0.8 + boost * 0.25)) }, uTime: lib.time, uFoil: foil },
      })));
      glow.position.z = -0.56; // behind the card even when it is turned edge-on
      glow.scale.setScalar(1.12);
      this.outer.add(glow);
      this.extras.push(glow);
    }
    const dots = Math.round(look.dots * boost);
    if (dots) {
      const seeds = Float32Array.from({ length: dots * 3 }, Math.random);
      const geo = keep(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
      const points = new THREE.Points(geo, keep(new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, vertexShader: DOT_VERT, fragmentShader: DOT_FRAG, uniforms: { uTime: lib.time, uColor: color, uFoil: foil },
      })));
      points.frustumCulled = false;
      this.outer.add(points);
      this.extras.push(points);
    }
  }

  dispose() {
    this.outer.removeFromParent();
    if (this.video) { this.video.pause(); this.video.removeAttribute('src'); this.video.load(); }
    this.owned.forEach(x => x.dispose());
  }
}

export class Showcase {
  // poseOf(id) -> { x, y, z, yaw } or null. onRevoked() runs when the server no longer allows the player's own showcase.
  constructor({ scene, server, poseOf, onRevoked }) {
    Object.assign(this, { scene, server, poseOf, onRevoked });
    this.holders = new Map(); // room id -> { v, spin, size, key, data, cards }
    this.leaving = [];
    this.wanted = new Set();
    this.selfId = null;
    this.textures = new Map();
    this.raycaster = new THREE.Raycaster();
    this.closed = false;
    const loader = new THREE.TextureLoader().setCrossOrigin('anonymous');
    const solid = color => new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(color).convertLinearToSRGB() } },
      vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 c; void main() { gl_FragColor = vec4(c, 1.0); }',
    });
    this.lib = {
      time: { value: 0 },
      face: roundedPlane(1, 1.5, 0.055), frame: roundedPlane(1.05, 1.55, 0.075),
      glow: new THREE.PlaneGeometry(2.4, 3.6), plate: new THREE.PlaneGeometry(1.12, 0.2625),
      gold: solid('#e0a526'), dark: solid('#17181c'),
      load: (src, done) => {
        let entry = this.textures.get(src);
        if (!entry) {
          entry = { tex: null, waiting: [] };
          this.textures.set(src, entry);
          loader.load(src, tex => {
            if (this.closed) return tex.dispose();
            if (src.startsWith('data:image/svg')) { // drawn art has no pixel size of its own, so paint it first
              const canvas = document.createElement('canvas');
              canvas.width = 512; canvas.height = 768;
              canvas.getContext('2d').drawImage(tex.image, 0, 0, 512, 768);
              tex.dispose();
              tex = new THREE.CanvasTexture(canvas);
            }
            tex.colorSpace = THREE.NoColorSpace;
            tex.anisotropy = 4;
            entry.tex = tex;
            entry.waiting.forEach(f => f(tex));
          });
        }
        if (entry.tex) done(entry.tex); else entry.waiting.push(done);
      },
    };
    this.timer = setInterval(() => {
      for (const [id, h] of this.holders) if (h.v) this.wanted.add(id);
      this.fetch();
    }, RECHECK_MS);
  }

  // An announcement from a player (or from this one). Only turn and size are taken from it.
  announce(id, [v, spin, size]) {
    let h = this.holders.get(id);
    if (!h) { if (!v) return; this.holders.set(id, h = { v: 0, key: '', data: null, cards: [] }); }
    h.spin = spin;
    h.size = Math.max(SIZE.min, Math.min(SIZE.max, size));
    if (h.v === v) return;
    h.v = v;
    if (!v) this.show(id, null);
    else { this.wanted.add(id); clearTimeout(this.soon); this.soon = setTimeout(() => this.fetch(), 120); }
  }

  async fetch() {
    const ids = [...this.wanted].slice(0, 20);
    if (!ids.length || this.closed) return;
    ids.forEach(id => this.wanted.delete(id));
    const res = await this.server.getShowcases(ids);
    if (this.closed) return;
    if (!res.ok) return; // keep what is on screen; the next check tries again
    for (const id of ids) if (this.holders.get(id)?.v) this.show(id, res.showcases[id] || null);
    if (this.wanted.size) this.fetch();
  }

  show(id, data) {
    const h = this.holders.get(id);
    if (!h) return;
    const cards = data?.cards?.filter(c => BY_ID[c.cardId] && LOOK[c.rarity]) || [];
    const key = cards.length ? JSON.stringify([data.owner, data.mode, cards]) : '';
    if (key === h.key) return;
    const lost = h.key && !key && h.v && id === this.selfId;
    h.key = key;
    this.leaving.push(...h.cards);
    h.data = key ? data : null;
    h.cards = cards.map(card => {
      const floating = new FloatingCard(this.lib, card, MODES[data.mode].boost, data.mode !== 'collection');
      this.scene.scene.add(floating.outer);
      return floating;
    });
    if (lost) this.onRevoked();
  }

  remove(id) {
    const h = this.holders.get(id);
    if (!h) return;
    this.leaving.push(...h.cards);
    this.holders.delete(id);
    this.wanted.delete(id);
  }

  update(dt) {
    const t = (Date.now() / 1000) % 3600, cam = this.scene.camera.position; // shared clock, so everyone sees the same float
    this.lib.time.value = t;
    // On a narrow phone screen the owner's cards move toward the middle so they stay in view
    const { fov, aspect } = this.scene.camera;
    const selfSide = Math.max(0, Math.min(0.85, 2 * Math.tan(fov * Math.PI / 360) * aspect - 0.45));
    for (const [id, h] of this.holders) {
      if (!h.cards.length) continue;
      const pose = this.poseOf(id), m = MODES[h.data.mode];
      for (const c of h.cards) c.outer.visible = !!pose;
      if (!pose) continue;
      const self = id === this.selfId;
      const fx = -Math.sin(pose.yaw), fz = -Math.cos(pose.yaw), rx = -fz, rz = fx;
      // The owner sees their cards ahead and to the right, clear of the view
      const ahead = self ? 2 : m.ahead, side = self ? selfSide : 0;
      const cx = pose.x + fx * ahead + rx * side, cz = pose.z + fz * ahead + rz * side;
      const toX = cam.x - cx, toZ = cam.z - cz, dist = Math.hypot(toX, toZ) || 1;
      const face = Math.atan2(toX, toZ);
      const height = m.height * h.size, gap = height * (2 / 3) * 1.2;
      h.cards.forEach((c, i) => {
        c.grow = Math.min(1, c.grow + dt * 2.4);
        const k = 1 - Math.pow(1 - c.grow, 3), off = (i - (h.cards.length - 1) / 2) * gap;
        const x = cx + (toZ / dist) * off, z = cz - (toX / dist) * off;
        c.outer.position.set(Math.max(-EDGE, Math.min(EDGE, x)), pose.y + m.y + (self ? -0.05 : 0) + Math.sin(t * 1.5 + i * 0.7) * 0.035, Math.max(-EDGE, Math.min(EDGE, z)));
        c.outer.rotation.y = face;
        c.outer.scale.setScalar(Math.max(0.001, (height / 1.5) * k));
        c.inner.rotation.set(-0.06 + Math.sin(t * 0.9 + i) * 0.03, h.spin + Math.sin(t * 0.7 + i * 0.5) * 0.2 + (1 - k) * 3, 0);
      });
    }
    this.leaving = this.leaving.filter(c => {
      c.grow -= dt * 4;
      if (c.grow <= 0) { c.dispose(); return false; }
      c.outer.scale.multiplyScalar(0.86);
      return true;
    });
  }

  // Height just above a player's cards, so their name can sit clear of them
  topOf(id) {
    const h = this.holders.get(id);
    if (!h?.cards.length) return 0;
    const m = MODES[h.data.mode];
    return m.y + m.height * h.size * 0.5 + 0.4;
  }

  // The card under a screen point, x and y from -1 to 1
  pick(x, y) {
    const targets = [];
    for (const h of this.holders.values()) for (const c of h.cards) if (c.outer.visible) targets.push(...c.targets);
    if (!targets.length) return null;
    this.raycaster.setFromCamera({ x, y }, this.scene.camera);
    this.raycaster.far = 12;
    const hit = this.raycaster.intersectObjects(targets, false)[0]?.object.userData.floating;
    if (!hit) return null;
    for (const h of this.holders.values()) if (h.cards.includes(hit)) return { card: hit.card, owner: h.data.owner };
    return null;
  }

  dispose() {
    this.closed = true;
    clearInterval(this.timer);
    clearTimeout(this.soon);
    for (const id of [...this.holders.keys()]) this.remove(id);
    this.leaving.forEach(c => c.dispose());
    for (const { tex } of this.textures.values()) tex?.dispose();
    for (const key of ['face', 'frame', 'glow', 'plate', 'gold', 'dark']) this.lib[key].dispose();
  }
}
