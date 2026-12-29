// ASTRAL DUEL — Original Card Roster, Packs, Ranks & Elemental Rules
window.GameData = (() => {
  const RARITIES = {
    Common:    { rank: 1, grade: 'D',  stars: 1, color: '#22c55e', label: 'Common',   sellCoins: 7,   sellShards: 5,   mult: 1.00 },
    Rare:      { rank: 2, grade: 'C',  stars: 2, color: '#ef4444', label: 'Uncommon', sellCoins: 17,  sellShards: 12,  mult: 1.25 },
    Epic:      { rank: 3, grade: 'B',  stars: 3, color: '#3b82f6', label: 'Rare',     sellCoins: 40,  sellShards: 28,  mult: 1.60 },
    Legendary: { rank: 4, grade: 'A',  stars: 4, color: '#94a3b8', label: 'Epic',     sellCoins: 96,  sellShards: 65,  mult: 2.15 },
    Mythic:    { rank: 5, grade: 'S',  stars: 5, color: '#f59e0b', label: 'Legend',   sellCoins: 220, sellShards: 150, mult: 2.85 },
    Secret:    { rank: 6, grade: 'SECRET', stars: 5, color: '#14b8a6', label: 'Hidden', sellCoins: 350, sellShards: 240, mult: 3.30 },
    Astral:    { rank: 7, grade: 'SS', stars: 6, color: '#a855f7', label: 'Mythic',   sellCoins: 560, sellShards: 380, mult: 3.80 },
    Celestial: { rank: 8, grade: 'SSS', stars: 7, color: '#f43f5e', label: 'Ultimate', sellCoins: 1400, sellShards: 950, mult: 5.00 },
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
      hp: 540, atk: 144, spd: 36, live: true, img: 'assets/sunny_v6.png', shinyImg: 'assets/sunny_web_shiny_poster.jpg', shinyVideo: 'assets/sunny_web_shiny.mp4', shinyPoster: 'assets/sunny_web_shiny_poster.jpg',
      skill: { name: 'Shadow Dance: Manifest', kind: 'aoe', mult: 1.48, desc: 'อัญเชิญเงาโจมตีศัตรูทั้งทีม 148% ATK + ดูดเลือด 20%' },
      passive: { name: 'หลบหลีกเงา (Shadow Evasion)', evadeChance: 0.30, drain: 0.20, desc: 'หลบหลีก: มีโอกาสหลบการโจมตีพ้น 30% และดูดเลือด 20% ทุกการโจมตี' },
      palette: ['#09090b', '#27272a', '#a1a1aa'], emblem: ''
    },
    {
      id: 'nephis_crown', shadow: true, name: 'Nephis, Sovereign of White Flame', rarity: 'Astral', element: 'Solar',
      hp: 550, atk: 146, spd: 34, live: true, img: 'assets/nephis_crown.png', shinyImg: 'assets/nephis_crown_shiny_poster.jpg', shinyVideo: 'assets/nephis_crown_shiny.mp4', shinyPoster: 'assets/nephis_crown_shiny_poster.jpg',
      skill: { name: 'Sovereign of White Flame', kind: 'aoe', mult: 1.50, heal: 0.22, desc: 'เพลิงสีขาวเผาผลาญศัตรูทั้งทีม 150% ATK + ฟื้นฟูทีม 22% HP' },
      passive: { name: 'เผาตัวเอง (Self-Immolation)', selfBurn: 0.12, burnAtkBonus: 0.45, desc: 'เผาตัวเอง: เสีย HP 12% ทุกครั้งที่โจมตี เพื่อเพิ่มความแรงการโจมตี +45%' },
      palette: ['#18181b', '#e4e4e7', '#ffffff'], emblem: ''
    },
    {
      id: 'cassie_priestess', shadow: true, name: 'Cassie, High Priestess of Fate', rarity: 'Astral', element: 'Solar',
      hp: 525, atk: 138, spd: 35, live: true, img: 'assets/cassie_priestess.png', shinyImg: 'assets/cassie_priestess_shiny_poster.jpg', shinyVideo: 'assets/cassie_priestess_shiny.mp4', shinyPoster: 'assets/cassie_priestess_shiny_poster.jpg',
      skill: { name: 'Veil of Prophecy', kind: 'heal', mult: 0.36, desc: 'ม่านคำทำนายฟื้นฟูพลังชีวิตทั้งทีม 36% Max HP' },
      passive: { name: 'พยากรณ์ (Grand Prophecy)', foresightStart: true, evadeChance: 0.22, desc: 'พยากรณ์: เริ่มศึกพร้อมสถานะทำนาย FORESIGHT (หลบและสวนกลับ 100% ครั้งแรก) + โอกาสหลบหลีก 22%' },
      palette: ['#18181b', '#71717a', '#f4f4f5'], emblem: ''
    },
    {
      id: 'shadow_bond', shadow: true, name: 'Shadow Bond: Fated Eclipse', rarity: 'Astral', element: 'Void',
      hp: 560, atk: 142, spd: 35, live: true, img: 'assets/shadow_bond.png', shinyImg: 'assets/shadow_bond_shiny_poster.jpg', shinyVideo: 'assets/shadow_bond_shiny.mp4', shinyPoster: 'assets/shadow_bond_shiny_poster.jpg',
      skill: {
        name: 'True Name: Shadow Bond', kind: 'shadow_bond', nephisHpDrop: 0.80, sunnyAtkBuff: 0.80,
        desc: 'บัพพันธะเงา: เมื่อใช้คู่กับ Sunny ลด HP ของ Nephis 80% เพื่อเพิ่มพลังโจมตีให้ Sunny +80%'
      },
      passive: { name: 'Fated Bond', crit: 0.24, drain: 0.20, desc: 'คริ +24% และดูดเลือด 20%' },
      palette: ['#09090b', '#18181b', '#e4e4e7'], emblem: ''
    },
    // S — Legend (Transcendent / Saint Tier: HP 455-495, ATK 118-132, SPD 32-35)
    {
      id: 'sunny_assassin', shadow: true, name: 'Sunny, Shadow Saint', rarity: 'Mythic', element: 'Void',
      hp: 475, atk: 128, spd: 35, live: true, img: 'assets/sunny_assassin.png', shinyImg: 'assets/sunny_assassin_shiny_poster.jpg', shinyVideo: 'assets/sunny_assassin_shiny.mp4', shinyPoster: 'assets/sunny_assassin_shiny_poster.jpg',
      skill: { name: 'Shadow Step: Ambush', kind: 'aoe', mult: 1.38, desc: 'เคลื่อนเงาจู่โจมสายฟ้าแลบ โจมตีศัตรูทั้งทีม 138% ATK' },
      passive: { name: 'หลบหลีก (Phantom Step)', evadeChance: 0.25, drain: 0.16, desc: 'หลบหลีก: มีโอกาสหลบการโจมตีพ้น 25% และดูดเลือด 16%' },
      palette: ['#09090b', '#27272a', '#e4e4e7'], emblem: ''
    },
    {
      id: 'sunny_storm', shadow: true, name: 'Sunny, Devil of the Storm', rarity: 'Mythic', element: 'Void',
      hp: 485, atk: 132, spd: 34, live: true, img: 'assets/sunny_storm.png', shinyImg: 'assets/sunny_storm_shiny_poster.jpg', shinyVideo: 'assets/sunny_storm_shiny.mp4', shinyPoster: 'assets/sunny_storm_shiny_poster.jpg',
      skill: { name: 'Abyssal Tempest', kind: 'aoe', mult: 1.42, desc: 'พายุเงาทมิฬซัดกระหน่ำศัตรูทั้งทีม 142% ATK' },
      passive: { name: 'ซุ่มโจมตี (Shadow Ambush)', ambush: 0.35, crit: 0.24, desc: 'ซุ่มโจมตี: โจมตีครั้งแรกหรือหลังหลบเงาแรงขึ้น +35% และคริ +24%' },
      palette: ['#09090b', '#18181b', '#d4d4d8'], emblem: ''
    },
    {
      id: 'nephis_web', shadow: true, name: 'Nephis, Immortal Changing Star', rarity: 'Mythic', element: 'Solar',
      hp: 485, atk: 122, spd: 32, live: true, img: 'assets/nephis_v2.png', shinyImg: 'assets/nephis_web_shiny_poster.jpg', shinyVideo: 'assets/nephis_web_shiny.mp4', shinyPoster: 'assets/nephis_web_shiny_poster.jpg',
      skill: { name: 'White Flame of Longing', kind: 'aoe', mult: 1.35, heal: 0.20, desc: 'เพลิงสีขาวโจมตีหมู่ 135% ATK + ฟื้นฟูทีม 20% HP' },
      passive: { name: 'ปัดป้อง (Flame Parry)', guard: 0.30, reflect: 0.18, desc: 'ปัดป้อง: ลดดาเมจที่ได้รับ 30% และสะท้อนดาเมจกลับ 18%' },
      palette: ['#422006', '#ca8a04', '#fef08a'], emblem: ''
    },
    {
      id: 'nephis_ruin', shadow: true, name: 'Nephis, Star of Ruin', rarity: 'Mythic', element: 'Solar',
      hp: 470, atk: 132, spd: 33, live: true, img: 'assets/nephis_ruin.png', shinyImg: 'assets/nephis_ruin_shiny_poster.jpg', shinyVideo: 'assets/nephis_ruin_shiny.mp4', shinyPoster: 'assets/nephis_ruin_shiny_poster.jpg',
      skill: { name: 'Crown of Dawn', kind: 'aoe', mult: 1.42, desc: 'เปลวไฟแห่งความพินาศโจมตีหมู่ 142% ATK' },
      passive: { name: 'จู่โจมรุนแรง (Fierce Assault)', fierceBonus: 0.25, crit: 0.28, desc: 'จู่โจมรุนแรง: เพิ่มความแรงการโจมตีตรง +25% และคริ +28%' },
      palette: ['#1e293b', '#475569', '#e2e8f0'], emblem: ''
    },
    {
      id: 'nephis_seraph', shadow: true, name: 'Nephis, Seraph of Dawn', rarity: 'Mythic', element: 'Solar',
      hp: 495, atk: 126, spd: 33, live: true, img: 'assets/nephis_seraph.png', shinyImg: 'assets/nephis_seraph_shiny_poster.jpg', shinyVideo: 'assets/nephis_seraph_shiny.mp4', shinyPoster: 'assets/nephis_seraph_shiny_poster.jpg',
      skill: { name: 'Wings of Incandescent Dawn', kind: 'aoe', mult: 1.38, heal: 0.20, desc: 'ปีกเพลิงรุ่งอรุณโจมตีหมู่ 138% ATK + ฟื้นฟูทีม 20% HP' },
      passive: { name: 'ปัดป้องรุ่งอรุณ (Radiant Parry)', guard: 0.24, crit: 0.20, desc: 'ปัดป้อง: ลดดาเมจ 24% และคริ +20%' },
      palette: ['#18181b', '#94a3b8', '#ffffff'], emblem: ''
    },
    {
      id: 'cassie_foresight', shadow: true, name: 'Cassie, Seer of Precognition', rarity: 'Mythic', element: 'Solar',
      hp: 460, atk: 118, spd: 34, live: true, img: 'assets/cassie_foresight.png', shinyImg: 'assets/cassie_foresight_shiny_poster.jpg', shinyVideo: 'assets/cassie_foresight_shiny.mp4', shinyPoster: 'assets/cassie_foresight_shiny_poster.jpg',
      skill: {
        name: 'Precognition (ทำนายการโจมตี)', kind: 'predict',
        desc: 'ทำนายการโจมตีล่วงหน้า: เปิดเผยท่าต่อไปของศัตรู และมอบสถานะ FORESIGHT ให้ทั้งทีม หลบการโจมตีครั้งถัดไปพ้น 100% พร้อมสวนกลับทันที!'
      },
      passive: { name: 'บัพทีม (Oracle Blessing)', teamAtkAura: 0.18, guard: 0.14, desc: 'บัพทีม: เพิ่มพลังโจมตีให้เพื่อนร่วมทีมทุกคน +18% ATK เมื่อลงสนาม และลดดาเมจ 14%' },
      palette: ['#09090b', '#1e293b', '#bae6fd'], emblem: ''
    },
    // A — Epic (Ascended / Master Tier: HP 380-420, ATK 98-114, SPD 30-34)
    {
      id: 'sunny_lord', shadow: true, name: 'Sunny, Lost from Light', rarity: 'Legendary', element: 'Void',
      hp: 405, atk: 112, spd: 32, live: true, img: 'assets/sunny_lord.png', shinyImg: 'assets/sunny_lord_shiny_poster.jpg', shinyVideo: 'assets/sunny_lord_shiny.mp4', shinyPoster: 'assets/sunny_lord_shiny_poster.jpg',
      skill: { name: 'Shadow Shell', kind: 'aoe', mult: 1.34, desc: 'ปลดปล่อยเงาดำโจมตีหมู่ 134% ATK' },
      passive: { name: 'ซุ่มโจมตี (Umbral Ambush)', ambush: 0.24, crit: 0.18, desc: 'ซุ่มโจมตี: โจมตีครั้งแรกหรือหลังหลบเงาแรงขึ้น +24% และคริ +18%' },
      palette: ['#09090b', '#27272a', '#d4d4d8'], emblem: ''
    },
    {
      id: 'cassie_fate', shadow: true, name: 'Cassie, Weaver of Fate', rarity: 'Legendary', element: 'Void',
      hp: 385, atk: 102, spd: 31, live: true, img: 'assets/cassie_fate.png', shinyImg: 'assets/cassie_fate_shiny_poster.jpg', shinyVideo: 'assets/cassie_fate_shiny.mp4', shinyPoster: 'assets/cassie_fate_shiny_poster.jpg',
      skill: { name: 'Threads of Torment', kind: 'aoe', mult: 1.30, desc: 'ชักใยแห่งชะตากรรมโจมตีหมู่ 130% ATK' },
      passive: { name: 'รับรู้อันตรายล่วงหน้า (Danger Sense)', dangerSense: 0.30, evadeChance: 0.18, desc: 'รับรู้อันตรายล่วงหน้า: ลดดาเมจจากท่าไม้ตายศัตรู 30% และโอกาสหลบหลีก 18%' },
      palette: ['#18181b', '#334155', '#cbd5e1'], emblem: ''
    },
    {
      id: 'cassie_dawn', shadow: true, name: 'Cassie, Seer of the Golden Light', rarity: 'Legendary', element: 'Solar',
      hp: 395, atk: 104, spd: 31, live: true, img: 'assets/cassie_dawn.png', shinyImg: 'assets/cassie_dawn_shiny_poster.jpg', shinyVideo: 'assets/cassie_dawn_shiny.mp4', shinyPoster: 'assets/cassie_dawn_shiny_poster.jpg',
      skill: { name: 'Golden Revelation', kind: 'aoe', mult: 1.28, heal: 0.18, desc: 'แสงแห่งนิมิตทองคำโจมตีหมู่ 128% ATK + ฟื้นฟูทีม 18% HP' },
      passive: { name: 'บัพทีมแสงทอง (Golden Aura)', teamAtkAura: 0.12, guard: 0.12, desc: 'บัพทีม: เพิ่มพลังโจมตีให้เพื่อนร่วมทีมทุกคน +12% ATK และลดดาเมจ 12%' },
      palette: ['#18181b', '#a16207', '#fef08a'], emblem: ''
    },
    {
      id: 'forgotten_trio', shadow: true, name: 'Trio of the Forgotten Shore', rarity: 'Legendary', element: 'Void',
      hp: 415, atk: 110, spd: 31, live: true, img: 'assets/forgotten_trio.png', shinyImg: 'assets/forgotten_trio_shiny_poster.jpg', shinyVideo: 'assets/forgotten_trio_shiny.mp4', shinyPoster: 'assets/forgotten_trio_shiny_poster.jpg',
      skill: {
        name: 'Oath of the Forgotten Shore', kind: 'buff_team', atkBuff: 0.30, heal: 0.15,
        desc: 'สกิลบัพทั้งทีม: เพิ่มพลังโจมตีเพื่อนร่วมทีมทุกคน +30% และฟื้นฟูทีม 15% HP'
      },
      passive: { name: 'Unbroken Trio', crit: 0.18, guard: 0.15, desc: 'คริ +18% และลดดาเมจ 15%' },
      palette: ['#18181b', '#3f3f46', '#e4e4e7'], emblem: ''
    },
    {
      id: 'phantom_escape', shadow: true, name: 'Nephis, Phantom of Ash', rarity: 'Epic', element: 'Void',
      hp: 345, atk: 84, spd: 32, live: true, img: 'assets/phantom_escape.png', shinyImg: 'assets/phantom_escape_shiny_poster.jpg', shinyVideo: 'assets/phantom_escape_shiny.mp4', shinyPoster: 'assets/phantom_escape_shiny_poster.jpg',
      skill: {
        name: 'Ash Mirage (หลบหนี)', kind: 'evade_team', heal: 0.12,
        desc: 'การ์ดหลบหนี: มอบสถานะหลบหลีก (EVADE) ให้เพื่อนร่วมทีมทุกคน ลดดาเมจ 65% + โอกาสหลบสวนกลับ 38% และฟื้นฟู 12% HP'
      },
      passive: { name: 'หลบหนี (Elusive Mist)', evadeChance: 0.20, guard: 0.10, desc: 'โอกาสหลบการโจมตีพ้นติดตัว 20% และลดดาเมจ 10%' },
      palette: ['#09090b', '#27272a', '#e4e4e7'], emblem: ''
    },
    // B — Rare (Sleeper / Awakened Tier: HP 310-350, ATK 76-88, SPD 26-32)
    {
      id: 'cassie_web', shadow: true, name: 'Cassie, Song of the Fallen', rarity: 'Epic', element: 'Solar',
      hp: 320, atk: 78, spd: 27, live: true, img: 'assets/cassie_v2.png', shinyImg: 'assets/cassie_web_shiny_poster.jpg', shinyVideo: 'assets/cassie_web_shiny.mp4', shinyPoster: 'assets/cassie_web_shiny_poster.jpg',
      skill: { name: 'Prophecy of Fate', kind: 'heal', mult: 0.28, desc: 'ร้อยด้ายโชคชะตาฟื้นฟูพลังชีวิตทั้งทีม 28% Max HP' },
      passive: { name: 'รับรู้อันตรายล่วงหน้า (Oracle Warning)', dangerSense: 0.22, guard: 0.12, desc: 'รับรู้อันตรายล่วงหน้า: ลดดาเมจจากท่าไม้ตายศัตรู 22% และลดดาเมจทั่วไป 12%' },
      palette: ['#451a03', '#b45309', '#fde68a'], emblem: ''
    },
    {
      id: 'cohort_support', shadow: true, name: 'Cohort of the Crimson Labyrinth', rarity: 'Epic', element: 'Solar',
      hp: 340, atk: 76, spd: 29, live: true, img: 'assets/cohort_support.png', shinyImg: 'assets/cohort_support_shiny_poster.jpg', shinyVideo: 'assets/cohort_support_shiny.mp4', shinyPoster: 'assets/cohort_support_shiny_poster.jpg',
      skill: {
        name: 'Labyrinth Sanctuary', kind: 'buff_team', atkBuff: 0.18, heal: 0.25,
        desc: 'การ์ดซัพพอร์ต: ฟื้นฟูพลังชีวิตทั้งทีม 25% HP และเพิ่มพลังโจมตี +18% ATK'
      },
      passive: { name: 'Crimson Resolve', guard: 0.15, desc: 'ลดดาเมจที่ได้รับ 15%' },
      palette: ['#18181b', '#991b1b', '#e2e8f0'], emblem: ''
    },
    {
      id: 'sunny_escape', shadow: true, name: 'Sunny, Outcast of Dark City', rarity: 'Epic', element: 'Void',
      hp: 345, atk: 86, spd: 32, live: true, img: 'assets/sunny_escape.png', shinyImg: 'assets/sunny_escape_shiny_poster.jpg', shinyVideo: 'assets/sunny_escape_shiny.mp4', shinyPoster: 'assets/sunny_escape_shiny_poster.jpg',
      skill: {
        name: 'Shadow Retreat (หลบหนี)', kind: 'evade_team', heal: 0.14,
        desc: 'การ์ดหลบหนี: พาทั้งทีมหลบเข้าสู่เงามืด (EVADE ลดดาเมจ 65% + โอกาสหลบสวนกลับ 38%) และฟื้นฟูทีม 14% HP'
      },
      passive: { name: 'หลบหลีกเงา (Lone Shadow)', evadeChance: 0.20, guard: 0.10, desc: 'โอกาสหลบการโจมตีพ้นติดตัว 20% และลดดาเมจ 10%' },
      palette: ['#09090b', '#1e1b4b', '#f59e0b'], emblem: ''
    },
    // ===== MADOKA MAGICA ROSTER (Grade SSS -> B) =====
    {
      id: 'madoka_homura_bond', madoka: true, name: 'Madoka & Homura, Bond of Light and Dark', rarity: 'Celestial', element: 'Solar',
      hp: 580, atk: 154, spd: 37, live: true, img: 'assets/madoka_homura_sss.jpg?v=3', backImg: 'assets/madoka_homura_sss_back.jpg', shinyImg: 'assets/madoka_homura_sss_shiny_poster.jpg', shinyVideo: 'assets/madoka_homura_sss_shiny.mp4', shinyPoster: 'assets/madoka_homura_sss_shiny_poster.jpg',
      shinyBackVideo: 'assets/madoka_homura_sss_shiny_back.mp4', shinyBackPoster: 'assets/madoka_homura_sss_shiny_back_poster.jpg',
      credit: '©Magica Quartet/Aniplex · Madoka Movie Project Rebellion',
      skill: { name: 'Light and Dark as One', kind: 'aoe', mult: 1.60, heal: 0.25, desc: 'แสงและความมืดโจมตีศัตรูทั้งทีม 160% ATK + ฟื้นฟูทั้งทีม 25% HP' },
      passive: { name: 'Unbroken Bond', teamAtkAura: 0.22, guard: 0.22, crit: 0.20, desc: 'บัพทีม: เพิ่มพลังโจมตีทั้งทีม +22% ATK • ลดดาเมจที่ได้รับ 22% • คริ +20%' },
      palette: ['#1e1033', '#a855f7', '#f9a8d4'], emblem: ''
    },
    {
      id: 'madoka_goddess', madoka: true, name: 'Ultimate Madoka, Law of Cycles', rarity: 'Astral', element: 'Solar',
      hp: 545, atk: 144, spd: 35, live: true, img: 'assets/madoka_goddess_front.jpg', shinyImg: 'assets/madoka_goddess_shiny.png?v=2', shinyPoster: 'assets/madoka_goddess_shiny_poster.jpg', shinyVideo: 'assets/madoka_goddess_shiny.mp4?v=2',
      shinyBackVideo: 'assets/madoka_goddess_shiny_back.mp4', shinyBackPoster: 'assets/madoka_goddess_shiny_back_poster.jpg',
      skill: { name: 'Arrow of Infinite Hope', kind: 'aoe', mult: 1.50, heal: 0.25, desc: 'ศรแห่งความหวังนิรันดร์โจมตีศัตรูทั้งทีม 150% ATK + ฟื้นฟูทั้งทีม 25% HP' },
      passive: { name: 'Law of Cycles', teamAtkAura: 0.20, guard: 0.22, desc: 'บัพทีม: เพิ่มพลังโจมตีทั้งทีม +20% ATK และลดดาเมจที่ได้รับ 22%' },
      palette: ['#fdf2f8', '#f472b6', '#be185d'], emblem: ''
    },
    {
      id: 'homura_devil', madoka: true, name: 'Akemi Homura, Devil of Rebellion', rarity: 'Astral', element: 'Void',
      hp: 540, atk: 148, spd: 36, live: true, img: 'assets/homura_devil.jpg?v=2', shinyImg: 'assets/homura_devil_shiny.png?v=3', shinyVideo: 'assets/homura_devil_shiny.mp4?v=3',
      shinyBackVideo: 'assets/homura_devil_shiny_back.mp4', shinyBackPoster: 'assets/homura_devil_shiny_back_poster.jpg',
      skill: { name: 'Labyrinth of Dark Love', kind: 'aoe', mult: 1.52, desc: 'เขาวงกตแห่งความมืดโจมตีศัตรูทั้งทีม 152% ATK + ดูดเลือด 20%' },
      passive: { name: 'Time Stop: Rebellion', evadeChance: 0.28, drain: 0.20, crit: 0.24, desc: 'หยุดเวลาหลบหลีก 28% • คริ +24% • ดูดเลือด 20%' },
      palette: ['#09090b', '#581c87', '#e879f9'], emblem: ''
    },
    // SECRET - between S and SS, Madoka pack only
    {
      id: 'homura_nocturne', madoka: true, name: 'Akemi Homura, Midnight Artillery', rarity: 'Secret', element: 'Void',
      hp: 510, atk: 139, spd: 35, live: true, img: 'assets/homura_nocturne.jpg', shinyImg: 'assets/homura_nocturne_shiny_poster.jpg', shinyVideo: 'assets/homura_nocturne_shiny.mp4', shinyPoster: 'assets/homura_nocturne_shiny_poster.jpg',
      skill: { name: 'Midnight Barrage', kind: 'aoe', mult: 1.46, desc: 'ยิงบาซูก้าถล่มศัตรูทั้งทีมยามเที่ยงคืน 146% ATK' },
      passive: { name: 'Silent Trigger', ambush: 0.30, crit: 0.22, desc: 'ซุ่มโจมตีแรงขึ้น +30% และคริ +22%' },
      palette: ['#0b1026', '#4338ca', '#c4b5fd'], emblem: ''
    },
    {
      id: 'madoka_dawn', madoka: true, name: 'Ultimate Madoka, Wings of Dawn', rarity: 'Secret', element: 'Solar',
      hp: 522, atk: 133, spd: 34, live: true, img: 'assets/madoka_dawn.jpg', shinyImg: 'assets/madoka_dawn_shiny_poster.jpg', shinyVideo: 'assets/madoka_dawn_shiny.mp4', shinyPoster: 'assets/madoka_dawn_shiny_poster.jpg',
      skill: { name: 'Dawn of Every Wish', kind: 'buff_team', atkBuff: 0.28, heal: 0.24, desc: 'แสงรุ่งอรุณเพิ่มพลังโจมตีทั้งทีม +28% และฟื้นฟู 24% HP' },
      passive: { name: 'Embrace of Hope', teamAtkAura: 0.18, guard: 0.16, desc: 'บัพทีม: เพิ่มพลังโจมตีทั้งทีม +18% และลดดาเมจที่ได้รับ 16%' },
      palette: ['#3b1a5a', '#f472b6', '#fff3c4'], emblem: ''
    },
    {
      id: 'homura_ribbon', madoka: true, name: 'Akemi Homura, Time Weaver', rarity: 'Mythic', element: 'Void',
      hp: 480, atk: 130, spd: 35, live: true,
      skill: { name: 'Chrono Barrage', kind: 'aoe', mult: 1.40, desc: 'หยุดเวลาและระดมยิงศัตรูทั้งทีม 140% ATK' },
      passive: { name: 'Time Shield', evadeChance: 0.24, ambush: 0.28, desc: 'โอกาสหลบหลีก 24% และซุ่มโจมตีแรงขึ้น +28%' },
      palette: ['#0f172a', '#6b21a8', '#c084fc'], emblem: ''
    },
    {
      id: 'mami_finale', madoka: true, name: 'Tomoe Mami, Tiro Finale', rarity: 'Astral', element: 'Solar',
      hp: 542, atk: 147, spd: 35, live: true, img: 'assets/mami_finale.jpg?v=2', backImg: 'assets/mami_finale_back.jpg', shinyImg: 'assets/mami_finale_shiny_poster.jpg', shinyVideo: 'assets/mami_finale_shiny.mp4', shinyPoster: 'assets/mami_finale_shiny_poster.jpg',
      shinyBackVideo: 'assets/mami_finale_shiny_back.mp4', shinyBackPoster: 'assets/mami_finale_shiny_back_poster.jpg',
      credit: '©Magica Quartet/Aniplex · Magia Record Partners',
      skill: { name: 'Tiro Finale', kind: 'aoe', mult: 1.55, desc: 'ปืนใหญ่สีทอง Tiro Finale ยิงถล่มศัตรูทั้งทีม 155% ATK' },
      passive: { name: 'Golden Ribbon', fierceBonus: 0.27, crit: 0.28, desc: 'โจมตีแรงขึ้น +27% และคริ +28%' },
      palette: ['#422006', '#ca8a04', '#fef08a'], emblem: ''
    },
    {
      id: 'sayaka_octavia', madoka: true, name: 'Miki Sayaka, Blade of Justice', rarity: 'Astral', element: 'Tide',
      hp: 538, atk: 141, spd: 35, live: true, img: 'assets/sayaka_octavia.jpg', backImg: 'assets/sayaka_octavia_back.jpg', shinyImg: 'assets/sayaka_octavia_shiny_poster.jpg', shinyVideo: 'assets/sayaka_octavia_shiny.mp4', shinyPoster: 'assets/sayaka_octavia_shiny_poster.jpg',
      shinyBackVideo: 'assets/sayaka_octavia_shiny_back.mp4', shinyBackPoster: 'assets/sayaka_octavia_shiny_back_poster.jpg',
      skill: { name: 'Symphony of Blades', kind: 'aoe', mult: 1.48, heal: 0.22, desc: 'ระบำดาบสีครามโจมตีหมู่ 148% ATK + ฟื้นฟูทีม 22% HP' },
      passive: { name: 'Healing Soul Gem', guard: 0.24, drain: 0.20, desc: 'ลดดาเมจที่ได้รับ 24% และดูดเลือด 20%' },
      palette: ['#0c4a6e', '#0284c7', '#7dd3fc'], emblem: ''
    },
    {
      id: 'kyoko_rosso', madoka: true, name: 'Sakura Kyoko, Rosso Fantasma', rarity: 'Legendary', element: 'Flame',
      hp: 410, atk: 114, spd: 33, live: true, img: 'assets/kyoko_rosso_garden.jpg?v=2', backImg: 'assets/kyoko_rosso_garden_back.jpg', shinyImg: 'assets/kyoko_rosso_shiny_poster.jpg', shinyVideo: 'assets/kyoko_rosso_shiny.mp4', shinyPoster: 'assets/kyoko_rosso_shiny_poster.jpg',
      shinyBackVideo: 'assets/kyoko_rosso_shiny_back.mp4', shinyBackPoster: 'assets/kyoko_rosso_shiny_back_poster.jpg',
      skill: { name: 'Rosso Fantasma', kind: 'aoe', mult: 1.36, desc: 'หอกโซ่แยกร่างสีแดงเพลิงโจมตีหมู่ 136% ATK' },
      passive: { name: 'Crimson Spear', fierceBonus: 0.20, crit: 0.22, desc: 'โจมตีตรงแรงขึ้น +20% และคริ +22%' },
      palette: ['#450a0a', '#dc2626', '#fca5a5'], emblem: ''
    },
    {
      id: 'madoka_magical', madoka: true, name: 'Kaname Madoka, Puella Magi', rarity: 'Epic', element: 'Solar',
      hp: 335, atk: 82, spd: 30, live: true,
      skill: { name: 'Rose Bow Blessing', kind: 'buff_team', atkBuff: 0.20, heal: 0.24, desc: 'ฟื้นฟูพลังชีวิตทั้งทีม 24% HP และเพิ่ม ATK +20%' },
      passive: { name: 'Gentle Wish', guard: 0.15, desc: 'ลดดาเมจที่ได้รับ 15%' },
      palette: ['#831843', '#ec4899', '#fbcfe8'], emblem: ''
    },
    {
      id: 'homura_moemura', madoka: true, name: 'Akemi Homura, First Timeline', rarity: 'Epic', element: 'Void',
      hp: 340, atk: 84, spd: 31, live: true,
      skill: { name: 'Time Escape', kind: 'evade_team', heal: 0.12, desc: 'หยุดเวลาพาทั้งทีมหลบหลีก (EVADE) และฟื้นฟู 12% HP' },
      passive: { name: 'Loop Memory', evadeChance: 0.18, guard: 0.10, desc: 'โอกาสหลบหลีก 18% และลดดาเมจ 10%' },
      palette: ['#1e1b4b', '#4c1d95', '#a78bfa'], emblem: ''
    },
    {
      id: 'kyubey_incubator', madoka: true, name: 'Kyubey, The Incubator', rarity: 'Epic', element: 'Solar',
      hp: 325, atk: 78, spd: 32, live: true,
      skill: { name: 'Contract of Fate', kind: 'predict', desc: 'ทำนายการโจมตีล่วงหน้า มอบ FORESIGHT ให้ทั้งทีมหลบและสวนกลับ 100%' },
      passive: { name: 'Emotionless Vessel', dangerSense: 0.24, guard: 0.12, desc: 'ลดดาเมจสกิลศัตรู 24% และลดดาเมจทั่วไป 12%' },
      palette: ['#18181b', '#e4e4e7', '#f43f5e'], emblem: ''
    },
    // Waiting for artwork: add img (and backImg, shinyImg) when a picture arrives
    {
      id: 'walpurgis_night', madoka: true, name: 'Walpurgisnacht, Stage-Constructing Witch', rarity: 'Astral', element: 'Gale',
      hp: 555, atk: 146, spd: 33, live: true,
      skill: { name: 'Upside-Down Theatre', kind: 'aoe', mult: 1.54, desc: 'พายุโรงละครกลับหัวถล่มศัตรูทั้งทีม 154% ATK' },
      passive: { name: 'Endless Stage', fierceBonus: 0.24, crit: 0.26, desc: 'โจมตีแรงขึ้น +24% และคริ +26%' },
      palette: ['#0b1f2a', '#1d6f7a', '#f0c674'], emblem: ''
    },
    {
      id: 'kriemhild_gretchen', madoka: true, name: 'Kriemhild Gretchen, Witch of Salvation', rarity: 'Mythic', element: 'Void',
      hp: 495, atk: 126, spd: 32, live: true,
      skill: { name: 'Heaven for Everyone', kind: 'heal', mult: 0.34, desc: 'โอบอุ้มทุกชีวิต ฟื้นฟูพลังชีวิตทั้งทีม 34% Max HP' },
      passive: { name: 'Mountain of Mercy', guard: 0.26, desc: 'ลดดาเมจที่ได้รับ 26%' },
      palette: ['#1a0b1e', '#7a2e5d', '#f7b2c4'], emblem: ''
    },
    {
      id: 'homulilly_witch', madoka: true, name: 'Homulilly, Nutcracker Witch', rarity: 'Mythic', element: 'Void',
      hp: 480, atk: 131, spd: 34, live: true,
      skill: { name: 'March to the Guillotine', kind: 'aoe', mult: 1.42, desc: 'ขบวนทหารนัทแครกเกอร์บุกโจมตีหมู่ 142% ATK' },
      passive: { name: 'Self-Condemnation', ambush: 0.30, crit: 0.18, desc: 'ซุ่มโจมตีแรงขึ้น +30% และคริ +18%' },
      palette: ['#14081f', '#4c1d95', '#f87171'], emblem: ''
    },
    {
      id: 'oktavia_mermaid', madoka: true, name: 'Oktavia von Seckendorff, Mermaid Witch', rarity: 'Mythic', element: 'Tide',
      hp: 490, atk: 127, spd: 33, live: true,
      skill: { name: 'Requiem of Wheels', kind: 'aoe', mult: 1.37, heal: 0.20, desc: 'วงล้อและบทเพลงอาลัยโจมตีหมู่ 137% ATK + ฟื้นฟูทีม 20% HP' },
      passive: { name: 'Unheard Melody', evadeChance: 0.24, desc: 'โอกาสหลบหลีกการโจมตี 24%' },
      palette: ['#04222f', '#0e7490', '#c4b5fd'], emblem: ''
    },
    {
      id: 'mami_ribbon', madoka: true, name: 'Tomoe Mami, Golden Ribbon Waltz', rarity: 'Mythic', element: 'Solar',
      hp: 478, atk: 127, spd: 35, live: true,
      skill: { name: 'Legare Vasta Aria', kind: 'evade_team', heal: 0.16, desc: 'ริบบิ้นทองปกป้องทั้งทีม มอบสถานะหลบหนีและฟื้นฟู 16% HP' },
      passive: { name: 'Teatime Leader', teamAtkAura: 0.16, guard: 0.12, desc: 'บัพทีม: เพิ่มพลังโจมตีทั้งทีม +16% และลดดาเมจ 12%' },
      palette: ['#3b2206', '#d99a1c', '#fff1c2'], emblem: ''
    },
    {
      id: 'charlotte_witch', madoka: true, name: 'Charlotte, Dessert Witch', rarity: 'Legendary', element: 'Flame',
      hp: 412, atk: 111, spd: 32, live: true,
      skill: { name: 'Sweet Devour', kind: 'aoe', mult: 1.35, desc: 'อ้าปากกลืนกินศัตรูทั้งทีม 135% ATK' },
      passive: { name: 'Second Mouth', drain: 0.18, desc: 'ดูดเลือด 18% จากการโจมตี' },
      palette: ['#3b0a24', '#db2777', '#a7f3d0'], emblem: ''
    },
    {
      id: 'nagisa_bebe', madoka: true, name: 'Momoe Nagisa, Cheese Trumpeter', rarity: 'Legendary', element: 'Solar',
      hp: 398, atk: 107, spd: 33, live: true,
      skill: { name: 'Bubble Fanfare', kind: 'buff_team', atkBuff: 0.24, heal: 0.14, desc: 'เป่าแตรฟองสบู่ เพิ่มพลังโจมตีทั้งทีม +24% และฟื้นฟู 14% HP' },
      passive: { name: 'Playful Step', evadeChance: 0.20, desc: 'โอกาสหลบหลีกการโจมตี 20%' },
      palette: ['#2b1a4d', '#a78bfa', '#fde68a'], emblem: ''
    },
    {
      id: 'gertrud_witch', madoka: true, name: 'Gertrud, Rose Garden Witch', rarity: 'Epic', element: 'Gale',
      hp: 344, atk: 85, spd: 30, live: true,
      skill: { name: 'Thorned Garden', kind: 'aoe', mult: 1.26, heal: 0.14, desc: 'เถาหนามกุหลาบโจมตีหมู่ 126% ATK + ฟื้นฟูทีม 14% HP' },
      passive: { name: 'Rose Keeper', crit: 0.16, desc: 'คริ +16%' },
      palette: ['#0f2a17', '#15803d', '#fda4af'], emblem: ''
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
      id: 'shadow_slave', name: 'SHADOW SLAVE PACK', watermark: 'SHADOW', emblem: '', only: 'shadow', cover: 'assets/shadow_back.png',
      desc: 'ซองสุ่มการ์ด Shadow Slave (1 ใบ/ซอง)',
      price: 300, count: 1, minFloor: 'Grade B+',
      gradient: 'linear-gradient(145deg, #27272a, #18181b, #09090b)',
      odds: { Common: 0, Rare: 0, Epic: 84.1, Legendary: 15, Mythic: 0.6, Astral: 0.3 },
    },
    {
      id: 'madoka', name: 'MADOKA MAGICA PACK', watermark: 'MADOKA', emblem: '', only: 'madoka', cover: 'assets/madoka_pack.png?v=2',
      desc: 'ซองสุ่มการ์ด Puella Magi Madoka Magica (1 ใบ/ซอง)',
      price: 300, count: 1, minFloor: 'Grade B+',
      gradient: 'linear-gradient(145deg, #581c87, #be185d, #18181b)',
      odds: { Common: 0, Rare: 0, Epic: 83.55, Legendary: 15, Mythic: 0.6, Secret: 0.45, Astral: 0.3, Celestial: 0.1 },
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
    // Chapter 2: Forgotten Shore Nightmare Roster (4-Card Squad Battles)
    nm_carapace_scavenger: {
      id: 'nm_carapace_scavenger', name: 'Carapace Scavenger', title: 'Dormant Beast', rarity: 'Epic',
      hp: 1180, atk: 148, spd: 31,
      palette: ['#0c0a09', '#451a03', '#f97316'], sigil: 'fangs',
      skill: { name: 'Iron Pincer Crush', kind: 'single', mult: 1.42 },
      passive: {
        name: 'Chitinous Armor',
        guard: 0.24, reflect: 0.12, crit: 0.18,
        desc: 'เปลือกแข็งลดดาเมจ 24% • สะท้อนดาเมจ 12% • คริ +18%'
      }
    },
    nm_soul_tree: {
      id: 'nm_soul_tree', name: 'Soul Devouring Tree', title: 'Awakened Terror', rarity: 'Mythic',
      hp: 2450, atk: 185, spd: 29,
      palette: ['#09090b', '#3f1d2e', '#facc15'], sigil: 'eye',
      skill: { name: 'Golden Fruit Entrancement', kind: 'aoe', mult: 1.38 },
      passive: {
        name: 'Mind Hex',
        guard: 0.26, regen: 0.06, chill: 0.42,
        desc: 'ลดดาเมจ 26% • ฟื้นฟู 6% HP ทุกเทิร์น • โอกาส 42% สะกดจิตลดเกจ -20% EN'
      }
    },
    nm_gargoyle: {
      id: 'nm_gargoyle', name: 'Fallen Gargoyle', title: 'Fallen Beast', rarity: 'Legendary',
      hp: 1680, atk: 196, spd: 35,
      palette: ['#09090b', '#1e293b', '#94a3b8'], sigil: 'wings',
      skill: { name: 'Obsidian Dive', kind: 'aoe', mult: 1.36 },
      passive: {
        name: 'Stone Wings',
        guard: 0.28, crit: 0.24,
        desc: 'ปีกศิลาลดดาเมจ 28% • คริ +24%'
      }
    },
    nm_centurion: {
      id: 'nm_centurion', name: 'Carapace Centurion', title: 'Awakened Monster', rarity: 'Legendary',
      hp: 1520, atk: 178, spd: 32,
      palette: ['#18181b', '#7c2d12', '#fb923c'], sigil: 'fangs',
      skill: { name: 'Crimson Cleave', kind: 'single', mult: 1.48 },
      passive: {
        name: 'Crimson Pincers',
        guard: 0.22, reflect: 0.16, crit: 0.22,
        desc: 'ลดดาเมจ 22% • สะท้อน 16% • คริ +22%'
      }
    },
    nm_gunlaug: {
      id: 'nm_gunlaug', name: 'Gunlaug, Bright Lord', title: 'Tyrant of Bright Castle', rarity: 'Mythic',
      hp: 2420, atk: 224, spd: 35,
      palette: ['#18181b', '#854d0e', '#fef08a'], sigil: 'crown',
      skill: { name: 'Golden Echo Judgment', kind: 'aoe', mult: 1.44 },
      passive: {
        name: 'Golden Echo Armor',
        guard: 0.32, reflect: 0.20, crit: 0.28,
        desc: 'เกราะเอคโค่ทองคำลดดาเมจ 32% • สะท้อน 20% • คริ +28%'
      }
    },
    nm_enforcer: {
      id: 'nm_enforcer', name: 'Castle Enforcer', title: 'Bright Castle Guard', rarity: 'Epic',
      hp: 1350, atk: 168, spd: 31,
      palette: ['#09090b', '#334155', '#e2e8f0'], sigil: 'crown',
      skill: { name: 'Vanguard Thrust', kind: 'single', mult: 1.38 },
      passive: {
        name: 'Iron Guard',
        guard: 0.22,
        desc: 'แนวหน้าปราสาทแสงจ้า ลดดาเมจที่ได้รับ 22%'
      }
    },
    nm_crimson_terror: {
      id: 'nm_crimson_terror', name: 'Crimson Terror', title: 'Fallen Terror', rarity: 'Astral',
      hp: 3450, atk: 256, spd: 36,
      palette: ['#09090b', '#7f1d1d', '#f43f5e'], sigil: 'eye',
      skill: { name: 'Eclipse of the Crimson Spire', kind: 'aoe', mult: 1.50 },
      passive: {
        name: 'Sunless Tide',
        guard: 0.34, regen: 0.05, chill: 0.45, crit: 0.32,
        desc: 'ลดดาเมจ 34% • ฟื้นฟู 5% HP ทุกเทิร์น • ดูดเกจ -20% EN • คริ +32%'
      }
    },
    nm_spire_abom: {
      id: 'nm_spire_abom', name: 'Spire Abomination', title: 'Fallen Demon', rarity: 'Mythic',
      hp: 1780, atk: 204, spd: 33,
      palette: ['#09090b', '#4c0519', '#fb7185'], sigil: 'fangs',
      skill: { name: 'Coral Rending', kind: 'single', mult: 1.46 },
      passive: {
        name: 'Blood Mist',
        guard: 0.24, reflect: 0.18, crit: 0.24,
        desc: 'หมอกโลหิตลดดาเมจ 24% • สะท้อน 18% • คริ +24%'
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
    {
      id: 2,
      code: 'บทที่ 2',
      name: 'Forgotten Shore',
      sub: 'ชายฝั่งต้องสาป • จัดทีม 4 ใบได้อิสระ',
      unlocked: true,
      stages: [
        {
          id: '2-1', code: 'STAGE 2-1', arc: 'บทที่ 2 • Forgotten Shore',
          name: 'Carapace Scavenger',
          rank: 'Dormant Beast',
          onlySunny: false,
          desc: 'เขาวงกตปะการังสีเลือดริมทะเลมืด ฝูง Carapace Scavenger เกราะเหล็กกำลังไล่ล่าผู้หลับใหลก่อนคลื่นมืดจะซัดเข้ามา',
          spellIntro: '[Nightmare Spell]: "ยินดีต้อนรับสู่ Forgotten Shore — จัดทีม 4 ใบฝ่าฝูง Carapace Scavenger ออกไปให้ได้!"',
          spellClear: '[Nightmare Spell]: "เจ้าสังหารฝูง Carapace Scavenger สำเร็จ — เส้นทางสู่เนินเถ้าถ่านปรากฏอยู่เบื้องหน้า"',
          enemies: ['nm_carapace_scavenger', 'nm_carapace_scavenger'],
          reward: 240, firstBonus: 200,
        },
        {
          id: '2-2', code: 'STAGE 2-2', arc: 'บทที่ 2 • Forgotten Shore',
          name: 'Soul Devouring Tree',
          rank: 'Awakened Terror',
          onlySunny: false,
          desc: 'ต้นไม้ยักษ์แห่งเนินเถ้าถ่านที่ล่อลวงจิตใจด้วยผลไม้สีทอง จงต้านทานมนต์สะกดและทำลายแก่นวิญญาณของมันก่อนถูกกลืนกิน',
          spellIntro: '[Nightmare Spell]: "กลิ่นหอมของผลไม้ทองคำแผ่ซ่าน — จงปลดปล่อยจิตใจและโค่น Soul Devouring Tree!"',
          spellClear: '[Nightmare Spell]: "ต้นไม้กลืนวิญญาณพังทลายลงเป็นเถ้าถ่าน — กำแพงซากปรักหักพังของ Dark City ปรากฏขึ้นไกลๆ"',
          enemies: ['nm_soul_tree'],
          reward: 320, firstBonus: 260,
        },
        {
          id: '2-3', code: 'STAGE 2-3', arc: 'บทที่ 2 • Forgotten Shore',
          name: 'Dark City',
          rank: 'Fallen Ruins',
          onlySunny: false,
          desc: 'ซากมหานครโบราณกลางชายฝั่งต้องสาป อสูรศิลาและนักล่าเกราะแดงดักซุ่มอยู่ตามตรอกมืด ต้องร่วมมือกันฝ่าวงล้อม!',
          spellIntro: '[Nightmare Spell]: "เงาปีกศิลาพุ่งลงมาจากยอดหอคอย Dark City — เตรียมรับการจู่โจม!"',
          spellClear: '[Nightmare Spell]: "ทีมของคุณฝ่าสมรภูมิ Dark City มาได้ — แสงสีทองจาก Bright Castle ส่องสว่างอยู่บนยอดเนิน"',
          enemies: ['nm_gargoyle', 'nm_centurion'],
          reward: 420, firstBonus: 340,
        },
        {
          id: '2-4', code: 'STAGE 2-4', arc: 'บทที่ 2 • Forgotten Shore',
          name: 'Bright Castle',
          rank: 'Siege of the Tyrant',
          onlySunny: false,
          desc: 'ศึกชิงบัลลังก์แห่งปราสาทแสงจ้า เผชิญหน้าทรราชย์ Gunlaug ในชุดเกราะเอคโค่สีทองเพื่อปลดปล่อยเหล่าผู้หลับใหล',
          spellIntro: '[Nightmare Spell]: "Gunlaug, Bright Lord ก้าวลงจากบัลลังก์ — ศึกตัดสินชะตาแห่ง Bright Castle เริ่มต้นขึ้น!"',
          spellClear: '[Nightmare Spell]: "เกราะทองคำของ Bright Lord แตกสลาย — เส้นทางมุ่งสู่ Crimson Spire เปิดออกแล้ว!"',
          enemies: ['nm_gunlaug', 'nm_enforcer'],
          reward: 560, firstBonus: 460,
        },
        {
          id: '2-5', code: 'STAGE 2-5 (BOSS)', arc: 'บทที่ 2 • Forgotten Shore',
          name: 'Crimson Spire',
          rank: 'Fallen Terror',
          onlySunny: false,
          desc: 'ศึกสุดท้ายบนยอดหอคอยสีเลือดใต้เงาสุริยุปราคา โค่น Crimson Terror เพื่อเปิดประตูสู่โลกแห่งความจริง!',
          spellIntro: '[Nightmare Spell]: "สุริยุปราคาสีเลือดปกคลุมทั่วท้องฟ้า — Crimson Terror ตื่นขึ้นแล้ว!"',
          spellClear: '[Nightmare Spell]: "Crimson Terror สิ้นชีพลง! ประตูแห่งหอคอยสีเลือดเปิดออก — เจ้าพิชิตบทที่ 2 Forgotten Shore สำเร็จ!"',
          enemies: ['nm_crimson_terror', 'nm_spire_abom'],
          reward: 950, firstBonus: 800,
        },
      ],
    },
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
