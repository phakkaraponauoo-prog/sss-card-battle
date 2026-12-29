// WHITE ROOM — 3D scene: the empty white square room and the hologram players.
// Shaders write sRGB values straight to the canvas, so white stays exactly #FFFFFF.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.188.0/+esm';

export const ROOM = { size: 24, height: 8 };
export const EYE = 1.6;
const LIMIT = ROOM.size / 2 - 0.45;
// Remote players are drawn slightly in the past so movement stays smooth; relayed updates come less often
const INTERP_MS = { direct: 160, relay: 420 };

export const clampToRoom = v => Math.max(-LIMIT, Math.min(LIMIT, v));
const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));

// ---------- Room: one box, one draw call. Neutral soft shading near the edges gives it depth ----------
function buildRoom() {
  const geo = new THREE.BoxGeometry(ROOM.size, ROOM.height, ROOM.size);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uHalf: { value: new THREE.Vector3(ROOM.size / 2, ROOM.height / 2, ROOM.size / 2) } },
    vertexShader: `
      varying vec3 vP; varying vec3 vN;
      void main() { vP = position; vN = abs(normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uHalf; varying vec3 vP; varying vec3 vN;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec3 d = uHalf - abs(vP) + vN * 1000.0;
        vec3 wide = exp(-d / 1.5), tight = exp(-d / 0.18);
        float shade = 0.038 * (wide.x + wide.y + wide.z) + 0.03 * (tight.x + tight.y + tight.z);
        shade += (1.0 - vN.y) * 0.012;
        gl_FragColor = vec4(vec3(1.0 - shade + (hash(gl_FragCoord.xy) - 0.5) / 255.0), 1.0);
      }`,
  });
  const room = new THREE.Mesh(geo, mat);
  room.position.y = ROOM.height / 2;
  return room;
}

// ---------- Hologram body: all limbs in one geometry, posed in the vertex shader ----------
const TORSO = 0, HEAD = 1, ARM_L = 2, ARM_R = 3, LEG_L = 4, LEG_R = 5;

// Each limb is a smooth turned profile of [radius, height] points
function buildBodyGeometry() {
  const pos = [], nor = [], bary = [], part = [];
  const add = (id, profile, rows, segments, [x, y, z], scale = [1, 1, 1]) => {
    const curve = new THREE.SplineCurve(profile.map(p => new THREE.Vector2(p[0], p[1])));
    const points = curve.getPoints(rows).map(p => new THREE.Vector2(Math.max(0, p.x), p.y));
    const geo = new THREE.LatheGeometry(points, segments);
    geo.scale(...scale).translate(x, y, z);
    const flat = geo.toNonIndexed();
    pos.push(...flat.attributes.position.array);
    nor.push(...flat.attributes.normal.array);
    for (let i = 0; i < flat.attributes.position.count; i++) {
      bary.push(1, i % 3 === 1 ? 1 : 0, i % 3 === 2 ? 1 : 0); // constant x leaves out each quad's diagonal
      part.push(id);
    }
    geo.dispose(); flat.dispose();
  };
  add(HEAD, [[0, 1.5], [0.05, 1.51], [0.088, 1.57], [0.108, 1.66], [0.095, 1.745], [0.05, 1.795], [0, 1.805]], 12, 16, [0, 0, 0], [1, 1, 1.14]);
  add(TORSO, [[0, 0.85], [0.115, 0.87], [0.15, 0.95], [0.118, 1.09], [0.145, 1.23], [0.172, 1.34], [0.13, 1.425], [0.05, 1.465], [0.045, 1.53]], 18, 18, [0, 0, 0], [1.14, 1, 0.68]);
  const arm = [[0, -0.68], [0.024, -0.665], [0.033, -0.6], [0.025, -0.52], [0.037, -0.38], [0.034, -0.29], [0.045, -0.12], [0.052, -0.01], [0.036, 0.045], [0, 0.06]];
  const leg = [[0, -0.875], [0.034, -0.86], [0.036, -0.8], [0.056, -0.6], [0.049, -0.46], [0.074, -0.2], [0.083, -0.03], [0.055, 0.045], [0, 0.06]];
  const foot = [[0, -0.032], [0.036, -0.03], [0.045, -0.005], [0.03, 0.035], [0, 0.045]];
  for (const [side, armId, legId] of [[-1, ARM_L, LEG_L], [1, ARM_R, LEG_R]]) {
    add(armId, arm, 14, 10, [side * 0.215, 1.375, 0]);
    add(legId, leg, 14, 12, [side * 0.09, 0.9, 0]);
    add(legId, foot, 5, 12, [side * 0.09, 0.033, -0.055], [1, 1, 2.3]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('aBary', new THREE.Float32BufferAttribute(bary, 3));
  geo.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  return geo;
}
const BODY_VERT = `
  attribute vec3 aBary; attribute float aPart;
  uniform vec2 uLimb[6]; uniform float uBend; uniform float uInflate;
  varying vec3 vN; varying vec3 vV; varying vec3 vBary; varying float vY;
  mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
  mat3 rotZ(float a) { float c = cos(a), s = sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
  void main() {
    int id = int(aPart + 0.5);
    vec3 pivot = id == 1 ? vec3(0., 1.5, 0.) : id == 2 ? vec3(-0.215, 1.375, 0.) : id == 3 ? vec3(0.215, 1.375, 0.)
      : id == 4 ? vec3(-0.09, 0.9, 0.) : id == 5 ? vec3(0.09, 0.9, 0.) : vec3(0., 1., 0.);
    vec2 a = id == 0 ? uLimb[0] : id == 1 ? uLimb[1] : id == 2 ? uLimb[2] : id == 3 ? uLimb[3] : id == 4 ? uLimb[4] : uLimb[5];
    mat3 m = rotX(a.x) * rotZ(a.y);
    vec3 p = m * (position + normal * uInflate - pivot) + pivot;
    vec3 n = m * normal;
    if (id < 4) { mat3 b = rotX(uBend); vec3 hip = vec3(0., 0.95, 0.); p = b * (p - hip) + hip; n = b * n; }
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalMatrix * n; vV = -mv.xyz; vBary = aBary; vY = p.y;
    gl_Position = projectionMatrix * mv;
  }`;

// Normal (not additive) blending: additive light would vanish against a white room
const BODY_FRAG = `
  uniform float uTime; uniform float uFade; uniform float uMode;
  varying vec3 vN; varying vec3 vV; varying vec3 vBary; varying float vY;
  const vec3 CYAN = vec3(0.0, 0.898, 1.0);
  const vec3 LIGHT = vec3(0.502, 0.961, 1.0);
  const vec3 DEEP = vec3(0.0, 0.62, 0.82);
  void main() {
    if (vY > uFade * 2.1) discard;
    float build = smoothstep(0.12, 0.0, uFade * 2.1 - vY) * step(uFade, 0.995);
    if (uMode > 0.5) { gl_FragColor = vec4(mix(CYAN, DEEP, 0.12), 0.85); return; }
    float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.7);
    vec3 w = vBary / max(fwidth(vBary), vec3(1e-4));
    float wire = 1.0 - smoothstep(0.0, 1.3, min(min(w.x, w.y), w.z));
    float scan = 0.5 + 0.5 * sin(vY * 150.0 - uTime * 7.0);
    float sweep = smoothstep(0.14, 0.0, abs(vY - fract(uTime * 0.28) * 2.6 + 0.3));
    vec3 col = mix(LIGHT, CYAN, clamp(0.35 + rim, 0.0, 1.0));
    col = mix(col, DEEP, clamp(rim * 0.55 + wire * 0.3 + scan * 0.2, 0.0, 0.85));
    col = mix(col, vec3(0.88, 1.0, 1.0), clamp(sweep * 0.55 + build, 0.0, 1.0));
    float alpha = 0.26 + 0.5 * rim + 0.16 * scan + 0.16 * wire + 0.2 * sweep + build;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
  }`;

const PARTICLES = 22;
function buildParticleGeometry() {
  const seed = new Float32Array(PARTICLES * 3);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2);
  return geo;
}

export class Hologram {
  constructor(shared) {
    this.group = new THREE.Group();
    this.group.visible = false; // until the first position arrives
    this.uniforms = {
      uTime: shared.time, uFade: { value: 0 }, uBend: { value: 0 }, uBurst: { value: 0 },
      uLimb: { value: Array.from({ length: 6 }, () => new THREE.Vector2()) },
    };
    const body = (extra, opts) => new THREE.ShaderMaterial({
      vertexShader: BODY_VERT, fragmentShader: BODY_FRAG, transparent: true,
      uniforms: { ...this.uniforms, uInflate: { value: 0 }, uMode: { value: 0 }, ...extra }, ...opts,
    });
    this.materials = [
      body({}, { colorWrite: false }),                                         // depth only: hides inner overlaps
      body({}, { depthWrite: false }),                                         // glass body, scan lines, wireframe
      body({ uInflate: { value: 0.007 }, uMode: { value: 1 } }, { side: THREE.BackSide, depthWrite: false }), // outline
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: this.uniforms,
        vertexShader: `
          uniform float uTime; uniform float uBurst; varying float vA;
          void main() {
            float life = fract(position.y + uTime * (0.09 + position.x * 0.1));
            float ang = position.z * 6.283 + uTime * 0.4;
            float r = 0.3 + position.x * 0.3 + uBurst * 0.7;
            vec4 mv = modelViewMatrix * vec4(cos(ang) * r, life * 2.0, sin(ang) * r, 1.0);
            vA = sin(life * 3.1416);
            gl_PointSize = (10.0 + uBurst * 14.0) * (0.5 + position.x) / -mv.z;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          uniform float uFade; varying float vA;
          void main() { gl_FragColor = vec4(0.0, 0.8, 0.95, vA * 0.75 * uFade); }`,
      }),
    ];
    this.materials.slice(0, 3).forEach((mat, i) => {
      const mesh = new THREE.Mesh(shared.body, mat);
      mesh.renderOrder = i + 1;
      mesh.frustumCulled = false; // limbs move in the shader; one player is only a few draws
      this.group.add(mesh);
    });
    this.group.add(new THREE.Points(shared.particles, this.materials[3]));
    this.shadow = new THREE.Mesh(shared.shadowGeo, shared.shadowMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.group.add(this.shadow);
    this.snaps = [];
    this.delay = INTERP_MS.direct;
    this.phase = 0; this.stride = 0; this.pitch = 0;
    this.emote = null; this.burst = 0; this.leaving = false;
  }

  push([x, y, z, yaw, pitch], now, viaRelay = false) {
    this.targetDelay = viaRelay ? INTERP_MS.relay : INTERP_MS.direct;
    const s = { t: now, x: clampToRoom(x), y: Math.max(0, Math.min(ROOM.height - 2, y)), z: clampToRoom(z), yaw: wrapAngle(yaw), pitch: Math.max(-1.5, Math.min(1.5, pitch)) };
    const last = this.snaps[this.snaps.length - 1];
    // After a pause, start the glide from now instead of stretching it over the whole gap
    if (last && now - last.t > 400) this.snaps.push({ ...last, t: now - 90 });
    this.snaps.push(s);
    if (this.snaps.length > 30) this.snaps.shift();
    if (!last) { this.group.position.set(s.x, s.y, s.z); this.group.rotation.y = s.yaw; }
    this.group.visible = true;
  }

  play(name, now) { this.emote = { name, start: now }; }
  sparkle() { this.burst = 1; }

  // Returns false once a leaving player has fully faded out
  update(now, dt) {
    const u = this.uniforms;
    u.uFade.value = Math.max(0, Math.min(1, u.uFade.value + (this.leaving ? -dt * 2.2 : this.group.visible ? dt * 1.3 : 0)));
    if (this.leaving && u.uFade.value === 0) return false;
    this.burst = Math.max(0, this.burst - dt * 0.9);
    u.uBurst.value = this.burst;
    if (!this.snaps.length) return true;

    this.delay += (this.targetDelay - this.delay) * Math.min(1, dt * 2);
    const t = now - this.delay, s = this.snaps;
    while (s.length > 2 && s[1].t <= t) s.shift();
    const a = s[0], b = s[1] || a;
    const k = b === a ? 1 : Math.max(0, Math.min(1, (t - a.t) / Math.max(1, b.t - a.t)));
    const p = this.group.position, px = p.x, pz = p.z;
    p.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k);
    this.group.rotation.y = a.yaw + wrapAngle(b.yaw - a.yaw) * k;
    this.pitch = a.pitch + (b.pitch - a.pitch) * k;
    this.shadow.position.y = 0.012 - p.y + (this.sitting ? 0.42 : 0);
    this.shadow.scale.setScalar(1 + p.y * 0.5);

    const speed = Math.hypot(p.x - px, p.z - pz) / Math.max(dt, 0.001);
    this.stride += (Math.min(1, speed / 3.5) - this.stride) * Math.min(1, dt * 10);
    this.phase += dt * 8.5;
    if (this.sitting) p.y -= 0.42;
    this.pose(now, p.y > 0.05);
    return true;
  }

  pose(now, airborne) {
    const L = this.uniforms.uLimb.value, t = now / 1000;
    const swing = Math.sin(this.phase) * this.stride, idle = Math.sin(t * 1.6) * 0.03;
    let bend = 0;
    L[TORSO].set(0, 0);
    L[HEAD].set(this.pitch * 0.6, 0);
    L[ARM_L].set(-swing * 0.6 + idle, -0.13);
    L[ARM_R].set(swing * 0.6 + idle, 0.13);
    L[LEG_L].set(swing * 0.65, 0);
    L[LEG_R].set(-swing * 0.65, 0);
    if (this.sitting) { L[LEG_L].set(1.42, -0.06); L[LEG_R].set(1.42, 0.06); L[ARM_L].x = 0.55; L[ARM_R].x = 0.55; }
    if (airborne) { L[ARM_L].y = -0.7; L[ARM_R].y = 0.7; L[LEG_L].x = 0.4; L[LEG_R].x = -0.25; }

    if (this.emote) {
      const e = (now - this.emote.start) / 1000, len = EMOTE_SECONDS[this.emote.name];
      const w = Math.min(1, e * 5, (len - e) * 5); // ease in and out
      if (e >= len) this.emote = null;
      else {
        const mix = (v, x, y) => v.set(v.x + (x - v.x) * w, v.y + (y - v.y) * w);
        const beat = Math.sin(e * 9);
        if (this.emote.name === 'wave') mix(L[ARM_R], 0, 2.55 + beat * 0.35);
        if (this.emote.name === 'bow') { bend = -0.85 * w; mix(L[ARM_L], 0.5, 0); mix(L[ARM_R], 0.5, 0); }
        if (this.emote.name === 'clap') { const c = 0.27 + Math.sin(e * 17) * 0.13; mix(L[ARM_L], 1.35, c); mix(L[ARM_R], 1.35, -c); }
        if (this.emote.name === 'cheer') { mix(L[ARM_L], 0, -2.7 + beat * 0.2); mix(L[ARM_R], 0, 2.7 - beat * 0.2); }
        if (this.emote.name === 'dance') {
          L[TORSO].y = beat * 0.12 * w; L[HEAD].y = -beat * 0.18 * w;
          mix(L[ARM_L], 0.9 + beat * 0.7, -0.6); mix(L[ARM_R], 0.9 - beat * 0.7, 0.6);
          mix(L[LEG_L], Math.max(0, beat) * 0.5, -0.1); mix(L[LEG_R], Math.max(0, -beat) * 0.5, 0.1);
        }
      }
    }
    this.uniforms.uBend.value = bend;
  }

  dispose() { this.group.removeFromParent(); this.materials.forEach(m => m.dispose()); }
}

export const EMOTE_SECONDS = { wave: 2.4, bow: 2, clap: 2.4, dance: 5, cheer: 2.6 };

export class WhiteRoomScene {
  constructor(canvas) {
    this.canvas = canvas;
    const coarse = matchMedia('(pointer: coarse)').matches;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0xffffff, 1);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 60);
    this.camera.rotation.order = 'YXZ';
    this.room = buildRoom();
    this.scene.add(this.room);
    this.shared = {
      time: { value: 0 },
      body: buildBodyGeometry(),
      particles: buildParticleGeometry(),
      shadowGeo: new THREE.PlaneGeometry(1.5, 1.5),
      shadowMat: new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec2 vUv; void main() { float d = length(vUv) * 2.0; gl_FragColor = vec4(vec3(0.35), 0.24 * pow(max(0.0, 1.0 - d), 2.0)); }',
      }),
    };
    this.players = new Map();
    this.resizer = new ResizeObserver(() => this.resize());
    this.resizer.observe(canvas.parentElement);
    this.resize();
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 82 : 70;
    this.camera.updateProjectionMatrix();
    this.width = w; this.height = h;
  }

  addPlayer(id) {
    const holo = new Hologram(this.shared);
    this.scene.add(holo.group);
    this.players.set(id, holo);
    return holo;
  }

  render(now, dt) {
    this.shared.time.value = (now / 1000) % 3600;
    for (const [id, holo] of this.players) {
      if (!holo.update(now, dt)) { holo.dispose(); this.players.delete(id); }
    }
    this.renderer.render(this.scene, this.camera);
  }

  // Screen position of a point above a player's head, or null when it is behind the camera
  project(holo, height) {
    const v = (this.tmp ||= new THREE.Vector3()).copy(holo.group.position);
    v.y += height;
    const distance = v.distanceTo(this.camera.position);
    v.project(this.camera);
    if (v.z > 1 || Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.3) return null;
    return { x: (v.x + 1) / 2 * this.width, y: (1 - v.y) / 2 * this.height, distance };
  }

  dispose() {
    this.resizer.disconnect();
    for (const holo of this.players.values()) holo.dispose();
    this.players.clear();
    this.room.geometry.dispose(); this.room.material.dispose();
    this.shared.body.dispose(); this.shared.particles.dispose();
    this.shared.shadowGeo.dispose(); this.shared.shadowMat.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
