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

  return { fallbackArt, nightmareArt, initBackground, attachTilt };
})();
