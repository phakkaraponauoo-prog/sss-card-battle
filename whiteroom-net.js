// WHITE ROOM — realtime transport.
// The site is static (no backend), so players connect browser-to-browser over WebRTC.
// Everything network-specific lives here: to move to a WebSocket server later, keep the
// same methods and callbacks and replace this file only.
const TRANSPORT = 'https://cdn.jsdelivr.net/npm/@trystero-p2p/nostr@0.27.0/+esm';

// The library keeps one peer id per loaded copy. Rejoining under the same id makes other players
// wait for the old link to time out, so each join after the first loads a copy with a new id.
let joins = 0;
const loadTransport = () => import(joins++ ? `${TRANSPORT}?join=${joins}` : TRANSPORT);

const APP_ID = 'phakkaraponauoo-prog.github.io/sss-card-battle/white-room';
const MAX_PLAYERS = 16;   // full mesh: every player links to every other player
const MAX_ROOMS = 5;      // when a room is full, try the next one
const SEND_MS = 80;       // at most ~12 position updates a second
const IDLE_MS = 2000;     // heartbeat while standing still
const STALE_MS = 90000;   // drop a player who went silent without a goodbye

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
  // on: { status, join, leave, profile, move, chat, emote, greet }
  constructor(on, { maxPlayers = MAX_PLAYERS, roomPrefix = 'white-room' } = {}) {
    this.on = on;
    this.maxPlayers = maxPlayers;
    this.roomPrefix = roomPrefix;
    this.roomNo = 1;
    this.peers = new Map();
    this.pose = null;
    this.lastSent = '';
    this.lastSentAt = 0;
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

  async join() {
    const session = ++this.session;
    const live = () => session === this.session && !this.closed;
    this.on.status('connecting');
    let joinRoom;
    try { ({ joinRoom } = await loadTransport()); }
    catch { if (live()) this.on.status('unreachable'); return; }
    if (!live()) return;
    const room = joinRoom(
      { appId: APP_ID, identity: 'none', maxUsers: this.maxPlayers },
      `${this.roomPrefix}-${this.roomNo}`
    );
    this.room = room;
    const act = {};
    for (const key of ['profile', 'move', 'chat', 'emote', 'greet']) act[key] = room.makeAction(key);
    this.act = act;

    const listen = (key, handle) => act[key].onMessage((data, { peerId }) => {
      if (!live()) return;
      const peer = this.ensurePeer(peerId);
      peer.seen = performance.now();
      handle(data, peerId, peer);
    });
    listen('profile', (d, id) => this.on.profile(id, cleanText(d?.n, NAME_MAX) || 'Player'));
    listen('move', (d, id) => {
      if (Array.isArray(d) && d.length === 5 && d.every(Number.isFinite)) this.on.move(id, d.map(v => v / 100));
    });
    listen('chat', (d, id, peer) => {
      const text = cleanText(d, CHAT_MAX);
      if (text && peer.chatGate()) this.on.chat(id, text);
    });
    listen('emote', (d, id, peer) => {
      if (EMOTES.includes(d) && peer.emoteGate()) this.on.emote(id, d);
    });
    listen('greet', (d, id, peer) => { if (peer.emoteGate()) this.on.greet(id); });

    room.onPeerJoin(({ peerId }) => {
      if (!live()) return;
      this.ensurePeer(peerId);
      this.on.status('online');
      this.send('profile', { n: this.name }, peerId);
      if (this.pose) this.send('move', this.pose, peerId);
    });
    room.onPeerLeave(({ peerId }) => { if (live()) this.dropPeer(peerId); });
    room.onError(err => {
      if (!live()) return;
      if (err.code === 'room-full' && this.peers.size === 0) {
        if (this.roomNo < MAX_ROOMS) { this.roomNo++; this.reconnect(); }
        else this.on.status('full');
      } else if (err.code === 'relay-failed') this.on.status('unreachable');
      else console.warn('[white-room]', err.code, err.message);
    });
    room.ready.then(() => { if (live()) this.on.status('online'); })
      .catch(() => { if (live()) this.on.status('unreachable'); });
  }

  async reconnect() {
    if (this.closed) return;
    const old = this.room;
    const session = ++this.session;
    this.dropAll();
    try { await old?.leave(); } catch {}
    if (session === this.session && !this.closed) this.join();
  }

  ensurePeer(id) {
    let peer = this.peers.get(id);
    if (!peer) {
      peer = { seen: performance.now(), chatGate: limiter(5, 5000), emoteGate: limiter(6, 3000) };
      this.peers.set(id, peer);
      this.on.join(id);
    }
    return peer;
  }

  dropPeer(id) { if (this.peers.delete(id)) this.on.leave(id); }
  dropAll() { for (const id of [...this.peers.keys()]) this.dropPeer(id); }

  send(key, data, target) {
    if (!this.act || !this.peers.size) return;
    this.act[key].send(data, target ? { target } : undefined).catch(() => {});
  }

  // Integers (cm and 1/100 rad) keep each update to a few bytes
  setPose(x, y, z, yaw, pitch) {
    this.pose = [x, y, z, yaw, pitch].map(v => Math.round(v * 100));
  }

  tick() {
    const now = performance.now();
    for (const [id, peer] of this.peers) if (now - peer.seen > STALE_MS) this.dropPeer(id);
    if (!this.pose) return;
    const key = this.pose.join();
    if (key === this.lastSent && now - this.lastSentAt < IDLE_MS) return;
    this.lastSent = key;
    this.lastSentAt = now;
    this.send('move', this.pose);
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
    this.peers.clear();
    try { await this.room?.leave(); } catch {}
  }
}
