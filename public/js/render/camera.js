// 사선 탑뷰 카메라. 사용자가 움직이는 동안에는 자동 연출이 끼어들지 않음
import * as THREE from '../../vendor/three.js';
const V = new THREE.Vector3(), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class Rig {
  constructor(stage) { this.stage = stage; this.cam = stage.camera; this.t = new THREE.Vector3(); this.cur = { x: 0, z: 0, d: 120, yaw: 0, pitch: .9, y: 0 }; this.want = { ...this.cur }; this.home = { ...this.cur }; this.hold = 0; this.rate = 3.2; this.auto = true; this.lim = { x0: -80, x1: 80, z0: -80, z1: 80 }; }
  apply(o = this.cur) { const c = this.cam, cp = Math.cos(o.pitch), sp = Math.sin(o.pitch); c.position.set(o.x + Math.sin(o.yaw) * cp * o.d, sp * o.d, o.z + Math.cos(o.yaw) * cp * o.d); c.lookAt(o.x, 0, o.z); c.updateMatrixWorld(); }
  // 사각 범위가 화면 여백 안에 꼭 맞는 위치를 계산
  fit(b, { pitch = .93, yaw = 0, m = { l: .04, r: .04, t: .06, b: .06 }, top = 3 } = {}) {
    const o = { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, d: 120, yaw, pitch, y: 0 }, pts = [[b.x0, 0, b.z0], [b.x1, 0, b.z0], [b.x0, 0, b.z1], [b.x1, 0, b.z1], [(b.x0 + b.x1) / 2, top, b.z0]];
    const X0 = -1 + 2 * m.l, X1 = 1 - 2 * m.r, Y0 = -1 + 2 * m.b, Y1 = 1 - 2 * m.t;
    for (let i = 0; i < 26; i++) {
      this.apply(o); this.cam.matrixWorldInverse.copy(this.cam.matrixWorld).invert(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { V.set(...p).project(this.cam); x0 = Math.min(x0, V.x); x1 = Math.max(x1, V.x); y0 = Math.min(y0, V.y); y1 = Math.max(y1, V.y); }
      const s = Math.max((x1 - x0) / (X1 - X0), (y1 - y0) / (Y1 - Y0)); o.d = clamp(o.d * (1 + (s - 1) * .8), 30, 420);
      const h = Math.tan(this.cam.fov * Math.PI / 360) * o.d, ex = ((x0 + x1) - (X0 + X1)) / 2 * h * this.cam.aspect, ey = ((y0 + y1) - (Y0 + Y1)) / 2 * h / Math.sin(pitch); const c = Math.cos(yaw), q = Math.sin(yaw); o.x += (ex * c - ey * q) * .8; o.z += (-ex * q - ey * c) * .8;
    }
    this.apply(); return o;
  }
  setHome(o, snap) { this.home = { ...o }; this.want = { ...o }; if (snap) { this.cur = { ...o }; this.apply(); } this.stage.invalidate(); }
  go(o, rate = 3.2) { this.want = { ...this.want, ...o }; this.rate = rate; }
  goHome(rate = 3.2) { this.hold = 0; this.go(this.home, rate); }
  // 연출: 기본 시점에서 관심 지점 쪽으로 조금만 다가감
  look(x, z, k = .42, zoom = .80, rate = 2.4) { if (!this.auto || this.hold > 0) return; const h = this.home; this.go({ x: h.x + (x - h.x) * k, z: h.z + (z - h.z) * k, d: h.d * zoom, yaw: h.yaw, pitch: h.pitch }, rate); }
  rest(rate = 2.2) { if (this.hold > 0) return; this.go(this.home, rate); }
  user() { this.hold = 6; }
  pan(dx, dy) { const w = this.want, h = 2 * Math.tan(this.cam.fov * Math.PI / 360) * w.d / this.stage.renderer.domElement.clientHeight, c = Math.cos(w.yaw), s = Math.sin(w.yaw), ax = -dx * h, az = -dy * h / Math.max(.5, Math.sin(w.pitch)); w.x = clamp(w.x + ax * c + az * s, this.lim.x0, this.lim.x1); w.z = clamp(w.z - ax * s + az * c, this.lim.z0, this.lim.z1); this.rate = 16; this.user(); }
  orbit(dx, dy) { const w = this.want; w.yaw -= dx * .005; w.pitch = clamp(w.pitch + dy * .004, .42, 1.45); this.rate = 16; this.user(); }
  zoom(f) { this.want.d = clamp(this.want.d * f, 26, this.home.d * 1.7); this.rate = 10; this.user(); }
  update(dt) {
    if (this.hold > 0) this.hold -= dt; const c = this.cur, w = this.want; let m = 0; const k = 1 - Math.exp(-this.rate * dt);
    for (const i of ['x', 'z', 'd', 'yaw', 'pitch']) { const e = w[i] - c[i]; if (Math.abs(e) > (i === 'yaw' || i === 'pitch' ? .0002 : .01)) { c[i] += e * k; m = 1; } else c[i] = w[i]; }
    if (m) { this.apply(); this.stage.invalidate(); } return m;
  }
}
