// WHITE ROOM — Yuki, the little host who strolls around and welcomes players.
// She was sculpted for this game in Blender (assets/yuki_model2.bin). Every browser runs its own Yuki: nothing about her goes over the network.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.188.0/+esm';

const NAME = 'ยูกิ', HIP = 0.8, SPEED = 1.25, STOP = 1.7; // STOP: how far from a player she halts
// Things she walks around: the three tables, the pond, the drinks machine
const AVOID = [[0, 0, 2.2], [7, -6, 2.2], [7, 6, 2.2], [-7.4, -7.4, 3.1], [-11.4, 5, 1.5]];
const SPOTS = [[-3.6, -5.2], [-8.6, 4.2], [3.4, 3.4], [3.6, -3.2], [-4, 2], [0, 7.5], [-7.5, 9], [3.5, 9.5], [9.8, 0], [0, -8], [-9.5, -1.5]];
const TIPS = ['ตกปลาที่บ่อมุมห้องได้เหรียญด้วยนะคะ', 'หิวน้ำไหมคะ? ตู้กดน้ำฟรีทุกอย่างเลย', 'มีโต๊ะประชันการ์ด 3 ตัว ชวนเพื่อนมาสู้กันสิคะ', 'กด "โชว์การ์ด" อวดใบเก่งให้คนอื่นดูได้นะ',
  'ปลาวาฬแห่งกฎวัฏจักรหายากมากเลยค่ะ เคยเห็นไหม?', 'ดื่มรามูเนะแล้วกระโดดได้สูงขึ้นนะคะ', 'วันนี้เปิดซองได้ใบไหนมาบ้างคะ?', 'ถ้าเหนื่อยก็เดินเล่นกับยูกิก่อนก็ได้ค่ะ'];
const HAPPY = ['เย้! ดีใจจังที่มาคุยด้วย', 'ฮิฮิ จั๊กจี้ค่ะ', 'สู้ๆ นะคะ ยูกิเชียร์อยู่!', 'ขอให้วันนี้ได้การ์ดหายากนะคะ'];
const pickOne = list => list[Math.floor(Math.random() * list.length)];
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const hello = () => { const h = new Date().getHours(); return h < 5 ? 'ดึกแล้วนะคะ' : h < 12 ? 'สวัสดีตอนเช้าค่ะ' : h < 17 ? 'สวัสดีตอนบ่ายค่ะ' : 'สวัสดีตอนเย็นค่ะ'; };

const VERTEX = `
  attribute vec3 aLight; attribute vec3 aLine; attribute vec4 aInfo; // aInfo: material, how open it is to the light, how far it sways
  uniform float uGrow; uniform vec3 uBend; varying vec3 vN; varying vec3 vV; varying vec3 vInfo; varying vec2 vUv;
  void main() { vUv = uv; vInfo = vec3(floor(aInfo.x * 255.0 + 0.5), aInfo.yz);
    vec4 w = modelMatrix * vec4(position + uBend * aInfo.z, 1.0); vN = normalize(mat3(modelMatrix) * aLight); w.xyz += normalize(mat3(modelMatrix) * aLine) * uGrow;
    vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const colour = c => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace);
// skin, hair, dress, cloth, ribbon, shoe, silver, fold lines: in the light, in the shade, outline
const TINTS = [['#fff1e9', '#f6cfc4', '#b77a70'], ['#e4f5fa', '#93c0d3', '#5b8ca0'], ['#355d72', '#1c3646', '#0f2230'], ['#ffffff', '#cfe1ea', '#8fb0be'], ['#9be2f1', '#4fa9c3', '#2f7389'], ['#31485a', '#17242f', '#0b141b'], ['#f4f9fb', '#a7bcc8', '#6a8290'], ['#4fa9c3', '#3b8ba4', '#3b8ba4']];
function buildHost(scene) {
  const root = new THREE.Group(), trash = []; root.visible = false;
  const list = k => TINTS.map(t => colour(t[k])), light = list(0), dark = list(1), line = list(2);
  const pick = 'vec3 pick(vec3 c[8], float k) { for (int i = 0; i < 8; i++) if (abs(float(i) - k) < 0.5) return c[i]; return c[0]; }';
  const brush = new THREE.TextureLoader().load('assets/yuki_paint.jpg?v=1', () => { inked.value = 1; }), inked = { value: 0 }; brush.flipY = false; brush.anisotropy = 8; trash.push(brush); // folds, lace and strands: grey is plain, darker is shade, lighter is shine
  const paint = bend => {
    const fill = new THREE.ShaderMaterial({ uniforms: { uGrow: { value: 0 }, uBend: bend, uA: { value: light }, uB: { value: dark }, uC: { value: line }, uMap: { value: brush }, uInk: inked }, side: THREE.DoubleSide, vertexShader: VERTEX,
      fragmentShader: `uniform vec3 uA[8]; uniform vec3 uB[8]; uniform vec3 uC[8]; uniform sampler2D uMap; uniform float uInk; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vInfo; ${pick}
        void main() { vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float l = dot(n, normalize(normalize(vV) * 0.85 + vec3(0.12, 0.7, 0.2))) - (1.0 - vInfo.y) * 0.85; float hair = 1.0 - step(0.5, abs(vInfo.x - 1.0)), stroke = (texture2D(uMap, vUv).r - 0.502) * 2.0 * uInk; l += stroke * 0.35;
          vec3 a = pick(uA, vInfo.x), b = pick(uB, vInfo.x);
          if (hair > 0.5) { a = mix(a, vec3(0.42, 0.74, 0.86), smoothstep(0.35, 1.0, vInfo.z)); b = mix(b, vec3(0.2, 0.47, 0.62), smoothstep(0.25, 1.0, vInfo.z)); }
          vec3 c = mix(b, a, smoothstep(-0.18, 0.42, l)); c = mix(c, a, 0.25 * smoothstep(0.4, 0.9, l));
          c = mix(c, mix(pick(uC, vInfo.x), b, 0.35), clamp(-stroke, 0.0, 1.0) * 0.8); c = mix(c, vec3(1.0), clamp(stroke, 0.0, 1.0) * (vInfo.x > 1.5 && vInfo.x < 2.5 ? 0.35 : 0.85) * (0.45 + 0.55 * smoothstep(-0.1, 0.5, l)));
          c = mix(c, vec3(1.0), hair * 0.22 * smoothstep(0.78, 0.86, l) * smoothstep(0.97, 0.90, l) * (1.0 - vInfo.z));
          if (abs(vInfo.x - 2.0) < 0.5) c += vec3(0.10, 0.13, 0.15) * pow(max(dot(n, normalize(normalize(vV) + vec3(0.2, 0.6, 0.5))), 0.0), 14.0); // satin
          if (vInfo.x > 5.5 && vInfo.x < 6.5) c += 0.35 * pow(max(dot(n, normalize(normalize(vV) + vec3(0.3, 0.8, 0.75))), 0.0), 20.0);
          c += 0.10 * pow(1.0 - max(dot(n, normalize(vV)), 0.0), 3.0); gl_FragColor = vec4(c, 1.0); }` });
    const ink = new THREE.ShaderMaterial({ uniforms: { uGrow: { value: 0.0013 }, uBend: bend, uA: { value: line } }, side: THREE.BackSide, vertexShader: VERTEX, fragmentShader: `uniform vec3 uA[8]; varying vec3 vInfo; ${pick} void main() { gl_FragColor = vec4(pick(uA, vInfo.x), 1.0); }` });
    trash.push(fill, ink); return [fill, ink];
  };

  // ---------- Face: drawn on a canvas, so she can blink, talk and smile ----------
  const face = document.createElement('canvas'); face.width = 1280; face.height = 1092;
  const map = new THREE.CanvasTexture(face); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const faceMat = new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); trash.push(map, faceMat);

  // ---------- Body: sculpted in Blender, packed by yuki_sculpt.py. Each part turns around its own joint ----------
  const joint = (to, y) => { const g = new THREE.Group(); g.position.y = y; to.add(g); return g; };
  const hip = joint(root, HIP), body = joint(root, HIP), spots = {}, bends = {}, inks = [];
  const holders = { legL: hip, legR: hip, body: null, armL: body, armR: body, foreL: null, foreR: null, head: body, face: null, tailL: null, tailR: null };
  for (const name of Object.keys(holders)) { spots[name] = name === 'body' ? body : new THREE.Group(); bends[name] = { value: new THREE.Vector3() }; }
  for (const [name, to] of Object.entries(holders)) if (name !== 'body') (to || (name.startsWith('fore') ? spots[name.replace('fore', 'arm')] : spots.head)).add(spots[name]);
  let gone = false;
  fetch('assets/yuki_model2.bin?v=1').then(r => { if (!r.ok) throw new Error(`host ${r.status}`); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }).then(data => {
    if (gone) return;
    const size = new DataView(data).getInt32(0, true), parts = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size))), pivot = Object.fromEntries(parts.map(p => [p.name, p.pivot]));
    let at = 4 + size;
    const take = (Type, n) => { const a = new Type(data, at, n); at = Math.ceil((at + a.byteLength) / 4) * 4; return a; };
    for (const { name, v, i, same } of parts) {
      const geo = new THREE.BufferGeometry(), put = (key, Type, each) => geo.setAttribute(key, new THREE.BufferAttribute(take(Type, v * each), each, true)); trash.push(geo);
      put('position', Int16Array, 3); put('aLight', Int8Array, 4); if (same) geo.setAttribute('aLine', geo.attributes.aLight); else put('aLine', Int8Array, 4); put('aInfo', Uint8Array, 4); put('uv', Uint16Array, 2);
      geo.setIndex(new THREE.BufferAttribute(take(Uint16Array, i), 1)); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
      const from = name.startsWith('leg') || name.startsWith('arm') || name === 'head' ? [0, HIP, 0] : name.startsWith('fore') ? pivot[name.replace('fore', 'arm')] : name === 'body' ? pivot[name] : pivot.head;
      if (name !== 'body') spots[name].position.set(...pivot[name].map((x, k) => x - from[k]));
      if (name === 'face') { const m = new THREE.Mesh(geo, faceMat); m.renderOrder = 1; spots.face.add(m); continue; }
      paint(bends[name]).forEach((mat, k) => { const m = new THREE.Mesh(geo, mat); spots[name].add(m); if (k) inks.push(m); });
    }
    root.visible = true;
  }).catch(err => console.warn('[white-room]', err.message)); // the room is fine without her
  const legs = [spots.legL, spots.legR], arms = [spots.armL, spots.armR], fores = [spots.foreL, spots.foreR], head = spots.head;

  // ---------- A heart that pops up when she is happy ----------
  const shape = new THREE.Shape(); shape.moveTo(0, -0.5); shape.bezierCurveTo(-0.9, 0.1, -0.5, 0.75, 0, 0.32); shape.bezierCurveTo(0.5, 0.75, 0.9, 0.1, 0, -0.5);
  const heartGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.06, bevelSegments: 3 }), heartMat = new THREE.MeshBasicMaterial({ color: 0xff7fa8, toneMapped: false }); trash.push(heartGeo, heartMat);
  const heart = new THREE.Mesh(heartGeo, heartMat); heart.visible = false; root.add(heart);
  const shade = new THREE.Mesh(scene.shared.shadowGeo, scene.shared.shadowMat); shade.rotation.x = -Math.PI / 2; shade.position.y = 0.011; shade.scale.setScalar(0.85); root.add(shade);

  // ---------- Face ----------
  let drawn = '';
  function look(mood) { // open, blink, happy, talk, love
    if (mood === drawn) return; drawn = mood;
    const g = face.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 640, 546); g.lineCap = 'round'; g.lineJoin = 'round';
    const shut = mood === 'happy' || mood === 'blink', lash = '#2b3b47';
    for (const s of [-1, 1]) {
      const x = 320 + s * 143, y = 244, X = d => x + s * d; // d: away from the nose
      g.save(); g.translate(x, y); g.scale(1.34, 1.3); g.translate(-x, -y);
      const blush = g.createRadialGradient(X(14), y + 84, 4, X(14), y + 84, 58); blush.addColorStop(0, `rgba(255,120,130,${mood === 'happy' || mood === 'love' ? 0.5 : 0.28})`); blush.addColorStop(0.55, mood === 'happy' || mood === 'love' ? 'rgba(255,140,145,0.24)' : 'rgba(255,140,145,0.12)'); blush.addColorStop(1, 'rgba(255,120,130,0)'); g.fillStyle = blush; g.fillRect(x - 90, y + 24, 180, 124);
      if (mood === 'happy' || mood === 'love') { g.strokeStyle = 'rgba(232,110,125,0.55)'; g.lineWidth = 3; for (let k = -1; k < 2; k++) { g.beginPath(); g.moveTo(X(18 + k * 13), y + 78); g.lineTo(X(11 + k * 13), y + 92); g.stroke(); } }
      g.strokeStyle = 'rgba(122,150,165,0.95)'; g.lineWidth = 6; g.beginPath(); g.moveTo(X(-40), y - 104); g.quadraticCurveTo(X(6), y - 128, X(62), y - 104); g.stroke();
      if (shut) {
        const up = mood === 'happy' ? -1 : 1; g.strokeStyle = lash; g.lineWidth = 9; g.beginPath(); g.moveTo(X(-48), y + 20); g.quadraticCurveTo(X(0), y + 20 + up * 46, X(54), y + 16); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(X(52), y + 16); g.lineTo(X(66), y + 16 - up * -6); g.stroke(); g.restore(); continue;
      }
      const open = () => { g.beginPath(); g.moveTo(X(-50), y + 10); g.bezierCurveTo(X(-40), y - 28, X(-16), y - 44, X(10), y - 44); g.bezierCurveTo(X(38), y - 43, X(54), y - 20, X(58), y + 10); g.bezierCurveTo(X(48), y + 40, X(24), y + 47, X(4), y + 47); g.bezierCurveTo(X(-22), y + 47, X(-42), y + 36, X(-50), y + 10); g.closePath(); };
      open(); g.fillStyle = '#fbfdff'; g.fill(); g.save(); open(); g.clip();
      const shade = g.createLinearGradient(0, y - 54, 0, y - 8); shade.addColorStop(0, 'rgba(120,150,180,0.75)'); shade.addColorStop(1, 'rgba(120,150,180,0)');
      const cx = X(3), cy = y - 1, iris = g.createLinearGradient(0, cy - 54, 0, cy + 54); iris.addColorStop(0, '#123a56'); iris.addColorStop(0.42, '#2b86b4'); iris.addColorStop(0.75, '#6fcdea'); iris.addColorStop(1, '#d2f8ff');
      g.fillStyle = iris; g.beginPath(); g.ellipse(cx, cy, 41, 53, 0, 0, 7); g.fill(); g.strokeStyle = '#17405a'; g.lineWidth = 5; g.stroke();
      g.strokeStyle = 'rgba(210,248,255,0.5)'; g.lineWidth = 2; for (let k = 0; k < 15; k++) { const a = Math.PI * (0.06 + k / 14 * 0.88); g.beginPath(); g.moveTo(cx + Math.cos(a) * 21, cy + Math.sin(a) * 27); g.lineTo(cx + Math.cos(a) * 35, cy + Math.sin(a) * 46); g.stroke(); }
      const pupil = g.createRadialGradient(cx, cy, 2, cx, cy, 25); pupil.addColorStop(0, '#0a2234'); pupil.addColorStop(0.75, '#0f3049'); pupil.addColorStop(1, 'rgba(15,48,73,0)'); g.fillStyle = pupil; g.beginPath(); g.ellipse(cx, cy, 22, 29, 0, 0, 7); g.fill();
      if (mood === 'love') { // hearts in her eyes
        const pink = g.createLinearGradient(0, cy - 50, 0, cy + 50); pink.addColorStop(0, '#d9567f'); pink.addColorStop(1, '#ffc2d3'); g.fillStyle = pink; g.beginPath(); g.ellipse(cx, cy, 41, 53, 0, 0, 7); g.fill(); g.strokeStyle = '#a83a60'; g.stroke();
        g.fillStyle = '#fff1f5'; g.beginPath(); g.moveTo(cx, cy + 27); g.bezierCurveTo(cx - 44, cy, cx - 24, cy - 33, cx, cy - 11); g.bezierCurveTo(cx + 24, cy - 33, cx + 44, cy, cx, cy + 27); g.fill();
      }
      g.fillStyle = shade; g.fillRect(x - 70, y - 60, 140, 60);
      g.fillStyle = '#fff'; if (mood === 'love') { g.beginPath(); g.ellipse(cx - 23, cy - 30, 6, 7, 0, 0, 7); g.fill(); } else { g.beginPath(); g.ellipse(cx - 15, cy - 19, 12, 15, -0.3, 0, 7); g.fill(); g.beginPath(); g.ellipse(cx + 17, cy + 23, 6.5, 8, 0, 0, 7); g.fill(); g.globalAlpha = 0.65; g.beginPath(); g.ellipse(cx - 7, cy + 36, 13, 5, 0, 0, 7); g.fill(); g.globalAlpha = 1; } g.restore();
      // Upper lashes: one tapering shape with a wing, then two fine lashes and the fold above
      g.fillStyle = lash; g.beginPath(); g.moveTo(X(-53), y + 10); g.bezierCurveTo(X(-42), y - 31, X(-16), y - 53, X(11), y - 54); g.bezierCurveTo(X(42), y - 53, X(60), y - 28, X(74), y - 2); g.bezierCurveTo(X(69), y - 2, X(64), y + 2, X(60), y + 16); g.bezierCurveTo(X(54), y - 16, X(38), y - 38, X(11), y - 40); g.bezierCurveTo(X(-14), y - 41, X(-38), y - 25, X(-53), y + 10); g.fill();
      g.strokeStyle = lash; g.lineWidth = 4; for (const [a, b, c, d] of [[52, -26, 72, -32], [62, -12, 83, -15]]) { g.beginPath(); g.moveTo(X(a), y + b); g.quadraticCurveTo(X((a + c) / 2 + 2), y + (b + d) / 2 + 3, X(c), y + d); g.stroke(); }
      g.strokeStyle = 'rgba(190,120,110,0.75)'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(-30), y - 50); g.quadraticCurveTo(X(12), y - 74, X(54), y - 42); g.stroke();
      g.strokeStyle = 'rgba(70,90,105,0.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(-6), y + 49); g.quadraticCurveTo(X(28), y + 50, X(51), y + 32); g.stroke(); g.restore();
    }
    g.fillStyle = 'rgba(214,130,115,0.55)'; g.beginPath(); g.ellipse(323, 322, 5, 3, 0, 0, 7); g.fill();
    g.strokeStyle = '#b4545c'; g.lineWidth = 4.5; const m = 398;
    if (mood === 'happy' || mood === 'talk' || mood === 'love') { const w = mood !== 'talk' ? 30 : 19, h = mood !== 'talk' ? 34 : 22; g.fillStyle = '#c94f5f'; g.beginPath(); g.moveTo(320 - w, m - 5); g.quadraticCurveTo(320, m + 5, 320 + w, m - 5); g.quadraticCurveTo(320 + w * 0.75, m + h, 320, m + h); g.quadraticCurveTo(320 - w * 0.75, m + h, 320 - w, m - 5); g.fill(); g.save(); g.clip(); g.fillStyle = '#f59aa2'; g.beginPath(); g.ellipse(320, m + h, w * 0.7, h * 0.42, 0, 0, 7); g.fill(); g.restore(); g.stroke(); }
    else { g.beginPath(); g.moveTo(296, m - 5); g.quadraticCurveTo(320, m + 11, 344, m - 5); g.stroke(); }
    g.strokeStyle = 'rgba(200,120,115,0.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(311, m + 24 + (mood === 'happy' ? 22 : mood === 'talk' ? 12 : 0)); g.quadraticCurveTo(320, m + 28 + (mood === 'happy' ? 22 : mood === 'talk' ? 12 : 0), 329, m + 24 + (mood === 'happy' ? 22 : mood === 'talk' ? 12 : 0)); g.stroke();
    map.needsUpdate = true;
  }
  look('open');
  scene.scene.add(root);
  return { root, inks, hip, legs, body, arms, fores, head, bends, heart, shade, look, get ready() { return root.visible; }, dispose() { gone = true; root.removeFromParent(); trash.forEach(t => t.dispose()); } };
}

// me: the player's own pose. busy(): the player is in a duel or fishing. players: id -> { name, known, holo }.
export function createHost({ root, scene, me, players, busy }) {
  const doll = buildHost(scene), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tag = document.createElement('div'); tag.className = 'wr-tag wr-host'; tag.hidden = true;
  const bubble = document.createElement('div'); bubble.className = 'wr-bubble'; bubble.hidden = true; bubble.setAttribute('role', 'status');
  const label = document.createElement('div'); label.className = 'wr-name'; label.textContent = `${NAME} • บอทต้อนรับ`;
  tag.append(bubble, label); root.querySelector('.wr-tags').append(tag);

  const at = { x: -3, z: 0.5, yaw: 0, stride: 0, phase: 0 };
  const queue = []; // people still to be welcomed: { id, lines }
  let goal = null, guest = null, lines = [], sayUntil = 0, waveUntil = 0, happyUntil = 0, restUntil = 0, chatAt = 0, blinkAt = 0, awake = false, tip = 0, slow = 0, gaze = 0, cheer = 0, sweet = false;

  const spotOf = id => { if (id === 'me') return me; const p = players.get(id); return p?.holo.group.visible ? p.holo.group.position : null; };
  function say(text, now, wave) {
    bubble.textContent = text; bubble.hidden = false; sayUntil = now + 2600 + text.length * 55;
    if (wave) waveUntil = now + 2400;
  }
  function wander(now) { guest = null; goal = pickOne(SPOTS); restUntil = now + 1500 + Math.random() * 3500; }

  function steer(tx, tz, dt, halt) {
    let dx = tx - at.x, dz = tz - at.z; const far = Math.hypot(dx, dz);
    if (far <= halt) return true;
    dx /= far; dz /= far;
    for (const [x, z, r] of guest === 'me' ? AVOID : [...AVOID, [me.x, me.z, 1]]) { // go around whatever is in the way
      const cx = x - at.x, cz = z - at.z, d = Math.hypot(cx, cz) || 1;
      if (d > r + 0.6 || d > far + r || dx * cx + dz * cz <= 0) continue;
      const side = dx * cz - dz * cx > 0 ? 1 : -1, push = d < r ? 0.5 : 0; // along the edge, and a little outwards when too close
      dx = side * cz / d - cx / d * push; dz = -side * cx / d - cz / d * push;
      const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n;
    }
    const turn = turnTo(at.yaw, Math.atan2(dx, dz)); at.yaw += turn * Math.min(1, dt * 6);
    const pace = SPEED * (guest ? 1.35 : 1) * Math.max(0.15, Math.cos(Math.min(1.4, Math.abs(turn)))) * at.stride;
    at.x = Math.max(-11.3, Math.min(11.3, at.x + Math.sin(at.yaw) * pace * dt)); at.z = Math.max(-11.3, Math.min(11.3, at.z + Math.cos(at.yaw) * pace * dt));
    return false;
  }

  function think(now, dt) {
    let walking = false;
    if (!guest && queue.length && now > sayUntil) { const next = queue.shift(); if (spotOf(next.id)) { guest = next.id; lines = next.lines; slow = now + 14000; } }
    const who = guest && spotOf(guest);
    if (guest && (!who || (guest === 'me' && busy()))) { lines = []; wander(now); }
    else if (who) {
      const close = Math.hypot(who.x - at.x, who.z - at.z) <= STOP + 0.15 || now > slow; // someone who keeps running away is greeted from afar
      if (!close) walking = !steer(who.x, who.z, dt, STOP);
      else {
        at.yaw += turnTo(at.yaw, Math.atan2(who.x - at.x, who.z - at.z)) * Math.min(1, dt * 7); slow = Math.min(slow, now);
        if (now > sayUntil) { if (lines.length) say(lines.shift(), now, !waveUntil || now > waveUntil + 4000); else { chatAt = now; wander(now); } }
      }
    } else if (now > restUntil) {
      if (!goal || steer(goal[0], goal[1], dt, 0.5)) wander(now); else walking = true;
      // A player passing by gets a wave and a hint, but not too often
      if (!busy() && now - chatAt > 40000 && Math.hypot(me.x - at.x, me.z - at.z) < 3) { guest = 'me'; slow = now + 6000; lines = [TIPS[tip++ % TIPS.length]]; }
    }
    at.stride += ((walking ? 1 : 0) - at.stride) * Math.min(1, dt * 7);
    if (walking && at.stride < 0.2) at.stride = 0.2;
  }

  function pose(now) {
    const t = now / 1000, k = at.stride, step = Math.sin(at.phase), wave = Math.max(0, Math.min(1, (waveUntil - now) / 250, (now - (waveUntil - 2400)) / 250)), joy = now < happyUntil;
    const hop = joy && !calm ? Math.abs(Math.sin((happyUntil - now) / 1000 * 6)) * 0.05 : 0;
    doll.root.position.set(at.x, 0, at.z); doll.root.rotation.y = at.yaw;
    const lift = hop + Math.abs(Math.cos(at.phase)) * 0.012 * k, breath = Math.sin(t * 1.7);
    doll.hip.position.y = HIP + lift; doll.body.position.y = HIP + lift + breath * 0.0015;
    doll.legs[0].rotation.x = step * 0.25 * k; doll.legs[1].rotation.x = -step * 0.25 * k;
    doll.body.rotation.set(0.02 * k, step * 0.05 * k, Math.sin(at.phase) * 0.012 * k);
    // Arms: hands folded in front when standing, a light swing when walking, one arm up to wave, both to the chest when happy
    cheer += ((joy ? 1 : 0) - cheer) * 0.2;
    [-1, 1].forEach((s, i) => {
      const w = s > 0 ? wave * (1 - cheer) : 0, set = (rest, walk, up, glad) => { const base = rest + (walk - rest) * k, a = base + (up - base) * w; return a + (glad - a) * cheer; };
      doll.arms[i].rotation.set(set(-0.06 + breath * 0.01, s * step * 0.36 + 0.02, -0.25, -0.55), 0, s * set(0.17, 0.14, 0.78, 0.34));
      doll.fores[i].rotation.set(set(-1.02, -0.32 + Math.min(0, s * step) * 0.25, -0.2, -2.05), 0, s * set(-0.72, -0.10, 1.95 + Math.sin(t * 9) * 0.26, -0.38));
    });
    gaze += ((guest && k < 0.3 ? -0.15 : 0) - gaze) * 0.08; // looks up at the person she talks to
    doll.head.rotation.set(gaze + Math.sin(t * 1.1) * 0.015, Math.sin(t * 0.5) * 0.03 * (guest ? 0 : 1), wave * 0.09 + cheer * 0.07 * Math.sin(t * 5) + Math.sin(t * 0.8) * 0.02);
    // Hair and skirt trail behind the movement
    for (const s of [-1, 1]) doll.bends[s < 0 ? 'tailL' : 'tailR'].value.set(Math.sin(at.phase + s * 0.4) * 0.022 * k + Math.sin(t * 1.2 + s) * 0.007 + s * hop * 0.5, hop * 0.9, -0.07 * k + Math.sin(at.phase * 2 - 0.8) * 0.014 * k + Math.sin(t * 0.9 + s * 2) * 0.006);
    doll.bends.head.value.set(Math.sin(t * 1.3) * 0.004, 0, -0.012 * k); doll.bends.body.value.set(Math.sin(at.phase) * 0.030 * k, hop * 0.3, -0.035 * k + Math.sin(at.phase * 2) * 0.012 * k + Math.sin(t * 1.1) * 0.003);
    doll.heart.visible = joy; if (joy) { const p = Math.min(1, (now - (happyUntil - 1700)) / 250); doll.heart.position.y = 1.62 + hop * 0.6; doll.heart.scale.setScalar(0.075 * p * (1 + Math.sin(t * 9) * 0.08)); doll.heart.rotation.y = Math.atan2(scene.camera.position.x - at.x, scene.camera.position.z - at.z) - at.yaw; }
    doll.shade.scale.setScalar(0.85 * (1 - hop * 2));
    if (now > blinkAt) blinkAt = now + 2200 + Math.random() * 3200;
    const talking = now < sayUntil && Math.sin(t * 13) > 0 && now < sayUntil - 1300;
    doll.look(joy ? (sweet ? 'love' : 'happy') : blinkAt - now < 130 ? 'blink' : talking ? 'talk' : 'open');
  }

  const point = new THREE.Vector3();
  function place(now) {
    if (!bubble.hidden && now > sayUntil) bubble.hidden = true;
    const d = Math.hypot(scene.camera.position.x - at.x, scene.camera.position.z - at.z);
    if (doll.outlined !== d < 7) { doll.outlined = d < 7; doll.inks.forEach(m => { m.visible = d < 7; }); } // outlines cost as much as she does and cannot be seen from afar
    point.set(at.x, 1.64, at.z).project(scene.camera);
    tag.hidden = !awake || !doll.ready || point.z > 1 || d > 13 || busy();
    if (tag.hidden) return;
    tag.style.transform = `translate(${((point.x + 1) / 2 * scene.width).toFixed(1)}px, ${((1 - point.y) / 2 * scene.height).toFixed(1)}px) translate(-50%, -100%) scale(${Math.max(0.72, Math.min(1.05, 4 / d)).toFixed(3)})`;
    tag.style.zIndex = String(1000 - Math.round(d * 10));
  }

  return {
    at, doll,
    get state() { return { guest, goal, saying: bubble.hidden ? '' : bubble.textContent, queue: queue.length }; },
    // The player has just walked in
    enter(name) {
      awake = true; chatAt = performance.now();
      queue.unshift({ id: 'me', lines: [`${hello()} ยินดีต้อนรับ ${name}!`, `${NAME}เป็นคนดูแลห้องนี้ค่ะ อยากคุยก็แตะที่ตัว${NAME}ได้เลย`, TIPS[tip++]] });
    },
    welcome(id, name) { if (awake && queue.length < 4) queue.push({ id, lines: [`ยินดีต้อนรับ ${name}!`] }); },
    // Tapping her: true when she was hit
    tap(x, y) {
      if (!awake || !doll.ready || busy()) return false;
      const d = Math.hypot(scene.camera.position.x - at.x, scene.camera.position.z - at.z); if (d > 6) return false;
      const low = point.set(at.x, 0.05, at.z).project(scene.camera).y; if (point.z > 1) return false;
      const px = point.x, top = point.set(at.x, 1.55, at.z).project(scene.camera).y;
      if (y < low || y > top || Math.abs(x - px) * scene.width / scene.height > (top - low) * 0.2) return false;
      const now = performance.now(); guest = 'me'; lines = []; slow = now; happyUntil = now + 1700; sweet = !sweet; chatAt = now;
      say(Math.random() < 0.5 ? pickOne(HAPPY) : TIPS[tip++ % TIPS.length], now, false);
      return true;
    },
    update(now, dt) { if (awake && doll.ready) think(now, dt); at.phase += dt * 6.4 * at.stride; pose(now); place(now); },
    close() { tag.remove(); doll.dispose(); },
  };
}
