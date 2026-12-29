// WHITE ROOM — fallback transport for players whose networks block direct connections.
// A small MQTT 3.1.1 client (publish/subscribe, QoS 0) over WebSocket to public brokers.
// These brokers are free shared services with no uptime promise, so two are used at once.
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const KEEPALIVE_S = 30;

const utf8 = new TextEncoder();
const text = new TextDecoder();

function packet(type, ...parts) {
  const size = parts.reduce((n, p) => n + p.length, 0);
  const head = [type];
  let left = size;
  do { const digit = left % 128; left = Math.floor(left / 128); head.push(left ? digit | 128 : digit); } while (left);
  const out = new Uint8Array(head.length + size);
  out.set(head);
  let at = head.length;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
const str = s => { const b = utf8.encode(s); return new Uint8Array([b.length >> 8, b.length & 255, ...b]); };

class Broker {
  constructor(url, topic, onPayload, onChange) {
    Object.assign(this, { url, topic, onPayload, onChange, ready: false, closed: false, retry: 1500 });
    this.open();
  }

  open() {
    if (this.closed) return;
    let ws;
    try { ws = new WebSocket(this.url, 'mqtt'); } catch { return; }
    this.ws = ws;
    ws.binaryType = 'arraybuffer';
    let buffer = new Uint8Array(0);
    const giveUp = setTimeout(() => { if (!this.ready) ws.close(); }, 10000);
    ws.onopen = () => {
      const id = `wr${Array.from(crypto.getRandomValues(new Uint8Array(9)), b => b.toString(36)).join('').slice(0, 16)}`;
      ws.send(packet(0x10, str('MQTT'), new Uint8Array([4, 2, 0, KEEPALIVE_S]), str(id)));
    };
    ws.onmessage = ({ data }) => {
      const joined = new Uint8Array(buffer.length + data.byteLength);
      joined.set(buffer); joined.set(new Uint8Array(data), buffer.length);
      buffer = joined;
      // One frame can hold several packets, or part of one
      for (;;) {
        let size = 0, shift = 0, at = 1, done = false;
        while (at < buffer.length && at < 5) { const b = buffer[at++]; size |= (b & 127) << shift; shift += 7; if (!(b & 128)) { done = true; break; } }
        if (!done || buffer.length < at + size) return;
        this.handle(buffer[0], buffer.slice(at, at + size));
        buffer = buffer.slice(at + size);
      }
    };
    ws.onclose = () => {
      clearTimeout(giveUp);
      clearInterval(this.ping);
      this.setReady(false);
      if (this.closed) return;
      this.timer = setTimeout(() => this.open(), this.retry);
      this.retry = Math.min(20000, this.retry * 2);
    };
  }

  handle(type, body) {
    const kind = type >> 4;
    if (kind === 2) {
      if (body[1] !== 0) { this.ws.close(); return; }
      this.ws.send(packet(0x82, new Uint8Array([0, 1]), str(`${this.topic}/+`), new Uint8Array([0])));
      this.ping = setInterval(() => { if (this.ws.readyState === 1) this.ws.send(new Uint8Array([0xC0, 0])); }, KEEPALIVE_S * 800);
    } else if (kind === 9) {
      if (body[2] === 0x80) { this.ws.close(); return; }
      this.retry = 1500;
      this.setReady(true);
    } else if (kind === 3) {
      const len = (body[0] << 8) | body[1];
      this.onPayload(text.decode(body.subarray(2, 2 + len)).split('/').pop(), body.slice(2 + len));
    }
  }

  setReady(ready) { if (this.ready !== ready) { this.ready = ready; if (!this.closed) this.onChange(); } }

  publish(id, payload) {
    // Skip rather than queue when the socket is congested: old positions are worthless
    if (this.ready && this.ws.readyState === 1 && this.ws.bufferedAmount < 65536) this.ws.send(packet(0x30, str(`${this.topic}/${id}`), payload));
  }

  close() {
    this.closed = true;
    clearTimeout(this.timer);
    clearInterval(this.ping);
    this.ws?.close();
  }
}

// Broadcast channel shared by everyone in one room. onMessage(senderId, object), at most once per message.
export class Relay {
  constructor({ appId, room, id, onMessage, onChange }) {
    Object.assign(this, { id, onMessage });
    // Stops casual reading on the shared broker. It is not secret from someone who reads this public source.
    this.key = crypto.subtle.digest('SHA-256', utf8.encode(`${appId}|${room}`))
      .then(raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']));
    this.seq = Date.now(); // keeps rising across reconnects
    this.seen = new Map();
    this.brokers = BROKERS.map(url => new Broker(url, `sss-card-battle/${room}`, (from, data) => this.receive(from, data), () => onChange(this.ready)));
  }

  get ready() { return this.brokers.some(b => b.ready); }

  async send(message) {
    if (!this.ready) return;
    const plain = utf8.encode(JSON.stringify({ ...message, s: ++this.seq }));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf8.encode(this.id) }, await this.key, plain));
    const payload = new Uint8Array(12 + sealed.length);
    payload.set(iv); payload.set(sealed, 12);
    for (const b of this.brokers) b.publish(this.id, payload);
  }

  async receive(from, data) {
    if (from === this.id || from.length > 40 || data.length < 29 || data.length > 2048) return;
    let msg;
    try {
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12), additionalData: utf8.encode(from) }, await this.key, data.slice(12));
      msg = JSON.parse(text.decode(plain));
    } catch { return; }
    if (!Number.isFinite(msg?.s) || !this.firstTime(from, msg.s)) return;
    this.onMessage(from, msg);
  }

  // Both brokers deliver a copy, and the two can arrive out of order
  firstTime(from, seq) {
    let recent = this.seen.get(from);
    if (!recent) {
      if (this.seen.size > 500) this.seen.delete(this.seen.keys().next().value);
      this.seen.set(from, recent = { top: 0, list: new Set() });
    }
    if (recent.list.has(seq) || seq < recent.top - 60) return false;
    recent.list.add(seq);
    recent.top = Math.max(recent.top, seq);
    if (recent.list.size > 120) for (const s of recent.list) if (s < recent.top - 60) recent.list.delete(s);
    return true;
  }

  async close() {
    await this.send({ k: 'bye' }).catch(() => {});
    for (const b of this.brokers) b.close();
  }
}
