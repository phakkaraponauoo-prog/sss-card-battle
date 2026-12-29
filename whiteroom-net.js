// WHITE ROOM — realtime networking.
// The site is static (no backend). Players link browser-to-browser over WebRTC when they can, and
// through a public message relay when a network blocks that. Everyone announces themselves on the
// relay, so players find each other either way. To move to a dedicated server later, keep the
// methods and callbacks of RoomNet and replace this file.
import { Relay } from './whiteroom-relay.js?v=2';

const TRANSPORT = 'https://cdn.jsdelivr.net/npm/@trystero-p2p/nostr@0.27.0/+esm';

// The library keeps one peer id per loaded copy. Rejoining under the same id makes other players
// wait for the old link to time out, so each join after the first loads a copy with a new id.
let joins = 0;
const loadTransport = () => import(joins++ ? `${TRANSPORT}?join=${joins}` : TRANSPORT);

const APP_ID = 'phakkaraponauoo-prog.github.io/sss-card-battle/white-room';
const MAX_PLAYERS = 16;    // direct links are a full mesh: every player links to every other player
const MAX_ROOMS = 5;       // when a room is full, try the next one
const SETTLE_MS = 5000;    // only a player who just arrived moves on from a full room
const SEND_MS = 80;        // direct links: at most ~12 position updates a second
const RELAY_SEND_MS = 200; // relay: at most 5 a second, and only when someone needs it
const IDLE_MS = 2000;      // position heartbeat while standing still
const HELLO_MS = 4000;     // presence heartbeat on the relay
const RELAY_STALE_MS = 15000;
const LINK_STALE_MS = 90000;
export const NAME_MAX = 16;
export const CHAT_MAX = 160;
export const EMOTES = ['wave', 'bow', 'clap', 'dance', 'cheer'];

// Remote text is untrusted: drop control and text-direction characters, collapse spaces, cap length
export function cleanText(value, max) {
  return Array.from(String(value ?? '')
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ')
    .replace(/\s+/g, ' ').trim()).slice(0, max).join('');
}

function limiter(count, windowMs) {
  let hits = [];
  return () => {
    const now = performance.now();
    hits = hits.filter(t => now - t < windowMs);
    if (hits.length >= count) return false;
    hits.push(now);
    return true;
  };
}

export class RoomNet {
  // on: { session, status, join, leave, profile, move, chat, emote, greet, show, duel }
  constructor(on, { maxPlayers = MAX_PLAYERS, roomPrefix = 'white-room-v2', direct = true, relay = true, room = 1 } = {}) {
    Object.assign(this, { on, maxPlayers, roomPrefix, useDirect: direct, useRelay: relay });
    this.roomNo = Math.min(MAX_ROOMS, Math.max(1, room));
    this.players = new Map(); // player id -> { name, peerId, linkSeen, relaySeen, gates }
    this.links = new Map();   // WebRTC peer id -> player id
    this.pose = null;
    this.show = null;         // [version, turn, size] of this player's card showcase; version 0 = hidden
    this.session = 0;
    this.closed = false;
    this.chatGate = limiter(5, 5000);
    this.emoteGate = limiter(4, 3000);
    this.onOffline = () => { this.dropAll(); this.on.status('offline'); };
    this.onOnline = () => this.reconnect();
  }

  connect(name) {
    this.name = name;
    addEventListener('offline', this.onOffline);
    addEventListener('online', this.onOnline);
    this.timer = setInterval(() => this.tick(), SEND_MS);
    this.join();
  }

  join() {
    const session = ++this.session;
    const live = () => session === this.session && !this.closed;
    const roomId = `${this.roomPrefix}-${this.roomNo}`;
    this.id = Array.from(crypto.getRandomValues(new Uint8Array(10)), b => b.toString(16).padStart(2, '0')).join('');
    this.joinedAt = performance.now();
    this.sent = { link: ['', 0], relay: ['', 0] };
    this.helloAt = -1e9;
    this.directReady = this.relayReady = false;
    this.failed = !this.useDirect;
    this.show = null;
    this.on.session?.(this.id);
    this.on.status('connecting');
    if (this.useRelay) {
      this.relay = new Relay({
        appId: APP_ID, room: roomId, id: this.id,
        onMessage: (from, msg) => { if (live()) this.fromRelay(from, msg); },
        onChange: ready => {
          if (!live()) return;
          this.relayReady = ready;
          if (ready) this.hello(true);
          this.report();
        },
      });
    }
    if (this.useDirect) this.joinDirect(roomId, live);
    setTimeout(() => { if (live()) { this.waited = true; this.report(); } }, 12000);
  }

  report() {
    if (this.directReady || this.relayReady) this.on.status('online');
    else if (this.failed || this.waited) this.on.status('unreachable');
  }

  // ---------- Direct links (WebRTC) ----------
  async joinDirect(roomId, live) {
    let room;
    try {
      const { joinRoom } = await loadTransport();
      if (!live()) return;
      room = joinRoom({ appId: APP_ID, identity: 'none' }, roomId);
    } catch (err) {
      console.warn('[white-room]', err);
      if (live()) { this.failed = true; this.report(); }
      return;
    }
    this.room = room;
    const act = {};
    for (const key of ['profile', 'move', 'chat', 'emote', 'greet', 'show', 'duel']) {
      act[key] = room.makeAction(key);
      act[key].onMessage((data, { peerId }) => {
        if (!live()) return;
        if (key === 'profile') { this.linkUp(peerId, data); return; }
        const id = this.links.get(peerId);
        if (!id) return;
        this.players.get(id).linkSeen = performance.now();
        this.deliver(id, key, data, false);
      });
    }
    this.act = act;
    room.onPeerJoin(({ peerId }) => {
      if (!live()) return;
      act.profile.send({ n: this.name, u: this.id }, { target: peerId }).catch(() => {});
      if (this.pose) act.move.send(this.pose, { target: peerId }).catch(() => {});
    });
    room.onPeerLeave(({ peerId }) => { if (live()) this.linkDown(peerId); });
    room.onError(err => {
      if (!live()) return;
      if (err.code === 'relay-failed') { this.directReady = false; this.failed = true; this.report(); }
      else console.warn('[white-room]', err.code, err.message);
    });
    room.ready.then(() => { if (live()) { this.directReady = true; this.report(); } }).catch(() => {});
  }

  linkUp(peerId, data) {
    const id = String(data?.u ?? '');
    if (!/^[0-9a-f]{20}$/.test(id) || id === this.id) return;
    const player = this.ensurePlayer(id);
    if (!player) return;
    this.links.set(peerId, id);
    player.peerId = peerId;
    player.linkSeen = performance.now();
    this.setName(id, data.n);
    if (this.pose) this.act.move.send(this.pose, { target: peerId }).catch(() => {});
    if (this.show) this.act.show.send(this.show, { target: peerId }).catch(() => {});
  }

  linkDown(peerId) {
    const id = this.links.get(peerId);
    this.links.delete(peerId);
    const player = this.players.get(id);
    if (!player || player.peerId !== peerId) return;
    player.peerId = null;
    // Still heard through the relay: stay in the room and carry on there
    if (performance.now() - player.relaySeen > RELAY_STALE_MS) this.dropPlayer(id);
  }

  // ---------- Relay ----------
  hello(ask) {
    this.helloAt = performance.now();
    this.relay?.send({ k: 'hello', d: { n: this.name, ask: ask ? 1 : 0, w: this.show } }).catch(() => {});
    if (this.pose) this.relay?.send({ k: 'move', d: this.pose }).catch(() => {});
  }

  fromRelay(from, msg) {
    if (!/^[0-9a-f]{20}$/.test(from)) return;
    if (msg.k === 'bye') { this.dropPlayer(from); return; }
    if (msg.k === 'hello') {
      const player = this.ensurePlayer(from);
      if (!player) return;
      player.relaySeen = performance.now();
      this.setName(from, msg.d?.n);
      if (msg.d?.w && !player.peerId) this.deliver(from, 'show', msg.d.w, true);
      if (msg.d?.ask && performance.now() - this.helloAt > 500) this.hello(false);
      return;
    }
    const player = this.players.get(from);
    if (!player) return; // a late message from someone who left
    player.relaySeen = performance.now();
    if (player.peerId || (msg.to && msg.to !== this.id)) return; // the direct link already delivers it
    this.deliver(from, msg.k, msg.d, true);
  }

  // ---------- Shared ----------
  deliver(id, key, d, viaRelay) {
    const player = this.players.get(id);
    if (key === 'move') {
      if (Array.isArray(d) && d.length === 5 && d.every(Number.isFinite)) this.on.move(id, d.map(v => v / 100), viaRelay);
    } else if (key === 'chat') {
      const text = cleanText(d, CHAT_MAX);
      if (text && player.chatGate()) this.on.chat(id, text);
    } else if (key === 'emote') {
      if (EMOTES.includes(d) && player.emoteGate()) this.on.emote(id, d);
    } else if (key === 'show') {
      if (Array.isArray(d) && d.length === 3 && d.every(Number.isFinite)) this.on.show?.(id, d);
    } else if (key === 'duel') {
      this.on.duel?.(); // only a hint to ask the server; it carries no result
    } else if (key === 'greet') {
      if (player.emoteGate()) this.on.greet(id);
    }
  }

  ensurePlayer(id) {
    let player = this.players.get(id);
    if (player) return player;
    if (this.players.size >= this.maxPlayers - 1) {
      if (performance.now() - this.joinedAt < SETTLE_MS) {
        if (this.roomNo < MAX_ROOMS) { this.roomNo++; this.reconnect(); }
        else this.on.status('full');
      }
      return null;
    }
    player = { name: '', peerId: null, linkSeen: 0, relaySeen: -1e9, chatGate: limiter(5, 5000), emoteGate: limiter(6, 3000) };
    this.players.set(id, player);
    this.on.join(id);
    return player;
  }

  setName(id, value) {
    const player = this.players.get(id), name = cleanText(value, NAME_MAX) || 'Player';
    if (player.name === name) return;
    player.name = name;
    this.on.profile(id, name);
  }

  dropPlayer(id) {
    const player = this.players.get(id);
    if (!player) return;
    if (player.peerId) this.links.delete(player.peerId);
    this.players.delete(id);
    this.on.leave(id);
  }
  dropAll() { for (const id of [...this.players.keys()]) this.dropPlayer(id); this.links.clear(); }

  async leaveRoom() {
    const { room, relay } = this;
    this.room = this.relay = this.act = null;
    await Promise.allSettled([relay?.close(), room?.leave()]);
  }

  async reconnect() {
    if (this.closed) return;
    const session = ++this.session;
    this.dropAll();
    await this.leaveRoom();
    if (session === this.session && !this.closed) this.join();
  }

  needsRelay() { for (const p of this.players.values()) if (!p.peerId) return true; return false; }

  send(key, data, to) {
    const peerId = to && this.players.get(to)?.peerId;
    if (this.links.size && (!to || peerId)) this.act?.[key].send(data, peerId ? { target: peerId } : undefined).catch(() => {});
    if (to ? !peerId : this.needsRelay()) this.relay?.send({ k: key, d: data, ...(to ? { to } : {}) }).catch(() => {});
  }

  // Integers (cm and 1/100 rad) keep each update to a few bytes
  setPose(x, y, z, yaw, pitch) {
    this.pose = [x, y, z, yaw, pitch].map(v => Math.round(v * 100));
  }

  tick() {
    const now = performance.now();
    for (const [id, p] of this.players) {
      const linked = p.peerId && now - p.linkSeen < LINK_STALE_MS;
      if (!linked && now - p.relaySeen > RELAY_STALE_MS) this.dropPlayer(id);
    }
    if (this.relayReady && now - this.helloAt > HELLO_MS) this.hello(false);
    if (!this.pose) return;
    const key = this.pose.join();
    const due = ([last, at], every) => now - at >= (key === last ? IDLE_MS : every);
    if (this.links.size && due(this.sent.link, 0)) {
      this.sent.link = [key, now];
      this.act?.move.send(this.pose).catch(() => {});
    }
    if (this.relayReady && this.needsRelay() && due(this.sent.relay, RELAY_SEND_MS)) {
      this.sent.relay = [key, now];
      this.relay?.send({ k: 'move', d: this.pose }).catch(() => {});
    }
  }

  chat(text) {
    if (!this.chatGate()) return false;
    this.send('chat', text);
    return true;
  }
  emote(name) {
    if (!this.emoteGate()) return false;
    this.send('emote', name);
    return true;
  }
  setShow(show) {
    this.show = show;
    this.send('show', show);
  }
  pokeDuel() { this.send('duel', 1); }
  greet(id) {
    if (!this.emoteGate()) return false;
    this.send('greet', 1, id);
    return true;
  }

  async close() {
    this.closed = true;
    this.session++;
    clearInterval(this.timer);
    removeEventListener('offline', this.onOffline);
    removeEventListener('online', this.onOnline);
    this.players.clear();
    this.links.clear();
    await this.leaveRoom();
  }
}