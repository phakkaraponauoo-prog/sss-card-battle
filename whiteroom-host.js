// WHITE ROOM — Yuki and Haru, two little maids who stroll around, welcome players and chat with each other.
// Yuki was sculpted for this game. Haru is "Maid Style Anime" by neutralize (CC BY 4.0, https://sketchfab.com/3d-models/maid-style-anime-11feebc8120f4a7fa678be8e1667f4fd),
// recoloured, posed and simplified. Every browser runs its own pair: nothing about them goes over the network.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.188.0/+esm';

const HIP = 0.8, SPEED = 1.25, STOP = 1.7; // STOP: how far from a player she halts
// Things she walks around: the three tables, the pond, the drinks machine
const AVOID = [[0, 0, 2.2], [7, -6, 2.2], [7, 6, 2.2], [-7.4, -7.4, 3.1], [-11.4, 5, 1.5]];
const SPOTS = [[-3.6, -5.2], [-8.6, 4.2], [3.4, 3.4], [3.6, -3.2], [-4, 2], [0, 7.5], [-7.5, 9], [3.5, 9.5], [9.8, 0], [0, -8], [-9.5, -1.5]];
const PEOPLE = {
  yuki: {
    name: 'ยูกิ', role: 'บอทต้อนรับ', file: 'assets/yuki_model3.bin?v=1', start: [-3, 0.5], curtsy: true,
    first: name => [`${hello()} ยินดีต้อนรับ ${name}!`, 'ยูกิเป็นคนดูแลห้องนี้ค่ะ อยากคุยก็แตะที่ตัวยูกิได้เลย'], welcome: name => `ยินดีต้อนรับ ${name}!`,
    tips: ['ตกปลาที่บ่อมุมห้องได้เหรียญด้วยนะคะ', 'หิวน้ำไหมคะ? ตู้กดน้ำฟรีทุกอย่างเลย', 'มีโต๊ะประชันการ์ด 3 ตัว ชวนเพื่อนมาสู้กันสิคะ', 'กด "โชว์การ์ด" อวดใบเก่งให้คนอื่นดูได้นะ',
      'ปลาวาฬแห่งกฎวัฏจักรหายากมากเลยค่ะ เคยเห็นไหม?', 'ดื่มรามูเนะแล้วกระโดดได้สูงขึ้นนะคะ', 'วันนี้เปิดซองได้ใบไหนมาบ้างคะ?', 'ถ้าเหนื่อยก็เดินเล่นกับยูกิก่อนก็ได้ค่ะ'],
    happy: ['เย้! ดีใจจังที่มาคุยด้วย', 'ฮิฮิ จั๊กจี้ค่ะ', 'สู้ๆ นะคะ ยูกิเชียร์อยู่!', 'ขอให้วันนี้ได้การ์ดหายากนะคะ'],
    // skin, hair, dress, cloth, ribbon, shoe, silver, fold lines: in the light, in the shade, outline
    tints: [['#fff4ee', '#fadbd0', '#b98780'], ['#eef2f7', '#a9b5cf', '#66758f'], ['#474d64', '#282c3e', '#151824'], ['#ffffff', '#d0d5e8', '#969db6'], ['#a4e4f2', '#5aafc8', '#35788d'], ['#3d4050', '#1e202c', '#0d0e15'], ['#f4f9fb', '#a7bcc8', '#6a8290'], ['#5aafc8', '#45909f', '#45909f']],
    ends: ['#99cce6', '#5785a8'], eyes: ['#1b2f5c', '#2f6fae', '#58b9e6', '#c4f5ff'], brow: 'rgba(126,142,164,0.9)', gaze: [1.45, 1.36], glow: '214,252,255',
  },
  haru: {
    name: 'ฮารุ', role: 'ผู้ช่วยยูกิ', file: 'assets/haru_model.bin?v=1', start: [-9, 1.5], curtsy: false,
    first: name => [`สวัสดี ${name}! ฮารุเองค่ะ ผู้ช่วยของยูกิ`, 'มีอะไรให้ช่วยก็เรียกฮารุได้เลยน้า'], welcome: name => `${name} มาแล้ว! เย้~`,
    tips: ['ตกปลาตัวใหญ่สุดประจำวัน จะได้ขึ้นอันดับในสมุดปลาด้วยน้า', 'ฮารุชอบน้ำส้มที่สุดเลย ดื่มแล้ววิ่งเร็วขึ้นด้วย!', 'ดวลการ์ด: ป้องกันชนะต่อสู้ ต่อสู้ชนะหลบหลีก จำไว้น้า', 'ด่านไหน Pack ไหน ต้องใช้การ์ดของ Pack นั้นน้า',
      'ใส่ Madoka กับ Homura คู่กันสิ มีพลังพิเศษด้วย!', 'ทำภารกิจเปิดซองครบ ได้เหรียญเพิ่มด้วยน้า', 'ลองกดเลข 1 ถึง 5 ทำท่าทางเล่นกันไหม?'],
    happy: ['เอ๊ะ! ตกใจหมดเลย~', 'แฮะๆ เขินจัง', 'ไปตกปลากันไหม?', 'วันนี้โชคดีแน่นอน ฮารุรับประกัน!'],
    tints: [['#fff3ec', '#fad3c8', '#b57f78'], ['#ffeaf0', '#f0b6ca', '#a5607c'], ['#775b92', '#44325c', '#261a38'], ['#ffffff', '#e4d6e8', '#a893b2'], ['#ffabc4', '#dc6d94', '#96385d'], ['#4b3b52', '#261c2c', '#120c16'], ['#ffe9b8', '#dcae5a', '#92692a'], ['#dc6d94', '#b04f74', '#b04f74']],
    ends: ['#ff9db4', '#bf5c80'], eyes: ['#57204a', '#a93f7a', '#f28ba8', '#ffe4cc'], brow: 'rgba(196,128,148,0.95)', gaze: [1.2, 1.16], glow: '255,232,214',
  },
};
// Small talk between the two
const CHATS = [['ฮารุ วันนี้ปลาในบ่อเยอะไหม?', 'เยอะเลยค่ะ เมื่อกี้เห็นตัวใหญ่มาก!'], ['ฮารุ อย่าลืมเติมน้ำในตู้นะ', 'เติมแล้วค่า แอบดื่มไปขวดนึงด้วย แฮะๆ'], ['ฮารุ โต๊ะประชันเช็ดหรือยัง?', 'เรียบร้อยค่ะ วิบวับเลย!'], ['ฮารุ ชุดวันนี้น่ารักนะ', 'จริงเหรอคะ! ยูกิก็สวยที่สุดเลย~'], ['ฮารุ ถ้าได้การ์ด SSS จะทำยังไง?', 'กรี๊ดก่อนเลยค่ะ!']];
const pickOne = list => list[Math.floor(Math.random() * list.length)];
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const hello = () => { const h = new Date().getHours(); return h < 5 ? 'ดึกแล้วนะคะ' : h < 12 ? 'สวัสดีตอนเช้าค่ะ' : h < 17 ? 'สวัสดีตอนบ่ายค่ะ' : 'สวัสดีตอนเย็นค่ะ'; };

const VERTEX = `
  attribute vec3 aLight; attribute vec3 aLine; attribute vec4 aInfo; // aInfo: material, how open it is to the light, how far it sways
  uniform float uGrow; uniform vec3 uBend; uniform mat4 uFore; varying vec3 vN; varying vec3 vV; varying vec3 vInfo; varying vec2 vUv;
  void main() { vUv = uv; vInfo = vec3(floor(aInfo.x * 255.0 + 0.5), aInfo.yz);
    vec3 p = mix(position, (uFore * vec4(position, 1.0)).xyz, aInfo.w), lit = mix(aLight, mat3(uFore) * aLight, aInfo.w), edge = mix(aLine, mat3(uFore) * aLine, aInfo.w); // the elbow bends like cloth, not like a hinge
    vec4 w = modelMatrix * vec4(p + uBend * aInfo.z, 1.0); vN = normalize(mat3(modelMatrix) * lit); w.xyz += normalize(mat3(modelMatrix) * edge) * uGrow * clamp(distance(cameraPosition, w.xyz) * 0.9, 0.4, 4.5); // the outline is as wide on screen from any distance
    vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const colour = c => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace);
function buildHost(scene, who) {
  const root = new THREE.Group(), trash = []; root.visible = false;
  const list = k => who.tints.map(t => colour(t[k])), light = list(0), dark = list(1), line = list(2);
  const pick = 'vec3 pick(vec3 c[8], float k) { for (int i = 0; i < 8; i++) if (abs(float(i) - k) < 0.5) return c[i]; return c[0]; }';
  const brush = new THREE.TextureLoader().load('assets/yuki_paint3.jpg?v=1', () => { inked.value = 1; }), inked = { value: 0 }; brush.flipY = false; brush.anisotropy = 8; trash.push(brush); // folds, lace and strands: grey is plain, darker is shade, lighter is shine
  const paint = (bend, fore) => {
    const fill = new THREE.ShaderMaterial({ uniforms: { uGrow: { value: 0 }, uBend: bend, uFore: fore, uA: { value: light }, uB: { value: dark }, uC: { value: line }, uTipA: { value: colour(who.ends[0]) }, uTipB: { value: colour(who.ends[1]) }, uMap: { value: brush }, uInk: inked }, side: THREE.DoubleSide, vertexShader: VERTEX,
      fragmentShader: `uniform vec3 uA[8]; uniform vec3 uB[8]; uniform vec3 uC[8]; uniform vec3 uTipA; uniform vec3 uTipB; uniform sampler2D uMap; uniform float uInk; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vInfo; ${pick}
        void main() { vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float l = dot(n, normalize(normalize(vV) * 0.85 + vec3(0.12, 0.7, 0.2))) - (1.0 - vInfo.y) * 0.85; float hair = 1.0 - step(0.5, abs(vInfo.x - 1.0)), stroke = (texture2D(uMap, vUv).r - 0.502) * 2.0 * uInk; l += stroke * 0.35;
          vec3 a = pick(uA, vInfo.x), b = pick(uB, vInfo.x);
          if (hair > 0.5) { a = mix(a, uTipA, smoothstep(0.35, 1.0, vInfo.z)); b = mix(b, uTipB, smoothstep(0.25, 1.0, vInfo.z)); }
          vec3 c = mix(b, a, smoothstep(-0.18, 0.42, l)); c = mix(c, a, 0.25 * smoothstep(0.4, 0.9, l));
          c = mix(c, mix(pick(uC, vInfo.x), b, 0.35), clamp(-stroke, 0.0, 1.0) * 0.8); c = mix(c, vec3(1.0), clamp(stroke, 0.0, 1.0) * (vInfo.x > 1.5 && vInfo.x < 2.5 ? 0.35 : 0.85) * (0.45 + 0.55 * smoothstep(-0.1, 0.5, l)));
          c = mix(c, vec3(1.0), hair * 0.22 * smoothstep(0.78, 0.86, l) * smoothstep(0.97, 0.90, l) * (1.0 - vInfo.z));
          if (abs(vInfo.x - 2.0) < 0.5) c += vec3(0.10, 0.13, 0.15) * pow(max(dot(n, normalize(normalize(vV) + vec3(0.2, 0.6, 0.5))), 0.0), 14.0); // satin
          if (vInfo.x > 5.5 && vInfo.x < 6.5) c += 0.35 * pow(max(dot(n, normalize(normalize(vV) + vec3(0.3, 0.8, 0.75))), 0.0), 20.0);
          c += 0.10 * pow(1.0 - max(dot(n, normalize(vV)), 0.0), 3.0); gl_FragColor = vec4(c, 1.0); }` });
    const ink = new THREE.ShaderMaterial({ uniforms: { uGrow: { value: 0.0014 }, uBend: bend, uFore: fore, uA: { value: line } }, side: THREE.BackSide, vertexShader: VERTEX, fragmentShader: `uniform vec3 uA[8]; varying vec3 vInfo; ${pick} void main() { gl_FragColor = vec4(pick(uA, vInfo.x), 1.0); }` });
    trash.push(fill, ink); return [fill, ink];
  };

  // ---------- Face: drawn on a canvas, so she can blink, talk and smile ----------
  const face = document.createElement('canvas'); face.width = 1280; face.height = 1092;
  const map = new THREE.CanvasTexture(face); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const faceMat = new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); trash.push(map, faceMat);

  // ---------- Body: sculpted in Blender, packed by yuki_sculpt.py. Each part turns around its own joint ----------
  const joint = (to, y) => { const g = new THREE.Group(); g.position.y = y; to.add(g); return g; };
  const hip = joint(root, HIP), body = joint(root, HIP), spots = {}, bends = {}, folds = {}, elbows = {}, inks = [];
  const holders = { legL: hip, legR: hip, body: null, armL: body, armR: body, head: body, face: null, tailL: null, tailR: null };
  for (const name of Object.keys(holders)) { spots[name] = name === 'body' ? body : new THREE.Group(); bends[name] = { value: new THREE.Vector3() }; folds[name] = { value: new THREE.Matrix4() }; }
  for (const [name, to] of Object.entries(holders)) if (name !== 'body') (to || spots.head).add(spots[name]);
  let gone = false;
  fetch(who.file).then(r => { if (!r.ok) throw new Error(`host ${r.status}`); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }).then(data => {
    if (gone) return;
    const size = new DataView(data).getInt32(0, true), parts = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size))), pivot = Object.fromEntries(parts.map(p => [p.name, p.pivot]));
    let at = 4 + size;
    const take = (Type, n) => { const a = new Type(data, at, n); at = Math.ceil((at + a.byteLength) / 4) * 4; return a; };
    for (const { name, v, i, same, elbow } of parts) {
      if (elbow) elbows[name] = elbow;
      const geo = new THREE.BufferGeometry(), put = (key, Type, each) => geo.setAttribute(key, new THREE.BufferAttribute(take(Type, v * each), each, true)); trash.push(geo);
      put('position', Int16Array, 3); put('aLight', Int8Array, 4); if (same) geo.setAttribute('aLine', geo.attributes.aLight); else put('aLine', Int8Array, 4); put('aInfo', Uint8Array, 4); put('uv', Uint16Array, 2);
      geo.setIndex(new THREE.BufferAttribute(take(Uint16Array, i), 1)); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
      const from = name.startsWith('leg') || name.startsWith('arm') || name === 'head' ? [0, HIP, 0] : name === 'body' ? pivot[name] : pivot.head;
      if (name !== 'body') spots[name].position.set(...pivot[name].map((x, k) => x - from[k]));
      if (name === 'face') { const m = new THREE.Mesh(geo, faceMat); m.renderOrder = 1; spots.face.add(m); continue; }
      paint(bends[name], folds[name]).forEach((mat, k) => { const m = new THREE.Mesh(geo, mat); spots[name].add(m); if (k) inks.push(m); });
    }
    root.visible = true;
  }).catch(err => console.warn('[white-room]', err.message)); // the room is fine without her
  const legs = [spots.legL, spots.legR], arms = [spots.armL, spots.armR], head = spots.head;

  // ---------- A heart that pops up when she is happy ----------
  const shape = new THREE.Shape(); shape.moveTo(0, -0.5); shape.bezierCurveTo(-0.9, 0.1, -0.5, 0.75, 0, 0.32); shape.bezierCurveTo(0.5, 0.75, 0.9, 0.1, 0, -0.5);
  const heartGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.06, bevelSegments: 3 }), heartMat = new THREE.MeshBasicMaterial({ color: 0xff7fa8, toneMapped: false }); trash.push(heartGeo, heartMat);
  const heart = new THREE.Mesh(heartGeo, heartMat); heart.visible = false; root.add(heart);
  const shade = new THREE.Mesh(scene.shared.shadowGeo, scene.shared.shadowMat); shade.rotation.x = -Math.PI / 2; shade.position.y = 0.011; shade.scale.setScalar(0.85); root.add(shade);

  // ---------- Face ----------
  let drawn = '';
  // mood: calm, happy (eyes shut, smiling), love (hearts). open: 0 shut to 1. gx, gy: where she looks. mouth: 0 to 1 while talking
  function look(mood, open = 1, gx = 0, gy = 0, mouth = 0) {
    const key = [mood, open, gx, gy, mouth].join(); if (key === drawn) return; drawn = key;
    const g = face.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 640, 546); g.lineCap = 'round'; g.lineJoin = 'round';
    const glad = mood !== 'calm', dark = '#33364a';
    // The fringe throws a soft shadow on the forehead
    for (const [a, d] of [[0.10, 0], [0.12, 9], [0.12, 18]]) {
      g.fillStyle = `rgba(196,120,130,${a})`; g.beginPath(); g.moveTo(40, 0); g.lineTo(40, 268 - d);
      [[96, 236], [120, 176], [160, 222], [186, 172], [226, 214], [252, 178], [292, 246], [306, 212], [330, 236], [352, 206], [388, 216], [416, 170], [456, 218], [482, 172], [524, 226], [548, 180], [600, 268]].forEach(([x, y]) => g.lineTo(x, y - d)); g.lineTo(600, 0); g.fill();
    }
    for (const s of [-1, 1]) {
      const x = 320 + s * 130, y = 266, X = d => x + s * d; // d: away from the nose
      g.save(); g.translate(x, y); g.scale(...who.gaze); g.translate(-x, -y);
      const by = y + 76, blush = g.createRadialGradient(X(12), by, 3, X(12), by, 46), deep = glad ? 0.5 : 0.3; blush.addColorStop(0, `rgba(255,118,130,${deep})`); blush.addColorStop(0.5, `rgba(255,136,145,${deep * 0.5})`); blush.addColorStop(1, 'rgba(255,130,140,0)');
      g.save(); g.translate(X(12), by); g.scale(1.25, 0.72); g.translate(-X(12), -by); g.fillStyle = blush; g.fillRect(x - 100, y + 10, 200, 130); g.restore();
      if (glad) { g.strokeStyle = 'rgba(228,100,118,0.5)'; g.lineWidth = 2.2; for (let k = -1; k < 2; k++) { g.beginPath(); g.moveTo(X(16 + k * 11), y + 69); g.lineTo(X(10 + k * 11), y + 81); g.stroke(); } }
      // Brow: thin, a little raised toward the middle
      const lift = glad ? -7 : 0; g.fillStyle = who.brow; g.beginPath(); g.moveTo(X(-38), y - 74 + lift); g.quadraticCurveTo(X(6), y - 92 + lift, X(54), y - 70 + lift); g.quadraticCurveTo(X(8), y - 86 + lift, X(-38), y - 70 + lift); g.fill();
      if (mood === 'happy' || open < 0.12) {
        const up = mood === 'happy' ? -1 : 0.55; g.fillStyle = dark; g.beginPath(); g.moveTo(X(-46), y + 20); g.quadraticCurveTo(X(4), y + 20 + up * 50, X(58), y + 15); g.quadraticCurveTo(X(4), y + 20 + up * 50 - 13, X(-46), y + 20); g.fill();
        g.strokeStyle = dark; g.lineWidth = 3; for (const [a, b] of [[52, 8], [44, 4]]) { g.beginPath(); g.moveTo(X(a), y + 16 - (up < 0 ? 4 : -3)); g.lineTo(X(a + 13), y + 16 + (up < 0 ? b : b + 1)); g.stroke(); }
        g.restore(); continue;
      }
      const T = v => y + 26 + (v - 26) * open; // the upper lid comes down toward the lower one
      const eye = () => { g.beginPath(); g.moveTo(X(-47), T(12)); g.bezierCurveTo(X(-38), T(-22), X(-16), T(-41), X(10), T(-42)); g.bezierCurveTo(X(36), T(-41), X(52), T(-20), X(57), T(9)); g.bezierCurveTo(X(49), y + 38, X(26), y + 46, X(6), y + 46); g.bezierCurveTo(X(-20), y + 46, X(-40), y + 36, X(-47), T(12)); g.closePath(); };
      eye(); g.fillStyle = '#fbfcff'; g.fill(); g.save(); eye(); g.clip();
      const cx = X(4) + gx, cy = y - 1 + gy, love = mood === 'love', iris = g.createLinearGradient(0, cy - 48, 0, cy + 48);
      (love ? [[0, '#8f2f5e'], [0.45, '#e0608c'], [0.8, '#ffa9c4'], [1, '#ffdbe6']] : [[0, who.eyes[0]], [0.38, who.eyes[1]], [0.7, who.eyes[2]], [1, who.eyes[3]]]).forEach(([t, c]) => iris.addColorStop(t, c));
      g.fillStyle = iris; g.beginPath(); g.ellipse(cx, cy, 38, 49, 0, 0, 7); g.fill();
      const pool = g.createRadialGradient(cx, cy + 30, 2, cx, cy + 26, 34); pool.addColorStop(0, love ? 'rgba(255,240,246,0.95)' : `rgba(${who.glow},0.95)`); pool.addColorStop(1, `rgba(${who.glow},0)`); g.fillStyle = pool; g.beginPath(); g.ellipse(cx, cy + 25, 29, 21, 0, 0, 7); g.fill();
      if (!love) {
        g.strokeStyle = 'rgba(20,52,104,0.35)'; g.lineWidth = 1.6; for (let k = 0; k < 22; k++) { const a = k / 22 * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * 17, cy + Math.sin(a) * 23); g.lineTo(cx + Math.cos(a) * (27 + k % 3 * 3), cy + Math.sin(a) * (36 + k % 3 * 3)); g.stroke(); }
        const pupil = g.createRadialGradient(cx, cy - 2, 3, cx, cy - 2, 22); pupil.addColorStop(0, '#0c1838'); pupil.addColorStop(0.62, '#132450'); pupil.addColorStop(1, 'rgba(19,36,80,0)'); g.fillStyle = pupil; g.beginPath(); g.ellipse(cx, cy - 2, 18, 24, 0, 0, 7); g.fill();
      } else { g.fillStyle = '#fff4f8'; g.beginPath(); g.moveTo(cx, cy + 25); g.bezierCurveTo(cx - 40, cy, cx - 22, cy - 30, cx, cy - 10); g.bezierCurveTo(cx + 22, cy - 30, cx + 40, cy, cx, cy + 25); g.fill(); }
      g.strokeStyle = love ? '#8f2f5e' : who.eyes[0]; g.lineWidth = 4; g.beginPath(); g.ellipse(cx, cy, 37, 48, 0, 0, 7); g.stroke();
      const lid = g.createLinearGradient(0, T(-46), 0, T(-46) + 46); lid.addColorStop(0, 'rgba(72,74,122,0.72)'); lid.addColorStop(0.55, 'rgba(90,96,150,0.26)'); lid.addColorStop(1, 'rgba(90,96,150,0)'); g.fillStyle = lid; g.fillRect(x - 70, y - 60, 140, 110);
      g.fillStyle = '#fff'; if (love) { g.beginPath(); g.ellipse(cx - 21, cy - 25, 6, 7, 0, 0, 7); g.fill(); }
      else { g.beginPath(); g.ellipse(cx - 14, cy - 17, 11.5, 14, -0.35, 0, 7); g.fill(); g.beginPath(); g.ellipse(cx + 17, cy + 17, 5.5, 7, 0.3, 0, 7); g.fill(); g.fillStyle = 'rgba(222,206,255,0.6)'; g.beginPath(); g.ellipse(cx + 15, cy - 19, 7, 10, 0.4, 0, 7); g.fill(); }
      g.restore();
      // Upper lashes: one brush stroke, fine at the nose and full at the outer corner
      const ink = g.createLinearGradient(X(-50), 0, X(60), 0); ink.addColorStop(0, '#7a5a68'); ink.addColorStop(0.35, '#41415a'); ink.addColorStop(1, '#262a3c'); g.fillStyle = ink;
      g.beginPath(); g.moveTo(X(-50), T(14)); g.bezierCurveTo(X(-40), T(-26), X(-16), T(-47), X(11), T(-50)); g.bezierCurveTo(X(42), T(-49), X(60), T(-24), X(73), T(2)); g.bezierCurveTo(X(68), T(3), X(63), T(6), X(60), T(17)); g.bezierCurveTo(X(53), T(-13), X(37), T(-35), X(11), T(-37)); g.bezierCurveTo(X(-14), T(-38), X(-36), T(-22), X(-50), T(14)); g.fill();
      for (const [a, b, c, d, w] of [[44, -34, 63, -43, 4], [55, -20, 77, -25, 4.4], [62, -6, 82, -6, 3.6]]) { const vx = X(a), vy = T(b), ex = X(c), ey = T(d); g.beginPath(); g.moveTo(vx, vy - w); g.quadraticCurveTo((vx + ex) / 2, (vy + ey) / 2 - 1, ex, ey); g.quadraticCurveTo((vx + ex) / 2, (vy + ey) / 2 + 3, vx, vy + w); g.fill(); }
      g.strokeStyle = 'rgba(196,122,118,0.7)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(X(-26), T(-47)); g.quadraticCurveTo(X(12), T(-66), X(52), T(-40)); g.stroke();
      g.strokeStyle = 'rgba(92,74,92,0.75)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(X(4), y + 47.5); g.quadraticCurveTo(X(32), y + 48, X(52), y + 28); g.stroke(); g.lineWidth = 2; for (const [a, b] of [[36, 44], [45, 37]]) { g.beginPath(); g.moveTo(X(a), y + b); g.lineTo(X(a + 6), y + b + 7); g.stroke(); }
      g.restore();
    }
    g.fillStyle = 'rgba(222,138,126,0.5)'; g.beginPath(); g.ellipse(324, 343, 4.6, 2.4, 0.2, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.ellipse(318, 333, 2.6, 3.4, 0, 0, 7); g.fill();
    const m = 408, wide = glad ? 25 : 9 + mouth * 9, tall = glad ? 27 : mouth * 21; g.strokeStyle = '#a84c58'; g.lineWidth = 3.2;
    if (tall > 3) {
      const lips = () => { g.beginPath(); g.moveTo(320 - wide, m - 2); g.quadraticCurveTo(320, m + (glad ? 5 : -3), 320 + wide, m - 2); g.quadraticCurveTo(320 + wide * 0.78, m + tall, 320, m + tall); g.quadraticCurveTo(320 - wide * 0.78, m + tall, 320 - wide, m - 2); g.closePath(); };
      lips(); g.fillStyle = '#b8465a'; g.fill(); g.save(); lips(); g.clip(); g.fillStyle = '#f7a1a9'; g.beginPath(); g.ellipse(320, m + tall + 1, wide * 0.68, tall * 0.42, 0, 0, 7); g.fill(); if (glad) { g.fillStyle = '#fff'; g.fillRect(320 - wide, m - 4, wide * 2, 7); } g.restore(); g.stroke();
    } else { g.beginPath(); g.moveTo(303, m - 2); g.quadraticCurveTo(312, m + 5, 320, m + 1); g.quadraticCurveTo(328, m + 5, 337, m - 2); g.stroke(); }
    g.strokeStyle = 'rgba(214,130,124,0.45)'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(312, m + tall + 13); g.quadraticCurveTo(320, m + tall + 16.5, 328, m + tall + 13); g.stroke();
    map.needsUpdate = true;
  }
  look('calm');
  scene.scene.add(root);
  const turned = new THREE.Matrix4(), angle = new THREE.Euler();
  const fold = (k, x, z) => { const n = k ? 'armR' : 'armL', e = elbows[n]; if (e) folds[n].value.makeTranslation(e[0], e[1], e[2]).multiply(turned.makeRotationFromEuler(angle.set(x, 0, z))).multiply(turned.makeTranslation(-e[0], -e[1], -e[2])); };
  return { root, inks, hip, legs, body, arms, fold, head, bends, heart, shade, look, get ready() { return root.visible; }, dispose() { gone = true; root.removeFromParent(); trash.forEach(t => t.dispose()); } };
}

// me: the player's own pose. busy(): the player is in a duel or fishing. players: id -> { name, known, holo }.
// pal(): the other maid
function createHost({ root, scene, me, players, busy, who, pal, far }) {
  const doll = buildHost(scene, who), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tag = document.createElement('div'); tag.className = 'wr-tag wr-host'; tag.hidden = true;
  const bubble = document.createElement('div'); bubble.className = 'wr-bubble'; bubble.hidden = true; bubble.setAttribute('role', 'status');
  const label = document.createElement('div'); label.className = 'wr-name'; label.textContent = `${who.name} • ${who.role}`;
  tag.append(bubble, label); root.querySelector('.wr-tags').append(tag);

  const at = { x: who.start[0], z: who.start[1], yaw: 0, stride: 0, phase: 0 };
  const queue = []; // people still to be welcomed: { id, lines }
  let goal = null, guest = null, lines = [], sayUntil = 0, waveUntil = 0, bowUntil = 0, happyUntil = 0, restUntil = 0, chatAt = 0, blinkAt = 0, awake = false, tip = 0, slow = 0, cheer = 0, sweet = false, later = null;

  const spotOf = id => { if (id === 'me') return me; if (id === 'pal') return pal()?.at; const p = players.get(id); return p?.holo.group.visible ? p.holo.group.position : null; };
  function say(text, now, wave) {
    bubble.textContent = text; bubble.hidden = false; sayUntil = now + 2600 + text.length * 55;
    if (wave) { bowUntil = who.curtsy ? now + 1900 : 0; waveUntil = now + (who.curtsy ? 4400 : 2400); } // Yuki curtsies before she waves
  }
  function wander(now) { guest = null; goal = pickOne(SPOTS); restUntil = now + 1500 + Math.random() * 3500; }

  function steer(tx, tz, dt, halt) {
    let dx = tx - at.x, dz = tz - at.z; const far = Math.hypot(dx, dz);
    if (far <= halt) return true;
    dx /= far; dz /= far;
    for (const [x, z, r] of [...AVOID, ...(guest === 'me' ? [] : [[me.x, me.z, 1]]), ...(guest === 'pal' || !pal() ? [] : [[pal().at.x, pal().at.z, 0.95]])]) { // go around whatever is in the way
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
    if (later && now > later.when) { queue.push(later.item); later = null; }
    if (!guest && queue.length && now > sayUntil) { const next = queue.shift(); if (spotOf(next.id)) { guest = next.id; lines = next.lines; slow = now + 14000; } }
    const them = guest && spotOf(guest);
    if (guest && (!them || (guest === 'me' && busy()))) { lines = []; wander(now); }
    else if (them) {
      const close = Math.hypot(them.x - at.x, them.z - at.z) <= STOP + 0.15 || now > slow; // someone who keeps running away is greeted from afar
      if (!close) walking = !steer(them.x, them.z, dt, STOP);
      else {
        at.yaw += turnTo(at.yaw, Math.atan2(them.x - at.x, them.z - at.z)) * Math.min(1, dt * 7); slow = Math.min(slow, now);
        if (now > sayUntil) { if (lines.length) say(lines.shift(), now, guest !== 'pal' && (!waveUntil || now > waveUntil + 4000)); else { chatAt = now; wander(now); } }
      }
    } else if (now > restUntil) {
      if (!goal || steer(goal[0], goal[1], dt, 0.5)) wander(now); else walking = true;
      // A player passing by gets a wave and a hint, but not too often
      if (!busy() && now - chatAt > 40000 && Math.hypot(me.x - at.x, me.z - at.z) < 3) { guest = 'me'; slow = now + 6000; lines = [who.tips[tip++ % who.tips.length]]; }
    }
    at.stride += ((walking ? 1 : 0) - at.stride) * Math.min(1, dt * 7);
    if (walking && at.stride < 0.2) at.stride = 0.2;
  }

  // ---------- Body language ----------
  const ease = v => { const q = Math.max(0, Math.min(1, v)); return q * q * (3 - 2 * q); }, near = (a, b, dt, k) => a + (b - a) * (1 - Math.exp(-dt * k));
  const joints = [[0, 0.17, -1, -0.7], [0, 0.17, -1, -0.7]], springs = { tailL: [], tailR: [], head: [], body: [] }; // joints: upper arm x, z out, forearm x, z out
  let headYaw = 0, headPitch = 0, eyeX = 0, eyeY = 0, dart = [0, 0], dartAt = 0, idleYaw = 0, idleTilt = 0, idleAt = 0, mouth = 0;
  // Hair and cloth hang on springs: they lag behind her, overshoot and settle
  function swing(name, x, y, z, yaw, stiff, damp, drag, wind, most) {
    const s = springs[name]; if (!s.length) { s.push(x, y, z, 0, 0, 0, 0, 0, 0); return; }
    const dt = swing.dt; if (dt <= 0) return;
    const vx = (x - s[0]) / dt, vy = (y - s[1]) / dt, vz = (z - s[2]) / dt; s[0] = x; s[1] = y; s[2] = z;
    if (Math.abs(vx) + Math.abs(vz) > 12) return; // she was moved, not walking
    const sin = Math.sin(yaw), cos = Math.cos(yaw), want = [-(vx * cos - vz * sin) * drag + wind[0], -vy * drag * 1.2, -(vx * sin + vz * cos) * drag + wind[1]];
    for (let k = 0; k < 3; k++) { s[6 + k] += ((want[k] - s[3 + k]) * stiff - s[6 + k] * damp) * dt; s[3 + k] = Math.max(-most, Math.min(most, s[3 + k] + s[6 + k] * dt)); }
    doll.bends[name].value.set(s[3], s[4], s[5]);
  }
  function pose(now, dt) {
    const t = now / 1000, k = at.stride, step = Math.sin(at.phase), breath = Math.sin(t * 1.7), wave = ease(Math.min((waveUntil - now) / 350, (now - (waveUntil - 2400)) / 350)), joy = now < happyUntil;
    const bow = ease(Math.min((bowUntil - now) / 600, (now - (bowUntil - 1900)) / 600)), hop = joy && !calm ? Math.abs(Math.sin((happyUntil - now) / 1000 * 6)) * 0.05 : 0;
    cheer = near(cheer, joy ? 1 : 0, dt, 11);
    const lift = hop + Math.abs(Math.cos(at.phase)) * 0.012 * k, dip = 0.05 * bow, shift = Math.sin(t * 0.55) * 0.010 * (1 - k);
    doll.root.position.set(at.x, 0, at.z); doll.root.rotation.y = at.yaw;
    doll.hip.position.set(shift * 0.6, HIP + lift - dip, 0); doll.body.position.set(shift, HIP + lift - dip + breath * 0.0015, 0);
    doll.legs.forEach((leg, i) => { leg.rotation.x = (i ? -1 : 1) * step * 0.25 * k + (i ? -0.10 : 0.12) * bow; leg.scale.y = (HIP - dip) / HIP; });
    doll.body.rotation.set(0.02 * k + 0.17 * bow, step * 0.05 * k, Math.sin(at.phase) * 0.012 * k - shift * 1.2);
    // Arms: folded in front, swinging beside the skirt, holding it for a curtsy, waving, or up to the chest
    const mix = (a, b, w) => a.map((v, n) => v + (b[n] - v) * w);
    joints.forEach((now4, i) => {
      const s = i ? 1 : -1; let p = i ? [-0.13 + breath * 0.008, 0.15, -1.10, -0.74] : [-0.05 + breath * 0.008, 0.18, -1.00, -0.70];
      p = mix(p, [s * step * 0.30 + 0.02, 0.40, -0.20 + Math.min(0, s * step) * 0.18, -0.02], ease(k * 1.2)); p = mix(p, [0.04, 0.50, -0.42, 0.02], bow);
      if (i) p = mix(p, [-0.25, 0.80, -0.2, 1.92 + Math.sin(t * 9) * 0.27], wave * (1 - cheer) * (1 - bow));
      p = mix(p, [-0.55, 0.34, -2.05, -0.38], cheer);
      for (let n = 0; n < 4; n++) now4[n] = near(now4[n], p[n], dt, 13);
      doll.arms[i].rotation.set(now4[0], 0, s * now4[1]); doll.fold(i, now4[2], s * now4[3]);
    });
    // Head and eyes follow whoever is close; otherwise she looks around now and then
    const cam = scene.camera.position, d = Math.hypot(cam.x - at.x, cam.z - at.z), other = guest && guest !== 'me' ? spotOf(guest) : null, see = other ? Math.hypot(other.x - at.x, other.z - at.z) : d;
    const aim = turnTo(at.yaw, other ? Math.atan2(other.x - at.x, other.z - at.z) : Math.atan2(cam.x - at.x, cam.z - at.z)), sees = see < 4.6 && Math.abs(aim) < 1.5 && !busy();
    if (now > idleAt) { idleAt = now + 1800 + Math.random() * 3200; idleYaw = Math.random() < 0.45 ? 0 : (Math.random() - 0.5) * 1.1; idleTilt = Math.random() < 0.4 ? (Math.random() - 0.5) * 0.22 : 0; }
    const wantYaw = sees ? Math.max(-0.75, Math.min(0.75, aim * 0.82)) : idleYaw * (1 - k * 0.7), wantPitch = sees ? -Math.max(-0.1, Math.min(0.34, Math.atan2((other ? 1.6 : cam.y) - 1.4, Math.max(0.6, see)))) : 0;
    headYaw = near(headYaw, wantYaw, dt, 5); headPitch = near(headPitch, wantPitch, dt, 5);
    doll.head.rotation.set(headPitch * 0.8 + 0.30 * bow + Math.sin(t * 1.1) * 0.012 + Math.abs(step) * 0.012 * k, headYaw, wave * 0.10 + cheer * 0.07 * Math.sin(t * 5) + Math.sin(t * 0.8) * 0.018 + (sees ? 0.03 * Math.sin(t * 0.37) : idleTilt * (1 - k)), 'YXZ');
    if (now > dartAt) { dartAt = now + 700 + Math.random() * 2300; dart = Math.random() < 0.6 ? [0, 0] : [(Math.random() - 0.5) * 7, (Math.random() - 0.5) * 4]; }
    eyeX = near(eyeX, Math.max(-9, Math.min(9, (sees ? aim - headYaw : idleYaw * 0.4) * 26 + dart[0])), dt, 22); eyeY = near(eyeY, Math.max(-6, Math.min(6, (sees ? wantPitch - headPitch * 0.8 : 0) * 26 + dart[1])), dt, 22);
    // Hair, sleeves and skirt
    swing.dt = dt; const turn = at.yaw + headYaw, gust = Math.sin(t * 1.2) * 0.006, sinT = Math.sin(turn), cosT = Math.cos(turn);
    for (const s of [-1, 1]) swing(s < 0 ? 'tailL' : 'tailR', at.x + cosT * s * 0.16 - sinT * 0.04, lift - dip * 0.6 - headPitch * 0.1, at.z - sinT * s * 0.16 - cosT * 0.04, turn, 62, 5.2, 0.075, [gust * s + Math.sin(at.phase) * 0.010 * k, Math.sin(t * 0.9 + s) * 0.006], 0.13);
    swing('head', at.x + sinT * 0.1, lift - dip * 0.6, at.z + cosT * 0.1, turn, 90, 8, 0.03, [gust * 0.6, 0], 0.04);
    swing('body', at.x - Math.cos(at.yaw) * 0.0, lift, at.z, at.yaw, 46, 5.5, 0.055, [Math.sin(at.phase) * 0.034 * k + gust * 0.4, Math.sin(at.phase * 2) * 0.012 * k], 0.12);
    doll.heart.visible = joy; if (joy) { const p = Math.min(1, (now - (happyUntil - 1700)) / 250); doll.heart.position.y = 1.70 + hop * 0.6; doll.heart.scale.setScalar(0.075 * p * (1 + Math.sin(t * 9) * 0.08)); doll.heart.rotation.y = Math.atan2(cam.x - at.x, cam.z - at.z) - at.yaw; }
    doll.shade.scale.setScalar(1.05 * (1 - hop * 2));
    // Face
    if (now > blinkAt + 170) blinkAt = now + 1600 + Math.random() * 3600 + (Math.random() < 0.2 ? -1500 : 0);
    const lid = now > blinkAt ? Math.abs(now - blinkAt - 80) / 85 : 1, talking = now < sayUntil - 1300;
    mouth = near(mouth, talking ? Math.max(0, Math.sin(t * 15.5) * 0.6 + Math.sin(t * 9.1 + 1) * 0.6) : 0, dt, 26);
    const round = (v, q) => Math.round(v / q) * q;
    doll.look(joy ? (sweet ? 'love' : 'happy') : 'calm', round(Math.min(1, lid) * (1 - 0.55 * bow), 0.2), round(eyeX, 1.5), round(eyeY, 1.5), round(Math.min(1, mouth), 0.2));
  }

  const point = new THREE.Vector3();
  function place(now) {
    if (!bubble.hidden && now > sayUntil) bubble.hidden = true;
    const d = Math.hypot(scene.camera.position.x - at.x, scene.camera.position.z - at.z);
    if (doll.outlined !== d < far) { doll.outlined = d < far; doll.inks.forEach(m => { m.visible = d < far; }); } // outlines cost as much as she does and cannot be seen from afar
    point.set(at.x, 1.68, at.z).project(scene.camera);
    tag.hidden = !awake || !doll.ready || point.z > 1 || d > 13 || busy();
    if (tag.hidden) return;
    let x = (point.x + 1) / 2 * scene.width; if (!bubble.hidden && x > 0 && x < scene.width) { const half = Math.min(scene.width / 2, tag.offsetWidth / 2 + 8); x = Math.max(half, Math.min(scene.width - half, x)); } // words stay on the screen
    tag.style.transform = `translate(${x.toFixed(1)}px, ${((1 - point.y) / 2 * scene.height).toFixed(1)}px) translate(-50%, -100%) scale(${Math.max(0.72, Math.min(1.05, 4 / d)).toFixed(3)})`;
    tag.style.zIndex = String(1000 - Math.round(d * 10));
  }

  return {
    at, doll,
    get state() { return { guest, goal, saying: bubble.hidden ? '' : bubble.textContent, queue: queue.length }; },
    // The player has just walked in
    enter(name, wait = 0) {
      awake = true; chatAt = performance.now(); const item = { id: 'me', lines: [...who.first(name), ...(wait ? [] : [who.tips[tip++]])] };
      if (wait) later = { when: chatAt + wait, item }; else queue.unshift(item);
    },
    get free() { return awake && doll.ready && !guest && !queue.length && !later; },
    // A word with the other maid. text null: only wait and look at her
    meet(text) { const now = performance.now(); if (text) { guest = 'pal'; lines = [text]; slow = now + 15000; } else { restUntil = now + 11000; } },
    get meeting() { return guest === 'pal'; },
    distance: () => Math.hypot(scene.camera.position.x - at.x, scene.camera.position.z - at.z),
    welcome(id, name) { if (awake && queue.length < 4) queue.push({ id, lines: [who.welcome(name)] }); },
    // Tapping her: true when she was hit
    tap(x, y) {
      if (!awake || !doll.ready || busy()) return false;
      const d = Math.hypot(scene.camera.position.x - at.x, scene.camera.position.z - at.z); if (d > 6) return false;
      const low = point.set(at.x, 0.05, at.z).project(scene.camera).y; if (point.z > 1) return false;
      const px = point.x, top = point.set(at.x, 1.55, at.z).project(scene.camera).y;
      if (y < low || y > top || Math.abs(x - px) * scene.width / scene.height > (top - low) * 0.2) return false;
      const now = performance.now(); guest = 'me'; lines = []; slow = now; happyUntil = now + 1700; sweet = !sweet; chatAt = now;
      say(Math.random() < 0.5 ? pickOne(who.happy) : who.tips[tip++ % who.tips.length], now, false);
      return true;
    },
    update(now, dt) { if (awake && doll.ready) think(now, dt); at.phase += dt * 6.4 * at.stride; pose(now, dt); place(now); },
    close() { tag.remove(); doll.dispose(); },
  };
}

// The two of them, used by the room as if they were one
export function createHosts(options) {
  const far = matchMedia('(pointer: coarse)').matches ? 4.5 : 7, both = [];
  both.push(createHost({ ...options, far, who: PEOPLE.yuki, pal: () => both[1] }), createHost({ ...options, far, who: PEOPLE.haru, pal: () => both[0] }));
  const [yuki, haru] = both;
  let turn = 0, chatAt = 0, chat = null, next = 0;
  function gossip(now) {
    if (!chatAt) chatAt = now + 45000;
    if (chat && !chat.answered && !yuki.meeting) { chat.answered = true; if (haru.free) haru.meet(chat.lines[1]); chat = null; chatAt = now + 60000 + Math.random() * 60000; }
    if (!chat && now > chatAt) { if (yuki.free && haru.free && !options.busy()) { chat = { lines: CHATS[next++ % CHATS.length] }; haru.meet(null); yuki.meet(chat.lines[0]); } else chatAt = now + 5000; }
  }
  return {
    both,
    enter(name) { yuki.enter(name); haru.enter(name, 11000); }, // Haru comes along once Yuki has said hello
    welcome(id, name) { both[turn++ % 2].welcome(id, name); },
    tap(x, y) { return [...both].sort((a, b) => a.distance() - b.distance()).some(h => h.tap(x, y)); },
    update(now, dt) { gossip(now); both.forEach(h => h.update(now, dt)); },
    close() { both.forEach(h => h.close()); },
  };
}
