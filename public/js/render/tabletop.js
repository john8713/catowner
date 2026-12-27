// 규칙 엔진의 사건(events)을 받아 카드가 실제로 움직이는 장면으로 옮김
import { CARD } from '../game/data.js';
import { makeLayout, place, toWorld, CW, CH } from './layout.js';
import { Cards, COL } from './cards.js';
import { moveCard, wait, ease, tween, speed } from './anim.js';
import { SETUP, ITEM_IDS, CAT_IDS } from '../game/data.js';

const byType = (a, b) => CARD[a].type - CARD[b].type || a - b;
export class Tabletop {
  constructor(stage, cards, table, props, rig, snd) { Object.assign(this, { stage, cards, table, props, rig, snd }); this.z = null; }
  setup(seats, viewer, portrait, start) { this.seats = seats; this.L = makeLayout({ n: seats.length, open: SETUP[seats.length].open, viewer, portrait }); this.table.build(this.L, seats); this.props.setLayout(this.L, this.table, seats, start); this.start = start; this.stage.invalidate(6); }
  card(id) { return this.cards.byId.get(id); }
  // 상태를 그대로 놓기 (불러오기, 재접속, 화면 회전)
  sync(v, animate = false) {
    this.z = { market: [...v.market], cats: [...v.cats], discard: [...v.discard], hands: v.players.map(p => [...p.items].sort(byType)), pcats: v.players.map(p => [...p.cats]), scores: v.players.map(p => p.scores.map(s => [...s])), itemN: v.itemN ?? v.itemDeck.length, catN: v.catN ?? v.catDeck.length, s13: [...v.s13], s57: [...v.s57], pts: v.players.map(p => p.points) };
    for (const c of this.cards.list) if (c.id) { if (!animate) { c.vis = false; c.tw = null; } c.dirty = true; }
    const seen = new Set(); this.each((id, t) => { const c = this.card(id); seen.add(id); if (animate && c.vis) moveCard(c, t, { dur: .7, arc: 2 }); else this.cards.set(c, t); }); for (const c of this.cards.list) if (c.id && !seen.has(c.id)) { c.vis = false; c.dirty = true; } this.pools(); this.stage.invalidate(4);
  }
  empty(n) { const o = SETUP[n].open; this.z = { market: [], cats: new Array(o).fill(null), discard: [], hands: Array.from({ length: n }, () => []), pcats: Array.from({ length: n }, () => []), scores: Array.from({ length: n }, () => []), itemN: ITEM_IDS.length, catN: CAT_IDS.length, s13: CARD.filter(c => c?.sides?.[0] === 1).map(c => c.id), s57: CARD.filter(c => c?.sides?.[0] === 5).map(c => c.id), pts: new Array(n).fill(0) }; for (const c of this.cards.list) if (c.id) { c.vis = false; c.tw = null; c.dirty = true; } this.each((id, t) => this.cards.set(this.card(id), t)); this.pools(); }
  each(f) {
    const { L, z } = this; z.market.forEach((id, i) => f(id, place.market(L, i), 'market', i)); z.cats.forEach((id, i) => id && f(id, place.cats(L, i), 'cats', i)); z.discard.forEach((id, i) => f(id, place.discard(L, i, id), 'discard', i));
    z.s13.forEach((id, i) => f(id, place.s13(L, i), 's13', i)); z.s57.forEach((id, i) => f(id, place.s57(L, i), 's57', i));
    for (let s = 0; s < L.n; s++) this.eachSeat(s, f);
  }
  eachSeat(s, f) { const { L, z } = this, T = z.hands[s].map(id => CARD[id].type); z.hands[s].forEach((id, i) => f(id, place.hand(L, s, i, T), 'hand', i, s)); z.pcats[s].forEach((id, i) => f(id, place.cat(L, s, i), 'pcat', i, s)); z.scores[s].forEach(([id, v], i) => { const p = place.score(L, s, i, z.scores[s].length); p.up = v === CARD[id].sides[0]; f(id, p, 'score', i, s); }); }
  pools() { const { L, z } = this; this.cards.poolItem.forEach((c, i) => this.cards.set(c, place.itemDeck(L, i), i < z.itemN)); this.cards.poolCat.forEach((c, i) => this.cards.set(c, place.catDeck(L, i), i < z.catN)); }
  zoneOf(id) { let r = null; this.each((i, t, zone, k, seat) => { if (i === id) r = { zone, i: k, seat }; }); return r; }
  settle(seat, dur = .32, skip) { this.eachSeat(seat, (id, t) => { const c = this.card(id); if (id === skip) return; if (c.tw) c.re = t; else if ((Math.abs(c.pos.x - t.x) + Math.abs(c.pos.z - t.z) + Math.abs(c.pos.y - t.y) > .004)) moveCard(c, t, { dur, arc: .25 }); }); }
  slideMarket(dur = .34) { this.z.market.forEach((id, i) => { const c = this.card(id), t = place.market(this.L, i); if (c.tw) c.re = t; else if (Math.abs(c.pos.x - t.x) + Math.abs(c.pos.z - t.z) > .01) moveCard(c, t, { dur, arc: .5 }); }); }
  tHand(s, id) { let r; this.eachSeat(s, (i, t) => { if (i === id) r = t; }); return r; }
  // 더미 맨 위에서 실제 카드 한 장을 꺼냄
  top(kind, id) { const { z, L } = this, k = kind === 'item' ? 'itemN' : 'catN'; z[k] = Math.max(0, z[k] - 1); const pool = kind === 'item' ? this.cards.poolItem : this.cards.poolCat, c = this.card(id); pool[z[k]].vis = false; pool[z[k]].dirty = true; this.cards.set(c, place[kind + 'Deck'](L, z[k])); return c; }
  async drawTo(seat, id, o = {}) { const c = this.top('item', id); this.z.hands[seat].push(id); this.z.hands[seat].sort(byType); this.settle(seat, .4, id); this.snd.play('draw'); await moveCard(c, this.tHand(seat, id), { dur: .62, arc: 7, ...o, onLand: () => this.snd.play('place') }); }
  async shuffleDeck(kind) {                                 // 반으로 갈라 한 장씩 겹치는 리플 셔플
    const pool = (kind === 'item' ? this.cards.poolItem : this.cards.poolCat).slice(0, this.z[kind + 'N']), n = pool.length; if (n < 2) return; const rest = pool.map(c => ({ ...c.rest })), h = n >> 1;
    for (let r = 0; r < 2; r++) {
      this.snd.play(kind === 'item' ? 'riffle' : 'fan'); await Promise.all(pool.map((c, i) => { const L = i < h, k = L ? i : i - h, b = rest[0]; return moveCard(c, { ...rest[i], x: b.x + (L ? -3.7 : 3.7), y: b.y + 1.2 + k * .05, yaw: L ? .10 : -.10 }, { dur: .24, arc: .6 }); }));
      await Promise.all(pool.map((c, i) => { const L = i < h, k = L ? i * 2 : (i - h) * 2 + 1; return moveCard(c, rest[Math.min(n - 1, k)], { dur: .20, delay: k * .30 / n, arc: 1.1 }); }));
    }
    pool.forEach((c, i) => this.cards.set(c, rest[i])); this.snd.play('place');
  }
  async toDiscard(ids, gap = .07) { await Promise.all(ids.map((id, i) => { this.z.discard.push(id); const t = place.discard(this.L, this.z.discard.length - 1, id); return moveCard(this.card(id), t, { dur: .5, delay: i * gap, arc: 4.5, onStart: () => this.snd.play('slide'), onLand: () => this.snd.play('place') }); })); }

  async play(events, ui) { for (const e of events) { await this.one(e, ui); ui?.after?.(e); } }
  async one(e, ui) {
    const { z, L, rig, props, snd } = this, at = s => toWorld(L.areas[s], 0, 0);
    switch (e.e) {
      case 'rolls': await ui.rolls(e); break;
      case 'shuffle': rig.look(-L.board.w * .3, L.board.z, .5, .66); await wait(.25); await Promise.all([this.shuffleDeck('cat'), wait(.12).then(() => this.shuffleDeck('item'))]); break;
      case 'open': {
        rig.look(0, L.board.z, .5, .74); const P = []; e.cats.forEach((id, i) => { z.cats[i] = id; }); z.market = [...e.market];
        for (let i = 0; i < e.cats.length; i++) { P.push(moveCard(this.top('cat', e.cats[i]), place.cats(L, i), { dur: .55, arc: 5, onLand: () => snd.play('place') })); snd.play('draw'); await wait(.13); }
        for (let i = 0; i < e.market.length; i++) { P.push(moveCard(this.top('item', e.market[i]), place.market(L, i), { dur: .55, arc: 5, onLand: () => snd.play('place') })); snd.play('draw'); await wait(.13); } await Promise.all(P); break;
      }
      case 'deal': { rig.rest(); const P = []; for (const [s, id] of e.deals) { P.push(this.drawTo(s, id, { dur: .5, arc: 6 })); ui.count?.(); await wait(.11); } await Promise.all(P); break; }
      case 'turn': props.turn(e.seat); rig.rest(); await ui.turn(e); break;
      case 'buy': { z.market.splice(e.slot, 1); z.hands[e.seat].push(e.card); z.hands[e.seat].sort(byType); const c = this.card(e.card); this.settle(e.seat, .4, e.card); if (!c.held) snd.play('slide'); c.held = false; await moveCard(c, this.tHand(e.seat, e.card), { dur: .5, arc: 5, onLand: () => snd.play('place') }); this.slideMarket(); break; }
      case 'sweep': z.market.splice(z.market.indexOf(e.card), 1); await this.toDiscard([e.card]); this.slideMarket(); await wait(.12); break;
      case 'refill': { const c = this.top('item', e.card); z.market.push(e.card); snd.play('draw'); await moveCard(c, place.market(L, z.market.length - 1), { dur: .55, arc: 5, onLand: () => snd.play('place') }); break; }
      case 'discard': { for (const id of e.cards) { z.hands[e.seat].splice(z.hands[e.seat].indexOf(id), 1); this.card(id).held = false; } if (e.why === 'adopt') await this.toDiscard(e.cards, .10); else await this.toDiscard(e.cards); this.settle(e.seat); break; }
      case 'draw': await this.drawTo(e.seat, e.card); await wait(.05); break;
      case 'reshuffle': {
        ui.note?.('버린 물품을 섞어 새 더미를 만들어요'); const ids = z.discard.splice(0); await Promise.all(ids.map((id, i) => moveCard(this.card(id), { ...place.itemDeck(L, z.itemN + i) }, { dur: .5, delay: i * .018, arc: 3 }))); for (const id of ids) { const c = this.card(id); c.vis = false; c.dirty = true; } z.itemN += ids.length; this.pools(); await this.shuffleDeck('item'); break;
      }
      case 'adopt': {
        z.cats[e.slot] = null; z.pcats[e.seat].push(e.card); const c = this.card(e.card), a = at(e.seat), s = c.pos; rig.look((s.x + a.x) / 2, (s.z + a.z) / 2, .55, .72); const t = place.cat(L, e.seat, z.pcats[e.seat].length - 1), held = c.held; c.held = false;
        if (!held) await moveCard(c, { x: s.x, y: 7, z: s.z + 2, yaw: 0, up: true }, { dur: .34, arc: 0, e: ease.out }); snd.play('meow'); await moveCard(c, t, { dur: .72, arc: 5, onLand: () => snd.play('thud') }); props.cheer(e.seat, 2); await ui.adopt(e); break;
      }
      case 'score': {
        for (const [id, v] of e.cards) { const pile = v < 5 ? z.s13 : z.s57; pile.splice(pile.indexOf(id), 1); z.scores[e.seat].push([id, v]); let t; this.eachSeat(e.seat, (i, p) => { if (i === id) t = p; }); snd.play('draw'); z.pts[e.seat] += v; const m = moveCard(this.card(id), t, { dur: .6, arc: 7, onLand: () => snd.play('point') }); this.settle(e.seat, .4, id); await wait(.16); if (id === e.cards.at(-1)[0]) await m; } break;
      }
      case 'catRefill': { if (e.card) { z.cats[e.slot] = e.card; const c = this.top('cat', e.card); snd.play('draw'); const p = place.cats(L, e.slot); await moveCard(c, p, { dur: .75, arc: 8, onLand: () => snd.play('thud') }); } else ui.note?.('고양이 더미가 비어 빈자리로 두어요'); break; }
      case 'selStart': { const p = place.cats(L, z.cats.indexOf(e.card)); rig.look(p.x, p.z, .5, .72); snd.play('bell'); await ui.selStart(e); break; }
      case 'selAsk': props.turn(e.seat); await ui.selAsk(e); break;
      case 'selPass': await ui.selPass(e); break;
      case 'selEnd': rig.rest(); await ui.selEnd(e); break;
      case 'goal': await ui.goal(e); break;
      case 'trimAsk': await ui.trimAsk?.(e); break;
      case 'over': props.turn(-1); await ui.over(e); break;
    }
  }
  // 집은 카드를 놓을 수 있는 자리들
  dropZones(card, seat, phase) {
    const L = this.L, B = L.board, a = L.areas[seat], z = this.zoneOf(card.id), A = (x, z, w, h, act, y = .42) => ({ x, z: z + B.z, y, w, h, act, r: .5 }), side = Math.abs(Math.sin(a.yaw)) > .5;
    const mine = act => ({ x: a.x, z: a.z, y: .30, w: a.w - .4, h: a.d - .4, yaw: a.yaw, act, r: 1.3, bw: side ? a.d : a.w, bh: side ? a.w : a.d });
    if (!z) return []; if (z.zone === 'market' && phase === 'action') return [mine({ type: 'buy', slot: z.i })];
    if (z.zone === 'cats' && (phase === 'adopt' || phase === 'select')) return [mine(phase === 'select' ? { type: 'adopt' } : { type: 'adopt', slot: z.i })];
    if (z.zone === 'hand' && z.seat === seat && phase === 'action') return [A(...B.discard, B.discardW, CH, { type: 'deliver', card: card.id }), A(...B.itemDeck, CW, CH, { type: 'deliver', card: card.id }, .46 + this.z.itemN * .046)];
    if (z.zone === 'hand' && z.seat === seat && phase === 'trim') return [A(...B.discard, B.discardW, CH, { type: 'trimOne', card: card.id })]; return [];
  }
}
export const inZone = (z, x, y) => Math.abs(x - z.x) < (z.bw ?? z.w) / 2 + 1.5 && Math.abs(y - z.z) < (z.bh ?? z.h) / 2 + 1.5;
