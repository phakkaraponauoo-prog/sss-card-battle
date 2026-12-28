// ASTRAL DUEL — Original Card Roster, Packs, Ranks & Elemental Rules
window.GameData = (() => {
  const RARITIES = {
    Common:    { rank: 1, grade: 'D',  stars: 1, color: '#22c55e', label: 'Common',   sellCoins: 7,   sellShards: 5,   mult: 1.00 },
    Rare:      { rank: 2, grade: 'C',  stars: 2, color: '#ef4444', label: 'Uncommon', sellCoins: 17,  sellShards: 12,  mult: 1.25 },
    Epic:      { rank: 3, grade: 'B',  stars: 3, color: '#3b82f6', label: 'Rare',     sellCoins: 40,  sellShards: 28,  mult: 1.60 },
    Legendary: { rank: 4, grade: 'A',  stars: 4, color: '#94a3b8', label: 'Epic',     sellCoins: 96,  sellShards: 65,  mult: 2.15 },
    Mythic:    { rank: 5, grade: 'S',  stars: 5, color: '#f59e0b', label: 'Legend',   sellCoins: 220, sellShards: 150, mult: 2.85 },
    Astral:    { rank: 6, grade: 'SS', stars: 6, color: '#a855f7', label: 'Mythic',   sellCoins: 560, sellShards: 380, mult: 3.80 },
  };

  const ELEMENTS = {
    Flame: { icon: '🔥', color: '#f97316', beats: 'Gale' },
    Gale:  { icon: '🌪️', color: '#22c55e', beats: 'Tide' },
    Tide:  { icon: '🌊', color: '#0ea5e9', beats: 'Flame' },
    Solar: { icon: '☀️', color: '#facc15', beats: 'Void' },
    Void:  { icon: '🌑', color: '#8b5cf6', beats: 'Solar' },
  };

  const CARDS = [
    // ===== SHADOW SLAVE ROSTER (Balanced Grade SS -> B) =====
    // SS — Mythic (Supreme / Sovereign Tier: HP 525-560, ATK 138-148, SPD 34-36)
    {
      id: 'sunny_web', shadow: true, name: 'Sunny, Sovereign of Shadows', rarity: 'Astral', element: 'Void',
      hp: 540, atk: 144, spd: 36, live: true, img: 'assets/sunny_v6.png',
      skill: { name: 'Shadow Dance: Manifest', kind: 'aoe', mult: 1.48, desc: 'อัญเชิญเงาโจมตีศัตรูทั้งทีม 148% ATK + ดูดเลือด 20%' },
      passive: { name: 'หลบหลีกเงา (Shadow Evasion)', evadeChance: 0.30, drain: 0.20, desc: 'หลบหลีก: มีโอกาสหลบการโจมตีพ้น 30% และดูดเลือด 20% ทุกการโจมตี' },
      palette: ['#09090b', '#27272a', '#a1a1aa'], emblem: ''
    },
    {
      id: 'nephis_crown', shadow: true, name: 'Nephis, Sovereign of White Flame', rarity: 'Astral', element: 'Solar',
      hp: 550, atk: 146, spd: 34, live: true, img: 'assets/nephis_crown.png',
      skill: { name: 'Sovereign of White Flame', kind: 'aoe', mult: 1.50, heal: 0.22, desc: 'เพลิงสีขาวเผาผลาญศัตรูทั้งทีม 150% ATK + ฟื้นฟูทีม 22% HP' },
      passive: { name: 'เผาตัวเอง (Self-Immolation)', selfBurn: 0.12, burnAtkBonus: 0.45, desc: 'เผาตัวเอง: เสีย HP 12% ทุกครั้งที่โจมตี เพื่อเพิ่มความแรงการโจมตี +45%' },
      palette: ['#18181b', '#e4e4e7', '#ffffff'], emblem: ''
    },
    {
      id: 'cassie_priestess', shadow: true, name: 'Cassie, High Priestess of Fate', rarity: 'Astral', element: 'Solar',
      hp: 525, atk: 138, spd: 35, live: true, img: 'assets/cassie_priestess.png',
      skill: { name: 'Veil of Prophecy', kind: 'heal', mult: 0.36, desc: 'ม่านคำทำนายฟื้นฟูพลังชีวิตทั้งทีม 36% Max HP' },
      passive: { name: 'พยากรณ์ (Grand Prophecy)', foresightStart: true, evadeChance: 0.22, desc: 'พยากรณ์: เริ่มศึกพร้อมสถานะทำนาย FORESIGHT (หลบและสวนกลับ 100% ครั้งแรก) + โอกาสหลบหลีก 22%' },
      palette: ['#18181b', '#71717a', '#f4f4f5'], emblem: ''
    },
    {
      id: 'shadow_bond', shadow: true, cardType: 'passive', oneTimeUse: true, name: 'Shadow Bond: Fated Eclipse', rarity: 'Astral', element: 'Void',
      hp: 0, atk: 0, spd: 0, live: true, img: 'assets/shadow_bond.png',
      skill: {
        name: 'True Name: Shadow Bond', kind: 'shadow_bond', nephisHpDrop: 0.80, sunnyAtkBuff: 0.80,
        desc: 'การ์ดพาสซีพใช้ครั้งเดียว: เมื่อใช้คู่กับ Sunny ลด HP ของ Nephis 80% เพื่อเพิ่มพลังโจมตีให้ Sunny +80%'
      },
      passive: { name: 'Fated Bond (ใช้ครั้งเดียว)', desc: 'การ์ดพาสซีพไม่มีค่าพลัง • กดใช้ได้ 1 ครั้งต่อการต่อสู้' },
      palette: ['#09090b', '#18181b', '#e4e4e7'], emblem: ''
    },
    // S — Legend (Transcendent / Saint Tier: HP 455-495, ATK 118-132, SPD 32-35)
    {
      id: 'sunny_assassin', shadow: true, name: 'Sunny, Shadow Saint', rarity: 'Mythic', element: 'Void',
      hp: 475, atk: 128, spd: 35, live: true, img: 'assets/sunny_assassin.png',
      skill: { name: 'Shadow Step: Ambush', kind: 'aoe', mult: 1.38, desc: 'เคลื่อนเงาจู่โจมสายฟ้าแลบ โจมตีศัตรูทั้งทีม 138% ATK' },
      passive: { name: 'หลบหลีก (Phantom Step)', evadeChance: 0.25, drain: 0.16, desc: 'หลบหลีก: มีโอกาสหลบการโจมตีพ้น 25% และดูดเลือด 16%' },
      palette: ['#09090b', '#27272a', '#e4e4e7'], emblem: ''
    },
    {
      id: 'sunny_storm', shadow: true, name: 'Sunny, Devil of the Storm', rarity: 'Mythic', element: 'Void',
      hp: 485, atk: 132, spd: 34, live: true, img: 'assets/sunny_storm.png',
      skill: { name: 'Abyssal Tempest', kind: 'aoe', mult: 1.42, desc: 'พายุเงาทมิฬซัดกระหน่ำศัตรูทั้งทีม 142% ATK' },
      passive: { name: 'ซุ่มโจมตี (Shadow Ambush)', ambush: 0.35, crit: 0.24, desc: 'ซุ่มโจมตี: โจมตีครั้งแรกหรือหลังหลบเงาแรงขึ้น +35% และคริ +24%' },
      palette: ['#09090b', '#18181b', '#d4d4d8'], emblem: ''
    },
    {
      id: 'nephis_web', shadow: true, name: 'Nephis, Immortal Changing Star', rarity: 'Mythic', element: 'Solar',
      hp: 485, atk: 122, spd: 32, live: true, img: 'assets/nephis_v2.png',
      skill: { name: 'White Flame of Longing', kind: 'aoe', mult: 1.35, heal: 0.20, desc: 'เพลิงสีขาวโจมตีหมู่ 135% ATK + ฟื้นฟูทีม 20% HP' },
      passive: { name: 'ปัดป้อง (Flame Parry)', guard: 0.30, reflect: 0.18, desc: 'ปัดป้อง: ลดดาเมจที่ได้รับ 30% และสะท้อนดาเมจกลับ 18%' },
      palette: ['#422006', '#ca8a04', '#fef08a'], emblem: ''
    },
    {
      id: 'nephis_ruin', shadow: true, name: 'Nephis, Star of Ruin', rarity: 'Mythic', element: 'Solar',
      hp: 470, atk: 132, spd: 33, live: true, img: 'assets/nephis_ruin.png',
      skill: { name: 'Crown of Dawn', kind: 'aoe', mult: 1.42, desc: 'เปลวไฟแห่งความพินาศโจมตีหมู่ 142% ATK' },
      passive: { name: 'จู่โจมรุนแรง (Fierce Assault)', fierceBonus: 0.25, crit: 0.28, desc: 'จู่โจมรุนแรง: เพิ่มความแรงการโจมตีตรง +25% และคริ +28%' },
      palette: ['#1e293b', '#475569', '#e2e8f0'], emblem: ''
    },
    {
      id: 'nephis_seraph', shadow: true, name: 'Nephis, Seraph of Dawn', rarity: 'Mythic', element: 'Solar',
      hp: 495, atk: 126, spd: 33, live: true, img: 'assets/nephis_seraph.png',
      skill: { name: 'Wings of Incandescent Dawn', kind: 'aoe', mult: 1.38, heal: 0.20, desc: 'ปีกเพลิงรุ่งอรุณโจมตีหมู่ 138% ATK + ฟื้นฟูทีม 20% HP' },
      passive: { name: 'ปัดป้องรุ่งอรุณ (Radiant Parry)', guard: 0.24, crit: 0.20, desc: 'ปัดป้อง: ลดดาเมจ 24% และคริ +20%' },
      palette: ['#18181b', '#94a3b8', '#ffffff'], emblem: ''
    },
    {
      id: 'cassie_foresight', shadow: true, cardType: 'passive', oneTimeUse: true, name: 'Cassie, Seer of Precognition', rarity: 'Mythic', element: 'Solar',
      hp: 0, atk: 0, spd: 0, live: true, img: 'assets/cassie_foresight.png',
      skill: {
        name: 'Precognition (ทำนายการโจมตี)', kind: 'predict',
        desc: 'การ์ดพาสซีพใช้ครั้งเดียว: เปิดเผยท่าต่อไปของศัตรู และมอบสถานะ FORESIGHT ให้ทั้งทีม หลบการโจมตีครั้งถัดไปพ้น 100% พร้อมสวนกลับทันที!'
      },
      passive: { name: 'ทำนายอนาคต (ใช้ครั้งเดียว)', desc: 'การ์ดพาสซีพไม่มีค่าพลัง • กดใช้ได้ 1 ครั้งต่อการต่อสู้' },
      palette: ['#09090b', '#1e293b', '#bae6fd'], emblem: ''
    },
    // A — Epic (Ascended / Master Tier: HP 380-420, ATK 98-114, SPD 30-34)
    {
      id: 'sunny_lord', shadow: true, name: 'Sunny, Lost from Light', rarity: 'Legendary', element: 'Void',
      hp: 405, atk: 112, spd: 32, live: true, img: 'assets/sunny_lord.png',
      skill: { name: 'Shadow Shell', kind: 'aoe', mult: 1.34, desc: 'ปลดปล่อยเงาดำโจมตีหมู่ 134% ATK' },
      passive: { name: 'ซุ่มโจมตี (Umbral Ambush)', ambush: 0.24, crit: 0.18, desc: 'ซุ่มโจมตี: โจมตีครั้งแรกหรือหลังหลบเงาแรงขึ้น +24% และคริ +18%' },
      palette: ['#09090b', '#27272a', '#d4d4d8'], emblem: ''
    },
    {
      id: 'cassie_fate', shadow: true, name: 'Cassie, Weaver of Fate', rarity: 'Legendary', element: 'Void',
      hp: 385, atk: 102, spd: 31, live: true, img: 'assets/cassie_fate.png',
      skill: { name: 'Threads of Torment', kind: 'aoe', mult: 1.30, desc: 'ชักใยแห่งชะตากรรมโจมตีหมู่ 130% ATK' },
      passive: { name: 'รับรู้อันตรายล่วงหน้า (Danger Sense)', dangerSense: 0.30, evadeChance: 0.18, desc: 'รับรู้อันตรายล่วงหน้า: ลดดาเมจจากท่าไม้ตายศัตรู 30% และโอกาสหลบหลีก 18%' },
      palette: ['#18181b', '#334155', '#cbd5e1'], emblem: ''
    },
    {
      id: 'cassie_dawn', shadow: true, name: 'Cassie, Seer of the Golden Light', rarity: 'Legendary', element: 'Solar',
      hp: 395, atk: 104, spd: 31, live: true, img: 'assets/cassie_dawn.png',
      skill: { name: 'Golden Revelation', kind: 'aoe', mult: 1.28, heal: 0.18, desc: 'แสงแห่งนิมิตทองคำโจมตีหมู่ 128% ATK + ฟื้นฟูทีม 18% HP' },
      passive: { name: 'บัพทีมแสงทอง (Golden Aura)', teamAtkAura: 0.12, guard: 0.12, desc: 'บัพทีม: เพิ่มพลังโจมตีให้เพื่อนร่วมทีมทุกคน +12% ATK และลดดาเมจ 12%' },
      palette: ['#18181b', '#a16207', '#fef08a'], emblem: ''
    },
    {
      id: 'forgotten_trio', shadow: true, cardType: 'passive', oneTimeUse: true, name: 'Trio of the Forgotten Shore', rarity: 'Legendary', element: 'Void',
      hp: 0, atk: 0, spd: 0, live: true, img: 'assets/forgotten_trio.png',
      skill: {
        name: 'Oath of the Forgotten Shore', kind: 'buff_team', atkBuff: 0.30, heal: 0.15,
        desc: 'การ์ดพาสซีพใช้ครั้งเดียว: เพิ่มพลังโจมตีเพื่อนร่วมทีมทุกคน +30% และฟื้นฟูทีม 15% HP'
      },
      passive: { name: 'Unbroken Trio (ใช้ครั้งเดียว)', desc: 'การ์ดพาสซีพไม่มีค่าพลัง • กดใช้ได้ 1 ครั้งต่อการต่อสู้' },
      palette: ['#18181b', '#3f3f46', '#e4e4e7'], emblem: ''
    },
    {
      id: 'phantom_escape', shadow: true, cardType: 'passive', oneTimeUse: true, name: 'Nephis, Phantom of Ash', rarity: 'Legendary', element: 'Void',
      hp: 0, atk: 0, spd: 0, live: true, img: 'assets/phantom_escape.png',
      skill: {
        name: 'Ash Mirage (หลบหนี)', kind: 'evade_team', heal: 0.12,
        desc: 'การ์ดพาสซีพใช้ครั้งเดียว: มอบสถานะหลบหลีก (EVADE) ให้ทั้งทีม ลดดาเมจ 65% + โอกาสหลบสวนกลับ 38% และฟื้นฟู 12% HP'
      },
      passive: { name: 'หลบหนี (ใช้ครั้งเดียว)', desc: 'การ์ดพาสซีพไม่มีค่าพลัง • กดใช้ได้ 1 ครั้งต่อการต่อสู้' },
      palette: ['#09090b', '#27272a', '#e4e4e7'], emblem: ''
    },
    // B — Rare (Sleeper / Awakened Tier: HP 310-350, ATK 76-88, SPD 26-32)
    {
      id: 'cassie_web', shadow: true, name: 'Cassie, Song of the Fallen', rarity: 'Epic', element: 'Solar',
      hp: 320, atk: 78, spd: 27, live: true, img: 'assets/cassie_v2.png',
      skill: { name: 'Prophecy of Fate', kind: 'heal', mult: 0.28, desc: 'ร้อยด้ายโชคชะตาฟื้นฟูพลังชีวิตทั้งทีม 28% Max HP' },
      passive: { name: 'รับรู้อันตรายล่วงหน้า (Oracle Warning)', dangerSense: 0.22, guard: 0.12, desc: 'รับรู้อันตรายล่วงหน้า: ลดดาเมจจากท่าไม้ตายศัตรู 22% และลดดาเมจทั่วไป 12%' },
      palette: ['#451a03', '#b45309', '#fde68a'], emblem: ''
    },
    {
      id: 'cohort_support', shadow: true, cardType: 'passive', oneTimeUse: true, name: 'Cohort of the Crimson Labyrinth', rarity: 'Epic', element: 'Solar',
      hp: 0, atk: 0, spd: 0, live: true, img: 'assets/cohort_support.png',
      skill: {
        name: 'Labyrinth Sanctuary', kind: 'buff_team', atkBuff: 0.18, heal: 0.25,
        desc: 'การ์ดพาสซีพใช้ครั้งเดียว: ฟื้นฟูพลังชีวิตทั้งทีม 25% HP และเพิ่มพลังโจมตี +18% ATK'
      },
      passive: { name: 'Crimson Sanctuary (ใช้ครั้งเดียว)', desc: 'การ์ดพาสซีพไม่มีค่าพลัง • กดใช้ได้ 1 ครั้งต่อการต่อสู้' },
      palette: ['#18181b', '#991b1b', '#e2e8f0'], emblem: ''
    },
    {
      id: 'sunny_escape', shadow: true, cardType: 'passive', oneTimeUse: true, name: 'Sunny, Outcast of Dark City', rarity: 'Epic', element: 'Void',
      hp: 0, atk: 0, spd: 0, live: true, img: 'assets/sunny_escape.png',
      skill: {
        name: 'Shadow Retreat (หลบหนี)', kind: 'evade_team', heal: 0.14,
        desc: 'การ์ดพาสซีพใช้ครั้งเดียว: พาทั้งทีมหลบเข้าสู่เงามืด (EVADE ลดดาเมจ 65% + โอกาสหลบสวนกลับ 38%) และฟื้นฟูทีม 14% HP'
      },
      passive: { name: 'หลบหนีเงา (ใช้ครั้งเดียว)', desc: 'การ์ดพาสซีพไม่มีค่าพลัง • กดใช้ได้ 1 ครั้งต่อการต่อสู้' },
      palette: ['#09090b', '#1e1b4b', '#f59e0b'], emblem: ''
    },
  ];

  const BY_ID = Object.fromEntries(CARDS.map(c => [c.id, c]));

  const DUO_SYNERGIES = [
    {
      id: 'sunphis_bond',
      name: 'Shadow & Flame (พันธะเงาและเพลิง)',
      img: 'assets/duo_sunphis.png',
      req: 'ลงสนามพร้อมกัน: Sunny + Nephis',
      desc: 'เมื่อ Sunny และ Nephis ลงสนามพร้อมกัน: ทั้งคู่ได้รับพลังโจมตี +25% ATK, คริ +15% และลดดาเมจที่ได้รับ 15%',
      atkBonus: 0.25,
      critBonus: 0.15,
      guardBonus: 0.15,
    },
  ];

  const PACKS = [
    {
      id: 'shadow_slave', name: 'SHADOW SLAVE PACK', emblem: '', only: 'shadow', cover: 'assets/shadow_back.png',
      desc: 'ซองสุ่มการ์ด Shadow Slave (1 ใบ/ซอง)',
      price: 300, count: 1, minFloor: 'Grade B+',
      gradient: 'linear-gradient(145deg, #27272a, #18181b, #09090b)',
      odds: { Common: 0, Rare: 0, Epic: 84.1, Legendary: 15, Mythic: 0.6, Astral: 0.3 },
    },
  ];

  const NIGHTMARE_CARDS = {
    // Chapter 1: First Nightmare (Calibrated for Sunny Passives: 0.90% -> 0.89% -> 0.88% -> 0.87% -> 0.85%)
    nm_larva_1: {
      id: 'nm_larva_1', name: 'Frostbound', title: 'Dormant Beast', rarity: 'Epic',
      hp: 1780, atk: 295, spd: 36, img: 'assets/frostbound.png',
      palette: ['#020617', '#1e3a8a', '#93c5fd'], sigil: 'fangs',
      skill: { name: 'Freezing Burrow', kind: 'aoe', mult: 1.42 },
      passive: {
        name: 'Permafrost Carapace',
        guard: 0.32, reflect: 0.18, chill: 0.45, crit: 0.26,
        desc: 'ลดดาเมจ 32% • สะท้อนความหนาว 18% • โอกาส 45% แช่แข็งลดเกจ -20% EN • คริ +26%'
      }
    },
    nm_mountain_king_s2: {
      id: 'nm_mountain_king_s2', name: 'Mountain King', title: 'Awakened Tyrant', rarity: 'Legendary',
      hp: 1500, atk: 195, spd: 35, img: 'assets/mountain_king.png',
      palette: ['#09090b', '#3f1d2e', '#e11d48'], sigil: 'crown',
      skill: { name: 'Tyrant Avalanche', kind: 'aoe', mult: 1.35 },
      passive: {
        name: "Awakened Tyrant's Might",
        guard: 0.28, regen: 0.06, crit: 0.32,
        desc: 'ลดดาเมจ 28% • ฟื้นฟู 6% Max HP ทุกเทิร์น • คริ +32%'
      }
    },
    nm_larva_frost: {
      id: 'nm_larva_frost', name: 'Frostbound', title: 'Dormant Beast', rarity: 'Epic',
      hp: 860, atk: 140, spd: 33, img: 'assets/frostbound.png',
      palette: ['#020617', '#1e3a8a', '#93c5fd'], sigil: 'fangs',
      skill: { name: 'Freezing Burrow', kind: 'single', mult: 1.38 },
      passive: {
        name: 'Permafrost Carapace',
        guard: 0.24, reflect: 0.15, chill: 0.40, crit: 0.22,
        desc: 'ลดดาเมจ 24% • สะท้อนความหนาว 15% • โอกาส 40% แช่แข็งลดเกจ -20% EN'
      }
    },
    nm_blizzard: {
      id: 'nm_blizzard', name: 'Frozen Peak Blizzard', title: 'Mountain Hazard', rarity: 'Mythic',
      hp: 999, atk: 640, spd: 34, img: 'assets/frozen_blizzard.png',
      palette: ['#020617', '#1e3a8a', '#bae6fd'], sigil: 'wings',
      skill: { name: 'Avalanche Roar', kind: 'aoe', mult: 1.52 },
      passive: {
        name: 'Biting Gale',
        guard: 0.40, chill: 0.45,
        desc: 'พายุหิมะรุนแรงระดับมรณะ กัดกร่อนพลังชีวิตและลดเกจสกิล — ต้องปีนให้ถึงยอดเขา 100%'
      }
    },
    nm_comp_1: {
      id: 'nm_comp_1', name: 'นักรบผู้ภักดี (Hero)', title: 'Companion #1', rarity: 'Legendary',
      hp: 640, atk: 345, spd: 32, img: 'assets/auro_knight.png',
      palette: ['#0c0a09', '#44403c', '#d6d3d1'], sigil: 'crown',
      skill: { name: 'Steel Strike', kind: 'single', mult: 1.40 },
      passive: {
        name: 'Vigilant Guard',
        guard: 0.25, crit: 0.28,
        desc: 'หากความระแวงเต็ม 100% จะชักดาบฟันอย่างรุนแรงทันที'
      }
    },
    nm_comp_2: {
      id: 'nm_comp_2', name: 'นักปราชญ์ชรา (Scholar)', title: 'Companion #2', rarity: 'Epic',
      hp: 520, atk: 320, spd: 30, img: 'assets/scholar.png',
      palette: ['#09090b', '#312e81', '#a5b4fc'], sigil: 'eye',
      skill: { name: 'Warning Cry', kind: 'aoe', mult: 1.28 },
      passive: {
        name: 'Sharp Eye',
        guard: 0.18,
        desc: 'ช่างสังเกต — เพิ่มความระแวงอย่างรวดเร็วและปลุกเพื่อนร่วมทีม'
      }
    },
    nm_comp_3: {
      id: 'nm_comp_3', name: 'ทหารรับจ้าง (Mercenary)', title: 'Companion #3', rarity: 'Legendary',
      hp: 680, atk: 360, spd: 33, img: 'assets/mercenary.png',
      palette: ['#09090b', '#3f1d2e', '#fda4af'], sigil: 'fangs',
      skill: { name: 'Spear Thrust', kind: 'single', mult: 1.42 },
      passive: {
        name: 'Iron Discipline',
        guard: 0.28, crit: 0.30,
        desc: 'ระวังตัวสูง — หากจับได้ขณะวางยาจะโจมตีอย่างรุนแรง'
      }
    },
    nm_auro_knight: {
      id: 'nm_auro_knight', name: 'อัศวินออโร (Auro of the Nine)', title: 'Awakened Knight', rarity: 'Astral',
      hp: 2400, atk: 382, spd: 37, img: 'assets/auro_knight.png',
      palette: ['#09090b', '#1e293b', '#f8fafc'], sigil: 'crown',
      skill: { name: 'Nine-Fold Execution', kind: 'aoe', mult: 1.50 },
      passive: {
        name: 'Imperial Swordsmanship',
        guard: 0.35, regen: 0.04, crit: 0.38,
        desc: 'ยอดอัศวินแห่งจักรวรรดิ ลดดาเมจ 35% • คริ +38% • ความเร็วเหนือกว่าซันนี่ ต้องยื้อเวลาสั่นกระดิ่งเงินให้ครบ!'
      }
    },
    nm_larva: {
      id: 'nm_larva', name: "Mountain King's Larva", title: 'Dormant Beast', rarity: 'Epic',
      hp: 620, atk: 96, spd: 31, img: 'assets/frostbound.png',
      palette: ['#0c0a09', '#292524', '#a8a29e'], sigil: 'fangs',
      skill: { name: 'Parasitic Bite', kind: 'single', mult: 1.38 },
      passive: {
        name: 'Swarm Frenzy',
        guard: 0.20, crit: 0.30, enBonus: 15,
        desc: 'ลดดาเมจ 20% • คริ +30% • ชาร์จเกจสกิลเร็วขึ้น +15% EN'
      }
    },
    nm_mountain_king: {
      id: 'nm_mountain_king', name: 'Mountain King', title: 'Awakened Tyrant', rarity: 'Astral',
      hp: 1320, atk: 148, spd: 33, img: 'assets/mountain_king.png',
      palette: ['#09090b', '#3f1d2e', '#e11d48'], sigil: 'crown',
      skill: { name: 'Tyrant Avalanche', kind: 'aoe', mult: 1.44 },
      passive: {
        name: "Awakened Tyrant's Might",
        guard: 0.30, regen: 0.06, crit: 0.35,
        desc: 'ลดดาเมจ 30% • ฟื้นฟู 6% Max HP ทุกเทิร์น • คริ +35%'
      }
    },
  };

  const CHAPTERS = [
    {
      id: 1,
      code: 'บทที่ 1',
      name: 'First Nightmare',
      sub: 'Temple of the Nameless God',
      unlocked: true,
      stages: [
        {
          id: '1-1', code: 'STAGE 1-1', arc: 'บทที่ 1 • First Nightmare',
          name: 'Frostbound',
          rank: 'Dormant Beast',
          onlySunny: true,
          dropItem: 'silverBell',
          dropItemName: 'กระดิ่งเงิน (ตกอยู่ข้างร่างผู้ใกล้ตายข้าง Frostbound)',
          desc: 'ซันนี่ตื่นขึ้นบนลานหินหิมะในฐานะทาสถูกโซ่ตรวน ท่ามกลางเสียงคำรามของ Frostbound และร่างผู้ใกล้ตายที่กำบางสิ่งไว้ในมือ',
          spellIntro: '[Nightmare Spell]: "ยินดีต้อนรับสู่ฝันร้ายแรก — จงเอาชีวิตรอดจาก Frostbound"',
          spellClear: '[Nightmare Spell]: "เจ้าสังหาร Frostbound สำเร็จ — ซันนี่เก็บกระดิ่งเงินจากร่างผู้ใกล้ตายข้างๆ เก็บซ่อนไว้"',
          enemies: ['nm_larva_1'],
          reward: 120, firstBonus: 100,
        },
        {
          id: '1-2', code: 'STAGE 1-2', arc: 'บทที่ 1 • First Nightmare',
          name: 'Mountain King',
          rank: 'Awakened Tyrant',
          onlySunny: true,
          desc: 'รถม้าขบวนทาสพังทลายริมหน้าผา เงามหึมาของ Mountain King ก้าวออกมาท่ามกลางพายุหิมะอันโหดร้าย',
          spellIntro: '[Nightmare Spell]: "โซ่ตรวนสั่นสะเทือน — Mountain King ปรากฏกายปิดล้อมเส้นทางริมหน้าผาแล้ว"',
          spellClear: '[Nightmare Spell]: "เจ้าฝ่าวงล้อมของ Mountain King ออกมาได้ — เส้นทางปีนภูเขาหิมะอยู่เบื้องหน้า"',
          enemies: ['nm_mountain_king_s2', 'nm_larva_frost'],
          reward: 160, firstBonus: 120,
        },
        {
          id: '1-3', code: 'STAGE 1-3', arc: 'บทที่ 1 • First Nightmare',
          name: 'ปีนภูเขาหิมะ (Frozen Mountain)',
          rank: 'Survival Trial',
          mode: 'climb',
          onlySunny: true,
          desc: 'ซันนี่ต้องปีนไต่หน้าผาภูเขาหิมะอันสูงชันฝ่าพายุหิมะและหิมะถล่มเพื่อขึ้นไปให้ถึงวิหารบนยอดเขาให้ได้',
          spellIntro: '[Nightmare Spell]: "พายุหิมะโหมกระหน่ำ — จงปีนภูเขาหิมะให้ถึงยอด (100%) และระวังจังหวะพายุถล่ม!"',
          spellClear: '[Nightmare Spell]: "ซันนี่ปีนฝ่าพายุขึ้นมาถึงยอดภูเขาหิมะได้สำเร็จ — แสงไฟจากวิหารไร้นามปรากฏอยู่เบื้องหน้า"',
          enemies: ['nm_blizzard'],
          reward: 220, firstBonus: 160,
        },
        {
          id: '1-4', code: 'STAGE 1-4', arc: 'บทที่ 1 • First Nightmare',
          name: 'วางยาเพื่อนร่วมทีม 3 คน',
          rank: 'Shadow Treachery',
          mode: 'poison',
          onlySunny: true,
          desc: 'รอบกองไฟก่อนเข้าสู่วิหาร ซันนี่ต้องลอบวางยาเพื่อนร่วมทีมทั้ง 3 คนอย่างแนบเนียนก่อนที่พวกเขาจะสงสัยและลงมือก่อน',
          spellIntro: '[Nightmare Spell]: "ความไว้ใจคือจุดอ่อน — จงแอบวางยาเพื่อนร่วมทีมทั้ง 3 คนให้ครบ 100% โดยไม่ให้ถูกจับได้"',
          spellClear: '[Nightmare Spell]: "เพื่อนร่วมทีมทั้ง 3 คนหมดสติลงทีละคน — แต่เงาของอัศวินผู้แข็งแกร่งยังคงยืนหยัดอยู่"',
          enemies: ['nm_comp_1', 'nm_comp_2', 'nm_comp_3'],
          reward: 300, firstBonus: 220,
        },
        {
          id: '1-5', code: 'STAGE 1-5 (BOSS)', arc: 'บทที่ 1 • First Nightmare',
          name: 'เผชิญหน้าอัศวิน — เสียงกระดิ่งเงิน',
          rank: 'Awakened Knight',
          mode: 'bell_boss',
          onlySunny: true,
          desc: 'ซันนี่เผชิญหน้ากับอัศวินออโรแบบตัวต่อตัว ใช้กระดิ่งเงินที่เก็บได้จากด่านแรกเพื่อเรียก Mountain King มาสังหารอัศวิน!',
          spellIntro: '[Nightmare Spell]: "อัศวินออโรชักดาบเข้าหาซันนี่! สั่นกระดิ่งเงินและยื้อเวลาเอาชีวิตรอดจนกว่า Mountain King จะมาถึง!"',
          spellClear: '[Nightmare Spell]: "Mountain King พุ่งทะลายวิหารเข้าสังหารอัศวินออโร! ซันนี่รอดชีวิตและพิชิต First Nightmare สำเร็จ!"',
          enemies: ['nm_auro_knight'],
          reward: 650, firstBonus: 550,
        },
      ],
    },
    { id: 2, code: 'บทที่ 2', name: 'Forgotten Shore', sub: 'เนื้อเรื่องชายฝั่งต้องสาปทั้งหมด • เร็วๆ นี้', unlocked: false, stages: [] },
    { id: 3, code: 'บทที่ 3', name: 'Second Nightmare', sub: 'อาณาจักรแห่งความหวัง • เร็วๆ นี้', unlocked: false, stages: [] },
    { id: 4, code: 'บทที่ 4', name: 'Antarctica Campaign', sub: 'สมรภูมิ Falcon Scott • เร็วๆ นี้', unlocked: false, stages: [] },
    { id: 5, code: 'บทที่ 5', name: 'Tomb of Ariel', sub: 'ฝันร้ายที่สามแห่งสายน้ำกาลเวลา • เร็วๆ นี้', unlocked: false, stages: [] },
  ];

  const STAGES = CHAPTERS.flatMap(ch => ch.stages);

  const RANKS = [
    { name: 'Bronze',   min: 0,    icon: '🥉', reward: 220 },
    { name: 'Silver',   min: 1150, icon: '🥈', reward: 360 },
    { name: 'Gold',     min: 1350, icon: '🥇', reward: 540 },
    { name: 'Platinum', min: 1600, icon: '💠', reward: 780 },
    { name: 'Diamond',  min: 1900, icon: '💎', reward: 1100 },
    { name: 'Astral Sovereign', min: 2250, icon: '👑', reward: 1600 },
  ];

  function getRank(elo) {
    let cur = RANKS[0];
    for (const r of RANKS) if (elo >= r.min) cur = r;
    return cur;
  }

  return { RARITIES, ELEMENTS, CARDS, BY_ID, DUO_SYNERGIES, PACKS, NIGHTMARE_CARDS, CHAPTERS, STAGES, RANKS, getRank };
})();
