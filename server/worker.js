// Cloudflare Worker: 정적 파일(public) + 온라인 방(Durable Object)
import { DurableObject } from 'cloudflare:workers';
import { create, apply, actor, publicView, RuleError } from '../public/js/game/engine.js';
import { DECK_V } from '../public/js/game/data.js';
import { choose } from '../public/js/game/ai.js';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const code = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => ABC[b % ABC.length]).join('');

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (u.pathname === '/api/health') return Response.json({ game: 'jipsa-goyang', v: 1 }, { headers: CORS });
    if (u.pathname === '/api/room' && req.method === 'POST') {
      for (let i = 0; i < 5; i++) { const c = code(); if (await env.ROOMS.get(env.ROOMS.idFromName(c)).open(c)) return Response.json({ code: c }, { headers: CORS }); }
      return new Response('busy', { status: 503, headers: CORS });
    }
    const m = u.pathname.match(/^\/ws\/([A-Z0-9]{5})$/);
    if (m) { if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 }); return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req); }
    return env.ASSETS.fetch(req);
  },
};

const MIN = 60000, IDLE = 24 * 60 * MIN, AWAY = 45000, SLOW = 25000;
const clean = s => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 8) || '집사';

export class GameRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => { this.r = await ctx.storage.get('room') ?? null; if (this.r?.game && this.r.game.v !== DECK_V) { this.r.game = null; this.r.phase = 'lobby'; } });
  }
  async open(c) { if (this.r) return false; this.r = { code: c, phase: 'lobby', seats: [], game: null, seq: 0 }; await this.save(); await this.ctx.storage.setAlarm(Date.now() + IDLE); return true; }
  save() { return this.ctx.storage.put('room', this.r); }
  async fetch() {
    const [a, b] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(b);
    if (!this.r) { b.send(JSON.stringify({ t: 'error', fatal: true, m: '없는 방이에요. 방 코드를 확인해 주세요.' })); b.close(4004, 'no room'); }
    return new Response(null, { status: 101, webSocket: a });
  }
  // ---- 보내기
  att(ws) { return ws.deserializeAttachment() || {}; }
  live() { return this.ctx.getWebSockets().filter(w => w.readyState === 1 && this.att(w).token); }
  online(tok, not) { return this.live().some(w => w !== not && this.att(w).token === tok); }
  pub(not) { return this.r.seats.map(s => ({ name: s.name, cat: s.cat, kind: s.kind, level: s.level, on: s.kind === 'ai' || this.online(s.token, not) })); }
  tell(ws, m) { try { ws.send(JSON.stringify(m)); } catch {} }
  all(m) { for (const w of this.live()) this.tell(w, m); }
  host(not) { const i = this.r.seats.findIndex(s => s.kind === 'human' && this.online(s.token, not)); return i < 0 ? 0 : i; }
  lobby(not) { this.all({ t: 'lobby', code: this.r.code, seats: this.pub(not), host: this.host(not), phase: this.r.phase }); for (const w of this.live()) if (w !== not) { const i = this.seatOf(w); if (i >= 0) this.tell(w, { t: 'you', seat: i, token: this.att(w).token }); } }
  seatOf(ws) { const t = this.att(ws).token; return this.r.seats.findIndex(s => s.kind === 'human' && s.token === t); }
  freeCat() { const u = new Set(this.r.seats.map(s => s.cat)); return [0, 1, 2, 3, 4].find(c => !u.has(c)) ?? 0; }

  // ---- 받기
  async webSocketMessage(ws, raw) {
    if (!this.r || typeof raw !== 'string' || raw.length > 4000) return; let m; try { m = JSON.parse(raw); } catch { return; } const r = this.r, me = this.seatOf(ws);
    if (m.t === 'hello') {
      const back = m.token && r.seats.findIndex(s => s.token === m.token && s.kind === 'human');
      if (m.token && back >= 0) { ws.serializeAttachment({ token: m.token, ack: 0 }); this.tell(ws, { t: 'you', seat: back, token: m.token }); }
      else if (r.phase !== 'lobby') return this.tell(ws, { t: 'error', fatal: true, m: '이미 게임이 시작된 방이에요.' });
      else if (r.seats.length >= 5) return this.tell(ws, { t: 'error', fatal: true, m: '방이 가득 찼어요.' });
      else { const token = crypto.randomUUID(); ws.serializeAttachment({ token, ack: 0 }); r.seats.push({ kind: 'human', name: clean(m.name), cat: this.freeCat(), token }); await this.save(); this.tell(ws, { t: 'you', seat: r.seats.length - 1, token }); }
      if (r.phase === 'lobby') this.lobby(); else { this.tell(ws, { t: 'game', seats: this.pub(), seq: r.seq, events: [], view: publicView(r.game), resync: true }); this.all({ t: 'online', seats: this.pub() }); } return this.wake();
    }
    if (me < 0) return;
    if (r.phase === 'lobby') {
      const boss = me === this.host();
      if (m.t === 'cat' && [0, 1, 2, 3, 4].includes(m.cat) && !r.seats.some(s => s.cat === m.cat)) r.seats[me].cat = m.cat;
      else if (m.t === 'name') r.seats[me].name = clean(m.name);
      else if (m.t === 'addAi' && boss && r.seats.length < 5) { const lv = [1, 2, 3].includes(m.level) ? m.level : 2, cat = this.freeCat(); r.seats.push({ kind: 'ai', level: lv, cat, name: ['치치', '하루', '고고', '세모', '턱구'][cat] }); }
      else if (m.t === 'level' && boss && r.seats[m.i]?.kind === 'ai' && [1, 2, 3].includes(m.level)) r.seats[m.i].level = m.level;
      else if (m.t === 'remove' && boss && m.i !== me && r.seats[m.i]) { const [s] = r.seats.splice(m.i, 1); if (s.token) for (const w of this.live()) if (this.att(w).token === s.token) { this.tell(w, { t: 'error', fatal: true, m: '방에서 나가게 되었어요.' }); w.serializeAttachment({}); w.close(4001, 'removed'); } }
      else if (m.t === 'leave') { r.seats.splice(me, 1); ws.serializeAttachment({}); }
      else if (m.t === 'start' && boss) { if (r.seats.length < 2) return this.tell(ws, { t: 'error', m: '두 명부터 시작할 수 있어요.' }); return this.begin(); }
      else return; await this.save(); return this.lobby();
    }
    if (m.t === 'done') { const a = this.att(ws); ws.serializeAttachment({ ...a, ack: Math.max(a.ack || 0, m.seq | 0) }); return this.wake(); }
    if (m.t === 'act' && r.phase === 'play') { try { await this.step(me, m.a || {}); } catch (e) { if (!(e instanceof RuleError)) throw e; this.tell(ws, { t: 'error', m: e.message }); } return; }
    if (m.t === 'again' && r.phase === 'over' && me === this.host()) { r.phase = 'lobby'; r.game = null; r.seats = r.seats.filter(s => s.kind === 'ai' || this.online(s.token)); await this.save(); return this.lobby(); }
  }
  async begin() {
    const r = this.r, seats = r.seats.map(s => ({ name: s.name, cat: s.cat, kind: s.kind, level: s.level })), g = create({ seats, seed: crypto.getRandomValues(new Int32Array(1))[0] });
    r.phase = 'play'; r.game = g.state; r.seq = 1; for (const w of this.live()) w.serializeAttachment({ ...this.att(w), ack: 0 }); await this.save();
    this.all({ t: 'game', seats: this.pub(), seq: r.seq, events: g.events, view: publicView(r.game), fresh: true }); return this.wake();
  }
  async step(seat, a) {
    const r = this.r, ev = apply(r.game, seat, a); r.seq++; if (r.game.phase === 'over') r.phase = 'over'; await this.save();
    this.all({ t: 'game', seats: this.pub(), seq: r.seq, events: ev, view: publicView(r.game) }); return this.wake();
  }
  // AI 차례는 모두의 화면 연출이 끝난 뒤에 진행. 자리를 비운 사람은 45초 뒤 AI가 대신 둠
  async wake(fromAlarm = false) {
    const r = this.r, L = this.live(); if (!r) return; let at = Date.now() + IDLE;
    if (r.phase === 'play' && L.length) {
      const s = actor(r.game), S = r.seats[s], away = S.kind === 'human' && !this.online(S.token);
      if (S.kind === 'ai' || away) {
        const ready = L.every(w => (this.att(w).ack || 0) >= r.seq);
        if (this.wait?.seq !== r.seq) this.wait = { seq: r.seq, until: Date.now() + (away ? AWAY : SLOW) };
        if ((ready && S.kind === 'ai') || (fromAlarm && Date.now() >= this.wait.until - 50)) { this.wait = null; return this.step(s, choose(publicView(r.game), s, S.level || 2)); }
        at = this.wait.until;
      }
    }
    await this.ctx.storage.setAlarm(at);
  }
  async alarm() { if (this.r && !this.live().length) { this.r = null; await this.ctx.storage.deleteAll(); return; } await this.wake(true); }
  async webSocketClose(ws) { if (!this.r) return; const i = this.seatOf(ws); if (this.r.phase === 'lobby') { if (i >= 0 && !this.online(this.r.seats[i].token, ws)) { this.r.seats.splice(i, 1); await this.save(); } ws.serializeAttachment({}); this.lobby(ws); } else this.all({ t: 'online', seats: this.pub(ws) }); await this.wake(); }
  async webSocketError(ws) { return this.webSocketClose(ws); }
}
