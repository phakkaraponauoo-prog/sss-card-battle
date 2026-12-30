// ASTRAL DUEL — Background Particle Field & Procedural Card Art Generator
window.GameVFX = (() => {
  const artCache = {};

  // Generate crisp SVG data URL for cards without custom PNG yet (or fallback)
  function fallbackArt(card) {
    if (artCache[card.id]) return artCache[card.id];
    const [c1, c2, c3] = card.palette || ['#1e1b4b', '#4338ca', '#818cf8'];
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600">
        <defs>
          <radialGradient id="bg" cx="50%" cy="35%" r="72%">
            <stop offset="0%" stop-color="${c3}" stop-opacity="0.72"/>
            <stop offset="48%" stop-color="${c2}" stop-opacity="0.95"/>
            <stop offset="100%" stop-color="${c1}"/>
          </radialGradient>
          <radialGradient id="halo" cx="50%" cy="34%" r="36%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.85"/>
            <stop offset="55%" stop-color="${c3}" stop-opacity="0.35"/>
            <stop offset="100%" stop-color="${c3}" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="400" height="600" fill="url(#bg)"/>
        <circle cx="200" cy="205" r="145" fill="url(#halo)"/>
        <circle cx="200" cy="205" r="108" fill="none" stroke="${c3}" stroke-width="2" stroke-dasharray="6 8" opacity="0.65"/>
        <circle cx="200" cy="205" r="82" fill="none" stroke="#ffffff" stroke-width="1.2" opacity="0.4"/>
        <polygon points="200,72 232,162 325,205 232,248 200,338 168,248 75,205 168,162" fill="${c3}" opacity="0.18"/>
        <path d="M125 470 Q200 290 275 470 Z" fill="#090b16" opacity="0.68"/>
        <circle cx="200" cy="205" r="56" fill="#0b0d1a" stroke="${c3}" stroke-width="3" opacity="0.88"/>
        <text x="200" y="226" text-anchor="middle" font-size="60">${card.emblem || '✦'}</text>
      </svg>`;
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    artCache[card.id] = url;
    return url;
  }

  // Ambient starfield / floating embers on background canvas
  function initBackground() {
    const canvas = document.getElementById('bg-particles');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);
    window.addEventListener('resize', () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    });
    const dots = Array.from({ length: 58 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.8 + Math.random() * 2.2,
      vy: 0.15 + Math.random() * 0.45,
      vx: (Math.random() - 0.5) * 0.25,
      a: 0.2 + Math.random() * 0.55,
      hue: Math.random() < 0.5 ? '167,139,250' : (Math.random() < 0.5 ? '247,201,92' : '56,232,255'),
    }));
    function tick() {
      ctx.clearRect(0, 0, w, h);
      for (const d of dots) {
        d.y -= d.vy;
        d.x += d.vx;
        if (d.y < -10) { d.y = h + 10; d.x = Math.random() * w; }
        if (d.x < -10) d.x = w + 10;
        if (d.x > w + 10) d.x = -10;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${d.hue},${d.a})`;
        ctx.fill();
      }
      requestAnimationFrame(tick);
    }
    tick();
  }

  // Attach interactive 3D tilt on hover
  function attachTilt(el) {
    el.addEventListener('mousemove', (e) => {
      const rect = el.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      el.style.transform = `rotateY(${px * 24}deg) rotateX(${-py * 24}deg) scale(1.04)`;
    });
    el.addEventListener('mouseleave', () => {
      el.style.transform = 'rotateY(0deg) rotateX(0deg) scale(1)';
    });
  }

  // Procedural dark-fantasy Nightmare Creature card art (crisp geometric SVG, zero emojis)
  function nightmareArt(enemy) {
    if (enemy.witch) return witchArt(enemy);
    const key = 'nm_' + enemy.id;
    if (artCache[key]) return artCache[key];
    const [c1, c2, c3] = enemy.palette || ['#09090b', '#450a0a', '#f43f5e'];
    const sigil = enemy.sigil || 'eclipse';
    let motif = '';
    if (sigil === 'eclipse') {
      motif = `
        <circle cx="200" cy="215" r="88" fill="#050507" stroke="${c3}" stroke-width="5"/>
        <circle cx="200" cy="215" r="118" fill="none" stroke="${c3}" stroke-width="1.5" stroke-dasharray="10 8" opacity="0.6"/>
        <path d="M90 470 Q200 280 310 470 Z" fill="#050507" opacity="0.92"/>
        <path d="M168 205 L192 216 L168 224 Z M232 205 L208 216 L232 224 Z" fill="${c3}"/>`;
    } else if (sigil === 'eye') {
      motif = `
        <path d="M68 220 Q200 120 332 220 Q200 320 68 220 Z" fill="#050507" stroke="${c3}" stroke-width="4"/>
        <circle cx="200" cy="220" r="46" fill="${c2}" stroke="${c3}" stroke-width="3"/>
        <ellipse cx="200" cy="220" rx="12" ry="38" fill="#050507"/>
        <circle cx="200" cy="220" r="5" fill="${c3}"/>`;
    } else if (sigil === 'crown') {
      motif = `
        <polygon points="100,260 128,150 172,212 200,122 228,212 272,150 300,260" fill="#050507" stroke="${c3}" stroke-width="4"/>
        <path d="M110 470 Q200 265 290 470 Z" fill="#050507" opacity="0.9"/>
        <polygon points="172,240 192,248 172,256" fill="${c3}"/>
        <polygon points="228,240 208,248 228,256" fill="${c3}"/>`;
    } else if (sigil === 'wings') {
      motif = `
        <path d="M200 230 L60 130 L95 235 L48 280 L150 285 Z" fill="#050507" stroke="${c3}" stroke-width="3"/>
        <path d="M200 230 L340 130 L305 235 L352 280 L250 285 Z" fill="#050507" stroke="${c3}" stroke-width="3"/>
        <polygon points="200,145 230,225 200,320 170,225" fill="${c2}" stroke="${c3}" stroke-width="3"/>
        <circle cx="200" cy="218" r="10" fill="${c3}"/>`;
    } else {
      motif = `
        <polygon points="110,165 155,260 128,260" fill="${c3}" opacity="0.85"/>
        <polygon points="290,165 245,260 272,260" fill="${c3}" opacity="0.85"/>
        <polygon points="155,145 200,290 245,145 200,188" fill="#050507" stroke="${c3}" stroke-width="4"/>
        <circle cx="176" cy="212" r="7" fill="${c3}"/>
        <circle cx="224" cy="212" r="7" fill="${c3}"/>`;
    }
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600">
        <defs>
          <radialGradient id="nbg" cx="50%" cy="36%" r="70%">
            <stop offset="0%" stop-color="${c3}" stop-opacity="0.48"/>
            <stop offset="46%" stop-color="${c2}" stop-opacity="0.94"/>
            <stop offset="100%" stop-color="${c1}"/>
          </radialGradient>
        </defs>
        <rect width="400" height="600" fill="url(#nbg)"/>
        <path d="M0 90 L400 180 M0 420 L400 320" stroke="${c3}" stroke-opacity="0.14" stroke-width="2"/>
        <circle cx="200" cy="220" r="148" fill="none" stroke="${c3}" stroke-width="1" opacity="0.28"/>
        ${motif}
      </svg>`;
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    artCache[key] = url;
    return url;
  }

  // Witches of the Madoka chapters: original emblems on a paper-collage labyrinth, one motif for each
  function witchArt(enemy) {
    const key = 'mw_' + enemy.id;
    if (artCache[key]) return artCache[key];
    const [c1, c2, c3] = enemy.palette, ink = '#08070c', ring = (n, r, f) => Array.from({ length: n }, (_, i) => f(200 + r * Math.cos(i / n * 6.2832), 225 + r * Math.sin(i / n * 6.2832), i, i / n * 360)).join('');
    const petals = (n, d, w, h, fill) => ring(n, d, (x, y, i, a) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" transform="rotate(${a + 90} ${x} ${y})" fill="${fill}" stroke="${ink}" stroke-width="3"/>`);
    const motifs = {
      rose: petals(9, 74, 34, 46, c2) + petals(7, 46, 28, 36, c3) + petals(5, 22, 18, 24, c2) + `<circle cx="200" cy="225" r="14" fill="${ink}"/><path d="M200 330 Q170 420 205 520 M192 400 Q130 380 112 420 Q160 436 194 414 M198 450 Q260 430 280 470 Q232 486 200 462" fill="none" stroke="#3f6212" stroke-width="12" stroke-linecap="round"/>`,
      moustache: `<circle cx="200" cy="215" r="82" fill="#f8fafc" stroke="${ink}" stroke-width="5"/>${petals(12, 92, 20, 26, '#f8fafc')}<circle cx="200" cy="215" r="78" fill="#f8fafc"/><path d="M200 238 Q150 200 104 244 Q150 268 200 246 Q250 268 296 244 Q250 200 200 238 Z" fill="${ink}"/><path d="M168 300 L150 420 M232 300 L250 420 M150 420 l-22 22 M250 420 l22 22" stroke="${c3}" stroke-width="9" stroke-linecap="round"/>`,
      candy: `<path d="M112 210 L52 168 L64 236 L46 290 L114 250 Z M288 210 L348 168 L336 236 L354 290 L286 250 Z" fill="${c3}" stroke="${ink}" stroke-width="4"/><circle cx="200" cy="228" r="94" fill="${c2}" stroke="${ink}" stroke-width="5"/><path d="M200 134 A94 94 0 0 1 294 228 A47 47 0 0 1 200 228 A47 47 0 0 0 106 228 A94 94 0 0 1 200 134" fill="${c3}" opacity=".85"/><path d="M146 262 Q200 320 254 262 L240 284 L226 270 L213 292 L200 276 L187 292 L174 270 L160 284 Z" fill="#fff" stroke="${ink}" stroke-width="4"/><circle cx="164" cy="206" r="15" fill="${ink}"/><circle cx="236" cy="206" r="15" fill="${ink}"/><circle cx="169" cy="201" r="5" fill="#fff"/><circle cx="241" cy="201" r="5" fill="#fff"/>`,
      dots: `<ellipse cx="200" cy="230" rx="86" ry="96" fill="${c3}" stroke="${ink}" stroke-width="5"/>${ring(8, 56, (x, y) => `<circle cx="${x}" cy="${y}" r="11" fill="${c2}"/>`)}<circle cx="200" cy="228" r="24" fill="${ink}"/><circle cx="130" cy="140" r="30" fill="${c2}" stroke="${ink}" stroke-width="4"/><circle cx="270" cy="140" r="30" fill="${c2}" stroke="${ink}" stroke-width="4"/><path d="M286 250 Q350 250 340 190" fill="none" stroke="${c3}" stroke-width="10" stroke-linecap="round"/>`,
      screen: `<path d="M150 130 L120 74 M250 130 L280 74" stroke="${c3}" stroke-width="6" stroke-linecap="round"/><rect x="82" y="128" width="236" height="188" rx="16" fill="${ink}" stroke="${c3}" stroke-width="6"/><rect x="104" y="150" width="192" height="144" rx="8" fill="${c2}"/>${Array.from({ length: 9 }, (_, i) => `<rect x="104" y="${154 + i * 16}" width="192" height="5" fill="${c3}" opacity="${0.12 + (i % 3) * 0.14}"/>`).join('')}<path d="M130 222 Q200 160 270 222 Q200 284 130 222 Z" fill="${ink}"/><circle cx="200" cy="222" r="20" fill="${c3}"/><path d="M96 330 Q40 380 70 460 M304 330 Q360 380 330 460" fill="none" stroke="#f8fafc" stroke-width="12" stroke-linecap="round" opacity=".75"/>`,
      doll: `<path d="M118 190 L44 120 L62 206 L34 252 L122 240 Z M282 190 L356 120 L338 206 L366 252 L278 240 Z" fill="${c3}" stroke="${ink}" stroke-width="4"/><circle cx="200" cy="160" r="46" fill="${c3}" stroke="${ink}" stroke-width="5"/><path d="M160 212 H240 L262 340 H138 Z" fill="${c2}" stroke="${ink}" stroke-width="5"/><circle cx="184" cy="158" r="6" fill="${ink}"/><circle cx="216" cy="158" r="6" fill="${ink}"/><path d="M172 340 L160 440 M228 340 L240 440" stroke="${c3}" stroke-width="10" stroke-linecap="round"/><path d="M190 180 h20" stroke="${ink}" stroke-width="4"/>`,
      prayer: `<circle cx="200" cy="210" r="124" fill="#fafafa"/><path d="M200 120 Q236 122 234 164 Q230 188 214 196 Q262 236 268 330 Q286 380 330 402 H70 Q114 380 132 330 Q138 236 186 196 Q170 188 166 164 Q164 122 200 120 Z" fill="#000"/><path d="M200 130 Q140 60 60 74 M200 130 Q170 40 118 22 M200 130 Q200 40 210 14 M200 130 Q240 50 292 28 M200 130 Q270 70 344 84" fill="none" stroke="#000" stroke-width="11" stroke-linecap="round"/>`,
      wheel: `<circle cx="200" cy="225" r="118" fill="none" stroke="${c3}" stroke-width="12"/><circle cx="200" cy="225" r="92" fill="${ink}" stroke="${c2}" stroke-width="6"/>${ring(12, 60, (x, y, i, a) => `<rect x="${x - 34}" y="${y - 4}" width="68" height="8" fill="${c3}" transform="rotate(${a} ${x} ${y})"/>`)}<circle cx="200" cy="225" r="28" fill="${c3}" stroke="${ink}" stroke-width="5"/><path d="M200 330 Q160 400 200 452 Q250 420 292 452 Q258 492 200 474 Q142 492 108 452 Q150 420 200 452" fill="${c2}" stroke="${c3}" stroke-width="5"/><path d="M300 100 v66 a18 14 0 1 1 -10 -13 v-40 l-40 10 v56 a18 14 0 1 1 -10 -13 v-56 Z" fill="#fff" opacity=".9"/>`,
      violin: `<path d="M200 170 Q256 170 250 222 Q236 246 254 280 Q268 352 200 352 Q132 352 146 280 Q164 246 150 222 Q144 170 200 170 Z" fill="${c2}" stroke="${ink}" stroke-width="5"/><rect x="190" y="70" width="20" height="196" fill="${ink}"/><path d="M194 80 V330 M200 80 V330 M206 80 V330" stroke="${c3}" stroke-width="1.6"/><path d="M168 262 q-12 26 2 48 M232 262 q12 26 -2 48" fill="none" stroke="${ink}" stroke-width="5"/><path d="M78 356 L322 128" stroke="${c3}" stroke-width="7" stroke-linecap="round"/>`,
      gate: `<path d="M86 350 V150 H314 V350 H246 V256 A46 46 0 0 0 154 256 V350 Z" fill="${c3}" stroke="${ink}" stroke-width="5"/><path d="M74 150 H326 V122 H74 Z M100 122 V96 H300 V122" fill="${c2}" stroke="${ink}" stroke-width="5"/><path d="M106 350 V170 M130 350 V170 M270 350 V170 M294 350 V170" stroke="${ink}" stroke-width="3" opacity=".5"/><circle cx="200" cy="184" r="17" fill="${ink}"/><circle cx="200" cy="184" r="6" fill="#fff"/><path d="M200 262 q26 30 0 88 q-26 -58 0 -88" fill="${ink}"/>`,
      brush: `<path d="M126 356 L252 176" stroke="${c3}" stroke-width="20" stroke-linecap="round"/><path d="M246 190 L276 210 Q322 150 318 96 Q264 114 246 190 Z" fill="${c2}" stroke="${ink}" stroke-width="5"/><path d="M96 180 q46 -58 84 -10 q-20 26 -4 50 q-60 26 -80 -40" fill="${c3}" opacity=".9" stroke="${ink}" stroke-width="4"/><circle cx="118" cy="182" r="9" fill="${c2}"/><circle cx="146" cy="164" r="9" fill="${ink}"/><circle cx="148" cy="200" r="9" fill="#fff"/>`,
      ribbon: `<path d="M200 214 Q96 116 72 208 Q82 292 200 228 Q318 292 328 208 Q304 116 200 214 Z" fill="${c3}" stroke="${ink}" stroke-width="5"/><path d="M186 236 Q150 330 92 372 L134 384 L140 424 Q190 340 204 246 M214 236 Q250 330 308 372 L266 384 L260 424 Q210 340 196 246" fill="${c2}" stroke="${ink}" stroke-width="5"/><rect x="178" y="196" width="44" height="50" rx="12" fill="${c2}" stroke="${ink}" stroke-width="5"/><path d="M110 208 q30 -24 66 4 M290 208 q-30 -24 -66 4" fill="none" stroke="${ink}" stroke-width="4" opacity=".6"/>`,
      candle: `<path d="M200 70 Q256 142 232 190 Q222 214 200 216 Q178 214 168 190 Q144 142 200 70 Z" fill="${c3}" stroke="${ink}" stroke-width="4"/><path d="M200 122 Q222 156 212 184 Q200 200 188 184 Q178 156 200 122 Z" fill="#fff7ed"/><rect x="168" y="216" width="64" height="128" fill="#fafaf9" stroke="${ink}" stroke-width="5"/><path d="M168 236 q10 34 18 0 q8 52 18 0 q8 30 28 0" fill="none" stroke="${ink}" stroke-width="4"/><path d="M92 420 L300 150 M286 128 q46 4 40 52 q-26 -6 -40 -52" stroke="${c3}" stroke-width="8" fill="${c2}" stroke-linecap="round"/>`,
      lily: `${[0, 72, 144, 216, 288].map(a => `<path d="M200 222 Q160 150 200 92 Q240 150 200 222 Z" fill="${c2}" stroke="${c3}" stroke-width="4" transform="rotate(${a} 200 222)"/>`).join('')}<circle cx="200" cy="222" r="20" fill="${ink}" stroke="${c3}" stroke-width="4"/>${ring(5, 34, (x, y) => `<circle cx="${x}" cy="${y}" r="5" fill="#fff"/>`)}<path d="M136 356 H264 L252 470 H148 Z" fill="${ink}" stroke="${c3}" stroke-width="4"/><path d="M158 380 h84 M162 404 h76 M166 428 h68" stroke="${c3}" stroke-width="4" opacity=".6"/>`,
      soldier: `<rect x="156" y="72" width="88" height="92" rx="14" fill="${ink}" stroke="${c3}" stroke-width="4"/><circle cx="200" cy="190" r="38" fill="${c3}" stroke="${ink}" stroke-width="5"/><path d="M182 200 h36 v16 h-36 z M191 200 v16 M200 200 v16 M209 200 v16" fill="#fff" stroke="${ink}" stroke-width="3"/><circle cx="187" cy="184" r="5" fill="${ink}"/><circle cx="213" cy="184" r="5" fill="${ink}"/><path d="M148 232 H252 V350 H148 Z" fill="${c2}" stroke="${ink}" stroke-width="5"/><path d="M200 236 V346 M156 256 h36 M208 256 h36 M156 284 h36 M208 284 h36" stroke="${c3}" stroke-width="5"/><path d="M286 380 V92" stroke="${c3}" stroke-width="8" stroke-linecap="round"/>`,
      gear: `<path d="M200 520 Q120 470 150 390 Q110 350 200 320 Q290 350 250 390 Q280 470 200 520 Z" fill="${c2}" stroke="${c3}" stroke-width="5"/><circle cx="200" cy="452" r="20" fill="#f8fafc"/><path d="M190 456 q10 9 20 0" stroke="${ink}" stroke-width="3" fill="none"/>${ring(12, 122, (x, y, i, a) => `<rect x="${x - 17}" y="${y - 15}" width="34" height="30" fill="${c3}" stroke="${ink}" stroke-width="4" transform="rotate(${a} ${x} ${y})"/>`)}<circle cx="200" cy="225" r="112" fill="${c3}" stroke="${ink}" stroke-width="5"/><circle cx="200" cy="225" r="76" fill="${c1}" stroke="${ink}" stroke-width="5"/>${ring(6, 40, (x, y, i, a) => `<rect x="${x - 38}" y="${y - 6}" width="76" height="12" fill="${c3}" transform="rotate(${a} ${x} ${y})"/>`)}<circle cx="200" cy="225" r="20" fill="${c2}" stroke="${ink}" stroke-width="4"/>`,
      mask: `<path d="M118 130 Q200 92 282 130 Q292 270 200 340 Q108 270 118 130 Z" fill="${ink}" stroke="${c3}" stroke-width="5"/><path d="M144 196 q26 -26 50 4 q-26 22 -50 -4 M256 196 q-26 -26 -50 4 q26 22 50 -4" fill="${c3}"/><path d="M154 258 Q200 306 246 258 Q200 282 154 258" fill="${c3}"/><path d="M118 130 Q60 90 66 40 Q110 60 150 116 M282 130 Q340 90 334 40 Q290 60 250 116" fill="${c2}" stroke="${ink}" stroke-width="4"/><circle cx="66" cy="42" r="12" fill="${c3}"/><circle cx="334" cy="42" r="12" fill="${c3}"/>`,
    };
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600">
        <defs>
          <radialGradient id="wbg" cx="50%" cy="36%" r="74%"><stop offset="0%" stop-color="${c3}" stop-opacity=".62"/><stop offset="44%" stop-color="${c2}"/><stop offset="100%" stop-color="${c1}"/></radialGradient>
          <pattern id="chk" width="44" height="44" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="${c3}" opacity=".16"/><rect x="22" y="22" width="22" height="22" fill="${c3}" opacity=".16"/></pattern>
        </defs>
        <rect width="400" height="600" fill="url(#wbg)"/>
        <path d="M0 470 L60 452 L118 474 L190 448 L262 470 L330 450 L400 472 V600 H0 Z" fill="${c1}"/>
        <path d="M0 470 L60 452 L118 474 L190 448 L262 470 L330 450 L400 472 V600 H0 Z" fill="url(#chk)"/>
        <circle cx="200" cy="225" r="160" fill="none" stroke="${c3}" stroke-width="1.5" opacity=".55"/>
        <circle cx="200" cy="225" r="178" fill="none" stroke="${c3}" stroke-width="1.5" opacity=".35"/>
        ${ring(28, 169, (x, y, i, a) => (i % 4 === 0 ? `<circle cx="${x}" cy="${y}" r="5" fill="${c3}" opacity=".8"/>` : `<path d="M-6 -5 L0 5 L6 -5 M0 5 V-6" transform="translate(${x} ${y}) rotate(${a + 90}) scale(${i % 3 === 0 ? 1 : 0.75} ${i % 2 ? 1 : -1})" fill="none" stroke="${c3}" stroke-width="2" opacity=".7"/>`))}
        ${motifs[enemy.witch] || motifs.mask}
      </svg>`;
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    artCache[key] = url;
    return url;
  }

  return { fallbackArt, nightmareArt, initBackground, attachTilt };
})();
