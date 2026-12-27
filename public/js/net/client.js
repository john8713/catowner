// 온라인 방 연결. 서버가 규칙을 판정하고, 여기서는 메시지만 주고받음
import { FALLBACK_SERVER } from './config.js';
let base = null;
export async function findServer() {
  if (base != null) return base;
  for (const b of [location.origin, FALLBACK_SERVER]) { if (!b || !b.startsWith('http')) continue; try { const c = new AbortController(), t = setTimeout(() => c.abort(), 5000), r = await fetch(b + '/api/health', { signal: c.signal, cache: 'no-store' }); clearTimeout(t); if (r.ok && (await r.json()).game === 'jipsa-goyang') return base = b; } catch {} }
  throw new Error('온라인 서버에 연결할 수 없어요. 잠시 뒤 다시 해 주세요.');
}
export async function createRoom() { const b = await findServer(), r = await fetch(b + '/api/room', { method: 'POST' }); if (!r.ok) throw new Error('방을 만들지 못했어요.'); return (await r.json()).code; }
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

export class RemoteSession {
  constructor(code, name) { this.kind = 'remote'; this.code = code; this.name = name; this.log = []; this.h = {}; this.mine = []; this.tries = 0; }
  on(k, f) { this.h[k] = f; return this; }
  emit(k, v) { this.h[k]?.(v); }
  async connect() {
    const b = await findServer(); if (this.closed) return; const ws = this.ws = new WebSocket(b.replace(/^http/, 'ws') + '/ws/' + this.code);
    ws.onopen = () => { this.tries = 0; this.emit('net', true); this.send({ t: 'hello', name: this.name, token: store.get('jipsa.room.' + this.code) }); clearInterval(this.pt); this.pt = setInterval(() => ws.readyState === 1 && ws.send('ping'), 25000); };
    ws.onmessage = m => { if (m.data === 'pong') return; const d = JSON.parse(m.data);
      if (d.t === 'you') { store.set('jipsa.room.' + this.code, d.token); this.you = d.seat; this.mine = [d.seat]; }
      else if (d.t === 'lobby') { this.seats = d.seats; this.host = d.host; this.emit('lobby', d); }
      else if (d.t === 'game') { this.seats = d.seats; this.seq = d.seq; if (this.cb) this.cb({ events: d.events, view: d.view, fresh: d.fresh, resync: d.resync }); else { this.pending = [...(d.fresh || d.resync ? [] : this.pending || []), d]; this.emit('started', d); } }
      else if (d.t === 'online') { this.seats = d.seats; this.emit('online', d); } else if (d.t === 'error') { this.emit('error', d.m); if (d.fatal) this.close(); } };
    ws.onclose = () => { clearInterval(this.pt); if (this.closed || this.ws !== ws) return; this.emit('net', false); this.tm = setTimeout(() => this.connect().catch(() => ws.onclose()), Math.min(8000, 600 * 2 ** this.tries++)); };
  }
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  start(cb) { this.cb = cb; for (const d of this.pending || []) cb({ events: d.events, view: d.view, fresh: d.fresh, resync: d.resync }); this.pending = null; }
  act(seat, a) { this.send({ t: 'act', a }); }
  done() { this.send({ t: 'done', seq: this.seq }); }
  close() { this.closed = true; clearInterval(this.pt); clearTimeout(this.tm); this.ws?.close(); }
}
