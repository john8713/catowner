// 마우스·터치 입력: 카드 집기, 피규어 던지기, 테이블 이동/회전/확대
import * as THREE from '../../vendor/three.js';
import { CW, CH } from '../render/layout.js';
const P = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), V = new THREE.Vector3(), N = new THREE.Vector2(), AX = new THREE.Vector3(), TQ = new THREE.Quaternion(), YQ = new THREE.Quaternion();
export class Interaction {
  constructor(stage, game) {
    this.stage = stage; this.game = game; this.ray = new THREE.Raycaster(); this.pts = new Map(); this.hover = null; this.drag = null; const el = this.el = stage.renderer.domElement;
    el.addEventListener('pointerdown', e => this.down(e)); el.addEventListener('pointermove', e => this.move(e)); for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, e => this.up(e)); el.addEventListener('pointerleave', () => { if (!this.drag) this.setHover(null); });
    el.addEventListener('wheel', e => { e.preventDefault(); game.rig.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .0022)); }, { passive: false }); el.addEventListener('contextmenu', e => e.preventDefault()); el.addEventListener('dblclick', () => { if (!this.lastHit) game.rig.goHome(); });
  }
  cast(e) { const r = this.el.getBoundingClientRect(); N.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); this.ray.setFromCamera(N, this.stage.camera); return this.ray.ray; }
  hit(e) {
    const ray = this.cast(e), c = this.game.cards.pick(ray), o = this.ray.intersectObjects([this.game.props.g, this.game.table.g], true).find(h => h.object.geometry.type !== 'PlaneGeometry'); const ud = o?.object.userData || {};
    if (c && (!o || c.t <= o.distance + .25 || !(ud.prop || ud.book))) return { card: c.card }; if (ud.prop) return { prop: ud.prop }; if (ud.book) return { book: true }; if (ud.seat != null && o.object.geometry) return { seat: ud.seat }; return null;
  }
  at(e, y) { P.constant = -y; return this.cast(e).intersectPlane(P, V) ? V : null; }
  setHover(c) { if (this.hover === c) return; if (this.hover && this.hover !== this.game.sel && !this.game.trim.has(this.hover.id)) this.hover.liftTo = this.game.phase === 'adopt' && this.game.usable(this.hover) ? .7 : 0; this.hover = c; if (c && c !== this.game.sel && !this.game.trim.has(c.id)) c.liftTo = this.game.usable(c) ? 1.0 : .32; this.game.peekHover(c); }
  down(e) {
    this.el.setPointerCapture(e.pointerId); this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.game.touchStart(); if (this.pts.size === 2) { this.cancelDrag(); this.mode = 'pinch'; this.pinch = this.pp(); return; } if (this.pts.size > 2) return;
    this.sx = e.clientX; this.sy = e.clientY; this.moved = false; const h = this.lastHit = this.hit(e); this.mode = e.button === 2 || e.button === 1 || e.altKey ? 'orbit' : 'pan'; this.target = h; clearTimeout(this.lp);
    if (h?.card) { if (e.button === 2) { this.game.peek(h.card, true); } else if (this.game.usable(h.card) && this.game.canDrag(h.card)) this.mode = 'card'; if (e.pointerType !== 'mouse') this.lp = setTimeout(() => { if (!this.moved) { this.game.peek(h.card, true); this.long = true; } }, 380); }
    else if (h?.prop && e.button === 0) { this.mode = 'prop'; }
  }
  pp() { const [a, b] = [...this.pts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
  move(e) {
    const p = this.pts.get(e.pointerId), g = this.game;
    if (!p) { if (e.pointerType === 'mouse') { const h = this.hit(e); this.setHover(h?.card && g.faceUp(h.card) ? h.card : null); this.el.style.cursor = h && (h.prop || h.book || h.seat != null || (h.card && g.usable(h.card))) ? 'pointer' : 'grab'; } return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (this.mode === 'pinch' && this.pts.size >= 2) { const q = this.pp(), o = this.pinch; let da = q.a - o.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; g.rig.zoom(o.d / Math.max(20, q.d)); g.rig.want.yaw += da; g.rig.pan(q.x - o.x, q.y - o.y); this.pinch = q; return; }
    if (!this.moved && Math.hypot(e.clientX - this.sx, e.clientY - this.sy) < (e.pointerType === 'mouse' ? 4 : 9)) return; if (!this.moved) { this.moved = true; clearTimeout(this.lp); g.peek(null); if (this.mode === 'card') this.grab(this.target.card); if (this.mode === 'prop') this.grabProp(this.target.prop); }
    if (this.mode === 'card') { const v = this.at(e, 6); if (v) this.drag.to.copy(v); this.drag.z = g.zoneAt(this.at(e, .4)); } else if (this.mode === 'prop') { const v = this.at(e, 5); if (v) this.drag.to.copy(v); } else if (this.mode === 'orbit') g.rig.orbit(dx, dy); else if (this.mode === 'pan') g.rig.pan(dx, dy);
  }
  grab(c) { this.setHover(null); const g = this.game; g.select(null); c.tw = null; c.pos.y += c.lift; c.lift = c.liftTo = 0; this.drag = { c, to: c.pos.clone(), v: new THREE.Vector3(), z: null }; g.beginDrag(c); this.el.style.cursor = 'grabbing'; }
  grabProp(k) { const i = this.game.props.items.get(k); if (!i) { this.mode = 'pan'; return; } this.game.props.hopping.delete(k); this.game.phys.kinematic(k, false); this.drag = { prop: k, to: i.obj.position.clone().setY(5) }; this.el.style.cursor = 'grabbing'; }
  cancelDrag() { if (this.drag?.c) this.game.endDrag(this.drag.c, null); this.drag = null; this.game.phys.hand(null); }
  up(e) {
    if (!this.pts.delete(e.pointerId)) return; clearTimeout(this.lp); const g = this.game; if (this.mode === 'pinch') { if (!this.pts.size) this.mode = null; else { this.mode = 'none'; } return; }
    if (this.long) { this.long = false; g.peek(null); this.cancelDrag(); return; }
    if (this.drag) { const d = this.drag; this.drag = null; g.phys.hand(null); if (d.c) g.endDrag(d.c, e.type === 'pointercancel' ? null : d.z); this.el.style.cursor = ''; return; }
    if (!this.moved && e.type !== 'pointercancel' && e.button !== 2) { const h = this.target; if (h?.card) g.tap(h.card); else if (h?.book) g.openBook(); else if (h?.prop) g.tapProp(h.prop); else if (h?.seat != null) g.viewSeat(h.seat); else g.tap(null); } if (e.button === 2) g.peek(null);
  }
  update(dt) {
    const d = this.drag; if (!d) return; if (d.prop) { this.game.phys.pull(d.prop, d.to); if (!this.game.phys.ok) { const i = this.game.props.items.get(d.prop); i.obj.position.lerp(d.to, .3); this.stage.invalidate(); } return; }
    const c = d.c, k = 1 - Math.exp(-dt * 20); V.copy(c.pos); c.pos.lerp(d.to, k); d.v.lerp(V.subVectors(c.pos, V).divideScalar(Math.max(dt, .004)), .25); const s = d.v.length(), yaw = d.z ? d.z.yaw || 0 : 0; d.yaw = (d.yaw ?? c.rest.yaw) + ((yaw) - (d.yaw ?? c.rest.yaw)) * k * .6;
    YQ.setFromAxisAngle(AX.set(0, 1, 0), d.yaw); if (s > .5) { AX.set(d.v.z / s, 0, -d.v.x / s); TQ.setFromAxisAngle(AX, Math.min(.55, s * .006)); } else TQ.identity(); c.quat.copy(TQ).multiply(YQ); c.ground = this.game.props.ground(c.pos.x, c.pos.z) + .03; c.dirty = true; this.game.phys.hand(c.pos, c.quat, { w: CW, h: CH });
  }
}
