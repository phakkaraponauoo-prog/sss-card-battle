// SHADOW CARD — Pure Collectible Pack Opening + 90s CARD Cinematic Reveal (No Stats/Combat)
(() => {
  const { RARITIES, CARDS, BY_ID, DUO_SYNERGIES, PACKS, NIGHTMARE_CARDS, CHAPTERS, STAGES } = window.GameData;
  const T = window.StageTactics; // rules of the tactical stage battles
  const E = window.GameEngine;
  const VFX = window.GameVFX;
  const $ = (id) => document.getElementById(id);

  let currentTab = 'packs';
  let activePackIdx = 0;
  let activeChapterId = 1;
  const chapterPack = ch => (ch && ch.pack) || 'shadow'; // which world a chapter belongs to
  const stagePack = () => chapterPack(CHAPTERS.find(c => c.id === activeChapterId));
  let packQty = 1;
  let filterRarity = 'All';
  let filterPack = 'shadow';
  let activeBattle = null;
  let simulating = false; // true while balanceEnemies plays test battles: no sound, no drawing
  const BGM_KEY = 'sss_bgm';
  let bgmEnabled = true;
  try { bgmEnabled = localStorage.getItem(BGM_KEY) !== 'off'; } catch {}

  // Original background music, looped through Web Audio so the loop has no gap.
  // The .m4a copies are for browsers that cannot decode Ogg: they carry `lead` seconds
  // of the loop's end in front, and the loop's start again behind it.
  const BGM_TRACKS = {
    stage: { file: 'assets/bgm_stage', length: 4032000 / 44100 },
    madoka: { file: 'assets/bgm_madoka', length: 90 },
  };
  const BGM_VOLUME = 0.25;
  const BGM_FADE = 0.5;
  const BGM_LEAD = 0.25;
  let bgmCtx = null;    // created on the first tap or key press: browsers block sound before that
  let bgmPlaying = null; // { track, source, gain, startedAt, offset }
  const bgmLoads = {};
  const bgmPositions = {}; // where each track was left, so it resumes instead of restarting

  function wantedBgm() {
    if (!bgmEnabled || document.hidden) return null;
    if (currentTab === 'stage') return stagePack() === 'madoka' ? BGM_TRACKS.madoka : BGM_TRACKS.stage;
    if (currentTab === 'packs' && PACKS[activePackIdx]?.id === 'madoka') return BGM_TRACKS.madoka;
    return null;
  }

  function loadBgm(track) {
    const get = async (ext, start) => {
      const res = await fetch(`${track.file}.${ext}?v=1`);
      if (!res.ok) throw new Error(`BGM ${res.status}`);
      const data = await res.arrayBuffer();
      const buffer = await new Promise((ok, fail) => bgmCtx.decodeAudioData(data, ok, fail)?.catch(fail));
      return { buffer, start };
    };
    if (!bgmLoads[track.file]) {
      bgmLoads[track.file] = get('ogg', 0).catch(() => get('m4a', BGM_LEAD));
      bgmLoads[track.file].catch(() => { delete bgmLoads[track.file]; }); // try again next time
    }
    return bgmLoads[track.file];
  }

  function stopBgm() {
    if (!bgmPlaying) return;
    const { track, source, gain, startedAt, offset } = bgmPlaying;
    const now = bgmCtx.currentTime;
    bgmPositions[track.file] = (offset + Math.max(0, now - startedAt)) % track.length;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, BGM_FADE / 4);
    source.stop(now + BGM_FADE * 1.5);
    bgmPlaying = null;
  }

  async function syncBgm() {
    if (!bgmCtx) return;
    const track = wantedBgm();
    if (bgmPlaying && bgmPlaying.track === track) return;
    stopBgm();
    if (!track) return;
    try {
      const { buffer, start } = await loadBgm(track);
      if (bgmPlaying || wantedBgm() !== track) return; // the player moved on while it loaded
      const source = bgmCtx.createBufferSource();
      const gain = bgmCtx.createGain();
      const now = bgmCtx.currentTime;
      const offset = bgmPositions[track.file] || 0;
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = start;
      source.loopEnd = start + track.length;
      gain.gain.setValueAtTime(0, now);
      gain.gain.setTargetAtTime(BGM_VOLUME, now, BGM_FADE / 2);
      source.connect(gain); gain.connect(bgmCtx.destination);
      source.start(now, start + offset);
      bgmPlaying = { track, source, gain, startedAt: now, offset };
    } catch (err) {
      console.warn('Background music could not be played', err);
    }
  }

  function toggleBgm() {
    bgmEnabled = !bgmEnabled;
    try { localStorage.setItem(BGM_KEY, bgmEnabled ? 'on' : 'off'); } catch {}
    syncBgm();
  }

  const BGM_GESTURES = ['pointerup', 'touchend', 'click', 'keydown'];
  function unlockBgm() {
    try {
      bgmCtx = bgmCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (bgmCtx.state !== 'running') bgmCtx.resume();
      syncBgm();
    } catch {}
  }
  BGM_GESTURES.forEach((type) => document.addEventListener(type, () => {
    if (!bgmCtx || bgmCtx.state !== 'running') unlockBgm();
  }, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', syncBgm);
  const numbers = new Intl.NumberFormat('en-US');
  const fmt = (n) => (simulating ? '' : numbers.format(Number(n || 0))); // formatting is slow, and nobody reads test battles

  // Lightweight Web Audio synth SFX for pack tear & rarity reveal
  let audioCtx = null;
  function playSfx(kind) {
    if (simulating) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const tone = (freq, dur, type = 'sine', vol = 0.12, delay = 0) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now + delay);
        gain.gain.setValueAtTime(0.001, now + delay);
        gain.gain.exponentialRampToValueAtTime(vol, now + delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(now + delay); osc.stop(now + delay + dur + 0.03);
      };
      if (kind === 'hover') {
        tone(880, 0.04, 'sine', 0.028, 0);
      } else if (kind === 'click') {
        tone(520, 0.055, 'triangle', 0.065, 0);
        tone(780, 0.06, 'sine', 0.05, 0.025);
      } else if (kind === 'close') {
        tone(540, 0.05, 'sine', 0.05, 0);
        tone(370, 0.065, 'triangle', 0.045, 0.025);
      } else if (kind === 'sell') {
        tone(880, 0.08, 'sine', 0.08, 0);
        tone(1318, 0.16, 'sine', 0.09, 0.055);
      } else if (kind === 'hit') {
        tone(190, 0.09, 'sawtooth', 0.09, 0);
        tone(110, 0.12, 'triangle', 0.10, 0.03);
      } else if (kind === 'skill') {
        tone(330, 0.14, 'sawtooth', 0.08, 0);
        tone(523, 0.18, 'triangle', 0.10, 0.06);
        tone(784, 0.26, 'sine', 0.10, 0.12);
      } else if (kind === 'heal') {
        tone(587, 0.14, 'sine', 0.08, 0);
        tone(880, 0.22, 'sine', 0.08, 0.07);
      } else if (kind === 'bell') {
        // Haunting crystalline Silver Bell chime calling Mountain King
        tone(1568, 0.65, 'sine', 0.10, 0);
        tone(2349, 0.55, 'sine', 0.06, 0.02);
        tone(3136, 0.48, 'sine', 0.04, 0.04);
      } else if (kind === 'poison') {
        tone(310, 0.12, 'sine', 0.06, 0);
        tone(240, 0.18, 'triangle', 0.05, 0.06);
      } else if (kind === 'win') {
        [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.10, i * 0.08));
      } else if (kind === 'lose') {
        [293, 246, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.09, i * 0.11));
      } else if (kind === 'inspect') {
        // Crisp card-flip snap + subtle glassy shimmer
        tone(360, 0.055, 'triangle', 0.075, 0);
        tone(680, 0.085, 'sine', 0.065, 0.028);
        tone(1046, 0.14, 'sine', 0.045, 0.06);
      } else if (kind === 'tear') {
        // Realistic final metallic foil snap-rip (filtered noise + crisp pop)
        const bufSize = Math.floor(audioCtx.sampleRate * 0.16);
        const buf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        const filt = audioCtx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(3200, now);
        filt.frequency.exponentialRampToValueAtTime(5600, now + 0.14);
        filt.Q.value = 1.4;
        const g = audioCtx.createGain();
        g.gain.setValueAtTime(0.22, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        src.connect(filt); filt.connect(g); g.connect(audioCtx.destination);
        src.start(now);
        tone(880, 0.10, 'triangle', 0.05, 0.02);
      } else if (kind === 'foil_crinkle') {
        // Tiny realistic foil crinkle tick while gradually tearing across
        const bufSize = Math.floor(audioCtx.sampleRate * 0.045);
        const buf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        const filt = audioCtx.createBiquadFilter();
        filt.type = 'highpass';
        filt.frequency.setValueAtTime(2600 + Math.random() * 1800, now);
        const g = audioCtx.createGain();
        g.gain.setValueAtTime(0.14, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        src.connect(filt); filt.connect(g); g.connect(audioCtx.destination);
        src.start(now);
      } else if (kind === 'card_slide') {
        // Soft papery card sliding out of foil pack
        const bufSize = Math.floor(audioCtx.sampleRate * 0.14);
        const buf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufSize) * Math.PI);
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        const filt = audioCtx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(1400, now);
        filt.frequency.exponentialRampToValueAtTime(2400, now + 0.13);
        filt.Q.value = 1.2;
        const g = audioCtx.createGain();
        g.gain.setValueAtTime(0.12, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        src.connect(filt); filt.connect(g); g.connect(audioCtx.destination);
        src.start(now);
      } else if (kind === 'welcome') {
        // Distinct Welcome Pack unwrap + warm golden coin chime
        tone(392, 0.14, 'triangle', 0.09, 0);
        tone(587, 0.16, 'triangle', 0.09, 0.07);
        tone(784, 0.22, 'sine', 0.11, 0.14);
        tone(1174, 0.34, 'sine', 0.10, 0.21);
        tone(1568, 0.38, 'sine', 0.08, 0.28);
      } else if (kind === 'locked') {
        tone(220, 0.12, 'triangle', 0.06, 0);
        tone(185, 0.14, 'triangle', 0.05, 0.08);
      } else if (kind === 'legend') {
        // Clean luxury Legend (S) warm golden resonance + shimmering chime
        tone(220, 0.35, 'sine', 0.11, 0);
        tone(523.25, 0.42, 'triangle', 0.09, 0.02);
        tone(659.25, 0.48, 'sine', 0.10, 0.08);
        tone(783.99, 0.56, 'sine', 0.10, 0.14);
        tone(1046.5, 0.72, 'sine', 0.09, 0.20);
        tone(1567.98, 0.85, 'sine', 0.06, 0.27);
      } else if (kind === 'mythic') {
        // Clean celestial Mythic (SS) velvet sub-drop + crystalline glass chord
        tone(98, 0.65, 'sine', 0.13, 0);
        tone(196, 0.55, 'triangle', 0.09, 0.03);
        tone(523.25, 0.60, 'sine', 0.09, 0.07);
        tone(783.99, 0.68, 'sine', 0.09, 0.13);
        tone(987.77, 0.75, 'sine', 0.08, 0.19);
        tone(1318.51, 0.88, 'sine', 0.08, 0.25);
        tone(1567.98, 0.96, 'sine', 0.07, 0.31);
        tone(2093.0, 1.10, 'sine', 0.05, 0.38);
      } else if (kind === 'high') {
        [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.45, 'triangle', 0.11, i * 0.06));
      } else {
        [440, 554, 659].forEach((f, i) => tone(f, 0.28, 'sine', 0.09, i * 0.05));
      }
    } catch {}
  }

  // Clean luxury stardust burst on reveal canvas
  function fireRevealBurst(canvas, grade, color) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = (canvas.width = canvas.offsetWidth || 540);
    const h = (canvas.height = canvas.offsetHeight || 620);
    const cx = w * 0.5, cy = h * 0.44;
    const isSS = grade.startsWith('SS') || grade === 'SECRET'; // Secret, SS and SSS
    const isS = grade === 'S';
    const count = isSS ? 72 : isS ? 46 : grade === 'A' ? 28 : 18;
    const mythicPalette = ['#ffffff', '#e9d5ff', '#c084fc', '#bae6fd'];
    const legendPalette = ['#ffffff', '#fef9c3', '#fde047', '#f59e0b'];
    const palette = isSS ? mythicPalette : (isS ? legendPalette : [color, '#ffffff']);

    const parts = Array.from({ length: count }, () => {
      const ang = Math.random() * Math.PI * 2;
      const spd = (isSS ? 1.4 : 1.1) + Math.random() * (isSS ? 5.6 : isS ? 4.2 : 3.2);
      return {
        x: cx + (Math.random() - 0.5) * 90,
        y: cy + (Math.random() - 0.5) * 120,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.1,
        r: 1.2 + Math.random() * (isSS ? 2.8 : 2.2),
        life: 1,
        decay: 0.008 + Math.random() * 0.011,
        c: palette[Math.floor(Math.random() * palette.length)],
        star: Math.random() < 0.35,
      };
    });

    function frame() {
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      for (const p of parts) {
        if (p.life <= 0) continue;
        alive++;
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.975;
        p.vy = p.vy * 0.975 - 0.015;
        p.life -= p.decay;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life * 0.88);
        ctx.fillStyle = p.c;
        ctx.shadowColor = p.c;
        ctx.shadowBlur = isSS ? 12 : 8;
        if (p.star) {
          ctx.translate(p.x, p.y);
          ctx.beginPath();
          for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI) / 2;
            ctx.lineTo(Math.cos(a) * p.r * 2.4, Math.sin(a) * p.r * 2.4);
            ctx.lineTo(Math.cos(a + Math.PI / 4) * p.r * 0.35, Math.sin(a + Math.PI / 4) * p.r * 0.35);
          }
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      if (alive > 0 && canvas.isConnected) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  const TAB_TITLES = {
    packs: 'Shadow Slave • เปิดซองการ์ด',
    stage: 'STAGE • สู้กับการ์ดจากฝันร้าย',
    collection: 'คลังการ์ดสะสม • ดู 3D',
    auction: 'ประมูลการ์ด • ตลาดประมูล 24 ชม.',
  };

  function toast(msg) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    $('toast-stack').appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; }, 2400);
    setTimeout(() => el.remove(), 2750);
  }

  function timeAgo(ts) {
    const s = Math.max(1, Math.floor((Date.now() - ts) / 1000));
    if (s < 60) return `${s} วินาทีที่แล้ว`;
    const m = Math.floor(s / 60);
    if (m < 60) return `${m} นาทีที่แล้ว`;
    return `${Math.floor(m / 60)} ชม. ที่แล้ว`;
  }

  function updateHUD() {
    E.resolveExpiredAuctions();
    warmOwnedShinyClips();
    const st = E.getState();
    $('hud-coins').textContent = `${fmt(st.coins)} เหรียญ`;
    drawMissions();
    drawMail();
    const activePack = PACKS[activePackIdx] || PACKS[0];
    $('topbar-title').textContent = currentTab === 'packs'
      ? `${activePack.name} • เปิดซองการ์ด`
      : (TAB_TITLES[currentTab] || 'SHADOW CARD');
    $('btn-auction')?.classList.toggle('btn-primary', currentTab === 'auction');
    document.querySelectorAll('.sb-cat-card[data-tab]').forEach(b => {
      const isMatch = b.dataset.tab === currentTab && (b.dataset.pack === undefined || Number(b.dataset.pack) === activePackIdx);
      b.classList.toggle('active', isMatch);
    });
  }

  // Small panels that hang from a button: missions and mail
  function openPanel(name, open) {
    $(`${name}-panel`).hidden = !open;
    $(`btn-${name}`).setAttribute('aria-expanded', String(open));
    if (!open) return;
    openPanel(name === 'mail' ? 'mission' : 'mail', false);
    (name === 'mail' ? drawMail : drawMissions)();
  }

  function drawMail() {
    const mails = E.getState().mails;
    $('mail').hidden = !mails;
    if (!mails) return;
    const waiting = mails.filter(m => m.coins && !m.claimed).length;
    $('mail-badge').hidden = !waiting;
    $('mail-badge').textContent = waiting;
    $('btn-mail').setAttribute('aria-label', waiting ? `กล่องจดหมาย มีของขวัญรอรับ ${waiting} รายการ` : 'กล่องจดหมาย');
    const panel = $('mail-panel');
    if (panel.hidden) return;
    panel.innerHTML = `<h2>กล่องจดหมาย</h2>${mails.length ? `<ul>${mails.map(m => `
      <li class="${m.claimed ? 'claimed' : ''}">
        <div class="ms-info">
          <b></b>
          ${m.coins ? `<span class="ms-reward">+${fmt(m.coins)} เหรียญ</span>` : ''}
          <span class="mail-body"></span>
          <small>${timeAgo(m.at)}</small>
        </div>
        ${!m.coins ? '' : m.claimed ? '<span class="ms-state">รับแล้ว</span>' : `<button class="btn btn-sm btn-primary" data-mail="${m.id}">รับ</button>`}
      </li>`).join('')}</ul>` : '<p>ยังไม่มีจดหมาย</p>'}`;
    panel.querySelectorAll('li').forEach((li, i) => { // written text is always shown as plain text
      li.querySelector('b').textContent = mails[i].title;
      li.querySelector('.mail-body').textContent = mails[i].body;
    });
  }

  function drawMissions() {
    const m = E.getState().missions;
    $('mission').hidden = !m;
    if (!m) return;
    const ready = m.list.filter(x => !x.claimed && m.opened >= x.goal).length;
    $('mission-badge').hidden = !ready;
    $('mission-badge').textContent = ready;
    $('btn-mission').setAttribute('aria-label', ready ? `MISSION มีรางวัลรอรับ ${ready} รายการ` : 'MISSION');
    if ($('mission-panel').hidden) return;
    const left = Math.max(0, Math.ceil((m.resetAt - Date.now()) / 60000));
    $('mission-panel').innerHTML = `
      <h2>ภารกิจประจำวัน</h2>
      <ul>${m.list.map(x => {
        const done = Math.min(m.opened, x.goal);
        return `<li class="${x.claimed ? 'claimed' : ''}">
          <div class="ms-info">
            <b>เปิดการ์ด ${x.goal} ครั้ง</b>
            <span class="ms-reward">+${fmt(x.reward)} เหรียญ</span>
            <progress max="${x.goal}" value="${done}" aria-label="เปิดแล้ว ${done} จาก ${x.goal}"></progress>
          </div>
          ${x.claimed ? '<span class="ms-state">รับแล้ว</span>'
            : done >= x.goal ? `<button class="btn btn-sm btn-primary" data-mission="${x.goal}">รับ</button>`
            : `<span class="ms-state">${done}/${x.goal}</span>`}
        </li>`;
      }).join('')}</ul>
      <p>เริ่มใหม่ในอีก ${Math.floor(left / 60)} ชม. ${left % 60} นาที</p>`;
  }

  function starsText(rarity) {
    return '★'.repeat(RARITIES[rarity].stars);
  }

  function getCardImg(cardId, isShiny = false) {
    const card = BY_ID[cardId];
    const customMap = E.getState().customArt || {};
    if (customMap[cardId]) return customMap[cardId];
    if (isShiny && card.shinyImg) return card.shinyImg;
    return card.img || VFX.fallbackArt(card);
  }

  // Animated Shiny art. An open card streams its clip straight away; the clips of the other owned cards are
  // fetched one at a time and kept in memory, and they wait while an open card is still loading.
  const shinyClips = {};
  const clipQueue = [];
  let clipBusy = null, clipWait = 0;
  function warmShinyClip(card, src = card.shinyVideo, urgent = false) {
    if (!src) return;
    if (urgent && card.shinyPoster) new Image().src = card.shinyPoster;
    const known = shinyClips[src];
    if (known && !(urgent && known.queued)) return;
    if (known) clipQueue.splice(clipQueue.indexOf(src), 1);
    shinyClips[src] = { url: null, queued: true };
    if (urgent) clipQueue.unshift(src); else clipQueue.push(src);
    pumpClips();
  }

  const openCardLoading = () => [...document.querySelectorAll('video[data-streaming]')]
    .some(v => v.isConnected && v.readyState < 4 && !v.error && Date.now() - Number(v.dataset.streaming) < 8000);

  function pumpClips() {
    if (clipBusy || clipWait || !clipQueue.length) return;
    if (openCardLoading()) {
      clipWait = setTimeout(() => { clipWait = 0; pumpClips(); }, 400);
      return;
    }
    const src = clipQueue.shift(), clip = shinyClips[src], job = clipBusy = { src, ctl: new AbortController() };
    clip.queued = false;
    fetch(src, { signal: job.ctl.signal })
      .then(res => { if (!res.ok) throw new Error(res.status); return res.blob(); })
      .then(blob => { clip.url = URL.createObjectURL(blob); syncShinyClips(); })
      .catch(() => { if (shinyClips[src] === clip) delete shinyClips[src]; })
      .then(() => { if (clipBusy === job) clipBusy = null; pumpClips(); });
  }

  // The open card plays while it downloads, so the same clip is not fetched a second time beside it
  function streamClip(video) {
    const src = video.dataset.clip;
    video.dataset.streaming = Date.now();
    video.src = src;
    if (clipBusy && clipBusy.src === src) {
      const job = clipBusy;
      clipBusy = null;
      shinyClips[src] = { url: null, queued: true };
      clipQueue.push(src);
      job.ctl.abort();
    }
  }

  const clipAttr = src => shinyClips[src] && shinyClips[src].url ? `src="${shinyClips[src].url}"` : `data-clip="${src}"`;

  function warmOwnedShinyClips() {
    const owned = E.getState().owned;
    CARDS.forEach(c => { if (owned[c.id]) warmShinyClip(c, owned[c.id].shiny && c.shinyVideo ? c.shinyVideo : c.artVideo); });
  }

  // Only the top layer plays its clips; the ones hidden behind an open card would make it stutter
  let clipSyncQueued = false;
  function syncShinyClips() {
    if (clipSyncQueued) return;
    clipSyncQueued = true;
    requestAnimationFrame(() => {
      clipSyncQueued = false;
      const inspect = $('inspect-overlay');
      const top = document.querySelector('.card-zoom-overlay')
        || (inspect.classList.contains('hidden') ? null : inspect);
      document.querySelectorAll('video.tcg-art-img, video.card-back-art').forEach(v => {
        const visible = top ? top.contains(v) : !inspect.contains(v);
        if (!visible) { v.pause(); return; }
        if (!v.getAttribute('src')) {
          const ready = shinyClips[v.dataset.clip];
          if (ready && ready.url) v.src = ready.url;
          else if (!top) return; // a card in a list shows its still picture until its turn comes
          else {
            const front = v.classList.contains('card-back-art') && top.querySelector('video.tcg-art-img');
            if (front && front.readyState < 3 && !front.error) { // the side facing the player comes first
              front.addEventListener('canplay', syncShinyClips, { once: true });
              return;
            }
            streamClip(v);
          }
        }
        if (v.paused) v.play().catch(() => {});
      });
    });
  }

  // Pure Collectible PSA-Style Graded Slab Card (NO HP/ATK/SPD/Power!)
  // Sanity of a Madoka card: a Soul Gem whose light drains from the top as sanity falls
  let soulGemId = 0;
  function buildSoulGem(info, size, inline) {
    const left = Math.max(0, Math.min(100, 100 - info.fatigue));
    const id = 'soulgem-' + (++soulGemId);
    const w = Math.round(size * (inline ? 0.9 : 1.4)), h = Math.round(size * (inline ? 1.35 : 2.1));
    const shape = 'M12 4.2C16.4 4.2 19 9.4 19 14.2C19 19 16 21.6 12 21.6C8 21.6 5 19 5 14.2C5 9.4 7.6 4.2 12 4.2Z';
    const top = 4.2 + 17.4 * (1 - left / 100);
    return `
      <span class="fatigue-ring soul-gem${inline ? ' inline' : ''}${info.exhausted ? ' is-exhausted' : ''}" style="width:${w}px;height:${h}px;--mind:${info.gem};--murk:${(1 - left / 100).toFixed(2)}" role="img" aria-label="ค่าสติ ${info.text}" title="ค่าสติ ${info.text} • ${info.label}">
        <svg viewBox="3 0 18 27" width="${w}" height="${h}" aria-hidden="true">
          <clipPath id="${id}"><rect x="4" y="${top.toFixed(2)}" width="16" height="18" /></clipPath>
          <path class="sg-dark" d="${shape}" />
          ${info.gem2 ? `<linearGradient id="${id}-duo"><stop offset="50%" stop-color="${info.gem}" /><stop offset="50%" stop-color="${info.gem2}" /></linearGradient>` : ''}
          <path class="sg-light" d="${shape}" clip-path="url(#${id})"${info.gem2 ? ` style="fill:url(#${id}-duo)"` : ''} />
          <path class="sg-murk" d="${shape}" />
          <path class="sg-facet" d="M12 4.2L8.6 12.6L12 21.6L15.4 12.6ZM5 14L8.6 12.6H15.4L19 14" />
          <path class="sg-shine" d="M8.4 9.6C9.3 7.6 10.4 6.6 11.6 6.3" />
          <path class="sg-rim" d="${shape}" />
          <path class="sg-gold" d="M12 0.8L13.6 3.6H10.4ZM7.2 22.4H16.8L15.2 25.6H8.8Z" />
        </svg>
      </span>
    `;
  }

  // Energy of a Shadow Slave card: a sign for every character. Sunny's eclipse grows dim, Nephis' flame goes out from the top.
  const FLAME = 'M18.8 5.8C19.8 11 27 14 27 21A9 9 0 0 1 9 21C9 17 11.4 14.6 13 12.4C13.6 14.8 14.6 15.8 16 16.2C15.6 12 16.4 8.6 18.8 5.8Z';
  const FLAME_CORE = 'M18.2 17.6C18.8 20.4 21.9 21.6 21.9 25A3.9 3.9 0 0 1 14.1 25C14.1 22 17 21 18.2 17.6Z';
  const dimming = (shape, off, on, extra = '') => () => `<path class="en-edge" d="${shape}" /><path fill="${off}" d="${shape}" /><g class="en-dim"><path fill="${on}" d="${shape}" />${extra}</g>`;
  const drain = (id, left, top, height) => `<clipPath id="${id}"><rect x="0" width="40" y="${(top + height * (1 - left / 100)).toFixed(2)}" height="${height + 2}" /></clipPath>`;
  // A total eclipse: the light around the black disc fades as Sunny tires
  const eclipse = id => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="18" cy="18" r="13.4"><stop offset=".56" stop-color="#fff" /><stop offset=".68" stop-color="#d8c9ff" /><stop offset=".84" stop-color="#8b5cf6" stop-opacity=".75" /><stop offset="1" stop-color="#5b21b6" stop-opacity="0" /></radialGradient>
    <circle class="en-edge" fill="#120d1f" cx="18" cy="18" r="12.6" /><circle fill="#120d1f" cx="18" cy="18" r="12.6" /><g class="en-dim"><circle fill="url(#${id})" cx="18" cy="18" r="13.4" /></g><circle fill="#050308" cx="18.7" cy="18.5" r="8" />`;
  // The two of them: his shadow and her light share one disc, the ring is the energy left
  const twoHalves = (id, left) => { const c = 2 * Math.PI * 11.6; return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset=".3" stop-color="#8b5cf6" /><stop offset=".7" stop-color="#fffdf5" /></linearGradient>
    <circle class="en-edge" cx="18" cy="18" r="12.4" /><circle fill="#120d1f" cx="18" cy="18" r="12.8" /><circle fill="none" stroke="url(#${id})" stroke-width="2.4" stroke-linecap="round" cx="18" cy="18" r="11.6" transform="rotate(-90 18 18)" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - left / 100)).toFixed(2)}"${left ? '' : ' opacity="0"'} />
    <circle fill="#0c0914" cx="18" cy="18" r="9" /><g class="en-dim"><path fill="#fff8e6" d="M18 9A9 9 0 0 1 18 27Z" /><path fill="#8b5cf6" d="M15.8 10.8A7.6 7.6 0 0 0 15.8 25.2A9.8 9.8 0 0 1 15.8 10.8Z" /><path fill="#f0b93a" d="M22.4 13.4L23.6 16.8L26.2 18L23.6 19.2L22.4 22.6L21.2 19.2L18.6 18L21.2 16.8Z" /></g>`; };
  const flame = (id, left) => `${drain(id, left, 5.8, 24.2)}<path class="en-edge" d="${FLAME}" /><path fill="#2e2723" d="${FLAME}" /><g clip-path="url(#${id})"><g class="en-burn"><path fill="#fffaf0" d="${FLAME}" /><path fill="#ffc65c" d="${FLAME_CORE}" /></g></g>`;
  // The seer's eye: the upper lid comes down as energy runs out, and it is shut when nothing is left
  const eye = (id, left) => {
    const lid = (29.5 - 25 * left / 100).toFixed(2), open = `M5.8 18Q18 ${lid} 30.2 18Q18 29.5 5.8 18Z`;
    const lashes = left > 12 ? '' : '<path class="en-lash" d="M10.2 21.6L8.2 24.6M15 23.4L14 26.9M21 23.4L22 26.9M25.8 21.6L27.8 24.6" />';
    return `<clipPath id="${id}"><path d="${open}" /></clipPath><path class="en-edge" d="${open}" />${lashes ? lashes.replace('en-lash', 'en-lash back') : ''}
      <g clip-path="url(#${id})"><path fill="#e6f8ff" d="M4 4H32V32H4Z" /><circle fill="#0ea5e9" cx="18" cy="17.6" r="5.8" /><circle fill="#04121f" cx="18" cy="17.6" r="2.5" /><circle fill="#fff" cx="20.1" cy="15.4" r="1.3" /></g>
      <path class="en-lid" d="M5.8 18Q18 ${lid} 30.2 18" />${lashes}`;
  };
  const ENERGY_SIGNS = {
    sunny: eclipse,
    nephis: flame,
    duo: twoHalves,
    cassie: eye,
    nightingale: dimming('M5.8 14.8L10.8 12.6C11.8 9.4 14.4 7.4 17.4 7.4C21 7.4 23.6 9.8 24.2 13L30.4 20.2L24 20.4C22.6 25 19 27.8 14.4 28L17 24C12.4 23 10 19.8 10.4 15.8Z', '#12302f', '#5eead4', '<path fill="#0f766e" d="M15.6 17.4C18.6 15.4 22 15.6 24.4 18.4C22.6 21.8 19.4 23 16.4 21.6C18 20.8 18.6 20 18.8 19C17.6 19 16.4 18.4 15.6 17.4Z" /><circle fill="#04201e" cx="15.4" cy="12.2" r="1.4" />'),
    group: dimming('M18 5.8L28.4 9.6V17.4C28.4 23.6 24.2 28 18 30.2C11.8 28 7.6 23.6 7.6 17.4V9.6Z', '#3a1f27', '#fb7185', '<path fill="none" stroke="#fff1f2" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M12.6 16L18 12.4L23.4 16M12.6 22L18 18.4L23.4 22" />'),
  };
  const ENERGY_OF = { effie_wolf: 'nightingale', light_shadow: 'duo', shadow_bond: 'duo', phantom_escape: 'nephis', forgotten_trio: 'group', cohort_support: 'group' };
  const energySign = id => ENERGY_OF[id] || (ENERGY_SIGNS[id.split('_')[0]] ? id.split('_')[0] : 'group');

  function buildEnergy(info, size, inline, cardId) {
    const left = Math.max(0, Math.min(100, 100 - info.fatigue)), s = Math.round(size * (inline ? 1.35 : 1.6)), kind = energySign(cardId);
    return `
      <span class="fatigue-ring energy energy-${kind}${inline ? ' inline' : ''}${info.exhausted ? ' is-exhausted' : ''}" style="width:${s}px;height:${s}px;--left:${(left / 100).toFixed(2)}" role="img" aria-label="พลังงาน ${left}%" title="พลังงาน ${left}% • ${info.label}">
        <svg viewBox="4 4 28 28" width="${s}" height="${s}" aria-hidden="true">${ENERGY_SIGNS[kind]('energy-' + (++soulGemId), left)}</svg>
      </span>
    `;
  }
  function buildFatigueRing(fatInfo, size = 18, inline = false, cardId = null) {
    if (!fatInfo) return '';
    if (fatInfo.sanity) return buildSoulGem(fatInfo, size, inline);
    if (cardId && BY_ID[cardId] && BY_ID[cardId].shadow) return buildEnergy(fatInfo, size, inline, cardId);
    const rem = Math.max(0, Math.min(100, 100 - fatInfo.fatigue));
    const r = 9;
    const circ = 2 * Math.PI * r;
    const offset = circ * (1 - rem / 100);
    const cls = `fatigue-ring${inline ? ' inline' : ''}${fatInfo.exhausted ? ' is-exhausted' : ''}`;
    return `
      <span class="${cls}" style="width:${size}px;height:${size}px" title="ความเหนื่อยล้า ${fatInfo.fatigue}% • ${fatInfo.label}">
        <svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">
          <circle class="fr-bg" cx="12" cy="12" r="11" />
          <circle class="fr-track" cx="12" cy="12" r="${r}" />
          ${rem > 0
            ? `<circle class="fr-arc" cx="12" cy="12" r="${r}" stroke="${fatInfo.color}" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" />`
            : `<circle class="fr-empty-dot" cx="12" cy="12" r="3.2" fill="${fatInfo.color}" />`}
        </svg>
      </span>
    `;
  }

  function createCardEl(cardId, opts = {}) {
    const card = BY_ID[cardId];
    const r = RARITIES[card.rarity];
    const own = opts.entry || E.getState().owned[cardId];
    const locked = opts.unowned;
    const isLive = !locked && (card.live || (own && own.shiny));

    const isShinyCard = !locked && !!(opts.isShiny || (own && own.shiny));
    const div = document.createElement('div');
    div.className = `tcg-card grade-${r.grade}${locked ? ' locked-card' : ''}${isLive ? ' is-live' : ''}${isShinyCard ? ' is-shiny' : ''}${isShinyCard && card.shinyClearFoot ? ' clear-foot' : ''}`;
    div.style.setProperty('--rc', r.color);
    const activeBorder = opts.packBorder || (PACKS[activePackIdx] && PACKS[activePackIdx].gradient);
    if (activeBorder) div.style.setProperty('--pack-border', activeBorder);

    const customArt = (E.getState().customArt || {})[cardId];
    const clipSrc = isShinyCard && card.shinyVideo ? card.shinyVideo : !locked && !customArt && card.artVideo ? card.artVideo : null; // artVideo: a card whose normal art moves too
    if (clipSrc) { warmShinyClip(card, clipSrc, true); syncShinyClips(); }
    const imgSrc = getCardImg(cardId, isShinyCard);
    const fallbackSrc = VFX.fallbackArt(card);
    const isPassive = E.isPassiveCard(cardId);
    const fatInfo = (!locked && own && !isPassive) ? E.getFatigueInfo(cardId) : null;
    const artMediaHtml = clipSrc
      ? `<video class="tcg-art-img" ${clipAttr(clipSrc)} poster="${isShinyCard && !customArt ? (card.shinyPoster || imgSrc) : imgSrc}" autoplay loop muted playsinline preload="auto"></video>`
      : `<img class="tcg-art-img" src="${imgSrc}" alt="${card.name}" onerror="this.onerror=null;this.src='${fallbackSrc}'" />`;

    div.innerHTML = `
      <div class="slab-inner">
        <div class="tcg-art">
          ${artMediaHtml}
          <div class="tcg-vignette"></div>
          <span class="tcg-corner-grade tier-${r.grade}">${r.grade}</span>
          ${fatInfo ? buildFatigueRing(fatInfo, 18, false, cardId) : ''}
          <div class="tcg-badges">
            ${own && own.shiny ? '<span class="tcg-badge shiny">SHINY</span>' : ''}
            ${isPassive && !opts.badge ? '<span class="tcg-badge passive">PASSIVE 1x</span>' : ''}
            ${opts.badge ? `<span class="tcg-badge">${opts.badge}</span>` : ''}
            ${own && own.locked ? '<span class="tcg-badge">LOCKED</span>' : ''}
          </div>
          <div class="tcg-bottom">
            <div class="tcg-name">${card.name}</div>
            <div class="tcg-meta">
              <span>${locked ? 'ยังไม่ครอบครอง' : (isPassive ? 'พาสซีพ • ใช้ 1 ครั้ง' : `มี x${own.copies} ใบ`)}</span>
              <span>${fmt(r.sellCoins)} เหรียญ</span>
            </div>
          </div>
        </div>
      </div>
    `;
    if (opts.onClick) div.addEventListener('click', opts.onClick);
    return div;
  }

  // ---------- 1. PACKS TAB (90s CARD HERO + BENTO) ----------
  function renderPacks() {
    if (activePackIdx >= PACKS.length) activePackIdx = 0;
    const pack = PACKS[activePackIdx];
    const topChase = CARDS.filter(c => (!pack.only || !!c[pack.only]) && RARITIES[c.rarity].rank >= 3);
    const st = E.getState();
    const recent = (st.recentPulls || []).filter(item => {
      const c = BY_ID[item.id];
      return c && (!pack.only || !!c[pack.only]);
    });

    const stage = $('stage');
    stage.innerHTML = `
      <div class="pack-pill-bar" id="pack-pill-bar"></div>

      <section class="hero-stage">
        <div class="hero-watermark">${pack.watermark || 'SHADOW'}</div>

        <div class="pack-carousel">
          ${pack.backCover ? `
            <div class="pack-3d-scene" id="pack-3d-scene" title="ลากซ้าย-ขวาเพื่อหมุนซอง 3D หรือคลิกเพื่อเปิดซอง">
              <div class="pack-3d-card" id="pack-3d-card">
                <div class="booster-foil hero-center pack-3d-face front" style="--pack-border:${pack.gradient}">
                  <div class="booster-inner"><img class="booster-pure-img" src="${pack.cover}" alt="${pack.name}" /></div>
                </div>
                <div class="booster-foil hero-center pack-3d-face back" style="--pack-border:${pack.gradient}">
                  <div class="booster-inner"><img class="booster-pure-img" src="${pack.backCover}" alt="${pack.name} Back" /></div>
                </div>
              </div>
            </div>
          ` : `
            <div class="booster-foil hero-center" id="pack-center" style="--pack-border:${pack.gradient}">
              <div class="booster-inner"><img class="booster-pure-img" src="${pack.cover || 'assets/shadow_back.png'}" alt="${pack.name}" /></div>
            </div>
          `}
        </div>
        ${pack.backCover ? `
          <div class="pack-3d-controls">
            <button class="btn btn-sm" id="btn-flip-pack-3d">หมุนดูหลังซอง (3D) • ลากหมุนได้อิสระ</button>
          </div>
        ` : ''}

        <div class="buy-dock">
          <div class="stepper">
            <button class="step-btn" id="qty-minus">−</button>
            <span class="step-val" id="qty-val">${packQty}</span>
            <button class="step-btn" id="qty-plus">+</button>
          </div>
          <button class="buy-cta" id="btn-buy-pack">
            เปิดเลย • ${fmt(pack.price * packQty)} เหรียญ
          </button>
        </div>

        <div class="trust-bar">
          <span>ขั้นต่ำ: ${pack.minFloor}</span>
          <span>•</span>
          <span>ขายคืนรับเหรียญได้ทันที</span>
        </div>
        ${pack.id === 'madoka' ? `
          <button class="btn btn-sm" id="btn-pack-bgm" style="margin-top:12px">เพลงพื้นหลัง: ${bgmEnabled ? 'เปิด' : 'ปิด'}</button>
        ` : ''}
      </section>

      <section class="bento-grid">
        <div class="bento-card">
          <div class="bento-head">
            <div class="bento-title">อัตราดรอป (${pack.name})</div>
            <div class="bento-sub">${pack.count} ใบ / ซอง</div>
          </div>
          <div class="odds-grid" id="odds-grid"></div>
        </div>

        <div class="bento-card">
          <div class="bento-head">
            <div>
              <div class="bento-title">การ์ดแรร์ (Top Chase)</div>
              <div class="bento-sub">ระดับ ${Object.keys(RARITIES).filter(r => pack.odds[r] > 0).map(r => RARITIES[r].grade).join(' / ')} • คลิกดู 3D</div>
            </div>
            <button class="btn btn-sm" id="btn-view-all-chase">ดูทั้งหมด (${topChase.length} ใบ)</button>
          </div>
          <div class="slab-row" id="top-chase-row"></div>
        </div>
      </section>

      <section class="bento-card">
        <div class="bento-head">
          <div class="bento-title">สุ่มล่าสุดของคุณ</div>
          <div class="bento-sub">${recent.length > 0 ? `${recent.length} ใบล่าสุด` : 'ยังไม่มีประวัติสุ่ม — ลองเปิดซองด้านบนเลย!'}</div>
        </div>
        <div class="slab-row" id="recent-row"></div>
      </section>
    `;

    $('btn-pack-bgm')?.addEventListener('click', (e) => {
      toggleBgm();
      e.currentTarget.textContent = `เพลงพื้นหลัง: ${bgmEnabled ? 'เปิด' : 'ปิด'}`;
    });

    const pillBar = $('pack-pill-bar');
    const pillBtn = document.createElement('button');
    pillBtn.className = 'pack-pill active';
    pillBtn.style.background = pack.gradient;
    pillBtn.innerHTML = `
      <div>
        <div class="pack-pill-name">${pack.name}</div>
        <div class="pack-pill-price">${fmt(pack.price)} เหรียญ / ซอง</div>
      </div>
    `;
    pillBar.appendChild(pillBtn);

    if (pack.backCover) {
      const scene3d = $('pack-3d-scene');
      const card3d = $('pack-3d-card');
      let rotY = 0;
      let rotX = 0;
      let dragging = false;
      let moved = false;
      let startX = 0;
      let startY = 0;
      let baseY = 0;
      let baseX = 0;

      function applyPackTransform() {
        if (card3d) card3d.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`;
      }

      scene3d?.addEventListener('pointerdown', (e) => {
        dragging = true;
        moved = false;
        startX = e.clientX;
        startY = e.clientY;
        baseY = rotY;
        baseX = rotX;
        card3d?.classList.add('dragging');
        scene3d.setPointerCapture(e.pointerId);
      });

      scene3d?.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if (Math.abs(dx) > 5 || Math.abs(dy) > 5) moved = true;
        rotY = baseY + dx * 0.65;
        rotX = Math.max(-22, Math.min(22, baseX - dy * 0.28));
        applyPackTransform();
      });

      function endPackSpin() {
        if (!dragging) return;
        dragging = false;
        card3d?.classList.remove('dragging');
        if (!moved) {
          openSummonSheet(pack.id, packQty);
          return;
        }
        // Gently level vertical tilt while keeping the player's horizontal 3D spin angle
        rotX = 0;
        applyPackTransform();
      }

      scene3d?.addEventListener('pointerup', endPackSpin);
      scene3d?.addEventListener('pointercancel', endPackSpin);

      $('btn-flip-pack-3d')?.addEventListener('click', () => {
        playSfx('inspect');
        const normalized = ((Math.round(rotY / 180) * 180) + 180);
        rotY = normalized;
        rotX = 0;
        applyPackTransform();
      });
    } else {
      $('pack-center')?.addEventListener('click', () => openSummonSheet(pack.id, packQty));
    }

    $('qty-minus').addEventListener('click', () => { if (packQty > 1) { packQty--; renderPacks(); } });
    $('qty-plus').addEventListener('click', () => { if (packQty < 10) { packQty++; renderPacks(); } });
    $('btn-buy-pack').addEventListener('click', () => openSummonSheet(pack.id, packQty));

    const og = $('odds-grid');
    for (const [rKey, rInfo] of Object.entries(RARITIES)) {
      const pct = pack.odds[rKey] || 0;
      if (pct <= 0) continue;
      const tile = document.createElement('div');
      tile.className = `odds-tile tier-${rInfo.grade}`;
      tile.innerHTML = `
        <span class="grade-badge">${rInfo.grade}</span>
        <div>
          <div class="odds-pct">${pct}%</div>
          <div class="odds-name">${rInfo.label}</div>
        </div>
      `;
      og.appendChild(tile);
    }

    const tcr = $('top-chase-row');
    topChase.forEach(c => {
      tcr.appendChild(createCardEl(c.id, {
        unowned: !st.owned[c.id],
        onClick: () => openInspectModal(c.id),
      }));
    });

    $('btn-view-all-chase')?.addEventListener('click', () => openAllCardsModal(pack, topChase));

    const rr = $('recent-row');
    if (recent.length === 0) {
      rr.innerHTML = '<div style="padding:18px;color:var(--muted);font-size:13px">เปิดซองการ์ดด้านบนเพื่อเริ่มสะสมและดูประวัติสุ่มแบบเรียลไทม์ครับ</div>';
    } else {
      recent.forEach(item => {
        const wrap = document.createElement('div');
        wrap.style.cssText = 'flex:0 0 156px;display:flex;flex-direction:column;gap:5px;text-align:center';
        wrap.appendChild(createCardEl(item.id, {
          badge: item.isShiny ? 'SHINY' : null,
          onClick: () => openInspectModal(item.id),
        }));
        const cap = document.createElement('div');
        cap.style.cssText = 'font-size:11px;color:var(--muted);font-weight:700';
        cap.textContent = `สุ่ม ${timeAgo(item.at)}`;
        wrap.appendChild(cap);
        rr.appendChild(wrap);
      });
    }
  }

  // ---------- ALL CARDS IN PACK MODAL (Top Chase -> ดูทั้งหมด) ----------
  function openAllCardsModal(pack, cardsList) {
    const overlay = $('reveal-overlay');
    const container = $('reveal-container');
    overlay.classList.remove('hidden');
    let modalFilter = 'All';
    const usedRarities = new Set(cardsList.map(c => c.rarity));
    const rarities = ['All', ...Object.keys(RARITIES).reverse().filter(r => usedRarities.has(r))];

    function drawAll() {
      const st = E.getState();
      const filtered = cardsList
        .filter(c => modalFilter === 'All' || c.rarity === modalFilter)
        .sort((a, b) => RARITIES[b.rarity].rank - RARITIES[a.rarity].rank);

      container.className = 'reveal-container';
      container.innerHTML = `
        <div style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div>
            <div style="font-size:20px;font-weight:900">การ์ดทั้งหมดใน ${pack.name} (${cardsList.length} ใบ)</div>
            <div style="font-size:12px;color:var(--muted);margin-top:2px">คลิกที่การ์ดใบไหนก็ได้เพื่อดู 3D และพลิกอ่าน Passive หลังการ์ด</div>
          </div>
          <button class="btn btn-sm" id="btn-close-reveal">ปิด</button>
        </div>
        <div class="filters" id="all-cards-filters" style="width:100%;margin-bottom:0"></div>
        <div class="reveal-grid" id="all-cards-grid"></div>
      `;

      const rf = $('all-cards-filters');
      rarities.forEach(r => {
        const b = document.createElement('button');
        b.className = `chip${modalFilter === r ? ' active' : ''}`;
        b.textContent = r === 'All' ? `ทั้งหมด (${cardsList.length})` : `Grade ${RARITIES[r].grade} • ${RARITIES[r].label}`;
        b.addEventListener('click', () => { modalFilter = r; drawAll(); });
        rf.appendChild(b);
      });

      const grid = $('all-cards-grid');
      filtered.forEach(c => {
        grid.appendChild(createCardEl(c.id, {
          unowned: !st.owned[c.id],
          onClick: () => openInspectModal(c.id),
        }));
      });

      $('btn-close-reveal')?.addEventListener('click', () => overlay.classList.add('hidden'));
    }
    drawAll();
  }

  // ---------- SUMMON CONFIRMATION SHEET ----------
  function openSummonSheet(packId, initialQty = 1) {
    const pack = PACKS.find(p => p.id === packId) || PACKS[0];
    let qty = initialQty;
    const overlay = $('reveal-overlay');
    const container = $('reveal-container');
    overlay.classList.remove('hidden');

    function drawSheet() {
      const st = E.getState();
      const total = pack.price * qty;
      const canBuy = st.coins >= total;
      container.className = '';
      container.innerHTML = `
        <div class="summon-sheet">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <strong style="font-size:16px">ยืนยันการสุ่มซอง</strong>
            <button class="btn btn-sm" id="sum-close">ปิด</button>
          </div>

          <div class="godpack-banner">
            <div class="godpack-left">
              <div class="godpack-fan">
                <img src="${pack.cover || 'assets/shadow_back.png'}" alt="" />
                <img src="${pack.cover || 'assets/shadow_back.png'}" alt="" />
                <img src="${pack.cover || 'assets/shadow_back.png'}" alt="" />
              </div>
              <div>
                <div style="font-weight:900;font-size:13px;color:#ffffff">GOD PACK • X10</div>
                <div style="font-size:11px;color:#a1a1aa">เปิด 10 ซองรวด • ${fmt(pack.price * 10)} เหรียญ</div>
              </div>
            </div>
            <button class="godpack-btn${qty === 10 ? ' active' : ''}" id="sum-x10">${qty === 10 ? 'ใช้แล้ว' : 'เปิด X10'}</button>
          </div>

          <div class="godpack-banner demi">
            <div class="godpack-left">
              <div class="godpack-fan">
                <img src="${pack.cover || 'assets/shadow_back.png'}" alt="" />
                <img src="${pack.cover || 'assets/shadow_back.png'}" alt="" />
              </div>
              <div>
                <div style="font-weight:900;font-size:13px;color:#e2e8f0">DEMI GOD PACK • X5</div>
                <div style="font-size:11px;color:#cbd5e1">เปิด 5 ซองรวด • ${fmt(pack.price * 5)} เหรียญ</div>
              </div>
            </div>
            <button class="godpack-btn${qty === 5 ? ' active' : ''}" id="sum-x5">${qty === 5 ? 'ใช้แล้ว' : 'เปิด X5'}</button>
          </div>

          <div class="summon-pack-row">
            <div style="display:flex;align-items:center;gap:12px">
              <img class="summon-pack-thumb" src="${pack.cover || 'assets/shadow_back.png'}" alt="" />
              <div>
                <div style="font-weight:900;font-size:15px">${pack.name}</div>
                <div class="stepper" style="padding:0;margin-top:6px">
                  <button class="step-btn" id="sum-minus" style="width:32px;height:32px">−</button>
                  <span class="step-val" style="font-size:15px">${qty}</span>
                  <button class="step-btn" id="sum-plus" style="width:32px;height:32px">+</button>
                </div>
              </div>
            </div>
            <div style="text-align:right">
              <div style="font-weight:900;font-size:18px;color:var(--gold)">${fmt(total)} เหรียญ</div>
              <div style="font-size:11px;color:var(--muted)">${pack.count * qty} ใบทั้งหมด</div>
            </div>
          </div>

          <div style="padding:10px 12px;border-radius:14px;background:var(--surface-2);border:1px solid var(--border);display:flex;justify-content:space-between;font-size:13px">
            <span style="color:var(--muted)">กระเป๋าเงินของคุณ</span>
            <strong style="color:${canBuy ? 'var(--text)' : 'var(--danger)'}">${fmt(st.coins)} เหรียญ</strong>
          </div>

          <button class="buy-cta" id="sum-confirm" style="width:100%;justify-content:center" ${canBuy ? '' : 'disabled'}>
            ${canBuy ? `เปิดซองเลย • ${fmt(total)} เหรียญ` : 'เหรียญไม่พอ (กดรับเหรียญฟรีก่อน)'}
          </button>
        </div>
      `;

      $('sum-close').addEventListener('click', () => overlay.classList.add('hidden'));
      $('sum-x10').addEventListener('click', () => { qty = 10; drawSheet(); });
      $('sum-x5').addEventListener('click', () => { qty = 5; drawSheet(); });
      $('sum-minus').addEventListener('click', () => { if (qty > 1) { qty--; drawSheet(); } });
      $('sum-plus').addEventListener('click', () => { if (qty < 10) { qty++; drawSheet(); } });
      $('sum-confirm').addEventListener('click', (e) => {
        packQty = qty;
        e.currentTarget.disabled = true;
        triggerPackOpen(packId, qty);
      });
    }
    drawSheet();
  }

  // ---------- CINEMATIC PACK-TEAR & SLIDE-REVEAL ANIMATION ----------
  let packOpening = false;
  async function triggerPackOpen(packId, qty = 1) {
    if (packOpening) return;
    packOpening = true;
    const res = await E.openPack(packId, qty);
    packOpening = false;
    if (!res.ok) {
      toast(res.message);
      const confirmBtn = $('sum-confirm');
      if (confirmBtn) confirmBtn.disabled = false;
      return;
    }
    updateHUD();

    const overlay = $('reveal-overlay');
    const container = $('reveal-container');
    overlay.classList.remove('hidden');
    container.className = '';

    const pulls = res.pulls;
    const tearOrder = pulls.length > 1 ? [...pulls].sort(() => Math.random() - 0.5) : [...pulls];
    const coverImg = res.pack.cover || 'assets/shadow_back.png';

    function showTearStage(idx = 0) {
      if (idx >= tearOrder.length) { showSummaryGrid(); return; }
      const pull = tearOrder[idx];
      const card = BY_ID[pull.id];
      const r = RARITIES[card.rarity] || RARITIES.Epic;
      const isLast = idx === tearOrder.length - 1;
      const isSS = r.rank >= 6; // Secret, SS and SSS
      const isS = r.grade === 'S';
      const isHigh = isSS || isS || pull.isShiny;

      // Leaked light color from THIS card inside this pack
      const leakColor = pull.isShiny
        ? '#facc15'
        : isSS
          ? '#c084fc'
          : isS
            ? '#f59e0b'
            : r.grade === 'A'
              ? '#cbd5e1'
              : '#3b82f6';
      const washBg = pull.isShiny
        ? 'radial-gradient(circle at 50% 45%, rgba(250,204,21,0.68), rgba(217,119,6,0.34) 48%, transparent 80%)'
        : isSS
          ? 'radial-gradient(circle at 50% 45%, rgba(232,121,249,0.68), rgba(168,85,247,0.42) 38%, rgba(56,189,248,0.24) 64%, transparent 86%)'
          : isS
            ? 'radial-gradient(circle at 50% 45%, rgba(254,240,138,0.62), rgba(245,158,11,0.36) 46%, transparent 82%)'
            : `radial-gradient(circle at 50% 45%, ${r.color}58, ${r.color}18 52%, transparent 80%)`;
      const rayColor = pull.isShiny
        ? 'rgba(250,204,21,0.55)'
        : isSS
          ? 'rgba(232,121,249,0.52)'
          : isS
            ? 'rgba(250,204,21,0.56)'
            : `${r.color}44`;
      const rayColor2 = isSS ? 'rgba(56,189,248,0.44)' : 'rgba(254,240,138,0.38)';
      const tierBannerTxt = isSS ? (r.grade === 'SECRET' ? 'SECRET' : r.grade === 'SSS' ? 'ULTIMATE • SSS' : 'MYTHIC • SS') : (isS ? 'LEGEND • S' : '');

      container.innerHTML = `
        <div class="pack-stage" id="pack-stage" style="--tear-c:${leakColor}">
          <div class="stage-wash" id="st-wash" style="background:${washBg}"></div>
          <div class="fx-rays${isSS ? ' rays-fast' : ''}" id="fx-rays" style="--ray-c:${rayColor}"></div>
          ${(isSS || isS) ? `<div class="fx-rays-2" id="fx-rays-2" style="--ray-c2:${rayColor2}"></div>` : ''}
          ${(isSS || isS) ? `<div class="fx-shockwave ${isSS ? 'tier-ss' : 'tier-s'}" id="fx-sw-1"></div>` : ''}
          ${isSS ? `<div class="fx-shockwave tier-ss delay-1" id="fx-sw-2"></div><div class="fx-shockwave tier-ss delay-2" id="fx-sw-3"></div>` : ''}
          ${tierBannerTxt ? `<div class="fx-tier-banner ${isSS ? 'tier-ss' : 'tier-s'}" id="fx-banner">${tierBannerTxt}</div>` : ''}
          <div class="fx-flash" id="fx-flash"></div>
          <canvas class="fx-canvas" id="fx-canvas"></canvas>
          <div class="stage-topbar">
            <button class="btn btn-sm" id="st-skip">ข้ามทั้งหมด</button>
            <span class="wallet-pill">ซองที่ ${idx + 1} / ${tearOrder.length}</span>
          </div>
          <div class="stage-center">
            <div class="tear-pack-wrap" id="tear-wrap" style="--tear-c:${leakColor}">
              <div class="tear-card-under" id="tear-card-under">
                <div class="reveal-glow-ring${isSS ? ' glow-ss' : ''}" id="glow-ring" style="background:${pull.isShiny ? 'linear-gradient(135deg,#b45309,#f59e0b,#fef08a,#d97706)' : isSS ? 'linear-gradient(135deg,#f43f5e,#a855f7,#38bdf8,#fde047)' : isS ? 'linear-gradient(135deg,#fef08a,#f59e0b,#ea580c)' : r.color}"></div>
                <div id="slab-mount" style="width:100%;height:100%"></div>
              </div>
              <div class="tear-pack-body" id="tear-body"><img src="${coverImg}" alt="" /></div>
              <div class="tear-pack-top" id="tear-top"><img src="${coverImg}" alt="" /></div>
              <div class="tear-light-leak" id="tear-leak"></div>
              <div class="tear-crack" id="tear-crack"></div>
              <div class="laser-beam" id="laser-beam"></div>
            </div>
          </div>
          <div class="reveal-sheet" id="rev-sheet">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
              <div>
                <div style="font-weight:900;font-size:17px">${card.name}</div>
                <div style="display:flex;align-items:center;gap:6px;margin-top:3px;font-size:12px">
                  <span class="grade-badge" style="background:${r.color};color:#fff;border:none">${r.grade}</span>
                  <span style="color:var(--muted);font-weight:700">${pull.isNew ? 'การ์ดใหม่' : 'ซ้ำ +1'}${pull.isShiny ? ' • SHINY' : ''}</span>
                </div>
              </div>
              <div style="text-align:right">
                <div style="font-size:11px;color:var(--muted)">มูลค่าขายคืน</div>
                <div style="font-weight:900;color:var(--gold)">${fmt(r.sellCoins)} เหรียญ</div>
              </div>
            </div>
            <div style="display:flex;gap:8px">
              <button class="btn btn-sm" id="rev-sell" style="flex:1">ขายคืน (+${fmt(r.sellCoins)})</button>
              <button class="btn btn-primary" id="rev-next" style="flex:1.4;height:40px">${isLast ? 'ดูสรุปทั้งหมด' : 'ซองถัดไป'}</button>
            </div>
          </div>
        </div>
      `;

      $('slab-mount').appendChild(createCardEl(pull.id, { badge: pull.isNew ? 'NEW!' : null, packBorder: res.pack.gradient, isShiny: !!pull.isShiny }));

      const wrap = $('tear-wrap');
      const bodyEl = $('tear-body');
      const topEl = $('tear-top');
      const cardUnder = $('tear-card-under');
      const beam = $('laser-beam');
      const crack = $('tear-crack');
      const leak = $('tear-leak');
      const wash = $('st-wash');
      const glow = $('glow-ring');

      let torn = false;
      let revealed = false;
      let dragging = false;
      let startX = 0;
      let startY = 0;
      let tearProg = 0;
      let pullDy = 0;
      let lastCrinkleStep = 0;

      function spawnTearSpark(prog, dir) {
        const w = wrap.offsetWidth || 300;
        const x = dir >= 0 ? prog * w : (1 - prog) * w;
        for (let i = 0; i < 2; i++) {
          const sp = document.createElement('div');
          sp.className = 'tear-spark';
          sp.style.setProperty('--tear-c', leakColor);
          sp.style.left = `${Math.max(8, Math.min(w - 8, x))}px`;
          sp.style.top = `${60 + (Math.random() - 0.5) * 10}px`;
          sp.style.setProperty('--sx', `${(Math.random() - 0.5) * 44}px`);
          sp.style.setProperty('--sy', `${-16 - Math.random() * 34}px`);
          wrap.appendChild(sp);
          setTimeout(() => sp.remove(), 440);
        }
      }

      function completeReveal() {
        if (revealed) return;
        revealed = true;
        dragging = false;
        bodyEl?.classList.remove('dragging');
        if (bodyEl) {
          bodyEl.style.transform = '';
          bodyEl.classList.add('sleeve-off');
        }
        if (leak) leak.style.opacity = '0';
        if (crack) crack.style.opacity = '0';
        cardUnder?.classList.add('revealed');
        wrap.style.cursor = 'default';

        playSfx('card_slide');
        $('fx-flash')?.classList.add(isSS ? 'boom-ss' : isS ? 'boom-s' : 'boom');
        $('fx-rays')?.classList.add('on');
        $('fx-rays-2')?.classList.add('on');
        $('fx-sw-1')?.classList.add('go');
        $('fx-sw-2')?.classList.add('go');
        $('fx-sw-3')?.classList.add('go');
        $('fx-banner')?.classList.add('on');
        if (wash) { wash.style.opacity = ''; wash.classList.add('on'); }
        if (glow) { glow.style.opacity = ''; glow.classList.add('on'); }
        if (isSS) $('pack-stage')?.classList.add('impact-shake-ss');
        else if (isHigh) $('pack-stage')?.classList.add('impact-shake');
        fireRevealBurst($('fx-canvas'), pull.isShiny && !isSS ? 'S' : r.grade, pull.isShiny ? '#facc15' : r.color);
        playSfx(isSS ? 'mythic' : isS ? 'legend' : isHigh ? 'high' : 'open');
        setTimeout(() => { $('rev-sheet')?.classList.add('show'); }, 220);
      }

      wrap.addEventListener('pointerdown', (e) => {
        if (revealed) return;
        dragging = true;
        startX = e.clientX;
        startY = e.clientY;
        tearProg = 0;
        pullDy = 0;
        lastCrinkleStep = 0;
        wrap.setPointerCapture(e.pointerId);
        if (!torn) {
          topEl?.classList.add('dragging');
          beam?.classList.add('dragging');
          leak?.classList.add('dragging');
          wrap.classList.add('dragging');
        } else {
          bodyEl?.classList.add('dragging');
        }
      });

      wrap.addEventListener('pointermove', (e) => {
        if (!dragging || revealed) return;
        if (!torn) {
          // Step 1: Tear open the top foil strip horizontally
          const rawDx = e.clientX - startX;
          const dir = rawDx >= 0 ? 1 : -1;
          const dx = Math.abs(rawDx);
          tearProg = Math.min(1, dx / 210);
          const origin = dir >= 0 ? 'left center' : 'right center';

          if (beam) {
            beam.style.transformOrigin = origin;
            beam.style.opacity = String(Math.min(0.95, tearProg * 1.3));
            beam.style.transform = `scaleX(${tearProg})`;
          }
          if (crack) {
            crack.style.transformOrigin = origin;
            crack.style.opacity = String(Math.min(1, tearProg * 1.4));
            crack.style.transform = `scaleX(${tearProg})`;
          }
          if (leak) {
            leak.style.transformOrigin = origin;
            leak.style.opacity = String(Math.min(1, tearProg * 1.15));
            leak.style.transform = `scaleX(${Math.max(0.15, tearProg)}) scaleY(${0.35 + tearProg * 0.95})`;
          }
          if (wash) {
            wash.style.opacity = String(tearProg * 0.55);
          }
          if (topEl) {
            topEl.style.transformOrigin = dir >= 0 ? 'right bottom' : 'left bottom';
            topEl.style.transform = `translate(${dir * tearProg * 16}px, ${-tearProg * 26}px) rotate(${dir * tearProg * 11}deg) skewX(${-dir * tearProg * 6}deg)`;
          }
          const jitter = Math.sin(tearProg * 36) * 1.8;
          wrap.style.transform = `translateX(${jitter}px) rotate(${dir * tearProg * 1.2}deg)`;

          const step = Math.floor(tearProg * 10);
          if (step > lastCrinkleStep) {
            lastCrinkleStep = step;
            playSfx('foil_crinkle');
            spawnTearSpark(tearProg, dir);
          }

          if (tearProg >= 0.86) {
            torn = true;
            dragging = false;
            topEl?.classList.remove('dragging');
            beam?.classList.remove('dragging');
            leak?.classList.remove('dragging');
            wrap.classList.remove('dragging');
            wrap.style.transform = '';
            if (beam) {
              beam.style.transform = 'scaleX(1)';
              beam.style.opacity = '1';
              setTimeout(() => { if (beam) beam.style.opacity = '0'; }, 240);
            }
            if (leak) {
              leak.style.transform = 'scaleX(1.05) scaleY(1.25)';
              leak.style.opacity = '0.9';
            }
            if (wash) wash.style.opacity = '0.55';
            if (crack) {
              crack.style.transform = 'scaleX(1)';
              crack.style.opacity = '0.85';
            }
            if (topEl) {
              topEl.style.transform = '';
              topEl.classList.add('ripped');
            }
            // Show the actual card peeking out from inside the torn pack!
            cardUnder?.classList.add('visible');
            playSfx('tear');
            spawnTearSpark(0.92, dir);
          }
        } else {
          // Step 2: Slide ONLY the torn foil sleeve downward to gradually unveil the actual card underneath!
          pullDy = Math.max(0, e.clientY - startY);
          const maxDrag = (wrap.offsetHeight || 440) * 0.92;
          const prog = Math.min(1, pullDy / maxDrag);
          if (bodyEl) {
            bodyEl.style.transform = `translateY(${pullDy}px)`;
          }
          if (crack) {
            crack.style.transform = `translateY(${pullDy}px) scaleX(1)`;
            crack.style.opacity = String(Math.max(0, 0.85 - prog * 1.2));
          }
          if (leak) {
            leak.style.transform = `translateY(${pullDy}px) scaleX(1.05) scaleY(1.1)`;
            leak.style.opacity = String(Math.max(0, 0.9 - prog * 1.1));
          }
          if (cardUnder) {
            cardUnder.style.transform = `scale(${0.97 + prog * 0.03})`;
          }
          if (glow) glow.style.opacity = String(prog * 0.85);
          if (wash) wash.style.opacity = String(0.55 + prog * 0.45);

          if (pullDy >= maxDrag * 0.72) {
            completeReveal();
          }
        }
      });

      function endPackDrag() {
        if (!dragging || revealed) return;
        dragging = false;
        if (!torn) {
          topEl?.classList.remove('dragging');
          beam?.classList.remove('dragging');
          leak?.classList.remove('dragging');
          wrap.classList.remove('dragging');
          wrap.style.transform = '';
          if (beam) { beam.style.transform = 'scaleX(0)'; beam.style.opacity = '0'; }
          if (crack) { crack.style.transform = 'scaleX(0)'; crack.style.opacity = '0'; }
          if (leak) { leak.style.transform = 'scaleX(0.1) scaleY(0.35)'; leak.style.opacity = '0'; }
          if (wash) wash.style.opacity = '0';
          if (topEl) { topEl.style.transform = ''; }
        } else {
          bodyEl?.classList.remove('dragging');
          if (pullDy >= 165) {
            completeReveal();
          } else {
            // Smoothly slide sleeve back up so player can peek again
            if (bodyEl) bodyEl.style.transform = 'translateY(0px)';
            if (crack) { crack.style.transform = 'scaleX(1)'; crack.style.opacity = '0.85'; }
            if (leak) { leak.style.transform = 'scaleX(1.05) scaleY(1.25)'; leak.style.opacity = '0.9'; }
            if (cardUnder) cardUnder.style.transform = 'scale(0.97)';
            if (glow) glow.style.opacity = '0';
            if (wash) wash.style.opacity = '0.55';
          }
        }
      }

      wrap.addEventListener('pointerup', endPackDrag);
      wrap.addEventListener('pointercancel', endPackDrag);
      $('st-skip').addEventListener('click', showSummaryGrid);
      $('rev-next').addEventListener('click', () => showTearStage(idx + 1));
      $('rev-sell').addEventListener('click', async () => {
        const sres = await E.sellCard(pull.id, 'coins', false);
        playSfx(sres.ok ? 'sell' : 'locked');
        toast(sres.ok ? `ขายใบซ้ำสำเร็จ +${fmt(sres.gain)} เหรียญ` : sres.message);
        updateHUD();
      });
    }

    function showSummaryGrid() {
      const bestColor = RARITIES[pulls[0].rarity].color;
      container.className = 'reveal-container';
      container.innerHTML = `
        <div style="text-align:center">
          <div style="font-size:22px;font-weight:900;color:${bestColor}">
            ${res.pack.name}${res.qty > 1 ? ` ×${res.qty}` : ''} — สรุปผลสุ่ม ${pulls.length} ใบ
          </div>
          <div style="font-size:13px;color:var(--muted);margin-top:4px">คลิกที่การ์ดเพื่อหมุนดู 3D เต็มใบ</div>
        </div>
        <div class="reveal-grid" id="reveal-grid"></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center">
          <button class="btn btn-primary" id="btn-reopen">เปิดซองนี้อีกครั้ง (${fmt(res.pack.price * res.qty)} เหรียญ)</button>
          <button class="btn" id="btn-close-reveal">ปิดหน้าต่าง</button>
        </div>
      `;
      const rgrid = $('reveal-grid');
      pulls.forEach((pull, idx) => {
        const slot = document.createElement('div');
        slot.className = 'reveal-slot';
        slot.style.animationDelay = `${Math.min(idx, 12) * 0.05}s`;
        slot.appendChild(createCardEl(pull.id, {
          badge: pull.isNew ? 'NEW!' : 'ซ้ำ +1',
          onClick: () => openInspectModal(pull.id),
        }));
        rgrid.appendChild(slot);
      });
      $('btn-reopen').addEventListener('click', () => triggerPackOpen(packId, qty));
      $('btn-close-reveal').addEventListener('click', () => {
        overlay.classList.add('hidden');
        // Dev/Preview hook to test S & SS reveal VFX directly without spending coins
  window.previewRevealVfx = (cardId) => {
    const card = BY_ID[cardId] || CARDS[0];
    const r = RARITIES[card.rarity];
    const pack = PACKS[0];
    const overlay = $('reveal-overlay');
    const container = $('reveal-container');
    overlay.classList.remove('hidden');
    container.className = '';
    const isSS = r.rank >= 6; // Secret, SS and SSS
    const isS = r.grade === 'S';
    const washBg = isSS
      ? 'radial-gradient(circle at 50% 45%, rgba(232,121,249,0.68), rgba(168,85,247,0.42) 38%, rgba(56,189,248,0.24) 64%, transparent 86%)'
      : 'radial-gradient(circle at 50% 45%, rgba(254,240,138,0.62), rgba(245,158,11,0.36) 46%, transparent 82%)';
    const rayColor = isSS ? 'rgba(232,121,249,0.52)' : 'rgba(250,204,21,0.56)';
    const rayColor2 = isSS ? 'rgba(56,189,248,0.44)' : 'rgba(254,240,138,0.38)';
    container.innerHTML = `
      <div class="pack-stage ${isSS ? 'impact-shake-ss' : 'impact-shake'}" id="pack-stage">
        <div class="stage-wash on" style="background:${washBg}"></div>
        <div class="fx-rays on${isSS ? ' rays-fast' : ''}" style="--ray-c:${rayColor}"></div>
        <div class="fx-rays-2 on" style="--ray-c2:${rayColor2}"></div>
        <div class="fx-shockwave ${isSS ? 'tier-ss' : 'tier-s'} go"></div>
        ${isSS ? '<div class="fx-shockwave tier-ss delay-1 go"></div><div class="fx-shockwave tier-ss delay-2 go"></div>' : ''}
        <div class="fx-tier-banner ${isSS ? 'tier-ss' : 'tier-s'} on">${isSS ? (r.grade === 'SECRET' ? 'SECRET' : r.grade === 'SSS' ? 'ULTIMATE • SSS' : 'MYTHIC • SS') : 'LEGEND • S'}</div>
        <div class="fx-flash ${isSS ? 'boom-ss' : 'boom-s'}"></div>
        <canvas class="fx-canvas" id="fx-canvas"></canvas>
        <div class="stage-topbar">
          <button class="btn btn-sm" id="st-skip">ปิด</button>
          <span class="wallet-pill">VFX PREVIEW • ${r.grade}</span>
        </div>
        <div class="stage-center">
          <div class="slab-reveal-box">
            <div class="reveal-glow-ring${isSS ? ' glow-ss' : ''} on" style="background:${isSS ? 'linear-gradient(135deg,#f43f5e,#a855f7,#38bdf8,#fde047)' : 'linear-gradient(135deg,#fef08a,#f59e0b,#ea580c)'}"></div>
            <div id="slab-mount"></div>
          </div>
        </div>
        <div class="reveal-sheet show">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
            <div>
              <div style="font-weight:900;font-size:17px">${card.name}</div>
              <div style="display:flex;align-items:center;gap:6px;margin-top:3px;font-size:12px">
                <span class="grade-badge" style="background:${r.color};color:#fff;border:none">${r.grade}</span>
                <span style="color:var(--muted);font-weight:700">${r.label} • การ์ดใหม่</span>
              </div>
            </div>
            <div style="text-align:right">
              <div style="font-size:11px;color:var(--muted)">มูลค่าขายคืน</div>
              <div style="font-weight:900;color:var(--gold)">${fmt(r.sellCoins)} เหรียญ</div>
            </div>
          </div>
        </div>
      </div>
    `;
    $('slab-mount').appendChild(createCardEl(card.id, { badge: 'NEW!', packBorder: pack.gradient, entry: { copies: 1, shiny: false } }));
    $('st-skip')?.addEventListener('click', () => overlay.classList.add('hidden'));
    $('pack-stage')?.addEventListener('click', () => playSfx(isSS ? 'mythic' : 'legend'));
    playSfx(isSS ? 'mythic' : 'legend');
    fireRevealBurst($('fx-canvas'), r.grade, r.color);
  };

  render();
      });
    }

    showTearStage(0);
  }

  // ---------- 2. STAGE TAB (Nightmare Card Battles) ----------
  function createNightmareCardEl(nmId, opts = {}) {
    const nm = NIGHTMARE_CARDS[nmId];
    const r = RARITIES[nm.rarity];
    const div = document.createElement('div');
    div.className = `tcg-card grade-${r.grade} nm-card-frame`;
    div.style.setProperty('--rc', r.color);
    const art = nm.img || VFX.nightmareArt(nm);
    div.innerHTML = `
      <div class="slab-inner">
        <div class="tcg-art">
          <img class="tcg-art-img" src="${art}" alt="${nm.name}" />
          <div class="tcg-vignette"></div>
          <span class="tcg-corner-grade tier-${r.grade}">${r.grade}</span>
          <div class="tcg-badges">
            <span class="tcg-badge" style="color:#fda4af;border-color:rgba(244,63,94,0.45)">${nm.witch ? 'WITCH' : 'NIGHTMARE'}</span>
          </div>
          <div class="tcg-bottom">
            <div class="tcg-name">${nm.name}</div>
            <div class="tcg-meta">
              <span>${nm.title}</span>
              <span>ATK ${fmt(opts.atk ?? nm.atk)}</span>
            </div>
          </div>
        </div>
      </div>
    `;
    if (opts.onClick) div.addEventListener('click', opts.onClick);
    return div;
  }

  function isSunnyCard(id) { return typeof id === 'string' && id.startsWith('sunny_'); }
  function isNephisCard(id) { return typeof id === 'string' && (id.startsWith('nephis_') || id === 'phantom_escape'); }
  function hasSunphisDuo(ids) { return ids.some(isSunnyCard) && ids.some(isNephisCard); }
  // The SSS card shows both girls, so it can stand for either one, but it still needs a partner beside it
  const PAIR_CARD = 'madoka_homura_bond';
  function isMadokaCard(id) { return typeof id === 'string' && id.startsWith('madoka_'); }
  function isHomuraCard(id) { return id === PAIR_CARD || (typeof id === 'string' && id.startsWith('homura_')); }
  const DUO_MEMBERS = {
    sunphis_bond: { ready: hasSunphisDuo, has: id => isSunnyCard(id) || isNephisCard(id) },
    eternal_love: { ready: ids => ids.some(a => isMadokaCard(a) && ids.some(b => b !== a && isHomuraCard(b))), has: id => isMadokaCard(id) || isHomuraCard(id) },
  };
  const duoReady = (duo, ids) => DUO_MEMBERS[duo.id].ready(ids);
  const duoBanner = (duo, tag, text, cls = '', style = '', extra = '') => `
            <div class="duo-banner ${duo.id}${cls}"${style ? ` style="${style}"` : ''}>
              <img class="duo-thumb" src="${duo.thumb || duo.img}" alt="${duo.name}" />
              <div class="duo-info">
                <div class="duo-tag">${tag}</div>
                <div class="duo-title">${duo.name}</div>
                <div class="duo-desc">${text}</div>
              </div>${extra}
            </div>`;
  const rewindLine = b => (b.t ? b.t.rewind : b.rewind);
  // During a battle: every active duo, and the button that turns back time
  const battleDuosHtml = b => (b.duos || []).map(duo => {
    const style = 'margin-top:0;margin-bottom:14px';
    if (!duo.rewind) return duoBanner(duo, 'DUO PASSIVE ACTIVE', duo.desc, '', style);
    const line = rewindLine(b), can = !b.ended && !b.busy && T.rewindGain(line, b.allies).length > 0;
    return duoBanner(duo, line.left ? 'DUO PASSIVE • ย้อนเวลาได้ 1 ครั้ง' : 'DUO PASSIVE • ใช้แล้ว', duo.desc, line.left ? '' : ' spent', style,
      `<button type="button" class="btn btn-sm duo-rewind" id="bt-rewind" ${can ? '' : 'disabled'}>${line.left ? 'ย้อนเวลา' : 'ใช้แล้ว'}</button>`);
  }).join('');

  const PACK_NAMES = { shadow: 'Shadow Slave', madoka: 'Madoka Magica' };
  function renderStage() {
    if (activeBattle) {
      renderNightmareBattle();
      return;
    }
    const st = E.getState();
    const cleared = st.clearedStages || {};
    const chapter = CHAPTERS.find(c => c.id === activeChapterId) || CHAPTERS[0];
    const pack = chapterPack(chapter), team = E.autoFillDeck(pack); // a stage takes only the cards of its own pack
    const chStages = chapter.stages || [];
    const clearedCount = chStages.filter(s => cleared[s.id]).length;
    const ownedIds = Object.keys(st.owned).filter(id => BY_ID[id] && E.packOf(id) === pack)
      .sort((a, b) => E.calcStats(b).power - E.calcStats(a).power);

    const stage = $('stage');
    stage.innerHTML = `
      <div class="section-head">
        <div>
          <div class="section-title">STAGE • ${chapter.code}: ${chapter.name}</div>
          <div class="section-desc">${chapter.sub}</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <button class="btn btn-sm ${bgmEnabled ? 'btn-primary' : ''}" id="btn-stage-bgm">เพลงพื้นหลัง: ${bgmEnabled ? 'เปิด' : 'ปิด'}</button>
          <span class="wallet-pill">ผ่านแล้ว ${clearedCount} / ${chStages.length} ด่าน</span>
        </div>
      </div>

      <div class="world-tabs" id="world-tabs" role="tablist" aria-label="เลือกโลก"></div>
      <div class="chapter-tabs" id="chapter-tabs"></div>

      <section class="squad-bar">
        <div class="bento-head" style="margin-bottom:0;flex-wrap:wrap;gap:10px">
          <div>
            <div class="bento-title">ทีม ${PACK_NAMES[pack]} (${team.length} / 4 ใบ)</div>
            <div class="bento-sub">${ownedIds.length > 0 ? `ด่านนี้ใช้ได้เฉพาะการ์ด ${PACK_NAMES[pack]} • คลิกการ์ดด้านล่างเพื่อใส่/ถอด • ชนะ +25% ${pack === 'madoka' ? 'เสียสติ / แพ้ +10%' : 'ล้า / แพ้ +10%'} • ฟื้นเอง 1% ทุก 15 วินาที` : `ด่านนี้ใช้ได้เฉพาะการ์ด ${PACK_NAMES[pack]} — ไปเปิดซอง ${PACK_NAMES[pack]} ก่อนเลย`}</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            ${(() => {
              const tiredCount = ownedIds.filter(id => !E.isPassiveCard(id) && E.getFatigue(id) > 0).length;
              if (tiredCount === 0) return '';
              const restCost = Math.min(150, tiredCount * E.REST_CARD_COST);
              return `<button class="btn btn-sm btn-gold" id="btn-rest-all">พักฟื้นการ์ด (${tiredCount} ใบ • ${fmt(restCost)} เหรียญ)</button>`;
            })()}
            <span class="wallet-pill">พลังทีม ${fmt(E.teamPower(team))}</span>
          </div>
        </div>
        <div class="squad-slots" id="squad-slots"></div>
        ${(() => {
          return DUO_SYNERGIES.filter(duo => duo.pack === pack).map(duo => {
            const active = duoReady(duo, team);
            return duoBanner(duo, `DUO PASSIVE • ${active ? 'เปิดใช้งานแล้ว' : 'ยังไม่เปิดใช้งาน'}`, active ? duo.desc : `${duo.req} — ${duo.desc}`, active ? '' : ' inactive');
          }).join('');
        })()}
        ${ownedIds.length > 0
          ? '<div class="squad-picker-row" id="squad-picker"></div>'
          : '<div style="margin-top:14px"><button class="btn btn-primary" id="btn-go-packs">ไปเปิดซองการ์ด</button></div>'}
      </section>

      <div class="stage-grid" id="stage-grid"></div>
    `;

    const chTabs = $('chapter-tabs');
    [['shadow', 'SHADOW SLAVE'], ['madoka', 'MADOKA MAGICA']].forEach(([world, name]) => {
      const list = CHAPTERS.filter(c => chapterPack(c) === world), all = list.flatMap(c => c.stages), on = world === pack;
      const btn = document.createElement('button');
      btn.className = `world-tab ${world}${on ? ' active' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(on));
      btn.innerHTML = `<b>${name}</b><span>ผ่านแล้ว ${all.filter(s => cleared[s.id]).length} / ${all.length} ด่าน</span>`;
      btn.addEventListener('click', () => { if (on) return; activeChapterId = list[0].id; syncBgm(); renderStage(); });
      $('world-tabs').appendChild(btn);
    });
    CHAPTERS.filter(ch => chapterPack(ch) === chapterPack(chapter)).forEach(ch => {
      const btn = document.createElement('button');
      btn.className = `chapter-tab${ch.id === chapter.id ? ' active' : ''}`;
      btn.disabled = !ch.unlocked;
      const done = (ch.stages || []).filter(s => cleared[s.id]).length;
      btn.innerHTML = `
        <div class="chapter-tab-code">${ch.code}${ch.unlocked ? ` • ${done}/${ch.stages.length}` : ' • เร็วๆ นี้'}</div>
        <div class="chapter-tab-name">${ch.name}</div>
      `;
      if (ch.unlocked) {
        btn.addEventListener('click', () => { activeChapterId = ch.id; renderStage(); });
      }
      chTabs.appendChild(btn);
    });

    const slots = $('squad-slots');
    for (let i = 0; i < 4; i++) {
      const cid = team[i];
      if (cid && BY_ID[cid]) {
        const isP = E.isPassiveCard(cid);
        const slotBadge = isP ? 'PASSIVE 1x' : `PWR ${fmt(E.calcStats(cid).power)}`;
        const el = createCardEl(cid, {
          badge: slotBadge,
          onClick: async () => {
            const res = await E.toggleDeck(cid);
            if (!res.ok) toast(res.message);
            renderStage();
          },
        });
        slots.appendChild(el);
      } else {
        const empty = document.createElement('div');
        empty.className = 'squad-slot-empty';
        empty.textContent = `ช่องที่ ${i + 1}\nว่าง`;
        slots.appendChild(empty);
      }
    }

    $('btn-rest-all')?.addEventListener('click', async () => {
      const res = await E.restAllCards();
      playSfx(res.ok ? 'heal' : 'locked');
      toast(res.ok ? `พักฟื้นการ์ด ${res.count} ใบเรียบร้อย (-${fmt(res.cost)} เหรียญ)` : res.message);
      updateHUD();
      renderStage();
    });

    if (ownedIds.length > 0) {
      const picker = $('squad-picker');
      ownedIds.forEach(cid => {
        const inDeck = team.includes(cid);
        const item = document.createElement('div');
        item.className = `squad-pick-item${inDeck ? ' in-deck' : ''}`;
        item.appendChild(createCardEl(cid, {
          badge: inDeck ? 'IN TEAM' : null,
          onClick: async () => {
            const res = await E.toggleDeck(cid);
            if (!res.ok) toast(res.message);
            renderStage();
          },
        }));
        picker.appendChild(item);
      });
    } else {
      $('btn-go-packs')?.addEventListener('click', () => {
        activePackIdx = Math.max(0, PACKS.findIndex(p => p.only === pack));
        switchTab('packs');
      });
    }

    const grid = $('stage-grid');
    chStages.forEach((s, idx) => {
      const prevStage = idx > 0 ? chStages[idx - 1] : null;
      const unlocked = idx === 0 || (prevStage && !!cleared[prevStage.id]);
      const isCleared = !!cleared[s.id];
      const card = document.createElement('div');
      card.className = `stage-card${unlocked ? '' : ' stage-locked'}`;
      const enemyHtml = s.enemies.map(nmId => {
        const nm = NIGHTMARE_CARDS[nmId];
        return `
          <div class="nm-mini-card" title="${nm.passive ? `${nm.passive.name}: ${nm.passive.desc}` : ''}">
            <img src="${nm.img || VFX.nightmareArt(nm)}" alt="${nm.name}" />
            <div class="nm-mini-info">
              <div class="nm-mini-name">${nm.name}</div>
              <div class="nm-mini-sub">ความเก่งปรับตามทีมคุณ</div>
              ${nm.passive ? `<div class="nm-mini-sub" style="color:#fda4af">${nm.passive.name}</div>` : ''}
            </div>
          </div>
        `;
      }).join('');

      card.innerHTML = `
        <div class="stage-card-head">
          <div>
            <div class="stage-code">${s.code} • ${s.arc || ''}</div>
            <div class="stage-name">${s.name}</div>
          </div>
          <span class="stage-rank-pill${isCleared ? ' cleared' : ''}">${isCleared ? 'ผ่านแล้ว' : s.rank}</span>
        </div>
        <div class="stage-desc">${s.desc}</div>
        <div class="stage-enemy-strip">${enemyHtml}</div>
        <div class="stage-foot">
          <div class="stage-reward">${isCleared ? `ด่านซ้ำ: ลุ้น ${fmt(s.reward)} เหรียญ (โอกาส 10%)` : `รางวัล ${fmt(s.reward)} เหรียญ (ครั้งแรก +${fmt(s.firstBonus)})`}</div>
          <button class="btn btn-sm ${unlocked ? 'btn-primary' : ''}" data-start-stage="${s.id}" ${unlocked ? '' : 'disabled'}>
            ${unlocked ? 'เข้าต่อสู้' : 'ล็อก'}
          </button>
        </div>
      `;
      grid.appendChild(card);
    });

    $('btn-stage-bgm')?.addEventListener('click', () => {
      toggleBgm();
      renderStage();
    });

    grid.querySelectorAll('[data-start-stage]').forEach(btn => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.startStage;
        startNightmareBattle(sid);
      });
    });
  }

  // power scales the enemies: 1 is the strength written in data.js
  function createBattle(setup, power) {
    const { stage, allies, passiveCards } = setup;
    if (!stage.mode) { // an ordinary fight is played by the rules of the WHITE ROOM table
      const t = T.create(allies, stage.enemies.map(id => NIGHTMARE_CARDS[id]), power, setup.rewind);
      return {
        run: null, stage, mode: 'tactic', power, t, allies: t.sides[0].team, enemies: t.sides[1].team, passiveCards: passiveCards.map(p => ({ ...p })), fighterIds: setup.fighterIds,
        view: null, swapping: false, duos: setup.duos, busy: false, ended: false, won: false, rewardInfo: null, log: stage.spellIntro || `เข้าสู่ ${stage.code}: ${stage.name}`,
      };
    }
    const enemies = stage.enemies.map((nmId, idx) => {
      const nm = NIGHTMARE_CARDS[nmId];
      const hp = Math.max(1, Math.round(nm.hp * power));
      return {
        uid: 'enemy_' + idx,
        side: 'enemy',
        id: nmId,
        name: nm.name,
        maxHp: hp,
        hp,
        atk: Math.max(1, Math.round(nm.atk * power)),
        spd: nm.spd,
        energy: 25,
        poison: 0,
        suspicion: stage.mode === 'poison' ? 45 : 0,
        skill: nm.skill,
        passive: nm.passive || null,
      };
    });
    return {
      run: null,
      stage,
      mode: stage.mode || 'combat',
      power,
      slowed: gain => Math.max(1, Math.round(gain / Math.max(1, power))), // climbing and poisoning take longer when enemies are stronger
      allies: allies.map(u => ({ ...u })),
      enemies,
      passiveCards: passiveCards.map(p => ({ ...p })),
      fighterIds: setup.fighterIds,
      targetIdx: 0,
      turnOrder: [],
      turnPtr: 0,
      climbProgress: 0,
      blizzardNext: false,
      bellProgress: 0,
      bellRings: 0,
      mkArrived: false,
      duos: setup.duos,
      rewind: setup.rewind ? T.timeline(setup.rewind) : null,
      busy: false,
      ended: false,
      won: false,
      rewardInfo: null,
      log: stage.spellIntro || `เข้าสู่ ${stage.code}: ${stage.name}`,
    };
  }

  // ---------- Difficulty: every stage is cleared about 5% of the time, whatever the team ----------
  // Before a battle, the team plays the stage many times in memory with several ways of playing, and the
  // enemies get the strength at which the best of those ways wins STAGE_WIN_RATE of the time.
  const STAGE_WIN_RATE = 0.05;
  const powerCache = new Map();

  // Ways of playing. dodgeAt: dodge once an enemy has this much energy. low: dodge below this share of HP.
  const FIGHT_STYLES = [[Infinity, 0], [100, 0], [100, 0.5], [60, 0], [0, 0]];
  const POISON_STYLES = [[Infinity, false], [100, true], [70, true], [40, true], [1, true]]; // [calm them down from this suspicion, dodge when caught]

  function chooseAction(b, actor, style) {
    const foes = b.enemies.filter(e => e.hp > 0);
    if (b.mode === 'poison') {
      b.targetIdx = b.enemies.indexOf(foes.reduce((x, y) => (y.poison > x.poison ? y : x)));
      if (actor.energy >= 100) return 'skill';
      const suspicion = Math.max(...foes.map(e => e.suspicion));
      if (style[1] && suspicion >= 100 && actor.hp < actor.maxHp) return 'evade';
      return suspicion >= style[0] ? 'distract' : 'poison';
    }
    b.targetIdx = b.enemies.indexOf(foes.reduce((x, y) => (y.hp < x.hp ? y : x)));
    if (actor.energy >= 100 && b.mode !== 'bell_boss') return 'skill';
    const danger = foes.some(e => e.energy >= style[0]) || actor.hp < actor.maxHp * style[1];
    const main = b.mode === 'climb' ? 'climb' : b.mode === 'bell_boss' ? 'bell' : 'attack';
    const almostDone = b.climbProgress >= 90 || b.bellProgress >= 88;
    return danger && !almostDone ? 'evade' : main;
  }

  function testBattle(setup, power, style) {
    if (!setup.stage.mode) return T.simulate(setup.allies, setup.stage.enemies.map(id => NIGHTMARE_CARDS[id]), power, style, setup.rewind);
    const b = activeBattle = createBattle(setup, power);
    rebuildTurnOrder();
    for (let turn = 0; turn < 600; turn++) {
      const actor = getCurrentActor();
      resolveTurn(b, actor, actor.side === 'ally' ? chooseAction(b, actor, style) : actor.energy >= 100 ? 'skill' : 'attack');
      if (!b.enemies.some(u => u.hp > 0)) return true;
      if (!b.allies.some(u => u.hp > 0)) return false;
    }
    return false;
  }

  async function balanceEnemies(setup) {
    const key = JSON.stringify([setup.stage.id, setup.allies.map(u => [u.id, u.maxHp, u.atk, u.spd])]);
    if (powerCache.has(key)) return powerCache.get(key);

    // Work in short slices so the page stays responsive
    let until = 0;
    const pause = async () => {
      await new Promise(resolve => setTimeout(resolve));
      until = performance.now() + 30;
    };
    await pause();
    const winRate = async (power, style, battles) => {
      let wins = 0;
      for (let done = 0; done < battles;) {
        const shown = activeBattle;
        simulating = true;
        try {
          do { if (testBattle(setup, power, style)) wins++; done++; } while (done < battles && performance.now() < until);
        } finally {
          simulating = false;
          activeBattle = shown;
        }
        if (performance.now() >= until) await pause();
      }
      return wins / battles;
    };
    // Strength is searched in doublings: 2^-6 to 2^6 times the written strength
    const search = async (style, low, high, steps, battles) => {
      for (let i = 0; i < steps; i++) {
        const mid = (low + high) / 2;
        if (await winRate(2 ** mid, style, battles) > STAGE_WIN_RATE) low = mid; else high = mid;
      }
      return (low + high) / 2;
    };

    const styles = !setup.stage.mode ? T.STYLES : setup.stage.mode === 'poison' ? POISON_STYLES : FIGHT_STYLES;
    let best = { at: -Infinity, style: null };
    for (const style of styles) {
      const at = await search(style, -6, 6, 7, 120);
      if (at > best.at) best = { at, style };
    }
    let at = await search(best.style, best.at - 0.4, best.at + 0.4, 6, 700);
    // The first pass is quick and can miss, so look for a way of playing that still wins too often
    for (let round = 0; round < 4; round++) {
      let top = { rate: 0, style: null };
      for (const style of styles) {
        const rate = await winRate(2 ** at, style, 300);
        if (rate > top.rate) top = { rate, style };
      }
      if (top.rate <= STAGE_WIN_RATE * 1.4) break;
      at = await search(top.style, at, at + (top.rate > 0.3 ? 1.5 : 0.5), 6, 700);
    }
    const power = 2 ** at;
    powerCache.set(key, power);
    return power;
  }

  let battleStarting = false;
  async function startNightmareBattle(stageId) {
    if (battleStarting) return;
    const st = E.getState();
    const stageData = STAGES.find(s => s.id === stageId);
    if (!stageData) return;
    const pack = chapterPack(CHAPTERS.find(c => c.stages.includes(stageData)));

    let battleDeck = [...E.autoFillDeck(pack)];
    if (stageData.onlySunny) {
      const isSunnyFighter = (id) => id.startsWith('sunny_') && !E.isPassiveCard(id);
      const isSunnyPassive = (id) => E.isPassiveCard(id) && (id === 'sunny_escape' || id === 'shadow_bond');
      const sunnyFightersInDeck = battleDeck.filter(isSunnyFighter);
      const sunnyPassivesInDeck = battleDeck.filter(isSunnyPassive);
      if (sunnyFightersInDeck.length > 0) {
        if (sunnyFightersInDeck.length + sunnyPassivesInDeck.length < battleDeck.length) {
          toast(`${stageData.code}: ลงสนามด้วยการ์ด Sunny เท่านั้น`);
        }
        battleDeck = [...sunnyFightersInDeck, ...sunnyPassivesInDeck];
      } else {
        const ownedSunnies = Object.keys(st.owned)
          .filter(id => BY_ID[id] && isSunnyFighter(id) && !E.getFatigueInfo(id).exhausted)
          .sort((a, b) => E.calcStats(b).power - E.calcStats(a).power);
        if (ownedSunnies.length === 0) {
          const anySunny = Object.keys(st.owned).some(id => BY_ID[id] && isSunnyFighter(id));
          playSfx('locked');
          toast(anySunny
            ? `${stageData.code}: การ์ด Sunny ของคุณหมดแรง (ความเหนื่อยล้า 100%)! กดพักฟื้นก่อนเข้าสู้ครับ`
            : `${stageData.code} ใช้ได้เฉพาะการ์ด Sunny เท่านั้น — ไปเปิดซองสุ่มหา Sunny ก่อนนะครับ`);
          return;
        }
        battleDeck = [...ownedSunnies, ...sunnyPassivesInDeck].slice(0, 4);
        toast(`${stageData.code}: ส่งการ์ด Sunny ลงสนามอัตโนมัติ`);
      }
    } else if (battleDeck.length === 0) {
      toast(`ด่านนี้ใช้ได้เฉพาะการ์ด ${PACK_NAMES[pack]} — ไปเปิดซอง ${PACK_NAMES[pack]} ก่อนนะครับ`);
      return;
    }

    const passiveIds = battleDeck.filter(id => E.isPassiveCard(id));
    const allFighterIds = battleDeck.filter(id => !E.isPassiveCard(id));
    if (allFighterIds.length === 0) {
      playSfx('locked');
      toast('ต้องมีตัวละครสายต่อสู้อย่างน้อย 1 ใบในทีม (การ์ดพาสซีพไม่มีค่าพลัง)');
      return;
    }

    const readyFighterIds = allFighterIds.filter(id => !E.getFatigueInfo(id).exhausted);
    if (readyFighterIds.length === 0) {
      playSfx('locked');
      toast('การ์ดสายต่อสู้ในทีมหมดแรงหรือสติแตกหมดแล้ว! กดพักฟื้นหรือรอให้ฟื้นเองก่อนครับ');
      return;
    }
    if (readyFighterIds.length < allFighterIds.length) {
      toast('ข้ามการ์ดที่หมดแรง (100%) อัตโนมัติ');
    }

    const duos = DUO_SYNERGIES.filter(duo => duoReady(duo, readyFighterIds));
    const duoObj = duos.find(duo => duo.atkBonus), rewinder = duos.find(duo => duo.rewind);

    const allies = readyFighterIds.map((cid, idx) => {
      const card = BY_ID[cid];
      const stats = E.calcStats(cid);
      const fatInfo = E.getFatigueInfo(cid);
      const basePassive = card.passive ? { ...card.passive } : {};
      let atk = Math.max(10, Math.round(stats.atk * fatInfo.mult));
      const spd = Math.max(10, Math.round(stats.spd * fatInfo.mult));
      if (duoObj && DUO_MEMBERS[duoObj.id].has(cid)) {
        atk = Math.round(atk * (1 + duoObj.atkBonus));
        basePassive.crit = (basePassive.crit || 0) + duoObj.critBonus;
        basePassive.guard = (basePassive.guard || 0) + duoObj.guardBonus;
      }
      return {
        uid: 'ally_' + idx,
        side: 'ally',
        id: cid,
        name: card.name,
        maxHp: stats.hp,
        hp: stats.hp,
        atk,
        spd,
        fatigue: fatInfo.fatigue,
        fatigueLabel: fatInfo.label,
        energy: 40,
        evading: false,
        foresight: !!basePassive.foresightStart,
        hasActed: false,
        skill: card.skill,
        passive: basePassive,
      };
    });

    const passiveCards = passiveIds.map(id => ({
      id,
      used: false,
      card: BY_ID[id],
    }));

    // Apply Cassie Team Buff Aura passives at battle start
    const teamAuraTotal = allies.reduce((sum, u) => sum + ((u.passive && u.passive.teamAtkAura) || 0), 0);
    if (teamAuraTotal > 0) {
      allies.forEach(u => { u.atk = Math.round(u.atk * (1 + teamAuraTotal)); });
    }

    battleStarting = true;
    document.querySelectorAll('[data-start-stage]').forEach(btn => {
      btn.disabled = true;
      if (btn.dataset.startStage === stageId) btn.textContent = 'กำลังเตรียมด่าน…';
    });
    const setup = {
      stage: stageData,
      allies,
      passiveCards,
      fighterIds: readyFighterIds,
      duos,
      rewind: rewinder ? { ids: readyFighterIds.filter(DUO_MEMBERS[rewinder.id].has), back: rewinder.rewind, least: rewinder.least } : null,
    };
    let power = 1, started;
    try {
      power = await balanceEnemies(setup);
      started = await E.startStage(stageId, readyFighterIds);
    } finally {
      battleStarting = false;
    }
    if (!started.ok) {
      playSfx('locked');
      toast(started.message);
      if (currentTab === 'stage') renderStage();
      return;
    }
    if (currentTab !== 'stage') return;

    activeBattle = createBattle(setup, power);
    activeBattle.run = started.run;
    if (activeBattle.mode === 'tactic') { renderNightmareBattle(); return; }
    rebuildTurnOrder();
    renderNightmareBattle();
    advanceIfEnemyOrAuto();
  }

  function rebuildTurnOrder() {
    if (!activeBattle) return;
    const all = [...activeBattle.allies, ...activeBattle.enemies]
      .filter(u => u.hp > 0)
      .sort((a, b) => b.spd - a.spd);
    activeBattle.turnOrder = all.map(u => u.uid);
    activeBattle.turnPtr = 0;
  }

  function getUnit(uid) {
    if (!activeBattle) return null;
    return activeBattle.allies.find(u => u.uid === uid) || activeBattle.enemies.find(u => u.uid === uid);
  }

  function getCurrentActor() {
    if (!activeBattle || activeBattle.ended) return null;
    while (activeBattle.turnPtr < activeBattle.turnOrder.length) {
      const u = getUnit(activeBattle.turnOrder[activeBattle.turnPtr]);
      if (u && u.hp > 0) return u;
      activeBattle.turnPtr++;
    }
    rebuildTurnOrder();
    return getUnit(activeBattle.turnOrder[0]);
  }

  function ensureValidTarget() {
    if (!activeBattle) return null;
    const cur = activeBattle.enemies[activeBattle.targetIdx];
    if (cur && cur.hp > 0) return cur;
    const nextIdx = activeBattle.enemies.findIndex(e => e.hp > 0);
    activeBattle.targetIdx = Math.max(0, nextIdx);
    return activeBattle.enemies[activeBattle.targetIdx] || null;
  }

  const unitEl = (uid) => (simulating ? null : document.querySelector(`[data-uid="${uid}"]`));

  function spawnFloatText(uid, text, cls = '') {
    const el = unitEl(uid);
    if (!el) return;
    const span = document.createElement('div');
    span.className = `float-dmg ${cls}`;
    span.textContent = text;
    el.appendChild(span);
    setTimeout(() => span.remove(), 800);
  }

  // ---------- Parts shared by both battle screens ----------
  const battleResultHtml = (b) => `
          <div class="nm-result-box">
            <div style="font-size:22px;font-weight:900;color:${b.won ? '#22c55e' : '#f43f5e'}">
              ${b.won ? `พิชิต ${b.stage.code} สำเร็จ` : `พ่ายแพ้ใน ${b.stage.code}`}
            </div>
            ${b.won && b.stage.spellClear ? `<div style="font-size:12px;color:var(--muted);max-width:560px;line-height:1.5">${b.stage.spellClear}</div>` : ''}
            ${b.won && b.rewardInfo && b.rewardInfo.droppedItem ? `<div style="font-size:13px;font-weight:900;color:#fde047">ได้รับไอเทมสำคัญ: ${b.rewardInfo.droppedItem}</div>` : ''}
            <div style="font-size:14px;font-weight:800;color:${b.won && b.rewardInfo.coins > 0 ? 'var(--gold)' : 'var(--muted)'}">
              ${b.won
                ? (b.rewardInfo.coins > 0
                    ? `ได้รับรางวัล +${fmt(b.rewardInfo.coins)} เหรียญ${b.rewardInfo.isFirst ? ' (รวมโบนัสผ่านครั้งแรก)' : ' (ดรอปเหรียญสำเร็จ!)'}`
                    : 'ผ่านด่านซ้ำสำเร็จ — รอบนี้ไม่ได้รับเหรียญ (โอกาสดรอปเหรียญด่านซ้ำ 10%)')
                : 'ลองวางแผนจังหวะใหม่แล้วกลับมาท้าทายอีกครั้ง'}
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:4px">
              ${(() => {
                const curIdx = STAGES.findIndex(s => s.id === b.stage.id);
                const packOf = s => chapterPack(CHAPTERS.find(c => c.stages.includes(s)));
                const after = curIdx >= 0 ? STAGES[curIdx + 1] : null;
                const nextS = after && packOf(after) === packOf(b.stage) ? after : null;
                return (b.won && nextS) ? `<button class="btn btn-primary" id="bt-next-stage" data-next-id="${nextS.id}">ลุย ${nextS.code} ต่อ</button>` : '';
              })()}
              <button class="btn" id="bt-retry">สู้ด่านนี้อีกครั้ง</button>
              <button class="btn" id="bt-back">กลับหน้าเลือกด่าน</button>
            </div>
          </div>`;
  const passiveBarHtml = (b) => `
        ${b.passiveCards && b.passiveCards.length > 0 ? `
          <div class="nm-passive-bar">
            <div class="nm-passive-head">
              <span>การ์ดพาสซีพในทีม (ไม่มีค่าพลัง • กดใช้ได้ 1 ครั้งต่อศึก ไม่เสียเทิร์น)</span>
              <span>คงเหลือ ${b.passiveCards.filter(p => !p.used).length} / ${b.passiveCards.length} ใบ</span>
            </div>
            <div class="nm-passive-list" id="nm-passive-list"></div>
          </div>
        ` : ''}`;
  function bindBattleChrome(b, isPlayerTurn) {
    const pList = $('nm-passive-list');
    if (pList && b.passiveCards) {
      b.passiveCards.forEach((pc, idx) => {
        const btn = document.createElement('button');
        btn.className = `nm-passive-btn${pc.used ? ' used' : ''}`;
        btn.disabled = pc.used || !isPlayerTurn;
        const sk = pc.card.skill || {};
        btn.innerHTML = `
          <img class="nm-passive-thumb" src="${getCardImg(pc.id)}" alt="${pc.card.name}" />
          <div>
            <div class="nm-passive-name">${pc.card.name}</div>
            <div class="nm-passive-desc">${sk.desc || ''}</div>
            <span class="nm-passive-tag">${pc.used ? 'ใช้แล้ว (0/1)' : 'กดใช้งานได้ 1 ครั้ง (1/1)'}</span>
          </div>
        `;
        btn.addEventListener('click', () => activateOneTimePassive(idx));
        pList.appendChild(btn);
      });
    }

    $('bt-rewind')?.addEventListener('click', () => rewindNow(b));
    $('bt-bgm')?.addEventListener('click', () => {
      toggleBgm();
      renderNightmareBattle();
    });
    $('bt-exit')?.addEventListener('click', () => {
      if (!b.ended) E.finishStage(b.run, false, b.stage.id);

      activeBattle = null;
      renderStage();
    });
    $('bt-retry')?.addEventListener('click', () => startNightmareBattle(b.stage.id));
    $('bt-back')?.addEventListener('click', () => { activeBattle = null; renderStage(); });
    $('bt-next-stage')?.addEventListener('click', (e) => {
      const nextId = e.currentTarget.dataset.nextId;
      if (nextId) startNightmareBattle(nextId);
    });
  }
  function renderNightmareBattle() {
    const b = activeBattle;
    if (!b) return;
    if (b.mode === 'tactic') { renderTactics(b); return; }
    const actor = getCurrentActor();
    ensureValidTarget();
    const isPlayerTurn = !b.ended && !b.busy && actor && actor.side === 'ally';
    const canSkill = isPlayerTurn && actor.energy >= 100;

    const stage = $('stage');
    const hasBell = !!(E.getState().items && E.getState().items.silverBell);
    let modeBannerHtml = '';
    if (b.mode === 'climb') {
      modeBannerHtml = `
        <div style="margin-bottom:14px;padding:12px 14px;border-radius:16px;background:var(--surface-2);border:1px solid var(--border)">
          <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;margin-bottom:6px">
            <span>ความสูงยอดภูเขาหิมะ</span>
            <span style="color:${b.blizzardNext ? '#f43f5e' : 'var(--text)'}">${b.climbProgress}% / 100%${b.blizzardNext ? ' • พายุหิมะกำลังถล่ม!' : ''}</span>
          </div>
          <div class="hp-track" style="height:10px"><div class="hp-fill" style="width:${b.climbProgress}%;background:linear-gradient(90deg,#38bdf8,#e0f2fe)"></div></div>
        </div>
      `;
    } else if (b.mode === 'poison') {
      const knocked = b.enemies.filter(e => e.hp <= 0).length;
      modeBannerHtml = `
        <div style="margin-bottom:14px;padding:12px 14px;border-radius:16px;background:var(--surface-2);border:1px solid var(--border);display:flex;justify-content:space-between;font-size:12px;font-weight:800">
          <span>ภารกิจลอบวางยาเพื่อนร่วมทีม</span>
          <span>หมดสติแล้ว ${knocked} / ${b.enemies.length} คน</span>
        </div>
      `;
    } else if (b.mode === 'bell_boss') {
      modeBannerHtml = `
        <div style="margin-bottom:14px;padding:12px 14px;border-radius:16px;background:var(--surface-2);border:1px solid rgba(244,63,94,0.35)">
          <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;margin-bottom:6px">
            <span>เสียงกระดิ่งเงินเรียก Mountain King</span>
            <span style="color:#f43f5e">${b.bellProgress}% / 100%${b.mkArrived ? ' • Mountain King มาถึงแล้ว!' : ''}</span>
          </div>
          <div class="hp-track" style="height:10px"><div class="hp-fill enemy" style="width:${b.bellProgress}%"></div></div>
        </div>
      `;
    }

    let controlsHtml = '';
    if (b.mode === 'climb') {
      controlsHtml = `
        <button class="btn btn-primary" id="bt-climb" ${isPlayerTurn ? '' : 'disabled'}>ปีนขึ้น (+ความสูง)</button>
        <button class="btn" id="bt-evade" ${isPlayerTurn ? '' : 'disabled'}>เกาะหน้าผาหลบลม</button>
        <button class="btn btn-gold" id="bt-skill" ${canSkill ? '' : 'disabled'}>ใช้เงายึดเกาะ (${actor && actor.side === 'ally' ? Math.min(100, actor.energy) : 0}%)</button>
      `;
    } else if (b.mode === 'poison') {
      controlsHtml = `
        <button class="btn btn-primary" id="bt-poison" ${isPlayerTurn ? '' : 'disabled'}>แอบวางยาเป้าหมาย</button>
        <button class="btn" id="bt-distract" ${isPlayerTurn ? '' : 'disabled'}>ชวนคุยลดความระแวง</button>
        <button class="btn btn-gold" id="bt-skill" ${canSkill ? '' : 'disabled'}>เงาลอบวางยา (${actor && actor.side === 'ally' ? Math.min(100, actor.energy) : 0}%)</button>
      `;
    } else if (b.mode === 'bell_boss') {
      controlsHtml = `
        <button class="btn btn-primary" id="bt-bell" ${isPlayerTurn && hasBell ? '' : 'disabled'}>${hasBell ? 'สั่นกระดิ่งเงิน' : 'ไม่มีกระดิ่งเงิน'}</button>
        <button class="btn" id="bt-evade" ${isPlayerTurn ? '' : 'disabled'}>หลบเงา</button>
        <button class="btn" id="bt-attack" ${isPlayerTurn ? '' : 'disabled'}>โจมตี</button>
        <button class="btn btn-gold" id="bt-skill" ${canSkill ? '' : 'disabled'}>สกิล (${actor && actor.side === 'ally' ? Math.min(100, actor.energy) : 0}%)</button>
      `;
    } else {
      controlsHtml = `
        <button class="btn btn-primary" id="bt-attack" ${isPlayerTurn ? '' : 'disabled'}>โจมตี</button>
        <button class="btn" id="bt-evade" ${isPlayerTurn ? '' : 'disabled'}>หลบเงา</button>
        <button class="btn btn-gold" id="bt-skill" ${canSkill ? '' : 'disabled'}>
          ${actor && actor.side === 'ally' ? `สกิล: ${actor.skill.name} (${Math.min(100, actor.energy)}%)` : 'สกิลไม้ตาย'}
        </button>
      `;
    }

    stage.innerHTML = `
      <div class="nm-arena">
        <div class="nm-arena-head">
          <div>
            <div class="stage-code">${b.stage.code} • ${b.stage.arc || b.stage.rank}</div>
            <div class="section-title" style="font-size:20px">${b.stage.name}</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-sm ${bgmEnabled ? 'btn-primary' : ''}" id="bt-bgm">BGM: ${bgmEnabled ? 'เปิด' : 'ปิด'}</button>
            <button class="btn btn-sm" id="bt-exit">ออกจากด่าน</button>
          </div>
        </div>

        ${modeBannerHtml}
        ${battleDuosHtml(b)}

        <div class="battle-side-label">
          <span>${b.mode === 'poison' ? 'เพื่อนร่วมทีมทั้ง 3 คน' : (b.mode === 'climb' ? 'ภัยพิบัติภูเขาหิมะ' : 'การ์ดจากฝันร้าย (Nightmare)')}</span>
          <span>${b.mode === 'climb' ? 'ปีนให้ถึง 100% เพื่อผ่านด่าน' : 'คลิกการ์ดเป้าหมายเพื่อเลือก'}</span>
        </div>
        <div class="nm-battle-row" id="nm-enemy-row"></div>

        <div class="battle-side-label">
          <span>ทีม Shadow Slave ของคุณ</span>
          <span>${actor && !b.ended ? `เทิร์นของ: ${actor.name}` : (b.ended ? (b.won ? 'ชัยชนะ' : 'พ่ายแพ้') : '')}</span>
        </div>
        <div class="nm-battle-row" id="nm-ally-row"></div>

        ${passiveBarHtml(b)}

        ${b.ended ? `
          ${battleResultHtml(b)}
        ` : `
          <div class="nm-controls">
            <div style="font-size:13px;font-weight:800">
              ${isPlayerTurn ? `สั่งการ: ${actor.name}` : 'กำลังออกแอ็กชัน...'}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">${controlsHtml}</div>
          </div>
        `}

        <div class="nm-log" id="nm-log">${b.log}</div>
      </div>
    `;

    const enemyRow = $('nm-enemy-row');
    b.enemies.forEach((u, idx) => {
      const wrap = document.createElement('div');
      wrap.className = `nm-unit${u.hp <= 0 ? ' dead' : ''}${actor && actor.uid === u.uid ? ' active-turn' : ''}${idx === b.targetIdx && u.hp > 0 ? ' targeted' : ''}`;
      wrap.dataset.uid = u.uid;
      wrap.appendChild(createNightmareCardEl(u.id, {
        atk: u.atk,
        onClick: () => {
          if (u.hp <= 0 || b.ended) return;
          b.targetIdx = idx;
          renderNightmareBattle();
        },
      }));
      const pct = Math.max(0, Math.round((u.hp / u.maxHp) * 100));
      if (b.mode === 'poison') {
        wrap.insertAdjacentHTML('beforeend', `
          <div class="hp-track"><div class="hp-fill" style="width:${Math.min(100, u.poison || 0)}%;background:linear-gradient(90deg,#7e22ce,#c084fc)"></div></div>
          <div class="en-track"><div class="en-fill" style="width:${Math.min(100, u.suspicion || 0)}%;background:linear-gradient(90deg,#dc2626,#fb7185)"></div></div>
          <div class="unit-nums"><span>พิษ ${Math.min(100, u.poison || 0)}%</span><span>ระแวง ${Math.min(100, u.suspicion || 0)}%</span></div>
          ${u.passive ? `<div style="font-size:10px;color:#fda4af;font-weight:700;text-align:center;line-height:1.25" title="${u.passive.desc}">Passive: ${u.passive.name}</div>` : ''}
        `);
      } else {
        wrap.insertAdjacentHTML('beforeend', `
          <div class="hp-track"><div class="hp-fill enemy" style="width:${pct}%"></div></div>
          <div class="unit-nums"><span>HP ${fmt(u.hp)}/${fmt(u.maxHp)}</span><span>EN ${Math.min(100, u.energy)}%</span></div>
          ${u.passive ? `<div style="font-size:10px;color:#fda4af;font-weight:700;text-align:center;line-height:1.25" title="${u.passive.desc}">Passive: ${u.passive.name}</div>` : ''}
        `);
      }
      enemyRow.appendChild(wrap);
    });

    const allyRow = $('nm-ally-row');
    b.allies.forEach(u => {
      const wrap = document.createElement('div');
      wrap.className = `nm-unit${u.hp <= 0 ? ' dead' : ''}${actor && actor.uid === u.uid ? ' active-turn' : ''}`;
      wrap.dataset.uid = u.uid;
      wrap.appendChild(createCardEl(u.id, { badge: u.foresight ? 'FORESIGHT' : (u.evading ? 'EVADE' : `ATK ${u.atk}`) }));
      const pct = Math.max(0, Math.round((u.hp / u.maxHp) * 100));
      const enPct = Math.min(100, u.energy);
      wrap.insertAdjacentHTML('beforeend', `
        <div class="hp-track"><div class="hp-fill" style="width:${pct}%"></div></div>
        <div class="en-track"><div class="en-fill" style="width:${enPct}%"></div></div>
        <div class="unit-nums"><span>HP ${fmt(u.hp)}/${fmt(u.maxHp)}</span><span>EN ${enPct}%</span></div>
      `);
      allyRow.appendChild(wrap);
    });

    bindBattleChrome(b, isPlayerTurn);
    // One click, one turn: extra clicks before the redraw used to play the enemy's turn too
    const playerTurn = (action) => { if (!b.busy && !b.ended) executeTurnAction(action); };
    $('bt-attack')?.addEventListener('click', () => playerTurn('attack'));
    $('bt-evade')?.addEventListener('click', () => playerTurn('evade'));
    $('bt-skill')?.addEventListener('click', () => playerTurn('skill'));
    $('bt-climb')?.addEventListener('click', () => playerTurn('climb'));
    $('bt-poison')?.addEventListener('click', () => playerTurn('poison'));
    $('bt-distract')?.addEventListener('click', () => playerTurn('distract'));
    $('bt-bell')?.addEventListener('click', () => playerTurn('bell'));
  }

  // ---------- Tactical battle screen: one card each in front, both moves are shown at the same moment ----------
  function renderTactics(b) {
    const t = b.t, view = b.view, madoka = chapterPack(CHAPTERS.find(c => c.stages.includes(b.stage))) === 'madoka';
    const hpOf = u => (view ? view.hp[u.uid] : u.hp);
    const curOf = i => (view ? view.cur[i] : t.sides[i].cur);
    const enOf = i => (view ? view.en[i] : t.sides[i].en);
    const canAct = !b.ended && !b.busy;
    const me = t.sides[0].team[curOf(0)], spare = T.bench(t, 0);

    const sideHtml = (i) => {
      const s = t.sides[i], u = s.team[curOf(i)], hp = hpOf(u), act = view && view.act[i], sk = T.SKILLS[act];
      return `
        <div class="td-side ${i ? 'foe' : 'mine'}">
          <div class="td-top"><b>${i ? (madoka ? 'แม่มด' : 'ศัตรู') : 'คุณ'}</b>
            <span class="td-en" aria-label="พลังงาน ${enOf(i)} จาก 3">${[0, 1, 2].map(k => `<i class="${k < enOf(i) ? 'on' : ''}"></i>`).join('')}</span></div>
          <div class="nm-unit td-unit${act ? ` act-${sk ? 'skill' : act}` : ''}" data-uid="${u.uid}"><div class="td-card" data-front="${i}"></div>
            ${act ? `<div class="td-chip ${sk ? 'skill' : act}">${sk ? u.skillInfo.name : T.MOVES[act].name}</div>` : ''}</div>
          <div class="td-name">${u.name}</div>
          <div class="hp-track"><div class="hp-fill${i ? ' enemy' : ''}" data-hp="${i}" style="width:${Math.max(0, hp / u.maxHp * 100)}%"></div></div>
          <div class="td-nums"><span data-hpnum="${i}">HP ${fmt(hp)}/${fmt(u.maxHp)}</span><span title="${T.TRAITS[u.trait][1]}">${T.TRAITS[u.trait][0]}</span></div>
          <div class="td-bench">${s.team.map((c, n) => (n === curOf(i) ? '' : `<button type="button" class="td-mini${hpOf(c) <= 0 ? ' out' : ''}${!i && b.swapping && hpOf(c) > 0 ? ' pick' : ''}" ${!i && canAct && hpOf(c) > 0 ? `data-swap="${n}"` : 'disabled'} title="${c.name}" aria-label="${c.name} HP ${hpOf(c)}"><img alt="" data-mini="${i}-${n}"><i style="width:${Math.max(0, hpOf(c) / c.maxHp * 100)}%"></i></button>`)).join('')}</div>
        </div>`;
    };
    const skill = T.SKILLS[me.skill];
    const moves = [
      ['attack', T.MOVES.attack.name, T.MOVES.attack.hint, false],
      ['defend', T.MOVES.defend.name, t.sides[0].tired ? 'เพิ่งป้องกันไป รอบนี้กันได้น้อย' : T.MOVES.defend.hint, false],
      ['dodge', T.MOVES.dodge.name, T.MOVES.dodge.hint, false],
      ['skill', me.skillInfo.name, `${skill.hint} • ใช้ ${skill.cost} พลัง`, enOf(0) < skill.cost],
      ['swap', T.MOVES.swap.name, b.swapping ? 'แตะการ์ดสำรองด้านบน' : T.MOVES.swap.hint, !spare.length],
    ];
    $('stage').innerHTML = `
      <div class="nm-arena td${madoka ? ' td-madoka' : ''}">
        <div class="nm-arena-head">
          <div>
            <div class="stage-code">${b.stage.code} • ${b.stage.arc || b.stage.rank}</div>
            <div class="section-title" style="font-size:20px">${b.stage.name}</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-sm ${bgmEnabled ? 'btn-primary' : ''}" id="bt-bgm">BGM: ${bgmEnabled ? 'เปิด' : 'ปิด'}</button>
            <button class="btn btn-sm" id="bt-exit">ออกจากด่าน</button>
          </div>
        </div>
        <div class="td-field">${sideHtml(0)}<div class="td-round"><small>ตาที่</small><b>${view ? view.round : t.round}</b></div>${sideHtml(1)}</div>
        ${b.ended ? battleResultHtml(b) : `
          <div class="td-line">${view ? 'ผลของตานี้' : b.swapping ? 'เลือกการ์ดที่จะลงแทน' : `เลือกท่า • พลังงาน ${enOf(0)}/3`}</div>
          <div class="td-moves">${moves.map(([id, name, hint, off]) => `<button type="button" class="td-act ${id}" data-move="${id}" aria-pressed="${id === 'swap' && b.swapping}" ${canAct && !off ? '' : 'disabled'}>${name}<small>${hint}</small></button>`).join('')}</div>`}
        ${b.duos.length ? `<div style="margin-top:14px">${battleDuosHtml(b)}</div>` : ''}
        ${passiveBarHtml(b)}
        <div class="nm-log" id="nm-log">${b.log}</div>
        <div class="td-rule">ต่อสู้ ชนะ หลบหลีก • หลบหลีก ชนะ สกิล • สกิล ชนะ ป้องกัน • ป้องกัน ชนะ ต่อสู้</div>
      </div>`;

    [0, 1].forEach(i => {
      const u = t.sides[i].team[curOf(i)], host = $('stage').querySelector(`[data-front="${i}"]`);
      host.appendChild(i ? createNightmareCardEl(u.id, { atk: u.atk }) : createCardEl(u.id, { badge: u.foresight ? 'FORESIGHT' : u.evading ? 'EVADE' : `ATK ${fmt(u.atk)}` }));
      t.sides[i].team.forEach((c, n) => {
        const img = $('stage').querySelector(`[data-mini="${i}-${n}"]`);
        if (img) img.src = i ? (NIGHTMARE_CARDS[c.id].img || VFX.nightmareArt(NIGHTMARE_CARDS[c.id])) : getCardImg(c.id);
      });
    });
    bindBattleChrome(b, canAct);
    $('stage').querySelectorAll('[data-move]').forEach(btn => btn.addEventListener('click', () => tacticMove(b, btn.dataset.move)));
    $('stage').querySelectorAll('[data-swap]').forEach(btn => btn.addEventListener('click', () => { if (b.swapping || confirmSwap(b)) tacticMove(b, `swap${btn.dataset.swap}`); }));
  }
  // The first tap on a spare card only opens the choice, so a slip does not cost a round
  function confirmSwap(b) { b.swapping = true; playSfx('click'); renderTactics(b); return false; }

  const NOTE_SIDE = { counter: 0, riposte: 0, foresee: 0, evade: 0, tired: 0, crit: 1, ambush: 1 }; // 1: the note belongs to the one who struck
  function tacticMove(b, move) {
    if (activeBattle !== b || b.busy || b.ended) return;
    if (move === 'swap') { b.swapping = !b.swapping; playSfx('click'); renderTactics(b); return; }
    const t = b.t, me = T.front(t, 0);
    if (move === 'skill' && t.sides[0].en < T.cost(me)) return;
    if (move.startsWith('swap') && !T.bench(t, 0).includes(Number(move.slice(4)))) return;
    b.busy = true;
    b.swapping = false;
    const units = [...b.allies, ...b.enemies], before = Object.fromEntries(units.map(u => [u.uid, u.hp])), en = t.sides.map(s => s.en);
    const last = T.resolve(t, [move, T.enemyMove(t)]); // the enemy chooses without knowing the player's move
    b.view = { cur: last.played, hp: before, en, act: last.act, round: last.round };
    const say = i => (T.SKILLS[last.act[i]] ? `ใช้ ${last.cards[i].skillInfo.name}` : T.MOVES[last.act[i]].name);
    b.log = `ตาที่ ${last.round}: คุณ ${say(0)} — ${last.cards[1].name} ${say(1)}`;
    renderTactics(b);
    playSfx(last.act.some(a => T.SKILLS[a]) ? 'skill' : 'click');

    const still = () => activeBattle === b;
    const fell = Object.fromEntries((last.rewound || []).map(s => [s.uid, s.before])), seen = u => fell[u.uid] ?? u.hp; // the blow lands first, then time turns back
    setTimeout(() => {
      if (!still()) return;
      b.view.hp = Object.fromEntries(units.map(u => [u.uid, seen(u)]));
      const parts = [];
      [0, 1].forEach(i => {
        const u = last.cards[i], bar = document.querySelector(`[data-hp="${i}"]`), num = document.querySelector(`[data-hpnum="${i}"]`);
        if (bar) bar.style.width = `${Math.max(0, seen(u) / u.maxHp * 100)}%`;
        if (num) num.textContent = `HP ${fmt(seen(u))}/${fmt(u.maxHp)}`;
        const note = T.NOTES[last.note[i]];
        if (last.dmg[i]) { spawnFloatText(u.uid, `-${fmt(last.dmg[i])}`, last.note[1 - i] === 'crit' ? 'crit' : ''); unitEl(u.uid)?.classList.add('hit-shake'); parts.push(`${i ? u.name : 'คุณ'} เสีย ${fmt(last.dmg[i])} HP`); }
        if (note) setTimeout(() => still() && spawnFloatText(u.uid, note, NOTE_SIDE[last.note[i]] ? 'crit' : 'heal'), last.dmg[i] ? 260 : 0);
        else if (last.dodged[i]) spawnFloatText(u.uid, 'หลบได้!', 'heal');
        if (last.heal[i]) setTimeout(() => still() && spawnFloatText(u.uid, `+${fmt(last.heal[i])}`, 'heal'), 420);
      });
      if (parts.length) { b.log += ` • ${parts.join(' • ')}`; const log = $('nm-log'); if (log) log.textContent = b.log; }
      if (last.dmg[0] || last.dmg[1]) playSfx('hit'); else playSfx('heal');
    }, 480);
    if (last.rewound) setTimeout(() => still() && rewindScene(b), 1250);
    setTimeout(async () => {
      if (!still()) return;
      if (last.rewound) b.log += ` • ${rewindLog(b, last.rewound)}`;
      if (t.over) {
        const won = t.winner === 0;
        b.rewardInfo = await E.finishStage(b.run, won, b.stage.id); // the server decides the reward
        if (!still()) return;
        if (!b.rewardInfo.ok) toast(b.rewardInfo.message);
        b.ended = true; b.won = won;
        playSfx(won ? 'win' : 'lose');
        if (won) updateHUD();
      } else {
        const down = [0, 1].filter(i => last.ko[i]).map(i => `${last.cards[i].name} ล้มลง`);
        if (down.length) b.log += ` • ${down.join(' • ')}`;
      }
      b.busy = false;
      b.view = null;
      renderTactics(b);
      (last.rewound || []).forEach(s => spawnFloatText(s.uid, `+${fmt(s.after - s.before)}`, 'heal'));
    }, last.rewound ? 2700 : 1700);
  }
  document.addEventListener('keydown', (e) => { // 1 to 5, as at the WHITE ROOM table
    const b = activeBattle, move = { Digit1: 'attack', Digit2: 'defend', Digit3: 'dodge', Digit4: 'skill', Digit5: 'swap' }[e.code];
    if (!move || !b || b.mode !== 'tactic' || simulating || currentTab !== 'stage' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.wr') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    document.querySelector(`[data-move="${move}"]`)?.click();
  });

  // ---------- Eternal Love: time turns back for Madoka and Homura ----------
  const rewindLog = (b, saved) => `ETERNAL LOVE: เวลาย้อนกลับ! ${saved.map(s => `${b.allies.find(u => u.uid === s.uid).name} +${fmt(s.after - s.before)} HP`).join(' • ')}`;
  function rewindScene(b) {
    const duo = b.duos.find(d => d.rewind);
    document.querySelector('.rewind-scene')?.remove();
    const el = document.createElement('div');
    el.className = 'rewind-scene';
    el.setAttribute('role', 'status');
    const marks = Array.from({ length: 12 }, (_, i) => `<path d="M100 13V${i % 3 ? 22 : 30}" transform="rotate(${i * 30} 100 100)" />`).join('');
    el.innerHTML = `<div class="rw-art"><img src="${duo.img}" alt=""><svg class="rw-clock" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="92" /><circle cx="100" cy="100" r="84" />${marks}<path class="rw-hour" d="M100 100V58" /><path class="rw-min" d="M100 100V32" /></svg></div><b>ETERNAL LOVE</b><span>ย้อนเวลา</span>`;
    document.body.appendChild(el);
    playSfx('bell');
    setTimeout(() => el.remove(), 1700);
  }
  function rewindNow(b) {
    if (activeBattle !== b || b.busy || b.ended) return;
    const saved = T.turnBack(rewindLine(b), b.allies);
    if (!saved) return;
    b.busy = true;
    b.swapping = false;
    rewindScene(b);
    setTimeout(() => {
      if (activeBattle !== b) return;
      b.busy = false;
      b.log = rewindLog(b, saved);
      renderNightmareBattle();
      saved.forEach(s => spawnFloatText(s.uid, `+${fmt(s.after - s.before)}`, 'heal'));
      playSfx('heal');
    }, 1350);
  }

  function activateOneTimePassive(idx) {
    const b = activeBattle;
    if (!b || b.ended || b.busy || !b.passiveCards || !b.passiveCards[idx]) return;
    const pc = b.passiveCards[idx];
    if (pc.used) return;
    const friends = b.allies.filter(u => u.hp > 0);
    const foes = b.enemies.filter(u => u.hp > 0);
    if (friends.length === 0) return;

    pc.used = true;
    const sk = pc.card.skill || {};
    let logMsg = '';

    if (sk.kind === 'buff_team') {
      playSfx('heal');
      const pctBuff = sk.atkBuff || 0.25;
      friends.forEach(f => {
        f.atk = Math.round(f.atk * (1 + pctBuff));
        spawnFloatText(f.uid, `+${Math.round(pctBuff * 100)}% ATK`, 'crit');
        if (sk.heal) {
          const h = Math.round(f.maxHp * sk.heal);
          f.hp = Math.min(f.maxHp, f.hp + h);
          spawnFloatText(f.uid, `+${fmt(h)}`, 'heal');
        }
      });
      logMsg = `[พาสซีพใช้ครั้งเดียว] ${pc.card.name}: เพิ่มพลังโจมตีทั้งทีม +${Math.round(pctBuff * 100)}%${sk.heal ? ` และฟื้นฟู ${Math.round(sk.heal * 100)}% HP` : ''}!`;
    } else if (sk.kind === 'evade_team') {
      playSfx('heal');
      friends.forEach(f => {
        f.evading = true;
        spawnFloatText(f.uid, 'EVADE!', 'heal');
        if (sk.heal) {
          const h = Math.round(f.maxHp * sk.heal);
          f.hp = Math.min(f.maxHp, f.hp + h);
        }
      });
      logMsg = `[พาสซีพใช้ครั้งเดียว] ${pc.card.name}: มอบสถานะหลบหนี EVADE ให้ทั้งทีมและฟื้นฟู ${Math.round((sk.heal || 0) * 100)}% HP!`;
    } else if (sk.kind === 'predict') {
      playSfx('bell');
      friends.forEach(f => {
        f.foresight = true;
        spawnFloatText(f.uid, 'FORESIGHT', 'heal');
      });
      const intentTxt = b.mode === 'tactic' ? 'การ์ดที่ยืนอยู่จะอ่านท่าศัตรูออก' : foes.map(e => `${e.name}: ${e.energy >= 100 ? `เตรียมใช้สกิล ${e.skill ? e.skill.name : ''}` : 'เตรียมโจมตีปกติ'}`).join(' | ');
      logMsg = `[พาสซีพใช้ครั้งเดียว] ${pc.card.name}: เปิดเนตรทำนาย! ทั้งทีมหลบและสวนกลับ 100% ครั้งถัดไป (${intentTxt})`;
    } else if (sk.kind === 'shadow_bond') {
      playSfx('skill');
      const sunnies = friends.filter(f => f.id.startsWith('sunny_'));
      const nephises = friends.filter(f => f.id.startsWith('nephis_'));
      if (sunnies.length > 0) {
        const dropPct = sk.nephisHpDrop || 0.80;
        const buffPct = sk.sunnyAtkBuff || 0.80;
        nephises.forEach(n => {
          const lost = Math.max(1, Math.round(n.hp * dropPct));
          n.hp = Math.max(1, n.hp - lost);
          spawnFloatText(n.uid, `-${Math.round(dropPct * 100)}% HP`, '');
        });
        sunnies.forEach(s => {
          s.atk = Math.round(s.atk * (1 + buffPct));
          spawnFloatText(s.uid, `+${Math.round(buffPct * 100)}% ATK!`, 'crit');
        });
        logMsg = nephises.length > 0
          ? `[พาสซีพใช้ครั้งเดียว] ${pc.card.name}: ลด HP Nephis 80% และเพิ่มพลังโจมตีให้ Sunny +80%!`
          : `[พาสซีพใช้ครั้งเดียว] ${pc.card.name}: เพิ่มพลังโจมตีให้ Sunny +80%!`;
      } else {
        friends.forEach(f => {
          f.atk = Math.round(f.atk * 1.25);
          spawnFloatText(f.uid, '+25% ATK', 'crit');
        });
        logMsg = `[พาสซีพใช้ครั้งเดียว] ${pc.card.name}: เพิ่มพลังโจมตีทั้งทีม +25%!`;
      }
    } else {
      playSfx('heal');
      friends.forEach(f => {
        const h = Math.round(f.maxHp * 0.25);
        f.hp = Math.min(f.maxHp, f.hp + h);
        spawnFloatText(f.uid, `+${fmt(h)}`, 'heal');
      });
      logMsg = `[พาสซีพใช้ครั้งเดียว] ${pc.card.name}: ฟื้นฟูพลังชีวิตทั้งทีม 25% HP!`;
    }

    b.log = logMsg;
    renderNightmareBattle();
  }

  function advanceIfEnemyOrAuto() {
    const b = activeBattle;
    if (!b || b.ended || b.busy) return;
    const actor = getCurrentActor();
    if (!actor) return;
    if (actor.side === 'enemy') {
      b.busy = true;
      setTimeout(() => {
        if (!activeBattle || activeBattle !== b || b.ended) return;
        executeTurnAction(actor.energy >= 100 ? 'skill' : 'attack');
      }, 540);
    }
  }

  function applyDamageToUnit(attacker, target, rawDmg, crit, isSkillHit = false) {
    let dmg = rawDmg;
    // Foresight prediction: guaranteed 100% dodge + full counter-attack!
    if (target.foresight) {
      target.foresight = false;
      spawnFloatText(target.uid, 'PREDICTED!', 'heal');
      if (attacker && attacker.hp > 0) {
        const guardMult = attacker.passive && attacker.passive.guard ? (1 - attacker.passive.guard) : 1;
        const counterDmg = Math.max(15, Math.round(target.atk * 1.0 * guardMult));
        attacker.hp = Math.max(0, attacker.hp - counterDmg);
        spawnFloatText(attacker.uid, `-${fmt(counterDmg)}!`, 'crit');
      }
      return { dmg: 0, dodged: true };
    }
    // Passive innate evasion chance (e.g. Elusive Mist / Shadow Evasion)
    if (target.passive && target.passive.evadeChance && Math.random() < target.passive.evadeChance) {
      spawnFloatText(target.uid, 'EVADE!', 'heal');
      return { dmg: 0, dodged: true };
    }
    // Check Shadow Step evade & counter stance
    if (target.evading) {
      if (Math.random() < 0.38) {
        spawnFloatText(target.uid, 'DODGE', 'heal');
        // Counter-attack!
        if (attacker && attacker.hp > 0) {
          const guardMult = attacker.passive && attacker.passive.guard ? (1 - attacker.passive.guard) : 1;
          const counterDmg = Math.max(12, Math.round(target.atk * 0.85 * guardMult));
          attacker.hp = Math.max(0, attacker.hp - counterDmg);
          spawnFloatText(attacker.uid, `-${fmt(counterDmg)}`, 'crit');
        }
        return { dmg: 0, dodged: true };
      }
      dmg = Math.max(8, Math.round(dmg * 0.35));
    }
    if (isSkillHit && target.passive && target.passive.dangerSense) {
      dmg = Math.max(8, Math.round(dmg * (1 - target.passive.dangerSense)));
    }
    if (target.passive && target.passive.guard) {
      dmg = Math.max(8, Math.round(dmg * (1 - target.passive.guard)));
    }
    target.hp = Math.max(0, target.hp - dmg);
    const tEl = unitEl(target.uid);
    if (tEl) tEl.classList.add('hit-shake');
    spawnFloatText(target.uid, `-${fmt(dmg)}${crit ? '!' : ''}`, crit ? 'crit' : '');

    // Monster Reflect Passive (e.g. Permafrost Carapace / Obsidian Shell)
    if (target.passive && target.passive.reflect && dmg > 0 && attacker && attacker.hp > 0) {
      const refDmg = Math.max(4, Math.round(dmg * target.passive.reflect));
      attacker.hp = Math.max(0, attacker.hp - refDmg);
      spawnFloatText(attacker.uid, `-${fmt(refDmg)}`, '');
    }
    // Monster Chill Passive (drains target's Skill Energy)
    if (attacker && attacker.side === 'enemy' && attacker.passive && attacker.passive.chill && Math.random() < attacker.passive.chill) {
      target.energy = Math.max(0, target.energy - 20);
      spawnFloatText(target.uid, '-20% EN', '');
    }
    return { dmg, dodged: false };
  }

  function executeTurnAction(action) {
    const b = activeBattle;
    if (!b || b.ended) return;
    const actor = getCurrentActor();
    if (!actor) return;
    b.busy = true;
    resolveTurn(b, actor, action);

    setTimeout(async () => {
      if (!activeBattle || activeBattle !== b) return;
      const enemiesAlive = b.enemies.some(u => u.hp > 0);
      const alliesAlive = b.allies.some(u => u.hp > 0);
      if (!enemiesAlive || !alliesAlive) {
        const won = !enemiesAlive;
        b.rewardInfo = await E.finishStage(b.run, won, b.stage.id); // the server decides the reward
        if (activeBattle !== b) return;
        if (!b.rewardInfo.ok) toast(b.rewardInfo.message);
        b.ended = true;
        b.busy = false;
        b.won = won;
        if (b.won) {
          playSfx('win');
          updateHUD();
        } else {
          playSfx('lose');
        }
        renderNightmareBattle();
        return;
      }
      b.busy = false;
      renderNightmareBattle();
      advanceIfEnemyOrAuto();
    }, 480);
  }

  // The rules of one turn. Real battles and the test battles in balanceEnemies both use it.
  function resolveTurn(b, actor, action) {
    const wasEvading = !!actor.evading;
    actor.evading = false;
    if (b.rewind && b.turnPtr === 0) T.remember(b.rewind, b.allies);

    function getOffenseMult(u) {
      let m = 1;
      if (u.passive && u.passive.fierceBonus) m += u.passive.fierceBonus;
      if (u.passive && u.passive.ambush && (!u.hasActed || wasEvading)) m += u.passive.ambush;
      if (u.passive && u.passive.selfBurn && u.passive.burnAtkBonus) {
        const burnCost = Math.max(1, Math.round(u.hp * u.passive.selfBurn));
        u.hp = Math.max(1, u.hp - burnCost);
        spawnFloatText(u.uid, `-${fmt(burnCost)} BURN`, '');
        m += u.passive.burnAtkBonus;
      }
      return m;
    }

    const isAlly = actor.side === 'ally';
    // Monster Turn-Start Regen Passive (e.g. Awakened Tyrant's Might)
    if (!isAlly && actor.passive && actor.passive.regen && actor.hp < actor.maxHp) {
      const reg = Math.round(actor.maxHp * actor.passive.regen);
      actor.hp = Math.min(actor.maxHp, actor.hp + reg);
      spawnFloatText(actor.uid, `+${fmt(reg)}`, 'heal');
    }

    const foes = (isAlly ? b.enemies : b.allies).filter(u => u.hp > 0);
    const friends = (isAlly ? b.allies : b.enemies).filter(u => u.hp > 0);
    if (foes.length === 0) return;

    const doingSkill = action === 'skill' && actor.energy >= 100 && actor.skill;
    const doingEvade = action === 'evade' && isAlly;

    let logMsg = '';
    if (b.mode === 'climb' && isAlly && (action === 'climb' || doingSkill)) {
      const gain = b.slowed(doingSkill ? 16 : 8 + Math.random() * 3);
      if (doingSkill) {
        actor.energy = 0;
        const healAmt = Math.round(actor.maxHp * 0.15);
        actor.hp = Math.min(actor.maxHp, actor.hp + healAmt);
        spawnFloatText(actor.uid, `+${fmt(healAmt)}`, 'heal');
        playSfx('skill');
      } else {
        actor.energy = Math.min(100, actor.energy + 30);
        playSfx('click');
      }
      b.climbProgress = Math.min(100, b.climbProgress + gain);
      spawnFloatText(actor.uid, `+${gain}%`, 'crit');
      logMsg = `${actor.name} ${doingSkill ? 'ใช้เงายึดเกาะหน้าผาพุ่งขึ้น' : 'ปีนไต่หน้าผาหิมะ'} +${gain}% (ความสูงรวม ${b.climbProgress}%)`;
      if (b.climbProgress >= 100) {
        b.enemies.forEach(e => { e.hp = 0; });
      } else {
        b.blizzardNext = Math.random() < 0.65;
      }
    } else if (b.mode === 'poison' && isAlly && (action === 'poison' || action === 'distract' || doingSkill)) {
      const target = ensureValidTarget();
      if (action === 'distract') {
        playSfx('heal');
        b.enemies.forEach(e => {
          if (e.hp > 0) e.suspicion = Math.max(0, (e.suspicion || 0) - 18);
        });
        actor.energy = Math.min(100, actor.energy + 30);
        spawnFloatText(actor.uid, 'CALM', 'heal');
        logMsg = `${actor.name} ชวนคุยเบี่ยงเบนความสนใจ — ความระแวงของทุกคนลดลง -18% และ +30% EN`;
      } else if (target) {
        playSfx(doingSkill ? 'skill' : 'poison');
        const pGain = b.slowed(doingSkill ? 30 : 15 + Math.random() * 7);
        const sGain = doingSkill ? 0 : Math.round((44 + Math.random() * 13) * Math.max(1, b.power));
        if (doingSkill) actor.energy = 0;
        else actor.energy = Math.min(100, actor.energy + 30);
        target.poison = Math.min(100, (target.poison || 0) + pGain);
        target.suspicion = Math.min(100, (target.suspicion || 0) + sGain);
        spawnFloatText(target.uid, `+${pGain}% พิษ`, 'crit');
        if (target.poison >= 100) {
          target.hp = 0;
          logMsg = `${target.name} โดนยาพิษเต็มพิกัดและล้มหมดสติลงอย่างเงียบเชียบ!`;
        } else {
          logMsg = `${actor.name} ${doingSkill ? 'ใช้เงาลอบวางยา' : 'แอบผสมยาพิษใส่'} ${target.name} (พิษ ${target.poison}%, ระแวง ${target.suspicion}%)`;
        }
      }
    } else if (b.mode === 'poison' && !isAlly) {
      // Companion turn: attacks hard if Suspicion >= 100%, otherwise grows suspicious quickly
      if ((actor.suspicion || 0) >= 100) {
        actor.suspicion = 68;
        playSfx('hit');
        const target = foes[Math.floor(Math.random() * foes.length)];
        const raw = Math.round(actor.atk * (1.30 + Math.random() * 0.25));
        const resHit = applyDamageToUnit(actor, target, raw, true);
        logMsg = `${actor.name} จับพิรุธได้และชักอาวุธฟัน ${target.name} ${fmt(resHit.dmg)} ดาเมจ!`;
      } else {
        actor.suspicion = Math.min(100, (actor.suspicion || 0) + Math.round(38 * Math.max(1, b.power)));
        logMsg = `${actor.name} มองซันนี่ด้วยสายตาจับจ้อง (ความระแวงเพิ่มเป็น ${actor.suspicion}%)`;
      }
    } else if (b.mode === 'bell_boss' && isAlly && action === 'bell') {
      playSfx('bell');
      b.bellRings += 1;
      b.bellProgress = Math.min(100, b.bellProgress + 12);
      actor.energy = Math.min(100, actor.energy + 30);
      spawnFloatText(actor.uid, 'SILVER BELL', 'crit');
      b.enemies.forEach(e => { if (e.hp > 0) e.energy = Math.min(100, e.energy + 25); });
      if (b.bellProgress >= 100) {
        b.mkArrived = true;
        playSfx('high');
        b.enemies.forEach(e => {
          if (e.hp > 0) {
            spawnFloatText(e.uid, '-9,999!', 'crit');
            e.hp = 0;
          }
        });
        logMsg = '[Mountain King] เสียงกระดิ่งเงินกังวานครบ! Mountain King พุ่งทะลายวิหารเข้าสังหารอัศวินออโรในพริบตา!';
      } else {
        logMsg = `${actor.name} สั่นกระดิ่งเงิน (${b.bellRings}/9) — เสียงกังวานเรียก Mountain King ใกล้เข้ามา (${b.bellProgress}%)!`;
      }
    } else if (doingEvade) {
      actor.evading = true;
      actor.energy = Math.min(100, actor.energy + 30);
      playSfx('heal');
      spawnFloatText(actor.uid, 'SHADOW STEP', 'heal');
      logMsg = `${actor.name} เข้าสู่ท่าหลบเงา (ลดดาเมจ 65% + โอกาสหลบสวนกลับ 38% และ +30% EN)`;
    } else if (doingSkill) {
      const actorEl = unitEl(actor.uid);
      if (actorEl) actorEl.classList.add(isAlly ? 'lunge-up' : 'lunge-down');
      actor.energy = 0;
      const sk = actor.skill;
      if (sk.kind === 'heal') {
        playSfx('heal');
        friends.forEach(f => {
          const h = Math.round(f.maxHp * (sk.mult || 0.28));
          f.hp = Math.min(f.maxHp, f.hp + h);
          spawnFloatText(f.uid, `+${fmt(h)}`, 'heal');
        });
        logMsg = `${actor.name} ใช้สกิล ${sk.name} ฟื้นฟูพลังชีวิตทั้งทีม`;
      } else if (sk.kind === 'buff_team') {
        playSfx('heal');
        const pctBuff = sk.atkBuff || 0.30;
        friends.forEach(f => {
          f.atk = Math.round(f.atk * (1 + pctBuff));
          spawnFloatText(f.uid, `+${Math.round(pctBuff * 100)}% ATK`, 'crit');
          if (sk.heal) {
            const h = Math.round(f.maxHp * sk.heal);
            f.hp = Math.min(f.maxHp, f.hp + h);
          }
        });
        logMsg = `${actor.name} ใช้บัพ ${sk.name} เพิ่มพลังโจมตีทั้งทีม +${Math.round(pctBuff * 100)}%${sk.heal ? ` และฟื้นฟู ${Math.round(sk.heal * 100)}% HP` : ''}`;
      } else if (sk.kind === 'predict') {
        playSfx('bell');
        friends.forEach(f => {
          f.foresight = true;
          spawnFloatText(f.uid, 'FORESIGHT', 'heal');
        });
        const intentTxt = foes.map(e => `${e.name}: ${e.energy >= 100 ? `เตรียมใช้สกิล ${e.skill ? e.skill.name : ''}` : 'เตรียมโจมตีปกติ'}`).join(' | ');
        logMsg = `${actor.name} เปิดเนตรทำนายอนาคต! ทั้งทีมหลบการโจมตีครั้งถัดไป 100% พร้อมสวนกลับ (${intentTxt})`;
      } else if (sk.kind === 'evade_team') {
        playSfx('heal');
        friends.forEach(f => {
          f.evading = true;
          spawnFloatText(f.uid, 'EVADE!', 'heal');
          if (sk.heal) {
            const h = Math.round(f.maxHp * sk.heal);
            f.hp = Math.min(f.maxHp, f.hp + h);
          }
        });
        logMsg = `${actor.name} ใช้สกิลหลบหนี ${sk.name} มอบสถานะหลบหลีกให้ทั้งทีมและฟื้นฟู ${Math.round((sk.heal || 0) * 100)}% HP!`;
      } else if (sk.kind === 'shadow_bond') {
        playSfx('skill');
        const sunnies = friends.filter(f => f.id.startsWith('sunny_'));
        const nephises = friends.filter(f => f.id.startsWith('nephis_'));
        if (sunnies.length > 0) {
          const dropPct = sk.nephisHpDrop || 0.80;
          const buffPct = sk.sunnyAtkBuff || 0.80;
          nephises.forEach(n => {
            const lost = Math.max(1, Math.round(n.hp * dropPct));
            n.hp = Math.max(1, n.hp - lost);
            spawnFloatText(n.uid, `-${Math.round(dropPct * 100)}% HP`, '');
          });
          sunnies.forEach(s => {
            s.atk = Math.round(s.atk * (1 + buffPct));
            spawnFloatText(s.uid, `+${Math.round(buffPct * 100)}% ATK!`, 'crit');
          });
          logMsg = nephises.length > 0
            ? `${actor.name} เปิดใช้งานพันธะเงา! ลด HP ของ Nephis 80% และเพิ่มพลังโจมตีให้ Sunny +80%!`
            : `${actor.name} เปิดใช้งานพันธะเงา! เพิ่มพลังโจมตีให้ Sunny +80%!`;
        } else {
          friends.forEach(f => {
            f.atk = Math.round(f.atk * 1.25);
            spawnFloatText(f.uid, '+25% ATK', 'crit');
          });
          logMsg = `${actor.name} ใช้บัพ ${sk.name} เพิ่มพลังโจมตีทั้งทีม +25%`;
        }
      } else {
        playSfx('skill');
        const offMult = getOffenseMult(actor);
        const targets = sk.kind === 'aoe' ? foes : [isAlly ? ensureValidTarget() : foes[Math.floor(Math.random() * foes.length)]];
        let totalDmg = 0;
        targets.forEach(t => {
          if (!t) return;
          const crit = actor.passive && Math.random() < (actor.passive.crit || 0.1);
          const raw = Math.max(12, Math.round(actor.atk * offMult * (sk.mult || 1.35) * (crit ? 1.48 : 1) * (0.94 + Math.random() * 0.12)));
          const resHit = applyDamageToUnit(actor, t, raw, crit, true);
          totalDmg += resHit.dmg;
        });
        if (actor.passive && actor.passive.drain && totalDmg > 0) {
          const drain = Math.round(totalDmg * actor.passive.drain);
          actor.hp = Math.min(actor.maxHp, actor.hp + drain);
          spawnFloatText(actor.uid, `+${fmt(drain)}`, 'heal');
        }
        if (sk.heal) {
          friends.forEach(f => {
            const h = Math.round(f.maxHp * sk.heal);
            f.hp = Math.min(f.maxHp, f.hp + h);
            spawnFloatText(f.uid, `+${fmt(h)}`, 'heal');
          });
        }
        logMsg = `${actor.name} ปลดปล่อย ${sk.name} สร้างความเสียหายรวม ${fmt(totalDmg)}`;
      }
    } else {
      const actorEl = unitEl(actor.uid);
      if (actorEl) actorEl.classList.add(isAlly ? 'lunge-up' : 'lunge-down');
      playSfx('hit');
      const offMult = getOffenseMult(actor);
      const target = isAlly ? ensureValidTarget() : foes[Math.floor(Math.random() * foes.length)];
      const crit = actor.passive && Math.random() < (actor.passive.crit || 0.1);
      const raw = Math.max(10, Math.round(actor.atk * offMult * (crit ? 1.42 : 1) * (0.92 + Math.random() * 0.16)));
      const resHit = applyDamageToUnit(actor, target, raw, crit, false);
      actor.energy = Math.min(100, actor.energy + 40 + ((actor.passive && actor.passive.enBonus) || 0));
      if (actor.passive && actor.passive.drain && resHit.dmg > 0) {
        const drain = Math.round(resHit.dmg * actor.passive.drain);
        actor.hp = Math.min(actor.maxHp, actor.hp + drain);
      }
      logMsg = resHit.dodged
        ? `${target.name} หลบเงาสำเร็จและสวนกลับใส่ ${actor.name}!`
        : `${actor.name} โจมตี ${target.name} ${fmt(resHit.dmg)} ดาเมจ${crit ? ' (CRIT)' : ''}`;
    }

    actor.hasActed = true;
    const fallen = b.rewind && b.rewind.left && b.allies.some(u => u.hp <= 0 && (b.rewind.past[b.rewind.past.length - 1] || {})[u.uid] > 0);
    const saved = fallen && T.turnBack(b.rewind, b.allies);
    if (saved) {
      logMsg += ` • ${rewindLog(b, saved)}`;
      if (!simulating) rewindScene(b);
    }
    b.log = logMsg;
    b.turnPtr++;
  }

  // ---------- 3. COLLECTION TAB ----------
  function renderCollection() {
    const st = E.getState();
    const stage = $('stage');
    const activeColPack = PACKS.find(p => p.only === filterPack) || PACKS[0];
    filterPack = activeColPack.only || 'shadow';
    const packAllCards = CARDS.filter(c => !activeColPack.only || !!c[activeColPack.only]);
    const ownedCards = packAllCards.filter(c => !!st.owned[c.id]);
    const usedRarities = new Set(ownedCards.map(c => c.rarity));
    const rarities = ['All', ...Object.keys(RARITIES).reverse().filter(r => usedRarities.has(r))];
    if (filterRarity !== 'All' && !usedRarities.has(filterRarity)) filterRarity = 'All';

    stage.innerHTML = `
      <div class="section-head">
        <div>
          <div class="section-title">คลังการ์ดสะสม • ${activeColPack.name}</div>
          <div class="section-desc">แยกคลังตามซอง • แสดงเฉพาะการ์ดที่คุณครอบครอง</div>
        </div>
        <span class="wallet-pill">มีแล้ว ${ownedCards.length} / ${packAllCards.length} แบบ</span>
      </div>
      <div class="chapter-tabs" id="col-pack-tabs" style="margin-bottom:12px"></div>
      <div class="filters" id="rarity-filters"></div>
      <div class="cards-grid" id="collection-grid"></div>
    `;

    const pTabs = $('col-pack-tabs');
    PACKS.forEach((p, idx) => {
      const pKey = p.only || 'shadow';
      const pAll = CARDS.filter(c => !p.only || !!c[p.only]);
      const pOwned = pAll.filter(c => !!st.owned[c.id]);
      const btn = document.createElement('button');
      btn.className = `chapter-tab${pKey === filterPack ? ' active' : ''}`;
      btn.innerHTML = `
        <div class="chapter-tab-code">PACK ${idx + 1} • ${pOwned.length}/${pAll.length} ใบ</div>
        <div class="chapter-tab-name">${p.name}</div>
      `;
      btn.addEventListener('click', () => {
        filterPack = pKey;
        filterRarity = 'All';
        renderCollection();
      });
      pTabs.appendChild(btn);
    });

    const rf = $('rarity-filters');
    for (const r of rarities) {
      const b = document.createElement('button');
      b.className = `chip${filterRarity === r ? ' active' : ''}`;
      b.textContent = r === 'All' ? `ทั้งหมด (${ownedCards.length})` : `Grade ${RARITIES[r].grade} • ${RARITIES[r].label}`;
      b.addEventListener('click', () => { filterRarity = r; renderCollection(); });
      rf.appendChild(b);
    }

    const list = ownedCards
      .filter(c => filterRarity === 'All' || c.rarity === filterRarity)
      .sort((a, b) => RARITIES[b.rarity].rank - RARITIES[a.rarity].rank);

    const grid = $('collection-grid');
    if (list.length === 0) {
      grid.innerHTML = `
        <div style="grid-column:1/-1;padding:36px 20px;text-align:center;border-radius:20px;background:var(--surface);border:1px dashed var(--border-strong);color:var(--muted)">
          <div style="font-size:15px;font-weight:800;color:var(--text);margin-bottom:6px">ยังไม่มีการ์ดจาก ${activeColPack.name}</div>
          <div style="font-size:13px;margin-bottom:14px">ไปเปิดซองนี้เพื่อเริ่มสะสมกันเลย</div>
          <button class="btn btn-primary btn-sm" id="col-go-packs">ไปเปิดซอง ${activeColPack.name}</button>
        </div>
      `;
      $('col-go-packs')?.addEventListener('click', () => {
        const pIdx = PACKS.findIndex(p => p.only === filterPack);
        if (pIdx >= 0) activePackIdx = pIdx;
        switchTab('packs');
      });
      return;
    }

    for (const c of list) {
      grid.appendChild(createCardEl(c.id, {
        unowned: false,
        packBorder: activeColPack.gradient,
        onClick: () => openInspectModal(c.id),
      }));
    }
  }

  // ---------- 3D INSPECT MODAL (Pure Collectible + Pinterest Art) ----------
  function openInspectModal(cardId, silent = false) {
    if (!silent) playSfx('inspect');
    const card = BY_ID[cardId];
    const r = RARITIES[card.rarity];
    const st = E.getState();
    const own = st.owned[cardId];
    const spare = own ? own.copies - 1 : 0;

    const overlay = $('inspect-overlay');
    const modal = $('inspect-modal');
    overlay.classList.remove('hidden');
    const showShiny = E.canShiny(cardId) || !!(own && own.shiny);
    if (showShiny) warmShinyClip(card, card.shinyVideo, true);

    modal.innerHTML = `
      <div class="tilt-stage" id="inspect-stage">
        <div class="tilt-card-wrap" id="inspect-tilt"></div>
      </div>
      <div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
          <span class="grade-badge tier-${r.grade}" style="width:auto;padding:0 12px;height:28px;font-size:14px">${r.grade}</span>
          <div class="inspect-actions">
            <button class="card-zoom-btn" id="ins-zoom" title="ขยายดูการ์ด" aria-label="ขยายดูการ์ด">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="15 3 21 3 21 9"/>
                <polyline points="9 21 3 21 3 15"/>
                <line x1="21" y1="3" x2="14" y2="10"/>
                <line x1="3" y1="21" x2="10" y2="14"/>
              </svg>
            </button>
            <button class="btn btn-sm" id="inspect-x">ปิด</button>
          </div>
        </div>
        <h2 style="font-size:24px;margin:12px 0 4px">${card.name}</h2>
        <div style="color:var(--muted);font-weight:700;font-size:14px;margin-bottom:14px">
          ${own ? `มีทั้งหมด ${own.copies} ใบ` : 'ยังไม่ครอบครอง'}
        </div>
        <div class="stat-bars">
          <div class="stat-row"><span>เกรดการ์ด</span><strong>${r.grade}</strong></div>
          <div class="stat-row"><span>ประเภทการ์ด</span><strong>${E.isPassiveCard(cardId) ? 'การ์ดพาสซีพ (ไม่มีค่าพลัง • ใช้ได้ 1 ครั้ง)' : 'ตัวละครสายต่อสู้'}</strong></div>
          ${!E.isPassiveCard(cardId) && own ? (() => {
            const fi = E.getFatigueInfo(cardId);
            return `<div class="stat-row" style="align-items:center"><span>${fi.sanity ? 'ค่าสติ' : card.shadow ? 'พลังงาน' : 'ความเหนื่อยล้า'}</span><span style="display:inline-flex;align-items:center;gap:10px">${buildFatigueRing(fi, 22, true, cardId)}</span></div>`;
          })() : ''}
          <div class="stat-row"><span>Passive</span><strong>${card.passive ? card.passive.name : '-'}</strong></div>
          <div class="stat-row"><span>มูลค่าขายคืน (ต่อใบ)</span><strong style="color:var(--gold)">${fmt(r.sellCoins)} เหรียญ</strong></div>
          <div class="stat-row"><span>สถานะ</span><strong>${own ? (own.shiny ? 'Shiny Foil' : 'ครอบครองแล้ว') : 'ยังไม่มีในคลัง'}</strong></div>
        </div>
        <div class="inspect-buttons">
          <button class="btn btn-sm" id="ins-flip">พลิกดูหลังการ์ด (Passive)</button>
          ${showShiny && (card.shinyImg || card.shinyVideo) ? '<button class="btn btn-sm btn-gold" id="ins-shiny-preview">ดูภาพ Shiny</button>' : ''}
          ${own && !E.isPassiveCard(cardId) && E.getFatigue(cardId) > 0 ? `<button class="btn btn-sm btn-gold" id="ins-rest">${card.madoka ? 'ฟื้นสติทันที' : 'พักฟื้นทันที'} (${E.REST_CARD_COST} เหรียญ)</button>` : ''}
          ${own ? `
            <button class="btn btn-sm btn-primary" id="ins-sell">
              ${spare > 0 ? `ขายใบซ้ำ ${spare} ใบ (+${fmt(r.sellCoins * spare)})` : `ขายใบนี้ (+${fmt(r.sellCoins)})`}
            </button>
            <button class="btn btn-sm" id="ins-lock">${own.locked ? 'ปลดล็อก' : 'ล็อกการ์ด'}</button>
          ` : ''}
        </div>
        ${card.credit ? `<div class="card-credit" style="margin-top:10px;font-size:11px;color:var(--muted)">${card.credit}</div>` : ''}
      </div>
    `;

    const wrap = $('inspect-tilt');
    const cardPack = PACKS.find(pk => pk.only && card[pk.only]) || PACKS[0];
    const activeBorder = (cardPack && cardPack.gradient) || 'linear-gradient(145deg, #27272a, #18181b, #09090b)';
    const backArtImg = card.backImg ? card.backImg : card.id === 'madoka_goddess'
      ? 'assets/madoka_pack_back.png?v=2'
      : card.id === 'homura_devil'
      ? 'assets/homura_devil_back.jpg'
      : card.madoka
        ? 'assets/madoka_pack.png?v=2'
        : 'assets/shadow_back.png';
    // The Shiny version of a card can have its own back, moving or still; the normal version keeps the still one
    const backArtHtml = (shiny) => shiny && card.shinyBackVideo
      ? `<video class="card-back-art" ${clipAttr(card.shinyBackVideo)} poster="${card.shinyBackPoster || backArtImg}" autoplay loop muted playsinline preload="auto"></video>`
      : `<img class="card-back-art" src="${(shiny && card.shinyBackPoster) || backArtImg}" alt="${cardPack.name} Back" />`;
    const p = card.passive || { name: 'None', desc: 'ไม่มีความสามารถติดตัว' };
    const sk = card.skill || null;
    const pTags = [];
    if (p.crit) pTags.push(`CRIT +${Math.round(p.crit * 100)}%`);
    if (p.drain) pTags.push(`ดูดเลือด +${Math.round(p.drain * 100)}%`);
    if (p.evadeChance) pTags.push(`หลบหลีก +${Math.round(p.evadeChance * 100)}%`);
    if (p.ambush) pTags.push(`ซุ่มโจมตี +${Math.round(p.ambush * 100)}%`);
    if (p.selfBurn) pTags.push(`เผาตัวเอง +${Math.round((p.burnAtkBonus || 0) * 100)}% ATK`);
    if (p.fierceBonus) pTags.push(`จู่โจม +${Math.round(p.fierceBonus * 100)}%`);
    if (p.reflect) pTags.push(`สะท้อน ${Math.round(p.reflect * 100)}%`);
    if (p.foresightStart) pTags.push('พยากรณ์ FORESIGHT');
    if (p.teamAtkAura) pTags.push(`บัพทีม +${Math.round(p.teamAtkAura * 100)}% ATK`);
    if (p.dangerSense) pTags.push(`กันสกิล ${Math.round(p.dangerSense * 100)}%`);
    if (p.guard) pTags.push(`ลดดาเมจ ${Math.round(p.guard * 100)}%`);

    const flipInner = document.createElement('div');
    flipInner.className = 'flip-card-inner';
    flipInner.innerHTML = `
      <div class="flip-face front" id="inspect-front"></div>
      <div class="flip-face back" style="--pack-border:${activeBorder}">
        <div class="card-back-inner" id="card-back-inner">
          ${backArtHtml(!!(own && own.shiny))}
          <div class="card-back-tap-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/>
              <circle cx="12" cy="12" r="2.8"/>
            </svg>
          </div>
          <div class="card-back-passive-layer">
            <div>
              <div class="cb-head">
                <span class="cb-label">CARD BACK • PASSIVE</span>
                <span class="grade-badge tier-${r.grade}" style="width:auto;padding:0 8px;height:20px;font-size:11px">${r.grade}</span>
              </div>
              <div class="cb-card-name" style="margin-top:6px">${card.name}</div>
            </div>

            <div class="cb-scroll" id="cb-scroll">
              <div class="cb-box">
                <div class="cb-box-tag">PASSIVE ABILITY</div>
                <div class="cb-box-title">${p.name}</div>
                <div class="cb-box-desc">${p.desc}</div>
                ${pTags.length > 0 ? `<div class="cb-tags">${pTags.map(t => `<span class="cb-tag">${t}</span>`).join('')}</div>` : ''}
              </div>

              ${sk ? `
                <div class="cb-box">
                  <div class="cb-box-tag" style="color:#a78bfa">ACTIVE SKILL</div>
                  <div class="cb-box-title">${sk.name}</div>
                  <div class="cb-box-desc">${sk.desc}</div>
                </div>
              ` : ''}
            </div>

            <div class="cb-foot"><span class="cb-more">เลื่อนขึ้นลงเพื่ออ่านต่อ • </span>กดอีกครั้งเพื่อซ่อน</div>
          </div>
        </div>
      </div>
    `;
    wrap.appendChild(flipInner);
    flipInner.querySelector('#inspect-front').appendChild(createCardEl(cardId, { unowned: !own, packBorder: activeBorder }));

    // Effortless 360-degree 3D drag spin anywhere on stage + inertia + click back for Passive + expand icon for zoom
    const stage3d = $('inspect-stage');
    let rotY = 0;
    let rotX = 0;
    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let velX = 0;
    let baseY = 0;
    let baseX = 0;
    let previewingShiny = !!(own && own.shiny);

    function isShowingBack() {
      const norm = ((rotY % 360) + 360) % 360;
      return norm > 90 && norm < 270;
    }

    function updateFlipBtnLabel() {
      const flipBtn = $('ins-flip');
      if (!flipBtn) return;
      flipBtn.textContent = isShowingBack() ? 'พลิกดูหน้าการ์ด' : 'พลิกดูหลังการ์ด (Passive)';
    }

    function applyCard3D() {
      flipInner.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`;
      updateFlipBtnLabel();
    }

    function toggleCardFlip() {
      playSfx('inspect');
      rotY = Math.round(rotY / 180) * 180 + 180;
      rotX = 0;
      applyCard3D();
    }

    function openCardZoom() {
      playSfx('inspect');
      const zoomEl = document.createElement('div');
      zoomEl.className = 'card-zoom-overlay';
      zoomEl.innerHTML = `<div class="card-zoom-box" id="card-zoom-box"></div>`;
      const box = zoomEl.querySelector('#card-zoom-box');
      const zoomedCard = createCardEl(cardId, {
        unowned: !own && !previewingShiny,
        isShiny: previewingShiny,
        packBorder: activeBorder,
        entry: previewingShiny ? { copies: own ? own.copies : 1, shiny: true, locked: own ? own.locked : false } : own,
      });
      box.appendChild(zoomedCard);
      const closeBtn = document.createElement('button');
      closeBtn.className = 'btn btn-sm';
      closeBtn.textContent = 'ปิดการซูม';
      box.appendChild(closeBtn);
      const closeZoom = () => { playSfx('close'); zoomEl.remove(); syncShinyClips(); };
      zoomEl.addEventListener('click', (ev) => {
        if (ev.target === zoomEl || ev.target === closeBtn || zoomedCard.contains(ev.target)) closeZoom();
      });
      document.body.appendChild(zoomEl);
      syncShinyClips();
    }

    // Long text on the back: dragging up or down over it scrolls, dragging sideways still turns the card
    const textBox = flipInner.querySelector('#cb-scroll');
    let reading = null;   // where a drag that began on the text started
    let scrolling = false;
    let scrollV = 0;
    let scrollGlide = 0;
    const markText = () => {
      const rest = textBox.scrollHeight - textBox.clientHeight;
      textBox.classList.toggle('long', rest > 2);
      textBox.classList.toggle('more-up', rest > 2 && textBox.scrollTop > 2);
      textBox.classList.toggle('more-down', rest > 2 && textBox.scrollTop < rest - 2);
    };
    textBox.addEventListener('scroll', markText, { passive: true });
    new ResizeObserver(() => requestAnimationFrame(markText)).observe(textBox);
    document.fonts?.ready.then(markText);

    stage3d.addEventListener('pointerdown', (e) => {
      cancelAnimationFrame(scrollGlide);
      scrolling = false;
      reading = textBox.classList.contains('long') && isShowingBack() && textBox.contains(e.target) ? { top: textBox.scrollTop, y: e.clientY, at: performance.now() } : null;
      scrollV = 0;
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      lastX = e.clientX;
      velX = 0;
      baseY = rotY;
      baseX = rotX;
      flipInner.classList.add('dragging');
      stage3d.setPointerCapture(e.pointerId);
    });

    stage3d.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const far = Math.abs(dx) > 5 || Math.abs(dy) > 5;
      if (reading && !moved && far) scrolling = Math.abs(dy) > Math.abs(dx);
      if (far) moved = true;
      if (reading && !moved) return; // not clear yet which way the finger is going
      if (scrolling) {
        const now = performance.now();
        scrollV = scrollV * 0.6 + (reading.y - e.clientY) / Math.max(1, now - reading.at) * 0.4; // px per ms
        reading.y = e.clientY;
        reading.at = now;
        textBox.scrollTop = reading.top - dy;
        return;
      }
      rotY = baseY + dx * 0.72;
      rotX = Math.max(-26, Math.min(26, baseX - dy * 0.30));
      applyCard3D();
    });

    function endCardSpin() {
      if (!dragging) return;
      dragging = false;
      flipInner.classList.remove('dragging');
      if (scrolling) { // let go: the text glides to a stop
        scrolling = false;
        let v = performance.now() - reading.at > 80 ? 0 : scrollV;
        let last = performance.now();
        const glide = (now) => {
          const dt = Math.max(0, Math.min(40, now - last));
          last = now;
          textBox.scrollTop += v * dt;
          v *= Math.exp(-dt / 260);
          if (Math.abs(v) > 0.02 && textBox.isConnected) scrollGlide = requestAnimationFrame(glide);
        };
        scrollGlide = requestAnimationFrame(glide);
        return;
      }
      if (!moved) {
        if (isShowingBack()) {
          playSfx('inspect');
          flipInner.querySelector('#card-back-inner')?.classList.toggle('show-passive');
          textBox.scrollTop = 0;
          markText();
        }
        return;
      }
      rotX = 0;
      applyCard3D();
    }

    stage3d.addEventListener('pointerup', endCardSpin);
    stage3d.addEventListener('pointercancel', endCardSpin);
    $('ins-flip')?.addEventListener('click', toggleCardFlip);
    $('ins-zoom')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openCardZoom();
    });

    $('ins-shiny-preview')?.addEventListener('click', () => {
      playSfx('inspect');
      previewingShiny = !previewingShiny;
      const frontHost = flipInner.querySelector('#inspect-front');
      if (frontHost) {
        frontHost.innerHTML = '';
        frontHost.appendChild(createCardEl(cardId, {
          unowned: !own && !previewingShiny,
          isShiny: previewingShiny,
          packBorder: activeBorder,
          entry: previewingShiny ? { copies: own ? own.copies : 1, shiny: true, locked: own ? own.locked : false } : own,
        }));
      }
      if (card.shinyBackVideo || card.shinyBackPoster) {
        flipInner.querySelector('.card-back-art').outerHTML = backArtHtml(previewingShiny);
        syncShinyClips();
      }
      const btn = $('ins-shiny-preview');
      if (btn) btn.textContent = previewingShiny ? 'ดูภาพปกติ' : 'ดูภาพ Shiny';
    });

    $('inspect-x').addEventListener('click', () => overlay.classList.add('hidden'));
    $('ins-rest')?.addEventListener('click', async () => {
      const res = await E.restCard(cardId);
      playSfx(res.ok ? 'heal' : 'locked');
      toast(res.ok ? `${card.madoka ? 'ฟื้นสติ' : 'พักฟื้น'} ${card.name} กลับมา${card.madoka ? 'มีสติ' : 'พร้อมรบ'}เต็มร้อย (-${res.cost} เหรียญ)` : res.message);
      updateHUD();
      openInspectModal(cardId, true);
      render();
    });
    if (own) {
      $('ins-sell').addEventListener('click', async (e) => {
        e.currentTarget.disabled = true;
        const res = await E.sellCard(cardId, 'coins', spare < 1);
        playSfx(res.ok ? 'sell' : 'locked');
        toast(res.ok ? `ขายการ์ด ${res.count} ใบ รับ +${fmt(res.gain)} เหรียญ` : res.message);
        updateHUD();
        if (res.removed) overlay.classList.add('hidden');
        else openInspectModal(cardId, true);
        // Dev/Preview hook to test S & SS reveal VFX directly without spending coins
  window.previewRevealVfx = (cardId) => {
    const card = BY_ID[cardId] || CARDS[0];
    const r = RARITIES[card.rarity];
    const pack = PACKS[0];
    const overlay = $('reveal-overlay');
    const container = $('reveal-container');
    overlay.classList.remove('hidden');
    container.className = '';
    const isSS = r.rank >= 6; // Secret, SS and SSS
    const isS = r.grade === 'S';
    const washBg = isSS
      ? 'radial-gradient(circle at 50% 45%, rgba(232,121,249,0.68), rgba(168,85,247,0.42) 38%, rgba(56,189,248,0.24) 64%, transparent 86%)'
      : 'radial-gradient(circle at 50% 45%, rgba(254,240,138,0.62), rgba(245,158,11,0.36) 46%, transparent 82%)';
    const rayColor = isSS ? 'rgba(232,121,249,0.52)' : 'rgba(250,204,21,0.56)';
    const rayColor2 = isSS ? 'rgba(56,189,248,0.44)' : 'rgba(254,240,138,0.38)';
    container.innerHTML = `
      <div class="pack-stage ${isSS ? 'impact-shake-ss' : 'impact-shake'}" id="pack-stage">
        <div class="stage-wash on" style="background:${washBg}"></div>
        <div class="fx-rays on${isSS ? ' rays-fast' : ''}" style="--ray-c:${rayColor}"></div>
        <div class="fx-rays-2 on" style="--ray-c2:${rayColor2}"></div>
        <div class="fx-shockwave ${isSS ? 'tier-ss' : 'tier-s'} go"></div>
        ${isSS ? '<div class="fx-shockwave tier-ss delay-1 go"></div><div class="fx-shockwave tier-ss delay-2 go"></div>' : ''}
        <div class="fx-tier-banner ${isSS ? 'tier-ss' : 'tier-s'} on">${isSS ? (r.grade === 'SECRET' ? 'SECRET' : r.grade === 'SSS' ? 'ULTIMATE • SSS' : 'MYTHIC • SS') : 'LEGEND • S'}</div>
        <div class="fx-flash ${isSS ? 'boom-ss' : 'boom-s'}"></div>
        <canvas class="fx-canvas" id="fx-canvas"></canvas>
        <div class="stage-topbar">
          <button class="btn btn-sm" id="st-skip">ปิด</button>
          <span class="wallet-pill">VFX PREVIEW • ${r.grade}</span>
        </div>
        <div class="stage-center">
          <div class="slab-reveal-box">
            <div class="reveal-glow-ring${isSS ? ' glow-ss' : ''} on" style="background:${isSS ? 'linear-gradient(135deg,#f43f5e,#a855f7,#38bdf8,#fde047)' : 'linear-gradient(135deg,#fef08a,#f59e0b,#ea580c)'}"></div>
            <div id="slab-mount"></div>
          </div>
        </div>
        <div class="reveal-sheet show">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
            <div>
              <div style="font-weight:900;font-size:17px">${card.name}</div>
              <div style="display:flex;align-items:center;gap:6px;margin-top:3px;font-size:12px">
                <span class="grade-badge" style="background:${r.color};color:#fff;border:none">${r.grade}</span>
                <span style="color:var(--muted);font-weight:700">${r.label} • การ์ดใหม่</span>
              </div>
            </div>
            <div style="text-align:right">
              <div style="font-size:11px;color:var(--muted)">มูลค่าขายคืน</div>
              <div style="font-weight:900;color:var(--gold)">${fmt(r.sellCoins)} เหรียญ</div>
            </div>
          </div>
        </div>
      </div>
    `;
    $('slab-mount').appendChild(createCardEl(card.id, { badge: 'NEW!', packBorder: pack.gradient, entry: { copies: 1, shiny: false } }));
    $('st-skip')?.addEventListener('click', () => overlay.classList.add('hidden'));
    $('pack-stage')?.addEventListener('click', () => playSfx(isSS ? 'mythic' : 'legend'));
    playSfx(isSS ? 'mythic' : 'legend');
    fireRevealBurst($('fx-canvas'), r.grade, r.color);
  };

  render();
      });
      $('ins-lock').addEventListener('click', async () => {
        const res = await E.toggleLock(cardId);
        if (!res.ok) toast(res.message);
        openInspectModal(cardId, true);
        // Dev/Preview hook to test S & SS reveal VFX directly without spending coins
  window.previewRevealVfx = (cardId) => {
    const card = BY_ID[cardId] || CARDS[0];
    const r = RARITIES[card.rarity];
    const pack = PACKS[0];
    const overlay = $('reveal-overlay');
    const container = $('reveal-container');
    overlay.classList.remove('hidden');
    container.className = '';
    const isSS = r.rank >= 6; // Secret, SS and SSS
    const isS = r.grade === 'S';
    const washBg = isSS
      ? 'radial-gradient(circle at 50% 45%, rgba(232,121,249,0.68), rgba(168,85,247,0.42) 38%, rgba(56,189,248,0.24) 64%, transparent 86%)'
      : 'radial-gradient(circle at 50% 45%, rgba(254,240,138,0.62), rgba(245,158,11,0.36) 46%, transparent 82%)';
    const rayColor = isSS ? 'rgba(232,121,249,0.52)' : 'rgba(250,204,21,0.56)';
    const rayColor2 = isSS ? 'rgba(56,189,248,0.44)' : 'rgba(254,240,138,0.38)';
    container.innerHTML = `
      <div class="pack-stage ${isSS ? 'impact-shake-ss' : 'impact-shake'}" id="pack-stage">
        <div class="stage-wash on" style="background:${washBg}"></div>
        <div class="fx-rays on${isSS ? ' rays-fast' : ''}" style="--ray-c:${rayColor}"></div>
        <div class="fx-rays-2 on" style="--ray-c2:${rayColor2}"></div>
        <div class="fx-shockwave ${isSS ? 'tier-ss' : 'tier-s'} go"></div>
        ${isSS ? '<div class="fx-shockwave tier-ss delay-1 go"></div><div class="fx-shockwave tier-ss delay-2 go"></div>' : ''}
        <div class="fx-tier-banner ${isSS ? 'tier-ss' : 'tier-s'} on">${isSS ? (r.grade === 'SECRET' ? 'SECRET' : r.grade === 'SSS' ? 'ULTIMATE • SSS' : 'MYTHIC • SS') : 'LEGEND • S'}</div>
        <div class="fx-flash ${isSS ? 'boom-ss' : 'boom-s'}"></div>
        <canvas class="fx-canvas" id="fx-canvas"></canvas>
        <div class="stage-topbar">
          <button class="btn btn-sm" id="st-skip">ปิด</button>
          <span class="wallet-pill">VFX PREVIEW • ${r.grade}</span>
        </div>
        <div class="stage-center">
          <div class="slab-reveal-box">
            <div class="reveal-glow-ring${isSS ? ' glow-ss' : ''} on" style="background:${isSS ? 'linear-gradient(135deg,#f43f5e,#a855f7,#38bdf8,#fde047)' : 'linear-gradient(135deg,#fef08a,#f59e0b,#ea580c)'}"></div>
            <div id="slab-mount"></div>
          </div>
        </div>
        <div class="reveal-sheet show">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
            <div>
              <div style="font-weight:900;font-size:17px">${card.name}</div>
              <div style="display:flex;align-items:center;gap:6px;margin-top:3px;font-size:12px">
                <span class="grade-badge" style="background:${r.color};color:#fff;border:none">${r.grade}</span>
                <span style="color:var(--muted);font-weight:700">${r.label} • การ์ดใหม่</span>
              </div>
            </div>
            <div style="text-align:right">
              <div style="font-size:11px;color:var(--muted)">มูลค่าขายคืน</div>
              <div style="font-weight:900;color:var(--gold)">${fmt(r.sellCoins)} เหรียญ</div>
            </div>
          </div>
        </div>
      </div>
    `;
    $('slab-mount').appendChild(createCardEl(card.id, { badge: 'NEW!', packBorder: pack.gradient, entry: { copies: 1, shiny: false } }));
    $('st-skip')?.addEventListener('click', () => overlay.classList.add('hidden'));
    $('pack-stage')?.addEventListener('click', () => playSfx(isSS ? 'mythic' : 'legend'));
    playSfx(isSS ? 'mythic' : 'legend');
    fireRevealBurst($('fx-canvas'), r.grade, r.color);
  };

  render();
      });
    }
  }
  $('inspect-close-bg').addEventListener('click', () => {
    playSfx('close');
    $('inspect-overlay').classList.add('hidden');
  });

  // ---------- 4. AUCTION HOUSE TAB ----------
  function formatTimeLeft(expiresAt) {
    const remMs = Math.max(0, expiresAt - Date.now());
    const totalMin = Math.ceil(remMs / 60000);
    const hrs = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    if (hrs > 0) return `เหลือ ${hrs} ชม. ${mins} นาที`;
    return `เหลือ ${mins} นาที`;
  }

  let marketLoading = false;
  async function loadMarket(force) {
    if (marketLoading) return;
    marketLoading = true;
    const res = await E.ensureMarketAuctions(force);
    if (!res.ok) toast(res.message);
    if (res.ok && currentTab === 'auction') renderAuction();
    marketLoading = false;
  }

  function renderAuction() {    const st = E.getState();
    const myList = st.myAuctions || [];
    const activeMine = myList.filter(a => a.status === 'active');
    const market = st.marketAuctions;
    const listableIds = Object.keys(st.owned).filter(id => BY_ID[id] && !st.owned[id].locked);

    const stage = $('stage');
    stage.innerHTML = `
      <div class="section-head">
        <div>
          <div class="section-title">ประมูลการ์ด (Auction House)</div>
          <div class="section-desc">ซื้อขายการ์ดกับผู้เล่นคนอื่น ตั้งขายได้ครั้งละ 24 ชั่วโมง</div>
        </div>
        <span class="wallet-pill">กำลังลงประมูล ${activeMine.length} รายการ</span>
      </div>

      <div class="auction-rule-bar">
        <span>ค่าธรรมเนียมลงประมูล: <strong style="color:var(--gold)">${fmt(E.AUCTION_FEE)} เหรียญ</strong></span>
        <span>ระยะเวลาประมูล: <strong style="color:var(--text)">1 วัน (24 ชั่วโมง)</strong></span>
        <span>เมื่อขายได้: <strong style="color:var(--text)">รับราคาขายเต็ม แต่ไม่คืนค่าธรรมเนียม</strong></span>
        <span>หากหมดเวลาไม่มีผู้ซื้อ: <strong style="color:#22c55e">คืนการ์ด + คืนเงิน ${fmt(E.AUCTION_FEE)} เหรียญเต็มจำนวน</strong></span>
      </div>

      <section class="auction-create-box">
        <div class="bento-head" style="margin-bottom:4px">
          <div class="bento-title">ลงประมูลการ์ดของคุณ</div>
          <div class="bento-sub">ค่าธรรมเนียม ${fmt(E.AUCTION_FEE)} เหรียญ / รายการ</div>
        </div>
        ${listableIds.length > 0 ? `
          <div class="auction-form-row">
            <select class="auction-select" id="auc-card-select">
              ${listableIds.map(id => {
                const c = BY_ID[id];
                const own = st.owned[id];
                const r = RARITIES[c.rarity];
                return `<option value="${id}">[${r.grade} • ${r.label}] ${c.name}${own.shiny ? ' (SHINY)' : ''} — มี x${own.copies} ใบ</option>`;
              }).join('')}
            </select>
            <input class="auction-input" id="auc-price-input" type="number" min="100" max="999999" step="50" value="5000" placeholder="ตั้งราคาขาย (เหรียญ)" />
            <button class="btn btn-primary" id="btn-list-auction">ลงประมูล (-${fmt(E.AUCTION_FEE)} เหรียญ)</button>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">
            <button class="chip" data-quick-price="500">500 เหรียญ</button>
            <button class="chip" data-quick-price="1500">1,500 เหรียญ</button>
            <button class="chip" data-quick-price="3000">3,000 เหรียญ</button>
            <button class="chip" data-quick-price="5000">5,000 เหรียญ</button>
          </div>
          <div class="auction-net" id="auc-net" role="status"></div>
        ` : `
          <div style="padding:10px 0;font-size:13px;color:var(--muted)">
            ยังไม่มีการ์ดที่พร้อมลงประมูล (ต้องมีการ์ดที่ปลดล็อกแล้วอย่างน้อย 1 ใบในคลัง)
          </div>
        `}
      </section>

      <section class="bento-card" style="margin-bottom:18px">
        <div class="bento-head">
          <div class="bento-title">รายการประมูลของคุณ</div>
          <div class="bento-sub">${myList.length > 0 ? `${activeMine.length} กำลังเปิดประมูล` : 'ยังไม่มีรายการประมูล'}</div>
        </div>
        <div class="auction-grid" id="my-auction-grid"></div>
      </section>

      <section class="bento-card">
        <div class="bento-head">
          <div>
            <div class="bento-title">ตลาดประมูลการ์ด</div>
            <div class="bento-sub">การ์ดที่ผู้เล่นคนอื่นลงขาย • คลิกการ์ดเพื่อดู 3D หรือกดซื้อทันที</div>
          </div>
          <button class="btn btn-sm" id="btn-refresh-market">รีเฟรชตลาด</button>
        </div>
        <div class="auction-grid" id="market-auction-grid"></div>
      </section>
    `;

    stage.querySelectorAll('[data-quick-price]').forEach(btn => {
      btn.addEventListener('click', () => {
        const inp = $('auc-price-input');
        if (inp) inp.value = btn.dataset.quickPrice;
        showNet();
      });
    });

    // What the seller really gains, since the fee is kept when the card is sold
    const showNet = () => {
      const net = Number($('auc-price-input').value || 0) - E.AUCTION_FEE;
      $('auc-net').textContent = net > 0
        ? `ถ้าขายได้ กำไรหลังหักค่าธรรมเนียม ${fmt(net)} เหรียญ`
        : `ราคานี้ขายได้ก็ไม่คุ้มค่าธรรมเนียม (${fmt(net)} เหรียญ)`;
      $('auc-net').classList.toggle('loss', net <= 0);
    };
    if ($('auc-price-input')) {
      $('auc-price-input').addEventListener('input', showNet);
      showNet();
    }

    $('btn-list-auction')?.addEventListener('click', async () => {
      const cardId = $('auc-card-select')?.value;
      const price = Number($('auc-price-input')?.value || 0);
      const res = await E.listCardForAuction(cardId, price);
      if (!res.ok) {
        playSfx('locked');
        toast(res.message);
        return;
      }
      playSfx('sell');
      toast(`ลงประมูล ${BY_ID[cardId].name} ราคา ${fmt(price)} เหรียญแล้ว (หักค่าธรรมเนียม ${fmt(E.AUCTION_FEE)} เหรียญ • หมดเวลาใน 24 ชม.)`);
      updateHUD();
      renderAuction();
    });

    const myGrid = $('my-auction-grid');
    if (myList.length === 0) {
      myGrid.innerHTML = '<div style="grid-column:1/-1;color:var(--muted);font-size:13px;padding:6px 0">คุณยังไม่ได้ลงประมูลการ์ด — เลือกการ์ดด้านบนเพื่อเริ่มลงประมูลได้เลย</div>';
    } else {
      myList.slice(0, 12).forEach(item => {
        if (!BY_ID[item.cardId]) return;
        const box = document.createElement('div');
        box.className = 'auction-item';
        box.appendChild(createCardEl(item.cardId, {
          entry: { copies: 1, shiny: item.isShiny, locked: false },
          badge: { active: 'AUCTION', sold: 'ขายแล้ว' }[item.status] || 'คืนแล้ว',
          onClick: () => openInspectModal(item.cardId),
        }));
        const statusTxt = item.status === 'active'
          ? formatTimeLeft(item.expiresAt)
          : item.status === 'sold' ? `ขายแล้ว • ได้รับ ${fmt(item.price)} เหรียญ`
          : 'หมดเวลา 1 วัน • คืนการ์ด + เงินแล้ว';
        box.insertAdjacentHTML('beforeend', `
          <div class="auction-item-meta">
            <span>ราคาตั้งขาย</span>
            <span class="auction-price">${fmt(item.price)} เหรียญ</span>
          </div>
          <div class="auction-item-meta">
            <span>ค่าธรรมเนียมมัดจำ</span>
            <span>${fmt(item.fee)} เหรียญ</span>
          </div>
          <div class="auction-status-pill${item.status === 'active' ? '' : ' refunded'}" style="text-align:center">${statusTxt}</div>
        `);
        myGrid.appendChild(box);
      });
    }

    const mGrid = $('market-auction-grid');
    const available = market.filter(m => !m.sold && BY_ID[m.cardId]);
    if (available.length === 0) {
      mGrid.innerHTML = '<div style="grid-column:1/-1;color:var(--muted);font-size:13px;padding:6px 0">ยังไม่มีผู้เล่นคนอื่นลงขายการ์ดตอนนี้ — ลองกดรีเฟรชอีกครั้งภายหลัง</div>';
    } else {
      available.forEach(item => {
        const box = document.createElement('div');
        box.className = 'auction-item';
        box.appendChild(createCardEl(item.cardId, {
          entry: { copies: 1, shiny: item.isShiny, locked: false },
          badge: item.isShiny ? 'SHINY' : null,
          onClick: () => openInspectModal(item.cardId),
        }));
        box.insertAdjacentHTML('beforeend', `
          <div class="auction-item-meta">
            <span>ผู้ขาย: ${item.seller}</span>
            <span>${formatTimeLeft(item.expiresAt)}</span>
          </div>
          <div class="auction-item-meta" style="align-items:center">
            <span class="auction-price">${fmt(item.price)} เหรียญ</span>
            <button class="btn btn-sm btn-primary" data-buy-mkt="${item.id}">ซื้อเลย</button>
          </div>
        `);
        mGrid.appendChild(box);
      });
    }

    mGrid.querySelectorAll('[data-buy-mkt]').forEach(btn => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        const res = await E.buyMarketAuction(btn.dataset.buyMkt);
        btn.disabled = false;
        if (!res.ok) {
          playSfx('locked');
          toast(res.message);
          if (res.state) renderAuction(); // someone else was faster: show what is left
          return;
        }
        playSfx('sell');
        toast(`ประมูลซื้อ ${BY_ID[res.item.cardId].name} สำเร็จ!`);
        updateHUD();
        renderAuction();
      });
    });

    $('btn-refresh-market')?.addEventListener('click', () => {
      loadMarket(true);
    });
  }

  // ---------- NAVIGATION & THEME ----------
  function switchTab(tab) {
    if (tab !== 'stage') activeBattle = null;
    currentTab = tab;
    if (tab === 'auction') loadMarket(true); // other players list and buy all the time
    document.querySelectorAll('.sb-cat-card[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    if (window.innerWidth <= 960) $('app-shell')?.classList.add('sb-collapsed');
    syncBgm();
    // Dev/Preview hook to test S & SS reveal VFX directly without spending coins
  window.previewRevealVfx = (cardId) => {
    const card = BY_ID[cardId] || CARDS[0];
    const r = RARITIES[card.rarity];
    const pack = PACKS[0];
    const overlay = $('reveal-overlay');
    const container = $('reveal-container');
    overlay.classList.remove('hidden');
    container.className = '';
    const isSS = r.rank >= 6; // Secret, SS and SSS
    const isS = r.grade === 'S';
    const washBg = isSS
      ? 'radial-gradient(circle at 50% 45%, rgba(232,121,249,0.68), rgba(168,85,247,0.42) 38%, rgba(56,189,248,0.24) 64%, transparent 86%)'
      : 'radial-gradient(circle at 50% 45%, rgba(254,240,138,0.62), rgba(245,158,11,0.36) 46%, transparent 82%)';
    const rayColor = isSS ? 'rgba(232,121,249,0.52)' : 'rgba(250,204,21,0.56)';
    const rayColor2 = isSS ? 'rgba(56,189,248,0.44)' : 'rgba(254,240,138,0.38)';
    container.innerHTML = `
      <div class="pack-stage ${isSS ? 'impact-shake-ss' : 'impact-shake'}" id="pack-stage">
        <div class="stage-wash on" style="background:${washBg}"></div>
        <div class="fx-rays on${isSS ? ' rays-fast' : ''}" style="--ray-c:${rayColor}"></div>
        <div class="fx-rays-2 on" style="--ray-c2:${rayColor2}"></div>
        <div class="fx-shockwave ${isSS ? 'tier-ss' : 'tier-s'} go"></div>
        ${isSS ? '<div class="fx-shockwave tier-ss delay-1 go"></div><div class="fx-shockwave tier-ss delay-2 go"></div>' : ''}
        <div class="fx-tier-banner ${isSS ? 'tier-ss' : 'tier-s'} on">${isSS ? (r.grade === 'SECRET' ? 'SECRET' : r.grade === 'SSS' ? 'ULTIMATE • SSS' : 'MYTHIC • SS') : 'LEGEND • S'}</div>
        <div class="fx-flash ${isSS ? 'boom-ss' : 'boom-s'}"></div>
        <canvas class="fx-canvas" id="fx-canvas"></canvas>
        <div class="stage-topbar">
          <button class="btn btn-sm" id="st-skip">ปิด</button>
          <span class="wallet-pill">VFX PREVIEW • ${r.grade}</span>
        </div>
        <div class="stage-center">
          <div class="slab-reveal-box">
            <div class="reveal-glow-ring${isSS ? ' glow-ss' : ''} on" style="background:${isSS ? 'linear-gradient(135deg,#f43f5e,#a855f7,#38bdf8,#fde047)' : 'linear-gradient(135deg,#fef08a,#f59e0b,#ea580c)'}"></div>
            <div id="slab-mount"></div>
          </div>
        </div>
        <div class="reveal-sheet show">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
            <div>
              <div style="font-weight:900;font-size:17px">${card.name}</div>
              <div style="display:flex;align-items:center;gap:6px;margin-top:3px;font-size:12px">
                <span class="grade-badge" style="background:${r.color};color:#fff;border:none">${r.grade}</span>
                <span style="color:var(--muted);font-weight:700">${r.label} • การ์ดใหม่</span>
              </div>
            </div>
            <div style="text-align:right">
              <div style="font-size:11px;color:var(--muted)">มูลค่าขายคืน</div>
              <div style="font-weight:900;color:var(--gold)">${fmt(r.sellCoins)} เหรียญ</div>
            </div>
          </div>
        </div>
      </div>
    `;
    $('slab-mount').appendChild(createCardEl(card.id, { badge: 'NEW!', packBorder: pack.gradient, entry: { copies: 1, shiny: false } }));
    $('st-skip')?.addEventListener('click', () => overlay.classList.add('hidden'));
    $('pack-stage')?.addEventListener('click', () => playSfx(isSS ? 'mythic' : 'legend'));
    playSfx(isSS ? 'mythic' : 'legend');
    fireRevealBurst($('fx-canvas'), r.grade, r.color);
  };

  render();
  }

  function render() {
    updateHUD();
    if (currentTab === 'packs') renderPacks();
    else if (currentTab === 'stage') renderStage();
    else if (currentTab === 'auction') renderAuction();
    else renderCollection();
  }

  document.querySelectorAll('.sb-cat-card[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.pack !== undefined) {
        activePackIdx = Number(btn.dataset.pack);
        packQty = 1;
      }
      switchTab(btn.dataset.tab);
    });
  });

  // Global UI SFX delegation — hover & click sounds for ALL interactive elements
  const HOVER_SEL = 'button:not(:disabled), .sb-cat-card, .booster-foil, .tcg-card, .pack-pill, .chip, .tear-pack-wrap, .odds-tile';
  const CLICK_SEL = 'button:not(:disabled), .sb-cat-card, .booster-foil, .pack-pill, .chip';
  const CUSTOM_CLICK_IDS = new Set(['sb-welcome-btn', 'btn-daily', 'tear-wrap', 'rev-sell', 'ins-sell', 'ins-flip']);
  const CLOSE_IDS = new Set(['inspect-x', 'sum-close', 'btn-close-reveal']);
  let lastHoverEl = null;
  let lastHoverAt = 0;

  document.addEventListener('pointerover', (e) => {
    const el = e.target.closest?.(HOVER_SEL);
    if (!el) { lastHoverEl = null; return; }
    if (el === lastHoverEl) return;
    lastHoverEl = el;
    const now = performance.now();
    if (now - lastHoverAt < 45) return;
    lastHoverAt = now;
    playSfx('hover');
  });

  document.addEventListener('click', (e) => {
    const el = e.target.closest?.(CLICK_SEL);
    if (!el) return;
    if (CUSTOM_CLICK_IDS.has(el.id) || el.dataset.mission || el.dataset.mail) return;
    if (CLOSE_IDS.has(el.id)) { playSfx('close'); return; }
    playSfx('click');
  });

  // Unlock Web Audio on first user interaction so hover SFX works immediately
  document.addEventListener('pointerdown', () => {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
    } catch {}
  }, { once: true });

  async function doClaimBonus() {
    const res = await E.claimBonus();
    playSfx(res.ok ? 'welcome' : 'locked');
    toast(res.ok ? `Welcome Pack: รับ +${fmt(res.coins)} เหรียญแล้ว (รับได้อีกครั้งใน 12 ชม.)` : res.message);
    updateHUD();
  }
  // Daily missions: a small panel beside the coins. The server counts the opened cards and pays.
  $('btn-mission').addEventListener('click', () => {
    openPanel('mission', $('mission-panel').hidden);
    const reset = E.getState().missions?.resetAt;
    if (reset && Date.now() > reset) E.refresh(); // midnight has passed since the last answer
  });
  $('btn-mail').addEventListener('click', () => {
    const open = $('mail-panel').hidden;
    openPanel('mail', open);
    if (open) E.refresh(); // new mail may have come since the page was opened
  });
  const claimFrom = (name, claim, done) => $(`${name}-panel`).addEventListener('click', async (e) => {
    const btn = e.target.closest(`[data-${name}]`);
    if (!btn) return;
    btn.disabled = true;
    const res = await claim(Number(btn.dataset[name]));
    playSfx(res.ok ? 'welcome' : 'locked');
    toast(res.ok ? `${done}: รับ +${fmt(res.coins)} เหรียญแล้ว` : res.message);
    updateHUD();
    ($(`${name}-panel`).querySelector(`[data-${name}]`) || $(`btn-${name}`)).focus();
  });
  claimFrom('mission', E.claimMission, 'ภารกิจสำเร็จ');
  claimFrom('mail', E.claimMail, 'ของขวัญจากกล่องจดหมาย');
  for (const name of ['mission', 'mail']) {
    document.addEventListener('pointerdown', (e) => { if (!e.target.closest(`#${name}`)) openPanel(name, false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$(`${name}-panel`).hidden) { openPanel(name, false); $(`btn-${name}`).focus(); }
    });
  }
  $('btn-daily').addEventListener('click', doClaimBonus);
  $('sb-welcome-btn').addEventListener('click', doClaimBonus);
  $('btn-toggle-sb').addEventListener('click', () => $('app-shell').classList.toggle('sb-collapsed'));
  $('btn-auction')?.addEventListener('click', () => switchTab('auction'));
  if (window.innerWidth <= 960) $('app-shell')?.classList.add('sb-collapsed');

  const savedTheme = localStorage.getItem('astral_card_theme') || 'light';
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('astral_card_theme', theme);
    document.querySelectorAll('.theme-opt').forEach(b => b.classList.toggle('active', b.dataset.themeSet === theme));
  }
  applyTheme(savedTheme);
  document.querySelectorAll('.theme-opt').forEach(b => {
    b.addEventListener('click', () => applyTheme(b.dataset.themeSet));
  });

  // Dev/Preview hook to test S & SS reveal VFX directly without spending coins
  window.previewRevealVfx = (cardId, isShiny = false) => {
    const card = BY_ID[cardId] || CARDS[0];
    const r = RARITIES[card.rarity];
    const pack = card.madoka ? (PACKS.find(p => p.id === 'madoka') || PACKS[0]) : PACKS[0];
    const overlay = $('reveal-overlay');
    const container = $('reveal-container');
    overlay.classList.remove('hidden');
    container.className = '';
    const isSS = r.rank >= 6; // Secret, SS and SSS
    const isS = r.grade === 'S';
    const washBg = isShiny
      ? 'radial-gradient(circle at 50% 45%, rgba(250,204,21,0.68), rgba(217,119,6,0.34) 48%, transparent 80%)'
      : isSS
        ? 'radial-gradient(circle at 50% 45%, rgba(232,121,249,0.68), rgba(168,85,247,0.42) 38%, rgba(56,189,248,0.24) 64%, transparent 86%)'
        : 'radial-gradient(circle at 50% 45%, rgba(254,240,138,0.62), rgba(245,158,11,0.36) 46%, transparent 82%)';
    const rayColor = isShiny ? 'rgba(250,204,21,0.58)' : isSS ? 'rgba(232,121,249,0.52)' : 'rgba(250,204,21,0.56)';
    const rayColor2 = isShiny ? 'rgba(254,240,138,0.48)' : isSS ? 'rgba(56,189,248,0.44)' : 'rgba(254,240,138,0.38)';
    const bannerTxt = isShiny ? `SHINY • ${r.grade === 'SS' ? 'MYTHIC SS' : r.grade}` : (isSS ? (r.grade === 'SECRET' ? 'SECRET' : r.grade === 'SSS' ? 'ULTIMATE • SSS' : 'MYTHIC • SS') : 'LEGEND • S');
    container.innerHTML = `
      <div class="pack-stage ${isSS ? 'impact-shake-ss' : 'impact-shake'}" id="pack-stage">
        <div class="stage-wash on" style="background:${washBg}"></div>
        <div class="fx-rays on${isSS ? ' rays-fast' : ''}" style="--ray-c:${rayColor}"></div>
        <div class="fx-rays-2 on" style="--ray-c2:${rayColor2}"></div>
        <div class="fx-shockwave ${isSS ? 'tier-ss' : 'tier-s'} go"></div>
        ${isSS ? '<div class="fx-shockwave tier-ss delay-1 go"></div><div class="fx-shockwave tier-ss delay-2 go"></div>' : ''}
        <div class="fx-tier-banner ${isSS ? 'tier-ss' : 'tier-s'} on">${bannerTxt}</div>
        <div class="fx-flash ${isSS ? 'boom-ss' : 'boom-s'}"></div>
        <canvas class="fx-canvas" id="fx-canvas"></canvas>
        <div class="stage-topbar">
          <button class="btn btn-sm" id="st-skip">ปิด</button>
          <span class="wallet-pill">VFX PREVIEW • ${r.grade}${isShiny ? ' SHINY' : ''}</span>
        </div>
        <div class="stage-center">
          <div class="slab-reveal-box">
            <div class="reveal-glow-ring${isSS ? ' glow-ss' : ''} on" style="background:${isShiny ? 'linear-gradient(135deg,#b45309,#f59e0b,#fef08a,#d97706)' : isSS ? 'linear-gradient(135deg,#f43f5e,#a855f7,#38bdf8,#fde047)' : 'linear-gradient(135deg,#fef08a,#f59e0b,#ea580c)'}"></div>
            <div id="slab-mount"></div>
          </div>
        </div>
        <div class="reveal-sheet show">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
            <div>
              <div style="font-weight:900;font-size:17px">${card.name}</div>
              <div style="display:flex;align-items:center;gap:6px;margin-top:3px;font-size:12px">
                <span class="grade-badge" style="background:${r.color};color:#fff;border:none">${r.grade}</span>
                <span style="color:var(--muted);font-weight:700">${r.label} • การ์ดใหม่${isShiny ? ' • SHINY' : ''}</span>
              </div>
            </div>
            <div style="text-align:right">
              <div style="font-size:11px;color:var(--muted)">มูลค่าขายคืน</div>
              <div style="font-weight:900;color:var(--gold)">${fmt(r.sellCoins)} เหรียญ</div>
            </div>
          </div>
        </div>
      </div>
    `;
    $('slab-mount').appendChild(createCardEl(card.id, { badge: 'NEW!', packBorder: pack.gradient, isShiny, entry: { copies: 1, shiny: isShiny } }));
    $('st-skip')?.addEventListener('click', () => overlay.classList.add('hidden'));
    $('pack-stage')?.addEventListener('click', () => playSfx(isSS ? 'mythic' : 'legend'));
    playSfx(isSS ? 'mythic' : 'legend');
    fireRevealBurst($('fx-canvas'), isShiny ? 'S' : r.grade, isShiny ? '#facc15' : r.color);
  };

  new MutationObserver(syncShinyClips).observe($('inspect-overlay'), {
    attributes: true, attributeFilter: ['class'], childList: true, subtree: true,
  });

  // Called by server.js after signing in and when it refreshes the account
  E.onChange = ({ refunded, sales = [] }) => {
    sales.forEach(s => toast(`ขาย ${BY_ID[s.cardId]?.name || s.cardId} ได้แล้ว: รับ +${fmt(s.price)} เหรียญ`));
    if (refunded > 0) toast(`หมดเวลาประมูล ${refunded} รายการ (ไม่มีผู้ซื้อ): คืนการ์ดและค่าธรรมเนียมแล้ว`);
    if (activeBattle) updateHUD(); else render();
  };
  render();

  const urlParams = new URLSearchParams(window.location.search);
  const vfxParam = urlParams.get('vfx');
  const shinyParam = urlParams.get('shiny') === '1';
  if (vfxParam && BY_ID[vfxParam]) {
    setTimeout(() => window.previewRevealVfx(vfxParam, shinyParam), 120);
  }
})();
