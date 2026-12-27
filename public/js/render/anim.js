// 카드·카메라 움직임에 쓰는 작은 트윈 도구
import * as THREE from '../../vendor/three.js';
import { Cards } from './cards.js';
export const ease = { io: t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, out: t => 1 - (1 - t) ** 3, in: t => t * t, sine: t => .5 - .5 * Math.cos(Math.PI * t) };
export const speed = { v: 1 };
const clock = { t: 0, waits: [] };
export function advance(dt) { clock.t += dt * speed.v; if (clock.waits.length) { const w = clock.waits.filter(x => x[0] <= clock.t); if (w.length) { clock.waits = clock.waits.filter(x => x[0] > clock.t); w.forEach(x => x[1]()); } } }
export const wait = s => new Promise(r => clock.waits.push([clock.t + s, r]));

const X = new THREE.Vector3(), Q = new THREE.Quaternion(), TILT = new THREE.Vector3();
// 카드를 목표 자리로 옮김. arc: 들어 올리는 높이
export function moveCard(c, to, { dur = .5, delay = 0, arc = 3, e = ease.io, onLand, onStart } = {}) {
  return new Promise(res => {
    const p0 = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = Cards.quat(to.yaw, to.up), p1 = new THREE.Vector3(to.x, to.y, to.z); let t = -delay, g0 = 0, on = false;
    c.rest = to; c.re = null; const prev = c.twEnd; c.twEnd = null; prev?.();
    c.twEnd = () => { res(); };
    c.tw = dt => {
      t += dt * speed.v; if (t < 0) return;
      if (!on) { on = true; p0.copy(c.pos); p0.y += c.lift; c.lift = 0; c.liftTo = 0; q0.copy(c.quat); g0 = c.ground; c.vis = true; if (q0.dot(q1) < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w); onStart?.(); }
      const k = Math.min(1, t / dur), m = e(k), h = Math.sin(Math.PI * m) * arc;
      c.pos.lerpVectors(p0, p1, m); c.pos.y += h; c.quat.slerpQuaternions(q0, q1, m); c.ground = k < .5 ? g0 + (Math.max(g0, to.y) - g0) * k * 2 : Math.max(g0, to.y) + (to.y - Math.max(g0, to.y)) * (k * 2 - 1);
      // 진행 방향으로 살짝 기울여 종이의 무게를 표현
      const lean = Math.sin(Math.PI * k) * Math.min(.30, arc * .055), dx = p1.x - p0.x, dz = p1.z - p0.z, L = Math.hypot(dx, dz);
      if (L > .5) { TILT.set(dz / L, 0, -dx / L); Q.setFromAxisAngle(TILT, lean * (k < .5 ? -1 : .55)); c.quat.premultiply(Q); }
      if (k >= 1) { c.pos.copy(p1); c.quat.copy(q1); c.ground = to.y; c.tw = null; const f = c.twEnd, re = c.re; c.twEnd = null; c.re = null; onLand?.(); f?.(); if (re && !c.tw) moveCard(c, re, { dur: .22, arc: .2 }); }
    };
  });
}
export function tween(dur, fn, e = ease.io) { return new Promise(res => { runs.add({ t: 0, dur, fn, e, res }); }); }
const runs = new Set();
export function runTweens(dt) { for (const r of runs) { r.t += dt * speed.v; const k = Math.min(1, r.t / r.dur); r.fn(r.e(k), k); if (k >= 1) { runs.delete(r); r.res(); } } return runs.size > 0; }
