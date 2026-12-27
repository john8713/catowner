// Rapier 물리 세계. 렌더링을 모르며, 위치·회전 값만 주고받음 (단위 cm)
let R = null;
export async function loadPhysics() { try { const m = await import('../../vendor/rapier.js'); R = m.default; await R.init(); return true; } catch (e) { console.warn('물리엔진을 불러오지 못해 간단한 움직임으로 대신합니다.', e); R = null; return false; } }
const G = { x: 0, y: -620, z: 0 }, STEP = 1 / 120;

function statics(world, S) {                       // S: [{x,y,z,hx,hy,hz,yaw}]
  for (const s of S) { const q = { x: 0, y: Math.sin((s.yaw || 0) / 2), z: 0, w: Math.cos((s.yaw || 0) / 2) }; world.createCollider(R.ColliderDesc.cuboid(s.hx, s.hy, s.hz).setTranslation(s.x, s.y, s.z).setRotation(q).setFriction(.75).setRestitution(s.r ?? .18)); }
}
const mk = () => { const w = new R.World(G); w.timestep = STEP; w.lengthUnit = 10; return w; };

export class Physics {
  constructor() { this.ok = !!R; this.bodies = new Map(); this.acc = 0; this.onHit = null; if (this.ok) { this.world = mk(); this.q = new R.EventQueue(true); } }
  setStatics(S) { if (!this.ok) return; for (const c of this.st || []) this.world.removeCollider(c, true); const n0 = new Set(); this.world.forEachCollider(c => n0.add(c.handle)); statics(this.world, S); this.st = []; this.world.forEachCollider(c => { if (!n0.has(c.handle)) this.st.push(c); }); this.S = S; }
  add(key, shape, p, o = {}) {
    if (!this.ok) return null; this.remove(key);
    const b = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setAngularDamping(o.ad ?? 1.2).setLinearDamping(o.ld ?? .25).setCcdEnabled(true));
    const D = R.ColliderDesc, d = shape.t === 'hull' ? D.convexHull(shape.pts) : shape.t === 'ball' ? D.ball(shape.r) : shape.t === 'cyl' ? D.roundCylinder(shape.h / 2 - .05, shape.r - .05, .05) : D.roundCuboid(shape.x / 2 - shape.b, shape.y / 2 - shape.b, shape.z / 2 - shape.b, shape.b);
    this.world.createCollider(d.setDensity(o.den ?? 1).setFriction(o.f ?? .7).setRestitution(o.r ?? .2).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS), b); this.bodies.set(key, b); if (o.q) b.setRotation(o.q, true); return b;
  }
  remove(key) { const b = this.bodies.get(key); if (b) { this.world.removeRigidBody(b); this.bodies.delete(key); } }
  kinematic(key, on) { const b = this.bodies.get(key); if (b) { b.setBodyType(on ? R.RigidBodyType.KinematicPositionBased : R.RigidBodyType.Dynamic, true); if (!on) { b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); } } }
  move(key, p, q) { const b = this.bodies.get(key); if (b) { if (b.isKinematic()) { b.setNextKinematicTranslation(p); q && b.setNextKinematicRotation(q); } else { b.setTranslation(p, true); q && b.setRotation(q, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); } } }
  // 손으로 집어 끄는 힘 (용수철). 놓으면 그 속도 그대로 던져짐
  pull(key, p) { const b = this.bodies.get(key); if (!b) return; const t = b.translation(), k = 16, m = 160, c = v => Math.max(-m, Math.min(m, v)); b.setLinvel({ x: c((p.x - t.x) * k), y: c((p.y - t.y) * k), z: c((p.z - t.z) * k) }, true); const a = b.angvel(); b.setAngvel({ x: a.x * .86, y: a.y * .86, z: a.z * .86 }, true); }
  hand(p, q, size) {                                // 끌고 있는 카드: 피규어를 밀 수 있는 움직이는 판
    if (!this.ok) return; if (!p) { if (this.card) { this.world.removeRigidBody(this.card); this.card = null; } return; }
    if (!this.card) { this.card = this.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, p.y, p.z)); this.world.createCollider(R.ColliderDesc.cuboid(size.w / 2, .08, size.h / 2).setFriction(.3), this.card); }
    this.card.setNextKinematicTranslation(p); this.card.setNextKinematicRotation(q);
  }
  update(dt, each) {
    if (!this.ok) return false; const who = (a, b) => { let r = null, s = -1; for (const h of [a, b]) { const p = this.world.getCollider(h)?.parent(); if (!p) continue; const v = p.linvel(), q = Math.hypot(v.x, v.y, v.z); if (q > s) for (const [k, x] of this.bodies) if (x.handle === p.handle) { r = k; s = q; } } return r; };
    let awake = !!this.card; for (const b of this.bodies.values()) if (!b.isSleeping()) { awake = true; break; } if (!awake) return false;
    this.acc = Math.min(this.acc + dt, .06); while (this.acc >= STEP) { this.world.step(this.q); this.acc -= STEP; this.q.drainCollisionEvents((a, b, s) => { if (!s || !this.onHit) return; const v = [a, b].map(h => this.world.getCollider(h)?.parent()?.linvel()).filter(Boolean).map(v => Math.hypot(v.x, v.y, v.z)); const m = Math.max(0, ...v); if (m > 12) this.onHit(Math.min(1, m / 120), who(a, b)); }); }
    for (const [k, b] of this.bodies) each(k, b.translation(), b.rotation()); return true;
  }
  /* 주사위: 따로 만든 세계에서 끝까지 굴려 궤적을 녹화한 뒤 재생함.
     굴러가는 모습은 전부 실제 물리이고, 나올 눈은 규칙 엔진(온라인이면 서버)이 정한 값과 일치함 */
  simulateDice(n, zone, size) {
    if (!this.ok) return null;
    for (let tryN = 0; tryN < 12; tryN++) {
      const w = mk(); statics(w, [...this.S, ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => ({ x: zone.x + x * (zone.w / 2 + 1), z: zone.z + z * (zone.h / 2 + 1), y: 20, hx: x ? 1 : 80, hy: 20, hz: z ? 1 : 80, r: .5 }))]);
      const D = []; for (let i = 0; i < n; i++) { const b = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(zone.x + (i - (n - 1) / 2) * 4.2, 9 + Math.random() * 4, zone.z + zone.h / 2 - 2.5).setLinvel((Math.random() - .5) * 50, -20 - Math.random() * 40, -70 - Math.random() * 50).setAngvel({ x: -18 - Math.random() * 22, y: (Math.random() - .5) * 26, z: (Math.random() - .5) * 26 }).setAngularDamping(.9).setLinearDamping(.35).setCcdEnabled(true)); const u = [Math.random(), Math.random(), Math.random()], a = Math.sqrt(1 - u[0]), c = Math.sqrt(u[0]); b.setRotation({ x: a * Math.sin(6.28 * u[1]), y: a * Math.cos(6.28 * u[1]), z: c * Math.sin(6.28 * u[2]), w: c * Math.cos(6.28 * u[2]) }, true); const e = .22; w.createCollider(R.ColliderDesc.roundCuboid(size / 2 - e, size / 2 - e, size / 2 - e, e).setDensity(1).setFriction(.55).setRestitution(.32), b); D.push(b); }
      const frames = [], hits = []; let pv = D.map(b => b.linvel()), still = 0;
      for (let k = 0; k < 560 && still < 24; k++) { w.step(); if (k % 2 === 0) frames.push(D.map(b => { const t = b.translation(), q = b.rotation(); return [t.x, t.y, t.z, q.x, q.y, q.z, q.w]; })); let mv = 0; D.forEach((b, i) => { const v = b.linvel(), a = b.angvel(), dy = v.y - pv[i].y; if (dy > 22) hits.push([k * STEP, Math.min(1, dy / 170)]); mv = Math.max(mv, Math.hypot(v.x, v.y, v.z) + Math.hypot(a.x, a.y, a.z)); pv[i] = v; }); still = mv < 1.2 ? still + 1 : 0; }
      const ups = D.map(b => { const q = b.rotation(); return [2 * (q.x * q.y + q.w * q.z), 1 - 2 * (q.x * q.x + q.z * q.z), 2 * (q.y * q.z - q.w * q.x)]; }); w.free();
      if (still >= 24 && ups.every(u => Math.max(...u.map(Math.abs)) > .985)) return { frames, hits, ups, dt: STEP * 2 };
    }
    return null;
  }
}
