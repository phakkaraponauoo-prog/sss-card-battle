// ASTRAL DUEL — Game State, Pack RNG, Upgrade Logic & PVP Arena Engine
window.GameEngine = (() => {
  const { RARITIES, ELEMENTS, CARDS, BY_ID, PACKS, getRank } = window.GameData;

  function defaultState() {
    return {
      coins: 1500,
      shards: 150,
      elo: 1000,
      wins: 0,
      losses: 0,
      streak: 0,
      lastBonusAt: 0,
      // owned[cardId] = { copies, level, fuse, evo, shiny, locked }
      owned: {},
      deck: [],
      clearedStages: {},
      items: {},
      myAuctions: [],
      marketAuctions: [],
      customArt: {},
      recentPulls: [],
    };
  }

  // The real state lives on the server. server.js fills this copy and replaces the functions below that
  // change coins or cards. Old browser saves (astral_duel_save_v1) are left untouched and unused.
  const state = defaultState();
  function save() {}
  function getState() { return state; }

  const FATIGUE_PER_BATTLE = 25;
  const FATIGUE_RECOVER_MS = 15 * 1000; // พักฟื้น -1% ทุก 15 วินาที
  const REST_CARD_COST = 50;

  function isPassiveCard(cardId) {
    const c = BY_ID[cardId];
    return !!(c && c.cardType === 'passive');
  }

  function getFatigue(cardId) {
    if (isPassiveCard(cardId)) return 0;
    const own = state.owned[cardId];
    if (!own) return 0;
    const cur = Number(own.fatigue || 0);
    if (cur <= 0) return 0;
    const now = Date.now();
    const last = Number(own.fatigueUpdatedAt || now);
    const ticks = Math.floor(Math.max(0, now - last) / FATIGUE_RECOVER_MS);
    if (ticks > 0) {
      const next = Math.max(0, cur - ticks);
      own.fatigue = next;
      own.fatigueUpdatedAt = next > 0 ? last + ticks * FATIGUE_RECOVER_MS : now;
      save();
      return next;
    }
    return Math.min(100, cur);
  }

  // Soul Gem colours from the anime; witches and the rest use a colour of their own card
  const GEMS = { madoka: '#ff6fb5', kaname: '#ff6fb5', homura: '#a25bff', akemi: '#a25bff', sayaka: '#3aa8ff', miki: '#3aa8ff', mami: '#ffc93c', kyoko: '#ff3b4e', nagisa: '#ff9ed8' };
  function gemColor(card) {
    if (card.id === 'madoka_homura_bond') return GEMS.homura;
    return GEMS[card.id.split('_')[0]] || (card.palette && card.palette[1]) || '#c084fc';
  }

  function getFatigueInfo(cardId) {
    if (isPassiveCard(cardId)) {
      return { fatigue: 0, label: 'การ์ดพาสซีพ (ใช้ครั้งเดียว)', mult: 1, exhausted: false, color: '#818cf8' };
    }
    const f = getFatigue(cardId);
    // Madoka cards lose sanity instead of getting tired: same number and same effect, shown as what is left of 100
    if (BY_ID[cardId] && BY_ID[cardId].madoka) {
      const mind = { sanity: true, name: 'ค่าสติ', text: `${100 - f}%`, fatigue: f, exhausted: false, gem: gemColor(BY_ID[cardId]), gem2: cardId === 'madoka_homura_bond' ? GEMS.madoka : null }; // two girls share one gem: Homura left, Madoka right, as in the picture
      if (f >= 100) return { ...mind, label: 'สติแตก (ฟื้นสติก่อน)', mult: 0, exhausted: true, color: '#7f1d1d' };
      if (f >= 70) return { ...mind, label: 'ใกล้เสียสติ (-35%)', mult: 0.65, color: '#6d28d9' };
      if (f >= 40) return { ...mind, label: 'สติสั่นคลอน (-15%)', mult: 0.85, color: '#9333ea' };
      return { ...mind, label: 'สติมั่นคง', mult: 1.0, color: '#db2777' };
    }
    if (f >= 100) return { fatigue: 100, label: 'หมดแรง (พักฟื้นก่อน)', mult: 0, exhausted: true, color: '#ef4444' };
    if (f >= 70)  return { fatigue: f, label: 'อ่อนล้าหนัก (-35%)', mult: 0.65, exhausted: false, color: '#f97316' };
    if (f >= 40)  return { fatigue: f, label: 'เริ่มเหนื่อยล้า (-15%)', mult: 0.85, exhausted: false, color: '#f59e0b' };
    return { fatigue: f, label: 'พร้อมรบ', mult: 1.0, exhausted: false, color: '#22c55e' };
  }

  function addFatigue(cardIds, amount = FATIGUE_PER_BATTLE) {
    const now = Date.now();
    let changed = false;
    for (const cid of cardIds) {
      if (isPassiveCard(cid)) continue;
      const own = state.owned[cid];
      if (!own) continue;
      const cur = getFatigue(cid);
      own.fatigue = Math.min(100, cur + amount);
      own.fatigueUpdatedAt = now;
      changed = true;
    }
    if (changed) save();
  }

  function restCard(cardId) {
    const own = state.owned[cardId];
    if (!own || isPassiveCard(cardId)) return { ok: false, message: 'การ์ดใบนี้ไม่ต้องพักฟื้น' };
    const f = getFatigue(cardId);
    if (f <= 0) return { ok: false, message: 'การ์ดใบนี้พร้อมรบเต็มร้อยอยู่แล้ว' };
    if (state.coins < REST_CARD_COST) return { ok: false, message: `เหรียญไม่พอ (ต้องใช้ ${REST_CARD_COST} เหรียญ)` };
    state.coins -= REST_CARD_COST;
    own.fatigue = 0;
    own.fatigueUpdatedAt = Date.now();
    save();
    return { ok: true, cost: REST_CARD_COST };
  }

  function restAllCards() {
    const tiredIds = Object.keys(state.owned).filter(id => BY_ID[id] && !isPassiveCard(id) && getFatigue(id) > 0);
    if (tiredIds.length === 0) return { ok: false, message: 'การ์ดทุกใบพร้อมรบเต็มร้อยแล้ว' };
    const cost = Math.min(150, tiredIds.length * REST_CARD_COST);
    if (state.coins < cost) return { ok: false, message: `เหรียญไม่พอ (ต้องใช้ ${cost} เหรียญ)` };
    state.coins -= cost;
    const now = Date.now();
    tiredIds.forEach(id => {
      state.owned[id].fatigue = 0;
      state.owned[id].fatigueUpdatedAt = now;
    });
    save();
    return { ok: true, count: tiredIds.length, cost };
  }

  // Compute effective stats for a card instance
  function calcStats(cardId, entryOverride) {
    const base = BY_ID[cardId];
    if (!base || base.cardType === 'passive') {
      return { hp: 0, atk: 0, spd: 0, power: 0, isPassiveCard: true };
    }
    const own = entryOverride || state.owned[cardId] || { level: 1, fuse: 0, evo: false, shiny: false };
    const lvMult = 1 + (own.level - 1) * 0.11;
    const fuseMult = 1 + (own.fuse || 0) * 0.16;
    const evoMult = own.evo ? 1.35 : 1.0;
    const shinyMult = own.shiny ? 1.25 : 1.0;
    const total = lvMult * fuseMult * evoMult * shinyMult;
    const hp = Math.round(base.hp * total);
    const atk = Math.round(base.atk * total);
    const spd = Math.round(base.spd + (own.level - 1) * 0.5 + (own.fuse || 0) * 1.5 + (own.evo ? 4 : 0));
    const power = Math.round(hp * 0.45 + atk * 3.2 + spd * 4);
    return { hp, atk, spd, power, isPassiveCard: false };
  }

  function teamPower(deckIds = state.deck) {
    return deckIds.reduce((sum, id) => sum + (state.owned[id] ? calcStats(id).power : 0), 0);
  }

  // Weighted rarity roll
  function rollRarity(odds, minRank = 1) {
    const entries = Object.entries(odds).filter(([r, w]) => w > 0 && RARITIES[r].rank >= minRank);
    const total = entries.reduce((s, [, w]) => s + w, 0);
    let roll = Math.random() * total;
    for (const [r, w] of entries) {
      roll -= w;
      if (roll <= 0) return r;
    }
    return entries[entries.length - 1][0];
  }

  // Shiny exists only for grades SS and SSS; keepShiny marks a lower card that keeps its own Shiny
  function canShiny(cardId) {
    const c = BY_ID[cardId];
    return !!c && (RARITIES[c.rarity].rank >= RARITIES.Astral.rank || !!c.keepShiny);
  }

  function openPack(packId, qty = 1) {
    const pack = PACKS.find(p => p.id === packId);
    if (!pack) return { ok: false, message: 'ไม่พบซองการ์ด' };
    const n = Math.max(1, Math.min(10, Math.floor(qty || 1)));
    const totalPrice = pack.price * n;
    if (state.coins < totalPrice) return { ok: false, message: 'เหรียญไม่พอ! กดรับโบนัส 🎁 หรือลงอารีน่า PVP เพื่อหาเหรียญ' };

    state.coins -= totalPrice;
    const pulls = [];
    const shinyRate = 0.001 * (pack.shinyBoost || 1); // 0.1% ultra-rare Golden Shiny
    const totalCards = pack.count * n;

    for (let i = 0; i < totalCards; i++) {
      const isPackEnd = (i + 1) % pack.count === 0;
      const minRank = (pack.guarantee && isPackEnd) ? RARITIES[pack.guarantee].rank : 1;
      const rarity = rollRarity(pack.odds, minRank);
      const pool = CARDS.filter(c => c.rarity === rarity && (!pack.only || !!c[pack.only]));
      const fallbackPool = pool.length > 0 ? pool : CARDS.filter(c => c.rarity === rarity);
      const card = fallbackPool[Math.floor(Math.random() * fallbackPool.length)];
      const isShiny = canShiny(card.id) && Math.random() < shinyRate;
      const prev = state.owned[card.id];
      const isNew = !prev;
      if (!prev) {
        state.owned[card.id] = { copies: 1, level: 1, fuse: 0, evo: false, shiny: isShiny, locked: RARITIES[card.rarity].rank >= 5 };
      } else {
        prev.copies += 1;
        if (isShiny) prev.shiny = true;
      }
      pulls.push({ id: card.id, isNew, isShiny, rarity });
    }
    pulls.sort((a, b) => RARITIES[b.rarity].rank - RARITIES[a.rarity].rank);
    if (!state.recentPulls) state.recentPulls = [];
    const now = Date.now();
    for (const p of pulls.slice(0, 6)) {
      state.recentPulls.unshift({ id: p.id, rarity: p.rarity, isShiny: p.isShiny, at: now });
    }
    state.recentPulls = state.recentPulls.slice(0, 20);
    save();
    return { ok: true, pack, qty: n, pulls };
  }

  // Upgrade: Level Up
  function levelUpCost(cardId) {
    const own = state.owned[cardId];
    if (!own) return null;
    return {
      coins: Math.round(120 * Math.pow(1.22, own.level - 1)),
      shards: Math.round(12 + (own.level - 1) * 6),
    };
  }

  function levelUp(cardId) {
    const own = state.owned[cardId];
    if (!own) return { ok: false, message: 'ไม่มีการ์ดใบนี้' };
    if (own.level >= 30) return { ok: false, message: 'เลเวลเต็ม 30 แล้ว!' };
    const cost = levelUpCost(cardId);
    if (state.coins < cost.coins) return { ok: false, message: 'เหรียญไม่พอ' };
    if (state.shards < cost.shards) return { ok: false, message: 'เศษวิญญาณ (✨) ไม่พอ — ย่อยการ์ดซ้ำเพื่อรับเศษวิญญาณ' };
    state.coins -= cost.coins;
    state.shards -= cost.shards;
    own.level += 1;
    save();
    return { ok: true, level: own.level };
  }

  // Upgrade: Star Fuse (+1★ to +5★ using duplicate copies)
  function fuseCard(cardId) {
    const own = state.owned[cardId];
    if (!own) return { ok: false, message: 'ไม่มีการ์ดใบนี้' };
    if (own.fuse >= 5) return { ok: false, message: 'อัปดาวเต็ม +5★ แล้ว!' };
    const needCopies = own.fuse + 1;
    const spare = own.copies - 1;
    if (spare < needCopies) return { ok: false, message: `ต้องใช้ใบซ้ำ ${needCopies} ใบ (ตอนนี้มีใบซ้ำ ${spare} ใบ)` };
    own.copies -= needCopies;
    own.fuse += 1;
    save();
    return { ok: true, fuse: own.fuse };
  }

  // Upgrade: Awaken / EVO (requires Lv.10+ and +2★)
  function evolveCard(cardId) {
    const own = state.owned[cardId];
    if (!own) return { ok: false, message: 'ไม่มีการ์ดใบนี้' };
    if (own.evo) return { ok: false, message: 'การ์ดใบนี้ EVO แล้ว!' };
    if (own.level < 10 || own.fuse < 2) return { ok: false, message: 'ต้องมี Lv.10+ และอัปดาว +2★ ขึ้นไป' };
    const coinCost = 1200, shardCost = 150;
    if (state.coins < coinCost || state.shards < shardCost) {
      return { ok: false, message: `ต้องใช้ 💰 ${coinCost} และ ✨ ${shardCost}` };
    }
    state.coins -= coinCost;
    state.shards -= shardCost;
    own.evo = true;
    save();
    return { ok: true };
  }

  // Sell or Salvage duplicate copies (and optionally sell last copy if unlocked & not in deck!)
  function sellCard(cardId, mode = 'coins', includeLast = false) {
    const own = state.owned[cardId];
    const card = BY_ID[cardId];
    if (!own || !card) return { ok: false, message: 'ไม่พบการ์ด' };
    if (own.locked) return { ok: false, message: 'การ์ดถูกล็อกอยู่ กรุณาปลดล็อกก่อน' };

    const spare = own.copies - 1;
    if (spare < 1 && !includeLast) {
      return { ok: false, message: 'ไม่มีใบซ้ำให้ขาย (หากต้องการขายใบนี้ ให้กดขายจากหน้าคลังการ์ด)' };
    }

    const r = RARITIES[card.rarity];
    const count = spare >= 1 ? spare : 1;
    const gain = (mode === 'shards' ? r.sellShards : r.sellCoins) * count;
    if (mode === 'shards') state.shards += gain;
    else state.coins += gain;

    if (spare >= 1) {
      own.copies -= count;
    } else {
      delete state.owned[cardId];
    }
    save();
    return { ok: true, count, gain, mode, removed: !state.owned[cardId] };
  }

  function toggleLock(cardId) {
    const own = state.owned[cardId];
    if (!own) return;
    own.locked = !own.locked;
    save();
  }

  // Every pack has a team of its own, up to four cards each. state.deck holds the teams one after the other.
  const packOf = id => (BY_ID[id] && BY_ID[id].madoka ? 'madoka' : 'shadow');
  const teamOf = pack => state.deck.filter(id => state.owned[id] && packOf(id) === pack);
  function changedDeck(cardId) {
    if (!state.owned[cardId]) return { ok: false, message: 'ยังไม่มีการ์ดใบนี้' };
    const team = teamOf(packOf(cardId));
    if (state.deck.includes(cardId)) {
      if (team.length <= 1) return { ok: false, message: 'ทีมต้องมีการ์ดอย่างน้อย 1 ใบ' };
      return { ok: true, deck: state.deck.filter(id => id !== cardId) };
    }
    if (team.length >= 4) return { ok: false, message: 'ทีมเต็ม 4 ใบแล้ว (กดการ์ดในทีมเพื่อถอดออกก่อน)' };
    return { ok: true, deck: [...state.deck, cardId] };
  }
  function toggleDeck(cardId) {
    const res = changedDeck(cardId);
    if (res.ok) { state.deck = res.deck; save(); }
    return res;
  }

  // Fills an empty team with the strongest cards of its pack. Says whether anything changed.
  function fillTeam(pack) {
    if (teamOf(pack).length) return false;
    const ids = Object.keys(state.owned).filter(id => BY_ID[id] && packOf(id) === pack);
    if (!ids.length) return false;
    const fighters = ids.filter(id => !isPassiveCard(id)).sort((a, b) => calcStats(b).power - calcStats(a).power);
    state.deck = [...state.deck, ...[...fighters, ...ids.filter(isPassiveCard)].slice(0, 4)];
    return true;
  }
  function autoFillDeck(pack) {
    if (fillTeam(pack)) save();
    return teamOf(pack);
  }

  function recordStageClear(stageId) {
    const stage = (window.GameData.STAGES || []).find(s => s.id === stageId);
    if (!stage) return { coins: 0, isFirst: false, droppedItem: null };
    if (!state.clearedStages) state.clearedStages = {};
    if (!state.items) state.items = {};
    const isFirst = !state.clearedStages[stageId];
    let coins = 0;
    if (isFirst) {
      coins = stage.reward + stage.firstBonus;
    } else if (Math.random() < 0.10) {
      // Repeat clear: only 10% chance to receive coins
      coins = stage.reward;
    }
    state.clearedStages[stageId] = true;
    state.coins += coins;
    let droppedItem = null;
    if (stage.dropItem && !state.items[stage.dropItem]) {
      state.items[stage.dropItem] = true;
      droppedItem = stage.dropItemName || stage.dropItem;
    }
    save();
    return { coins, isFirst, droppedItem };
  }

  const AUCTION_FEE = 3000;
  const AUCTION_DURATION_MS = 24 * 60 * 60 * 1000; // 1 วัน (24 ชั่วโมง)

  function listCardForAuction(cardId, price) {
    const own = state.owned[cardId];
    const card = BY_ID[cardId];
    if (!own || !card) return { ok: false, message: 'ไม่พบการ์ดในคลัง' };
    if (own.locked) return { ok: false, message: 'การ์ดถูกล็อกอยู่ กรุณาปลดล็อกก่อนลงประมูล' };
    const cleanPrice = Math.max(100, Math.min(999999, Math.floor(Number(price) || 0)));
    if (cleanPrice < 100) return { ok: false, message: 'กรุณาตั้งราคาประมูลอย่างน้อย 100 เหรียญ' };
    if (state.coins < AUCTION_FEE) {
      return { ok: false, message: `เหรียญไม่พอค่าธรรมเนียมลงประมูล (ต้องใช้ ${AUCTION_FEE.toLocaleString('en-US')} เหรียญ)` };
    }

    state.coins -= AUCTION_FEE;
    const isShiny = !!own.shiny;
    if (own.copies > 1) {
      own.copies -= 1;
    } else {
      delete state.owned[cardId];
      state.deck = (state.deck || []).filter(id => id !== cardId);
    }

    const now = Date.now();
    if (!state.myAuctions) state.myAuctions = [];
    const listing = {
      id: 'auc_' + now + '_' + Math.floor(Math.random() * 9999),
      cardId,
      isShiny,
      price: cleanPrice,
      fee: AUCTION_FEE,
      listedAt: now,
      expiresAt: now + AUCTION_DURATION_MS,
      status: 'active',
    };
    state.myAuctions.unshift(listing);
    save();
    return { ok: true, listing };
  }

  function resolveExpiredAuctions() {
    if (!state.myAuctions || state.myAuctions.length === 0) return [];
    const now = Date.now();
    const refunded = [];
    let changed = false;

    for (const item of state.myAuctions) {
      if (item.status !== 'active') continue;
      if (now >= item.expiresAt) {
        // หมดเวลา 1 วัน ไม่มีผู้ซื้อ -> คืนการ์ด + คืนค่าธรรมเนียม 3,000 เหรียญ
        if (BY_ID[item.cardId]) {
          const prev = state.owned[item.cardId];
          if (!prev) {
            state.owned[item.cardId] = { copies: 1, level: 1, fuse: 0, evo: false, shiny: !!item.isShiny, locked: false };
          } else {
            prev.copies += 1;
            if (item.isShiny) prev.shiny = true;
          }
        }
        state.coins += item.fee;
        item.status = 'refunded';
        item.resolvedAt = now;
        refunded.push(item);
        changed = true;
      }
    }
    if (changed) save();
    return refunded;
  }

  function ensureMarketAuctions(forceRefresh = false) {
    const now = Date.now();
    const valid = (state.marketAuctions || []).filter(m => !m.sold && m.expiresAt > now && BY_ID[m.cardId]);
    if (!forceRefresh && valid.length >= 4) {
      state.marketAuctions = valid;
      return state.marketAuctions;
    }
    const sellers = ['NightmareBroker', 'ValorMerchant', 'SongTrader', 'ShadowCollector', 'SpireDealer', 'WeaverMarket'];
    const pool = [...CARDS].sort(() => Math.random() - 0.5).slice(0, 4);
    state.marketAuctions = pool.map((c, idx) => {
      const r = RARITIES[c.rarity];
      const baseVal = Math.max(350, Math.round(r.sellCoins * (6.5 + Math.random() * 3.5)));
      const isShiny = canShiny(c.id) && Math.random() < 0.05;
      const price = Math.round((isShiny ? baseVal * 2.5 : baseVal) / 10) * 10;
      const remHrs = 4 + Math.floor(Math.random() * 20);
      return {
        id: 'mkt_' + now + '_' + idx,
        cardId: c.id,
        isShiny,
        seller: sellers[Math.floor(Math.random() * sellers.length)],
        price,
        expiresAt: now + remHrs * 60 * 60 * 1000,
        sold: false,
      };
    });
    save();
    return state.marketAuctions;
  }

  function buyMarketAuction(auctionId) {
    const item = (state.marketAuctions || []).find(m => m.id === auctionId && !m.sold);
    if (!item) return { ok: false, message: 'ไม่พบรายการประมูลนี้แล้ว' };
    if (Date.now() >= item.expiresAt) return { ok: false, message: 'รายการประมูลนี้หมดเวลาแล้ว' };
    if (state.coins < item.price) return { ok: false, message: 'เหรียญไม่พอสำหรับซื้อการ์ดใบนี้' };

    state.coins -= item.price;
    item.sold = true;
    const prev = state.owned[item.cardId];
    if (!prev) {
      state.owned[item.cardId] = { copies: 1, level: 1, fuse: 0, evo: false, shiny: !!item.isShiny, locked: false };
    } else {
      prev.copies += 1;
      if (item.isShiny) prev.shiny = true;
    }
    save();
    return { ok: true, item };
  }

  function claimBonus() {
    const now = Date.now();
    const cd = 12 * 60 * 60 * 1000; // 12 ชั่วโมง
    if (now - state.lastBonusAt < cd) {
      const remSec = Math.ceil((cd - (now - state.lastBonusAt)) / 1000);
      const hrs = Math.floor(remSec / 3600);
      const mins = Math.floor((remSec % 3600) / 60);
      const secs = remSec % 60;
      const waitTxt = hrs > 0 ? `${hrs} ชม. ${mins} นาที` : (mins > 0 ? `${mins} นาที ${secs} วินาที` : `${secs} วินาที`);
      return { ok: false, message: `รับ Welcome Pack ไปแล้ว! รออีก ${waitTxt}` };
    }
    state.lastBonusAt = now;
    state.coins += 500;
    save();
    return { ok: true, coins: 500 };
  }

  // Generate 3 realistic PVP opponents scaled near player's ELO & team power
  function generateOpponents() {
    const names = [
      'KuroShadow', 'AetherKing', 'LunaBlade', 'DracoVN', 'SoraTH',
      'NyxEclipse', 'Valkyrie99', 'ZedMaster', 'HoshiStar', 'CrimsonFox',
      'MirageX', 'KaitoDuel'
    ];
    const shuffled = [...names].sort(() => Math.random() - 0.5);
    const diffs = [
      { tag: 'สูสี', eloOffset: -40, mult: 0.90 },
      { tag: 'ท้าทาย', eloOffset: +35, mult: 1.05 },
      { tag: 'คู่ปรับแรงก์สูง', eloOffset: +110, mult: 1.22 },
    ];
    const myPow = Math.max(1200, teamPower());

    return diffs.map((d, idx) => {
      const oppElo = Math.max(900, state.elo + d.eloOffset + Math.floor(Math.random() * 40 - 20));
      const targetLv = Math.max(1, Math.min(28, Math.round((myPow * d.mult) / 680)));
      const pool = CARDS.filter(c => {
        const rk = RARITIES[c.rarity].rank;
        if (oppElo < 1150) return rk <= 4;
        if (oppElo < 1450) return rk >= 2 && rk <= 5;
        return rk >= 3;
      });
      const picked = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
      const team = picked.map(c => {
        const entry = {
          level: Math.max(1, targetLv + Math.floor(Math.random() * 3 - 1)),
          fuse: oppElo > 1500 ? Math.min(4, Math.floor((oppElo - 1300) / 250)) : 0,
          evo: oppElo > 1750,
          shiny: oppElo > 1950 && Math.random() < 0.35,
        };
        return { id: c.id, entry, stats: calcStats(c.id, entry) };
      });
      const power = team.reduce((s, u) => s + u.stats.power, 0);
      return {
        id: 'opp_' + idx + '_' + Date.now(),
        name: shuffled[idx],
        tag: d.tag,
        elo: oppElo,
        rank: getRank(oppElo),
        team,
        power,
      };
    });
  }

  function recordArenaResult(won, opp) {
    const rank = getRank(state.elo);
    let eloDelta, coins, shards;
    if (won) {
      state.wins += 1;
      state.streak += 1;
      eloDelta = 24 + Math.min(18, Math.max(0, Math.round((opp.elo - state.elo) / 10)));
      coins = rank.reward + Math.min(250, state.streak * 35);
      shards = 25 + Math.floor(RARITIES[BY_ID[opp.team[0].id].rarity].rank * 5);
    } else {
      state.losses += 1;
      state.streak = 0;
      eloDelta = -14;
      coins = Math.round(rank.reward * 0.3);
      shards = 8;
    }
    state.elo = Math.max(800, state.elo + eloDelta);
    state.coins += coins;
    state.shards += shards;
    save();
    return { won, eloDelta, coins, shards, newElo: state.elo, streak: state.streak };
  }

  function setCustomArt(cardId, dataUrlOrLink) {
    if (!state.customArt) state.customArt = {};
    if (!dataUrlOrLink) delete state.customArt[cardId];
    else state.customArt[cardId] = dataUrlOrLink;
    save();
  }

  return {
    getState, save, calcStats, teamPower, canShiny, openPack,
    isPassiveCard, getFatigue, getFatigueInfo, addFatigue, restCard, restAllCards, REST_CARD_COST,
    levelUpCost, levelUp, fuseCard, evolveCard, sellCard,
    toggleLock, toggleDeck, autoFillDeck, packOf, teamOf, changedDeck, fillTeam, recordStageClear,
    AUCTION_FEE, listCardForAuction, resolveExpiredAuctions, ensureMarketAuctions, buyMarketAuction,
    claimBonus, generateOpponents, recordArenaResult, setCustomArt,
  };
})();
