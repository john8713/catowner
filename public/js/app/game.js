// 진행 총괄: 규칙(세션) <-> 테이블 연출 <-> 화면 UI 를 이어 줌
import { CARD, ITEMS, SETUP, GOAL } from '../game/data.js';
import { actor, adoptable, canAdopt, payment, handLimit, gain, isMerge } from '../game/engine.js';
import { Tabletop, inZone } from '../render/tabletop.js';
import { faces, COL, POOL2 } from '../render/cards.js';
import { moveCard, wait, speed, ease } from '../render/anim.js';
import { CW, CH, toWorld, MAT_T } from '../render/layout.js';
import { Interaction } from './interaction.js';
import { hud } from '../ui/hud.js';
import { snd } from '../ui/audio.js';
import { $, toast, store, josa } from '../ui/dom.js';
import { openBook } from '../ui/book.js';
import * as Log from '../ui/log.js';
import * as THREE from '../../vendor/three.js';

const V = new THREE.Vector3();
export class Game {
  constructor(o) {
    Object.assign(this, o); this.top = new Tabletop(this.stage, this.cards, this.table, this.props, this.rig, snd); this.input = new Interaction(this.stage, this); this.sel = null; this.ready = false; this.queue = []; this.active = null; this.trim = new Set();
    this.phys.onHit = (v, k = '') => { const t = performance.now(); if (t - (this.lastHit || 0) > 45) { this.lastHit = t; const s = k?.startsWith('die') ? 'dice' : k === 'coin' ? 'coin' : k === 'yarn' ? 'soft' : 'knock'; snd.play(s, .25 + v * .75); } }; hud.init(k => this.tool(k));
  }
  get portrait() { return innerWidth / innerHeight < .82; }
  get phase() { return this.view?.phase; }
  get me() { return this.view && this.session ? (this.session.mine.includes(actor(this.view)) ? actor(this.view) : null) : null; }

  // ---- 시점
  frame(snap) {
    const L = this.top.L, w = innerWidth, h = innerHeight, low = h <= 480, p = this.portrait; if (!L) return;
    this.stage.camera.fov = p ? 34 : 30; this.stage.camera.updateProjectionMatrix();
    const m = p ? { l: .015, r: .015, t: 66 / h, b: 120 / h } : { l: .015, r: low ? .075 : .05, t: low ? .085 : 78 / h, b: low ? .02 : 70 / h };
    let o = this.best(p ? L.core : L.bounds, { m, top: p ? 0 : 3 }); const px = CW * h / (2 * Math.tan(this.stage.camera.fov * Math.PI / 360) * o.d);
    if (!p && px < 57) { const c = L.core, b = L.bounds, k = Math.min(1, Math.max(0, 1 - (57 - px) / 20)) * .4; o = this.best({ x0: c.x0 + (b.x0 - c.x0) * k, x1: c.x1 + (b.x1 - c.x1) * k, z0: c.z0 + (b.z0 - c.z0) * k, z1: c.z1 }, { m, top: 0 }); }
    const b = L.bounds; this.rig.lim = { x0: b.x0 - 8, x1: b.x1 + 8, z0: b.z0 - 8, z1: b.z1 + 26 }; this.rig.setHome(o, snap);
  }
  best(b, o) { const r = [1.05, .98, .90, .82].map(pitch => this.rig.fit(b, { ...o, pitch })), d = Math.min(...r.map(x => x.d)); return r.find(x => x.d <= d * 1.04); }   // 45~60도 안에서 카드가 가장 크게 보이는 각도
  resize() { this.stage.resize(); if (this.mode === 'title') return this.titleCam(true); const p = this.portrait; if (this.top.L && this.top.L.portrait !== p && this.view) { this.top.setup(this.seats, this.top.L.viewer, p, this.view.start); this.top.sync(this.busy ? this.mirror() : this.view); this.refresh(); this.offer(); } this.frame(true); }
  mirror() { const z = this.top.z, v = this.view; return { market: z.market, cats: z.cats, discard: z.discard, itemN: z.itemN, catN: z.catN, s13: z.s13, s57: z.s57, players: z.hands.map((h, i) => ({ items: h, cats: z.pcats[i], scores: z.scores[i], points: z.pts[i] })) }; }
  tool(k) { snd.play('tap'); if (k === 'home') { this.rig.goHome(4); this.vs = null; } if (k === 'seat') { const n = this.seats.length, v = this.top.L.viewer; this.vs = this.vs == null ? 1 : this.vs + 1; if (this.vs >= n) { this.vs = null; this.rig.goHome(4); } else this.viewSeat((v + this.vs) % n); } if (k === 'book') this.openBook(); if (k === 'log') { Log.render(this.session.log, this.seats); Log.toggle(); } if (k === 'menu') this.onMenu(); }
  viewSeat(i) { const a = this.top.L.areas[i], side = Math.abs(Math.sin(a.yaw)) > .5, w = side ? a.d : a.w, h = side ? a.w : a.d, p = this.portrait; const o = this.rig.fit({ x0: a.x - w / 2 - 1, x1: a.x + w / 2 + 1, z0: a.z - h / 2 - 1, z1: a.z + h / 2 + 1 }, { yaw: a.yaw, pitch: 1.12, m: { l: .06, r: .1, t: .16, b: .14 }, top: 0 }); this.vs = (i - this.top.L.viewer + this.seats.length) % this.seats.length; this.rig.go(o, 3.6); this.rig.hold = 1e9; toast(`${this.seats[i].name}의 자리`); }
  openBook() { const p = { action: 5, adopt: 6, select: 8, trim: 11, over: 10 }[this.phase]; openBook(this.mode === 'title' ? 1 : p || 1); }

  // ---- 첫 화면의 정물
  title() {
    this.leave(); this.mode = 'title'; snd.scene('title'); hud.show(false); const seats = [0, 1, 2].map(c => ({ name: '', cat: c })); this.seats = seats; this.top.setup(seats, 0, false, 1); this.top.empty(3); this.table.g.traverse(o => { if (o.parent?.type === 'Group' && this.table.plates.some(p => p.grp === o.parent)) o.visible = false; }); this.props.dice([0, 3, 4].map(c => ({ cat: c })));
    const st = [[-9.2, 21.5, 0], [-4.6, 19.4, 1], [0, 21.9, 2], [4.6, 19.6, 3], [9.2, 21.6, 4]], G = ['cheese', 'white', 'mackerel', 'calico', 'tuxedo'];
    st.forEach(([x, z, c], i) => { const k = 'cat' + i; this.props.remove(k); const o = this.props.add(k, this.props.figure(G[c]), { t: 'hull', pts: this.props.hull }, { x, y: MAT_T + .02, z, yaw: -x * .02 }, { den: .9, f: .8, r: .12, ad: 2.4, r2: 1.75 }); o.kind = 't'; o.fwd = { x, z }; });
    const T = this.top.z; ['망고', '솜이', '뭉치'].map(n => CARD.find(c => c?.name === n).id).forEach((id, i) => { T.cats[i] = id; this.top.top('cat', id); }); T.market = ['사료', '스크래처', '택배 상자'].map(k => CARD.find(c => c?.name === k).id); T.market.forEach(id => this.top.top('item', id)); this.top.each((id, t) => this.cards.set(this.top.card(id), t)); this.top.pools();
    this.props.put('coin', { x: 13.2, y: MAT_T + .17, z: 23.8 }); this.props.put('yarn', { x: -14.6, y: MAT_T + 2.05, z: 20.8 }); this.props.put('die0', { x: 12.6, y: MAT_T + .97, z: 20.2, yaw: .4 }); this.props.put('die1', { x: 15.6, y: MAT_T + .97, z: 21.6, yaw: 1.0 }); this.props.put('die2', { x: -11.9, y: MAT_T + .97, z: 24.6, yaw: .2 }); this.titleCam(true);
  }
  titleCam(snap) { const p = innerWidth < innerHeight, c = this.stage.camera; c.fov = 30; c.updateProjectionMatrix(); const o = p ? { x: 0, z: 41, d: 98, yaw: 0, pitch: .62, y: 0 } : { x: -6.4 * Math.min(1.35, innerWidth / innerHeight / 1.6) - (innerHeight <= 480 ? 1.4 : 0), z: 15.4, d: 48, yaw: .06, pitch: .50, y: 0 }; this.rig.setHome(o, snap); this.rig.lim = { x0: -30, x1: 30, z0: -20, z1: 50 }; this.stage.invalidate(4); }

  // ---- 한 판 시작
  play(session) {
    this.leave(true); this.session = session; this.seats = session.seats; this.mode = 'game'; snd.scene('game'); hud.show(true); hud.acts(); hud.tag(null); Log.lines.r = 0; this.token = {}; const tk = this.token; this.top.z = null; for (let i = 0; i < 5; i++) this.props.remove('cat' + i);
    session.start(b => { if (this.token === tk) { this.queue.push(b); this.pump(tk); } });
  }
  leave(keep) { this.session?.close?.(); this.token = null; this.session = null; this.view = null; this.queue = []; this.busy = false; this.ready = false; this.sel = null; this.cards.halos = []; hud.tag(null); hud.acts(); hud.peek(null); Log.toggle(false); document.querySelectorAll('.shout').forEach(x => x.remove()); }
  async pump(tk) {
    if (this.busy) return; this.busy = true;
    while (this.queue.length && this.token === tk) {
      const b = this.queue.shift(); this.ready = false; this.clearUI(); const v = b.view, viewer = this.session.mine[0] ?? 0;
      if (!this.top.z || b.resync || b.fresh) { this.view = v; this.seats = this.session.seats; this.viewerSeat = this.session.mine.length > 1 ? (b.fresh ? v.start : actor(v) ?? v.turn) : viewer; if (!this.session.mine.includes(this.viewerSeat)) this.viewerSeat = viewer; this.top.setup(this.seats, this.viewerSeat, this.portrait, b.fresh ? null : v.start); this.frame(true); if (b.fresh) { this.top.empty(this.seats.length); this.props.dice(this.seats); this.rig.cur = { ...this.rig.home, d: this.rig.home.d * .72, pitch: .5, yaw: .35 }; } else { this.top.sync(v); this.props.dice(this.seats); this.active = actor(v); this.props.turn(this.active ?? -1); } }
      if (b.events.length) { const l = Log.lines(b.events, this.seats); this.session.log.push(...l); if ($('#log').classList.contains('on')) Log.render(this.session.log, this.seats); }
      this.next = v; if (b.fresh) this.refresh(); await this.top.play(b.events, this.uiFor(tk)); if (this.token !== tk) return; this.view = v; if (!this.same(v)) { console.warn('화면을 규칙 상태에 맞춰 다시 정리'); this.top.sync(v, true); }
      this.refresh(); this.autosave();
    }
    this.busy = false; if (this.token !== tk) return; this.offer(); this.session.done();
  }
  same(v) { const z = this.top.z, j = JSON.stringify, s = a => [...a].sort((x, y) => x - y); return j(z.market) === j(v.market) && j(z.cats) === j(v.cats) && j(z.discard) === j(v.discard) && z.itemN === (v.itemN ?? v.itemDeck.length) && z.catN === (v.catN ?? v.catDeck.length) && v.players.every((p, i) => j(s(p.items)) === j(s(z.hands[i])) && j(p.cats) === j(z.pcats[i]) && j(p.scores) === j(z.scores[i])); }
  refresh() { const z = this.top.z, v = this.next || this.view; if (!z || this.mode !== 'game') return; z.hands.forEach((h, i) => this.table.drawPlate(i, { points: z.pts[i], cats: z.pcats[i].length, items: h.length, limit: SETUP[z.hands.length].hand, active: i === this.active, off: this.session?.kind === 'remote' && this.seats[i].on === false })); }
  name(s) { return this.session.mine.length === 1 && this.session.mine[0] === s ? '나' : this.seats[s].name; }
  cat(s) { return this.seats[s].cat; }

  uiFor(tk) {
    const g = this, alive = () => g.token === tk, my = s => g.session.mine.includes(s);
    return {
      after() { g.refresh(); g.stage.invalidate(); }, note: t => toast(t),
      async rolls(e) {
        const L = g.top.L; g.active = null; g.refresh(); hud.prompt('시작할 집사를 정해요', '주사위 눈이 가장 높은 사람부터 시작합니다', g.cat(g.viewerSeat)); await wait(1.1);
        for (let r = 0; r < e.rolls.length; r++) {
          if (!alive()) return; if (r) { hud.prompt('같은 눈이 나왔어요', `${e.rolls[r].map(x => g.seats[x.seat].name).join(', ')} 다시 굴려요`, g.cat(g.viewerSeat)); await wait(.9); }
          if (!r) await new Promise(res => { g.rollGo = res; hud.acts([{ t: '주사위 굴리기', f: res }]); if (g.session.kind === 'remote') setTimeout(res, 5000); }); g.rollGo = null; hud.acts(); g.rig.look(0, L.board.z, .55, .74); snd.play('shake'); await g.props.roll(Object.fromEntries(e.rolls[r].map(x => [x.seat, x.v])), v => snd.play('dice', v)); await wait(.75);
        }
        if (!alive()) return; const s = e.start, w = e.rolls.at(-1); g.props.coin(s); snd.play('point'); await hud.shout(`${josa(g.seats[s].name, '이/가')} 먼저 시작해요`, w ? w.map(x => `${g.seats[x.seat].name} ${x.v}`).join('  ·  ') : '', g.cat(s), 1500); hud.prompt('카드를 섞고 나눠요', '물품을 세 장씩 받아요', g.cat(s)); await g.props.stowDice();
      },
      async turn(e) {
        g.active = e.seat; g.refresh(); const c = g.cat(e.seat); if (g.session.mine.length > 1 && my(e.seat) && g.viewerSeat !== e.seat) { await hud.shout(`${g.seats[e.seat].name}의 차례`, '자리를 바꿔 앉아요', c, 900); if (!alive()) return; g.viewerSeat = e.seat; g.top.setup(g.seats, e.seat, g.portrait, g.next.start); g.top.sync(g.mirror(), true); g.table.plates.forEach(p => p.last = ''); g.refresh(); g.frame(); g.props.turn(e.seat); await wait(.75); }
        g.turnPrompt(e.seat, e.round, e.last); if (my(e.seat)) { snd.play('turn'); if (g.vs != null) { g.vs = null; g.rig.goHome(4); } } else await wait(.25);
      },
      async adopt(e) { const n = CARD[e.card].name; if (e.merge) { snd.play('merge', 1, .15); snd.play('purr', .8, 1.0); const B = CARD[e.card].breedName, k = [...new Set([...g.top.z.pcats[e.seat], e.card])].filter(id => CARD[id].breedName === B).length; await hud.shout(`${B} ${['', '', '형제', '삼형제', '사형제'][k] || '형제'}!`, `${josa(n, '이/가')} 형제를 만났어요. ${e.pts}점`, g.cat(e.seat), 1250); } else toast(`${josa(n, '이/가')} ${g.name(e.seat) === '나' ? '우리' : g.seats[e.seat].name + '의'} 집에 왔어요. ${e.pts}점`, 1700); g.rig.rest(); },
      async selStart(e) { await hud.shout('간택 시작!', `${josa(CARD[e.card].name, '은/는')} 물품이 한 장 모자라도 괜찮대요`, 4, 1200); },
      async selAsk(e) { g.active = e.seat; g.refresh(); if (!my(e.seat)) { hud.prompt(`${josa(g.seats[e.seat].name, '이/가')} 고민하고 있어요`, `${CARD[e.card].name}의 간택`, g.cat(e.seat)); await wait(.5); } },
      async selPass(e) { g.active = e.seat; g.refresh(); hud.prompt(`${g.seats[e.seat].name}: ${e.why === 'short' ? '물품이 모자라요' : '이번에는 넘길게요'}`, '다음 집사에게 기회가 가요', g.cat(e.seat)); await wait(.42); },
      async selEnd(e) { g.active = g.next.turn; hud.prompt(`${josa(CARD[e.card].name, '은/는')} 다음 집사를 기다려요`, '간택이 끝났어요', g.cat(g.next.turn)); await wait(.5); },
      async goal(e) { snd.play('goal'); await hud.shout('네 마리를 모두 모았어요!', '시작한 사람의 차례가 돌아오기 직전까지 진행해요', g.cat(e.seat), 2100); },
      async trimAsk(e) { if (!my(e.seat)) await wait(.2); }, async over(e) { g.active = null; g.refresh(); hud.prompt('게임이 끝났어요', '행복 점수를 세어요', g.cat(e.result[0].seat)); for (const r of e.result.filter(x => x.rank === 1)) g.props.cheer(r.seat, 5); snd.play('win'); g.rig.goHome(2); await wait(1.3); if (alive()) g.onOver(e.result); },
    };
  }
  turnPrompt(s, round = this.next.round, last = this.next.endBy != null) { const mine = this.session.mine.includes(s), solo = this.session.mine.length === 1; hud.prompt(mine ? (solo ? '내 차례예요' : `${this.seats[s].name}의 차례예요`) : `${this.seats[s].name}의 차례`, mine ? '물품을 가져오세요' : `${round}라운드${last ? ' · 마지막 차례' : ''}`, this.cat(s)); }

  // ---- 할 수 있는 행동 보여 주기
  clearUI() { this.select(null); this.cards.halos = []; this.trim.clear(); hud.acts(); hud.tag(null); this.stage.invalidate(); }
  offer() {
    if (this.busy || !this.view || this.mode !== 'game') return; const v = this.view, s = this.me; this.clearUI(); this.ready = s != null; if (s == null) return; const r = `${v.round}라운드${v.endBy != null ? ' · 마지막 차례' : ''}`, solo = this.session.mine.length === 1, who = solo ? '' : `${this.seats[s].name}: `, card = id => this.top.card(id);
    if (v.phase === 'action') { hud.prompt(who + '물품을 가져오세요', this.portrait ? `진열대 1장 또는 배송 2장 · ${r}` : `진열대에서 한 장을 고르거나, 내 물품을 버리고 두 장 배송 · ${r}`, this.cat(s)); this.cards.halos = v.market.map(id => ({ card: card(id) })); }
    if (v.phase === 'adopt') {
      const ok = adoptable(v, s); if (!ok.length) { const four = v.players[s].cats.length >= GOAL; this.ready = false; hud.prompt(who + (four ? '네 마리를 모두 모았어요' : '지금 입양할 수 있는 고양이가 없어요'), '차례를 마칩니다', this.cat(s)); const tk = this.token; wait(.75).then(() => { if (this.token === tk && this.view === v) this.act({ type: 'end' }); }); return; }
      hud.prompt(who + '고양이를 입양할 수 있어요', '빛나는 고양이를 내 앞으로 데려오세요', this.cat(s)); this.cards.halos = ok.map(i => ({ card: card(v.cats[i]) })); ok.forEach(i => { card(v.cats[i]).liftTo = .7; }); hud.acts([{ t: '입양하지 않고 마치기', c: 'p', f: () => this.act({ type: 'end' }) }]);
    }
    if (v.phase === 'select') { const id = v.sel.card, c = CARD[id]; hud.prompt(`${who}${josa(c.name, '이/가')} 집사를 찾아요`, (() => { const { pay, missing } = payment(v.players[s].items, c.need); return `${missing.length ? `${josa(ITEMS[missing[0]].name, '이/가')} 없어도 괜찮아요. ` : ''}물품 ${pay.length}장을 내면 ${gain(v, s, id)}점${isMerge(v, s, id) ? ' (형제 +2)' : ''}`; })(), this.cat(s)); snd.play('turn'); this.active = s; this.refresh(); this.cards.halos = [{ card: card(id) }]; this.rig.rest(3); hud.acts([{ t: `${c.name} 입양하기`, c: 'g', f: () => this.act({ type: 'adopt' }) }, { t: '넘기기', c: 'p', f: () => this.act({ type: 'pass' }) }]); }
    if (v.phase === 'trim') this.trimUI(v, s, who); this.stage.invalidate();
  }
  trimUI(v = this.view, s = this.me, who = '') { const n = v.players[s].items.length - handLimit(v), k = this.trim.size; hud.prompt(`${who}손패를 ${n}장 줄여 주세요`, `차례가 끝날 때 ${handLimit(v)}장까지 가질 수 있어요`, this.cat(s)); this.cards.halos = [...this.trim].map(id => ({ card: this.top.card(id), color: COL.red, still: true })); hud.acts([{ t: k === n ? `${n}장 버리기` : `${k} / ${n}장 고름`, off: k !== n, f: () => this.act({ type: 'trim', cards: [...this.trim] }) }]); }
  act(a) { const s = this.me; if (s == null) return; this.ready = false; for (const c of this.cards.list) if (c.liftTo) c.liftTo = 0; this.clearUI(); try { this.session.act(s, a); } catch (e) { this.fail(e.message); } }
  fail(m) { toast(m); snd.play('no'); for (const c of this.cards.list) if (c.held) { c.held = false; moveCard(c, c.rest, { dur: .35, arc: 1 }); } this.offer(); }

  // ---- 카드에 대한 반응
  zone(c) { return c.id && this.top.z ? this.top.zoneOf(c.id) : null; }
  visibleCell(c) {
    if (!c?.id) return null;
    const y = V.set(0, 1, 0).applyQuaternion(c.quat).y;
    if (y > .5) return faces(c.id)[0];
    // 점수 카드는 양쪽 모두 공개된 점수 면이다.
    if (y < -.5 && CARD[c.id].kind === 'score') return faces(c.id)[1];
    return null;
  }
  faceUp(c) { return this.visibleCell(c) != null; }
  usable(c) { if (!this.ready || !c.id) return false; const z = this.zone(c), s = this.me, p = this.phase; if (!z) return false; if (p === 'action') return z.zone === 'market' || (z.zone === 'hand' && z.seat === s); if (p === 'adopt') return z.zone === 'cats' && canAdopt(this.view, s, c.id); if (p === 'select') return c.id === this.view.sel.card; if (p === 'trim') return z.zone === 'hand' && z.seat === s; return false; }
  canDrag() { return true; }
  select(c) { if (this.sel && this.sel !== c) this.sel.liftTo = 0; this.sel = c; hud.tag(null); if (!c) this.peek(null); }
  tap(c) {
    if (this.mode === 'title') return; if (!c) { this.select(null); return; } if (!this.usable(c)) return this.explain(c); const z = this.zone(c), s = this.me, p = this.phase; snd.play('tap');
    if (p === 'trim') { const n = this.view.players[s].items.length - handLimit(this.view); if (this.trim.has(c.id)) { this.trim.delete(c.id); c.liftTo = 0; } else { if (this.trim.size >= n) { const f = [...this.trim][0]; this.trim.delete(f); this.top.card(f).liftTo = 0; } this.trim.add(c.id); c.liftTo = 1.3; } this.trimUI(); return; }
    if (this.sel === c) return hud.anchor?.f?.(); this.select(c); c.liftTo = 1.7; this.peek(c);
    if (p === 'action') { if (z.zone === 'market') hud.tag({ card: c, t: '가져오기', c: 'g', f: () => this.act({ type: 'buy', slot: this.zone(c).i }) }); else hud.tag({ card: c, t: '버리고 2장 배송받기', f: () => this.act({ type: 'deliver', card: c.id }) }); }
    else { const pts = gain(this.view, s, c.id); hud.tag({ card: c, t: `입양하기 (${pts}점)`, c: 'g', f: () => this.act(p === 'select' ? { type: 'adopt' } : { type: 'adopt', slot: this.zone(c).i }) }); } this.stage.invalidate();
  }
  explain(c) {                                      // 지금 쓸 수 없는 카드를 누르면 이유를 알려 줌
    if (!this.faceUp(c)) { const z = this.zone(c); toast(c.i >= POOL2 ? `고양이 더미 ${this.top.z.catN}장` : c.i >= 108 ? `물품 더미 ${this.top.z.itemN}장` : '점수 카드예요'); return; }
    const z = this.zone(c), k = CARD[c.id]; if (this.sel === c) { this.select(null); return; } this.select(c); c.liftTo = 1.2; this.peek(c); if (k.kind === 'score') return; if (k.kind === 'item') { if (this.ready && z?.zone === 'market' && this.phase === 'adopt') toast('물품은 한 차례에 한 번만 가져올 수 있어요'); return; }
    const s = this.me ?? (this.session.mine.length === 1 ? this.session.mine[0] : null); if (s == null || z.zone !== 'cats') return; const { missing } = payment(this.view.players[s].items, k.need); hud.tag({ card: c, t: this.view.players[s].cats.length >= GOAL ? '이미 네 마리를 모두 모았어요' : missing.length ? `${josa(missing.map(t => ITEMS[t].name).join(', '), '이/가')} 더 필요해요` : this.ready && this.phase === 'action' ? '물품을 가져온 뒤 입양할 수 있어요' : '필요한 물품을 모두 가지고 있어요' });
  }
  peek(c) {
    const cell = this.visibleCell(c);
    if (cell == null) { hud.peek(null); return; }
    V.copy(c.pos).project(this.stage.camera);
    hud.peek(cell, this.atlasUrl, V.x < -.1);
    this.peeked = c;
  }
  peekHover(c) { clearTimeout(this.ph); if (this.sel) return; hud.peek(null); if (c && this.mode === 'game' && innerWidth > 900) this.ph = setTimeout(() => { if (this.input.hover === c && !this.input.drag) this.peek(c); }, 420); }
  tapProp(k) { if (k.startsWith('die') && this.rollGo) return this.rollGo(); if (k.startsWith('cat')) { snd.play('meow'); this.props.cheer(+k[3], 1); } else if (k === 'coin') { toast(this.mode === 'title' ? '시작 집사 코인' : '먼저 시작한 집사의 코인이에요'); const b = this.phys.bodies.get(k); b?.setLinvel({ x: 0, y: 150, z: 0 }, true); b?.setAngvel({ x: 17, y: 2, z: 3 }, true); } else if (k === 'yarn') { const b = this.phys.bodies.get(k); b?.setLinvel({ x: (Math.random() - .5) * 60, y: 90, z: -30 - Math.random() * 30 }, true); } }
  touchStart() { snd.unlock(); }
  beginDrag(c) { this.peek(null); this.zones = this.top.dropZones(c, this.me, this.phase); this.saveHalos = this.cards.halos; snd.play('draw'); }
  zoneAt(p) { if (!p || !this.zones) return null; const z = this.zones.find(z => inZone(z, p.x, p.z)) || null; this.cards.halos = this.zones.map(q => ({ x: q.x, y: q.y, z: q.z, w: q.w, h: q.h, yaw: q.yaw, r: q.r, t: q === z ? .30 : .16, color: q === z ? COL.gold : COL.cream, a: q === z ? 1 : .75, still: q === z })); return z; }
  endDrag(c, z) {
    this.zones = null; this.cards.halos = this.saveHalos || []; const back = () => { snd.play('slide'); moveCard(c, c.rest, { dur: .38, arc: 1, onLand: () => snd.play('place') }); };
    if (!z || !this.ready) { back(); if (this.ready && !z) this.offerKeep(); return; } if (z.act.type === 'trimOne') { back(); if (!this.trim.has(c.id)) { const n = this.view.players[this.me].items.length - handLimit(this.view); this.trim.add(c.id); while (this.trim.size > n) { const f = [...this.trim][0]; this.trim.delete(f); this.top.card(f).liftTo = 0; } if (this.trim.size === n) return this.act({ type: 'trim', cards: [...this.trim] }); wait(.4).then(() => { if (this.trim.has(c.id)) c.liftTo = 1.3; }); } this.trimUI(); return; }
    c.held = true; this.act(z.act);
  }
  offerKeep() { if (this.phase === 'trim') this.trimUI(); }

  autosave() { if (this.session?.kind !== 'local') return; if (this.view.phase === 'over') store.del('auto'); else this.save('auto'); }
  save(slot) { const s = this.session; return store.set(slot, { at: Date.now(), state: s.state, log: s.log.slice(-400) }); }
  update(dt) {
    this.input.update(dt); this.props.update(dt); this.cards.update(dt); this.rig.update(dt); if (this.mode === 'game') this.table.setActive(this.active, dt);
    const a = hud.anchor; if (a?.card) { V.copy(a.card.pos); V.y += a.card.lift + .4; const far = new THREE.Vector3(0, 0, -CH / 2 - .4); V.add(far); V.project(this.stage.camera); hud.place((V.x * .5 + .5) * innerWidth, (-V.y * .5 + .5) * innerHeight, innerWidth, innerHeight); }
  }
}
