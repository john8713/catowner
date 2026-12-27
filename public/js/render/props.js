// 고양이 피규어(GLB), 주사위, 황동 코인, 털실공. 물리 세계의 위치를 그대로 따라감
import * as THREE from '../../vendor/three.js';
import { toWorld, MAT_T, BOARD_T, CW, CH } from './layout.js';
import { SEAT, canvas, paw, slab } from './table.js';
import { tween, ease } from './anim.js';

const DIE = 1.9, PIP = { 1: 1, 6: -1 };
function dieTexture(v, col) {
  const [c, g] = canvas(256, 256); g.fillStyle = col; g.fillRect(0, 0, 256, 256); g.fillStyle = '#fff6e2';
  const P = { 1: [], 2: [[.29, .29], [.71, .71]], 3: [[.27, .27], [.5, .5], [.73, .73]], 4: [[.3, .3], [.7, .3], [.3, .7], [.7, .7]], 5: [[.28, .28], [.72, .28], [.5, .5], [.28, .72], [.72, .72]], 6: [[.31, .25], [.31, .5], [.31, .75], [.69, .25], [.69, .5], [.69, .75]] }[v];
  if (v === 1) paw(g, 128, 124, 74); for (const [x, y] of P) { g.beginPath(); g.arc(x * 256, y * 256, 23, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export class Props {
  constructor(stage, phys, gltf) {
    this.stage = stage; this.phys = phys; this.g = new THREE.Group(); stage.scene.add(this.g); this.items = new Map(); this.cat = {}; this.hopping = new Map(); this.shadowTex = this.blob();
    gltf.scene.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); for (const o of gltf.scene.children) this.cat[o.name] = o;
    const src = []; gltf.scene.children[0].traverse(o => { if (o.isMesh && !src.length) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 23) src.push(p.getX(i) * 4, p.getY(i) * 4, p.getZ(i) * 4); } }); this.hull = new Float32Array(src);
  }
  figure(k) { const g = new THREE.Group(); g.add(this.cat[k].clone()); return g; }
  blob() { const [c, g] = canvas(64, 64), r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(28,14,6,.75)'); r.addColorStop(.45, 'rgba(28,14,6,.42)'); r.addColorStop(1, 'rgba(28,14,6,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
  add(key, obj, shape, home, o = {}) {
    this.remove(key); obj.traverse(m => { m.userData.prop = key; if (m.isMesh) m.castShadow = m.receiveShadow = true; }); this.g.add(obj);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, opacity: .8 })); sh.renderOrder = 1; this.g.add(sh);
    const it = { key, obj, shape, home, o, sh, r: o.r2 || 1.6 }; this.items.set(key, it); obj.position.set(home.x, home.y, home.z); if (home.yaw) obj.rotation.y = home.yaw; this.phys.add(key, shape, home, { ...o, q: obj.quaternion }); this.shade(it); return it;
  }
  remove(key) { const i = this.items.get(key); if (!i) return; this.g.remove(i.obj, i.sh); i.sh.geometry.dispose(); i.sh.material.dispose(); this.phys.remove(key); this.items.delete(key); this.hopping.delete(key); }
  ground(x, z) {                                       // 해당 지점의 바닥 높이
    const L = this.L; if (!L) return 0; if (Math.abs(x) < L.board.w / 2 && Math.abs(z - L.board.z) < L.board.h / 2) return BOARD_T;
    for (const a of L.areas) { const c = Math.cos(a.yaw), s = Math.sin(a.yaw), dx = x - a.x, dz = z - a.z; if (Math.abs(dx * c - dz * s) < a.w / 2 && Math.abs(dx * s + dz * c) < a.d / 2) return MAT_T; }
    const t = this.table; return t && (Math.abs(x - t.cx) > t.w / 2 || Math.abs(z - t.cz) > t.h / 2) ? -71 : 0;
  }
  shade(it) { const p = it.obj.position, g = this.ground(p.x, p.z), base = it.shape.t === 'hull' ? 0 : (it.shape.r && it.shape.t === 'ball' ? it.shape.r : it.shape.t === 'cyl' ? .16 : DIE / 2), h = Math.max(0, p.y - g - base), s = it.r * 2.1 * (1 + h * .09); it.sh.position.set(p.x + .12 + h * .2, g + .055, p.z - .10 - h * .16); it.sh.scale.set(s, 1, s); it.sh.material.opacity = .85 / (1 + h * .35); }
  setLayout(L, table, seats, start) {
    this.L = L; this.table = table.size; const t = table.size;
    const S = [{ x: t.cx, y: -5, z: t.cz, hx: t.w / 2, hy: 5, hz: t.h / 2, r: .22 }, { x: 0, y: BOARD_T / 2, z: L.board.z, hx: L.board.w / 2, hy: BOARD_T / 2, hz: L.board.h / 2 }];
    for (const a of L.areas) { S.push({ x: a.x, y: MAT_T / 2, z: a.z, hx: a.w / 2, hy: MAT_T / 2, hz: a.d / 2, yaw: a.yaw }); const p = toWorld(a, ...a.plate); S.push({ x: p.x, y: 1.6, z: p.z - .4, hx: 6, hy: 1.6, hz: .9, yaw: a.plateYaw || 0 }); }
    if (table.box) { const b = table.box; S.push({ x: b.x, y: b.d / 2, z: b.z, hx: b.w / 2, hy: b.d / 2, hz: b.h / 2, yaw: b.yaw }); S.push({ x: table.book.position.x, y: .13, z: table.book.position.z, hx: 7.4, hy: .13, hz: 10.4, yaw: .1 }); }
    for (const [x, z] of [L.board.catDeck, L.board.itemDeck, L.board.s13, L.board.s57]) S.push({ x, y: .7, z: z + L.board.z, hx: CW / 2, hy: .7, hz: CH / 2 });
    this.phys.setStatics(S);
    L.areas.forEach((a, i) => {
      const key = 'cat' + i, k = SEAT[seats[i].cat].key, p = toWorld(a, ...a.figure), f = toWorld(a, ...a.fwd), g = this.ground(p.x, p.z), home = { x: p.x, y: g + .02, z: p.z, yaw: this.face(p) }, it = this.items.get(key);
      if (it && it.kind === k) { it.home = home; it.fwd = { x: f.x, z: f.z }; this.hop(key, home, .5); } else { const o = this.add(key, this.figure(k), { t: 'hull', pts: this.hull }, home, { den: .9, f: .8, r: .12, ad: 2.4, r2: 1.75 }); o.kind = k; o.fwd = { x: f.x, z: f.z }; }
    });
    for (let i = L.n; i < 5; i++) this.remove('cat' + i);
    this.coin(start); if (!this.items.has('yarn')) this.yarn(); else this.put('yarn', this.yarnHome());
  }
  face(p) { const c = this.stage.camera.position; return Math.atan2(c.x - p.x, c.z - p.z + 30) * .55; }           // 고양이는 카메라 쪽을 바라봄
  coin(start) {
    if (start == null) { this.remove('coin'); return; } const a = this.L.areas[start], p = toWorld(a, ...a.coin), home = { x: p.x, y: this.ground(p.x, p.z) + .17, z: p.z, yaw: .2 };
    if (this.items.has('coin')) { this.put('coin', home); return; }
    const [c, g] = canvas(512, 512); g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#d8d8d8'; paw(g, 256, 262, 128); g.strokeStyle = '#d0d0d0'; g.lineWidth = 20; g.beginPath(); g.arc(256, 256, 226, 0, 7); g.stroke(); g.lineWidth = 7; g.setLineDash([16, 14]); g.beginPath(); g.arc(256, 256, 196, 0, 7); g.stroke();
    const [c2, g2] = canvas(512, 512); g2.filter = 'blur(3px)'; g2.drawImage(c, 0, 0); const [c3, g3] = canvas(512, 512); g3.fillStyle = '#cfa04e'; g3.fillRect(0, 0, 512, 512); g3.globalAlpha = .5; g3.globalCompositeOperation = 'multiply'; g3.filter = 'blur(5px)'; g3.drawImage(c, 0, 0); g3.filter = 'none'; g3.globalAlpha = 1; g3.globalCompositeOperation = 'source-over'; g3.fillStyle = '#e2bb6c'; paw(g3, 256, 262, 126);
    const bump = new THREE.CanvasTexture(c2), map = new THREE.CanvasTexture(c3); map.colorSpace = THREE.SRGBColorSpace; const face = new THREE.MeshStandardMaterial({ map, metalness: .8, roughness: .42, bumpMap: bump, bumpScale: 2.2, envMapIntensity: 1.7 }), edge = new THREE.MeshStandardMaterial({ color: '#cfa055', metalness: .8, roughness: .42, envMapIntensity: 1.7 });
    const r = 1.35, pr = [[0, -.15], [r - .06, -.15], [r - .015, -.135], [r, -.09], [r, .09], [r - .015, .135], [r - .06, .15], [0, .15]].map(v => new THREE.Vector2(...v)), grp = new THREE.Group(); grp.add(new THREE.Mesh(new THREE.LatheGeometry(pr, 56), edge)); for (const s of [1, -1]) { const d = new THREE.Mesh(new THREE.CircleGeometry(r - .05, 56), face); d.rotation.x = -s * Math.PI / 2; d.position.y = s * .152; grp.add(d); }
    this.add('coin', grp, { t: 'cyl', r, h: .3 }, home, { den: 6, f: .5, r: .3, r2: 1.45 });
  }
  yarnHome() { const L = this.L; return L.portrait ? { x: 15, y: 2.1, z: L.bounds.z1 + 8 } : { x: L.areas[L.viewer].x + L.areas[L.viewer].w / 2 + 5.5, y: 2.1, z: L.areas[L.viewer].z + 6 }; }
  yarn() {
    const R = 1.95, geos = []; let k = 0;
    const [c, g] = canvas(64, 64); g.fillStyle = '#e96f57'; g.fillRect(0, 0, 64, 64); g.strokeStyle = 'rgba(140,42,28,.55)'; g.lineWidth = 5; for (let i = -64; i < 128; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 40, 64); g.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 1); t.colorSpace = THREE.SRGBColorSpace;
    const grp = new THREE.Group(), m = new THREE.MeshStandardMaterial({ map: t, roughness: .92 }); grp.add(new THREE.Mesh(new THREE.SphereGeometry(R * .93, 32, 20), new THREE.MeshStandardMaterial({ color: '#c9543f', roughness: 1 })));
    const pos = [], nor = [], uv = [], idx = []; const e = new THREE.Euler(), M = new THREE.Matrix4();
    [[0, 0, 0], [1.2, .4, 0], [.4, 0, 1.25], [2.1, .8, .5], [.9, 2, 1.9], [1.7, .2, 2.4]].forEach((r, b) => { M.makeRotationFromEuler(e.set(...r)); for (let j = -4; j <= 4; j++) { const ph = j * .115, tg = new THREE.TorusGeometry(R * .975 * Math.cos(ph), .115, 6, 56).toNonIndexed(); tg.translate(0, 0, R * .975 * Math.sin(ph)); tg.scale(1 + b * .004, 1 + b * .004, 1 + b * .004); tg.applyMatrix4(M); geos.push(tg); } });
    grp.add(new THREE.Mesh(THREE.mergeGeometries(geos), m)); this.add('yarn', grp, { t: 'ball', r: R + .08 }, this.yarnHome(), { den: .25, f: 1, r: .45, ad: 1.6, ld: .5, r2: 1.9 });
  }
  put(key, home) { const i = this.items.get(key); if (!i) return; i.home = home; i.obj.position.set(home.x, home.y, home.z); i.obj.rotation.set(0, home.yaw || 0, 0); this.phys.move(key, home, i.obj.quaternion); this.shade(i); this.stage.invalidate(); }
  // 피규어가 폴짝 뛰어 자리를 옮김
  async hop(key, to, dur = .42, hops = 1) {
    const it = this.items.get(key); if (!it) return; const o = it.obj, p0 = o.position.clone(), q0 = o.quaternion.clone(), y1 = this.ground(to.x, to.z) + .02, q1 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), to.yaw ?? it.home.yaw ?? 0), tok = {}; this.hopping.set(key, tok); this.phys.kinematic(key, true);
    const H = Math.max(1.5, Math.hypot(to.x - p0.x, to.z - p0.z) * .22);
    await tween(dur * hops, (k, raw) => { if (this.hopping.get(key) !== tok) return; const h = Math.abs(Math.sin(Math.PI * raw * hops)); o.position.set(p0.x + (to.x - p0.x) * k, p0.y + (y1 - p0.y) * k + h * H, p0.z + (to.z - p0.z) * k); o.quaternion.slerpQuaternions(q0, q1, Math.min(1, raw * 1.6)); const sq = 1 - .14 * Math.max(0, 1 - h * 5) * Math.sin(Math.PI * raw); o.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); this.phys.move(key, o.position, o.quaternion); this.shade(it); this.stage.invalidate(); }, ease.sine);
    if (this.hopping.get(key) !== tok) return; this.hopping.delete(key); o.scale.set(1, 1, 1); this.phys.kinematic(key, false); this.phys.move(key, o.position, o.quaternion);
  }
  turn(seat) { for (let i = 0; i < 5; i++) { const it = this.items.get('cat' + i); if (!it) continue; const on = i === seat; if (it.on !== on || on) { const t = on ? { ...it.fwd, yaw: it.home.yaw } : it.home; const d = Math.hypot(it.obj.position.x - t.x, it.obj.position.z - t.z); if (d > .4 || it.obj.up.clone().applyQuaternion(it.obj.quaternion).y < .97) this.hop('cat' + i, t); it.on = on; } } }
  cheer(seat, n = 2) { const it = this.items.get('cat' + seat); if (it) return this.hop('cat' + seat, { x: it.obj.position.x, z: it.obj.position.z, yaw: it.home.yaw }, .34, n); }
  dice(seats) { seats.forEach((s, i) => { const key = 'die' + i, col = SEAT[s.cat].c, m = [2, 5, 1, 6, 3, 4].map(v => new THREE.MeshPhysicalMaterial({ map: dieTexture(v, col), roughness: .34, clearcoat: .25, clearcoatRoughness: .3 })), g = new THREE.RoundedBoxGeometry(DIE, DIE, DIE, 4, .24); this.add(key, new THREE.Mesh(g, m), { t: 'box', x: DIE, y: DIE, z: DIE, b: .22 }, this.dieHome(i), { den: 1.1, r: .3, f: .55, r2: 1.35 }); }); for (let i = seats.length; i < 5; i++) this.remove('die' + i); }
  dieHome(i, n = this.L.n) { const L = this.L, m = L.areas[L.viewer]; return L.portrait ? { x: (i - (n - 1) / 2) * 2.8 + 1, y: DIE / 2 + .02, z: L.bounds.z1 + 4 } : { x: m.x - m.w / 2 - 4 - (i % 2) * 2.7, y: DIE / 2 + .02, z: m.z + 6 - (i >> 1) * 2.8, yaw: i * .5 }; }
  // values: {좌석: 눈}. 물리 궤적을 재생하고, 눈이 맞도록 주사위의 처음 방향만 돌려 둠
  async roll(values, snd) {
    const seats = Object.keys(values).map(Number), L = this.L, zone = { x: 0, z: L.board.z, w: L.board.w - 3, h: L.board.h - 3 }, sim = this.phys.simulateDice(seats.length, zone, DIE), N = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [1, 0, 0], 5: [-1, 0, 0], 3: [0, 0, 1], 4: [0, 0, -1] }, A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion();
    const fix = seats.map((s, i) => { A.set(...N[values[s]]); const u = sim ? sim.ups[i] : [0, 1, 0], m = Math.max(...u.map(Math.abs)); B.set(...u.map(v => Math.abs(v) === m ? Math.sign(v) : 0)); return new THREE.Quaternion().setFromUnitVectors(A, B); });
    const its = seats.map(s => this.items.get('die' + s)); its.forEach(i => { this.hopping.set(i.key, 1); this.phys.kinematic(i.key, true); });
    // 손에 모아 쥐는 동작
    const f0 = sim?.frames[0], p0 = its.map(i => i.obj.position.clone()), q0 = its.map(i => i.obj.quaternion.clone()), end = its.map((_, i) => ({ p: new THREE.Vector3(zone.x + (i - (its.length - 1) / 2) * 5, BOARD_T + DIE / 2, zone.z), q: new THREE.Quaternion() }));
    if (sim) await tween(.45, k => its.forEach((it, i) => { const f = f0[i]; it.obj.position.lerpVectors(p0[i], A.set(f[0], f[1], f[2]), k); it.obj.position.y += Math.sin(Math.PI * k) * 6; it.obj.quaternion.slerpQuaternions(q0[i], Q.set(f[3], f[4], f[5], f[6]).multiply(fix[i]), k); this.shade(it); this.stage.invalidate(); }));
    if (sim) { const T = sim.frames.length * sim.dt; let hi = 0; await tween(T, (_, raw) => { const t = raw * T, x = Math.min(sim.frames.length - 1.001, t / sim.dt), a = Math.floor(x), r = x - a; while (hi < sim.hits.length && sim.hits[hi][0] <= t) snd?.(sim.hits[hi++][1]); its.forEach((it, i) => { const f = sim.frames[a][i], g = sim.frames[Math.min(a + 1, sim.frames.length - 1)][i]; it.obj.position.set(f[0] + (g[0] - f[0]) * r, f[1] + (g[1] - f[1]) * r, f[2] + (g[2] - f[2]) * r); it.obj.quaternion.set(f[3], f[4], f[5], f[6]).slerp(Q.set(g[3], g[4], g[5], g[6]), r).multiply(fix[i]); this.shade(it); }); this.stage.invalidate(); }, k => k); }
    else await tween(1.1, (k, raw) => { its.forEach((it, i) => { it.obj.position.lerpVectors(p0[i], end[i].p, k); it.obj.position.y += Math.abs(Math.sin(raw * Math.PI * 3)) * 8 * (1 - raw); it.obj.quaternion.setFromAxisAngle(A.set(1, .3, .2).normalize(), (1 - k) * 18).multiply(fix[i]); this.shade(it); }); this.stage.invalidate(); });
    its.forEach(i => { this.hopping.delete(i.key); this.phys.move(i.key, i.obj.position, i.obj.quaternion); this.phys.kinematic(i.key, false); });
  }
  async stowDice() { const its = [...this.items.values()].filter(i => i.key.startsWith('die')); await Promise.all(its.map((it, i) => this.hop(it.key, this.dieHome(i), .55))); }
  update(dt) {
    const moved = this.phys.update(dt, (k, p, q) => { const it = this.items.get(k); if (!it || this.hopping.has(k)) return; it.obj.position.set(p.x, p.y, p.z); it.obj.quaternion.set(q.x, q.y, q.z, q.w); if (p.y < -60) { this.put(k, { ...it.home, y: it.home.y + 6 }); this.onFall?.(k); } this.shade(it); });
    if (moved) this.stage.invalidate(); return moved;
  }
}
