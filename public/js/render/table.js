// 나무 테이블, 두꺼운 보드판, 펠트 매트, 이름표, 룰북 소책자, 게임 상자
import * as THREE from '../../vendor/three.js';
import { BOARD_T, MAT_T, CW, CH, toWorld } from './layout.js';

export const SEAT = [                              // 룰북 각 장의 색
  { key: 'cheese', name: '치즈냥', c: '#b87a1f', m: '#c99a4e', d: '#8d5a14' }, { key: 'white', name: '하양냥', c: '#28695a', m: '#4a8071', d: '#184a3f' }, { key: 'mackerel', name: '고등어냥', c: '#3a6288', m: '#5c7f9f', d: '#25445f' },
  { key: 'calico', name: '삼색냥', c: '#ab4835', m: '#b5614e', d: '#7a2f20' }, { key: 'tuxedo', name: '턱시도냥', c: '#6f4a80', m: '#856797', d: '#4b2f58' },
];
export const INK = '#4e2c20', PAPER = '#fffaeb';
export const FONT = w => `${w} 100px Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
const font = (w, px) => FONT(w).replace('100px', px + 'px');
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
export function paw(g, x, y, s) { g.beginPath(); g.ellipse(x, y + s * .28, s * .52, s * .42, 0, 0, 7); g.fill(); for (const [a, b, r] of [[-.62, -.14, .2], [-.24, -.52, .22], [.24, -.52, .22], [.62, -.14, .2]]) { g.beginPath(); g.ellipse(x + a * s, y + b * s, r * s * .86, r * s * 1.12, a * .5, 0, 7); g.fill(); } }
export function heart(g, x, y, s) { g.beginPath(); g.moveTo(x, y + s * .92); g.bezierCurveTo(x - s * 1.5, y - s * .05, x - s * 1.02, y - s * 1.02, x - s * .42, y - s * .92); g.bezierCurveTo(x - s * .16, y - s * .88, x, y - s * .66, x, y - s * .56); g.bezierCurveTo(x, y - s * .66, x + s * .16, y - s * .88, x + s * .42, y - s * .92); g.bezierCurveTo(x + s * 1.02, y - s * 1.02, x + s * 1.5, y - s * .05, x, y + s * .92); g.fill(); }
const tex = (c, stage, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, stage.quality.aniso); return t; };

// 모서리가 둥글고 베벨이 있는 판. 바닥 y=0
export function slab(w, h, r, t, b = .06, seg = 3) {
  const a = w / 2 - b, d = h / 2 - b, q = Math.max(.01, r - b), s = new THREE.Shape();
  s.moveTo(-a + q, -d); s.lineTo(a - q, -d); s.absarc(a - q, -d + q, q, -Math.PI / 2, 0); s.lineTo(a, d - q); s.absarc(a - q, d - q, q, 0, Math.PI / 2); s.lineTo(-a + q, d); s.absarc(-a + q, d - q, q, Math.PI / 2, Math.PI); s.lineTo(-a, -d + q); s.absarc(-a + q, -d + q, q, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: t - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: seg, curveSegments: 10 }); g.translate(0, 0, b); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, .5 - p.getZ(i) / h); g.clearGroups(); return g;
}

export class Table {
  constructor(stage, T) { this.stage = stage; this.T = T; this.g = new THREE.Group(); stage.scene.add(this.g); this.plates = []; for (const k of ['wood', 'woodN', 'woodR', 'felt', 'feltN', 'linen']) { T[k].wrapS = T[k].wrapT = THREE.RepeatWrapping; T[k].anisotropy = stage.quality.aniso; } T.wood.colorSpace = THREE.SRGBColorSpace; }
  clear() { this.g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); const m = o.material; if (m.userData.own) { m.map?.dispose(); m.dispose(); } } }); this.g.clear(); this.plates = []; }
  mesh(g, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; this.g.add(o); return o; }
  build(L, seats) {
    this.clear(); this.L = L; const { stage, T } = this, b = L.bounds, M = 30;
    const w = b.x1 - b.x0 + M * 2, h = b.z1 - b.z0 + M * 2, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2; this.size = { w, h, cx, cz };
    // 테이블: 월드 좌표로 나무결을 입힘
    const tg = slab(w, h, 9, 3.4, .55, 5), p = tg.attributes.position, uv = tg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 116 + .17, -p.getZ(i) / 116 + p.getY(i) / 116 + .31);
    this.woodMat ??= new THREE.MeshStandardMaterial({ map: T.wood, normalMap: T.woodN, normalScale: new THREE.Vector2(.5, .5), roughnessMap: T.woodR, roughness: 1.02, color: '#ece2d6' }); this.mesh(tg, this.woodMat, cx, -3.4, cz);
    this.floorMat ??= new THREE.MeshStandardMaterial({ color: '#6d5a49', roughness: 1 }); const fl = this.mesh(new THREE.CircleGeometry(520, 40).rotateX(-Math.PI / 2), this.floorMat, cx, -72, cz); fl.castShadow = false;
    const rug = this.mesh(new THREE.CircleGeometry(150, 64).rotateX(-Math.PI / 2), this.rugMat ??= new THREE.MeshStandardMaterial({ color: '#7f7668', roughness: 1 }), cx, -71.5, cz); rug.castShadow = false;
    this.board(L); L.areas.forEach((a, i) => this.mat(L, a, seats[i])); this.shelf(L); stage.frameShadow({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - h / 2, z1: cz + h / 2 });
  }
  board(L) {
    const B = L.board, S = Math.min(38, 2600 / Math.max(B.w, B.h)), [c, g] = canvas(B.w * S, B.h * S), X = x => (x + B.w / 2) * S, Y = z => (z + B.h / 2) * S;
    g.fillStyle = '#f1e4c6'; g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 5200; i++) { g.fillStyle = i % 2 ? 'rgba(120,84,48,.035)' : 'rgba(255,255,255,.07)'; g.fillRect(Math.random() * c.width, Math.random() * c.height, 1 + Math.random() * 7, 1); }
    const C = ['#a84432', '#22665a', '#6c4679'];
    g.strokeStyle = '#fffaf0'; g.lineWidth = .16 * S; rr(g, .62 * S, .62 * S, c.width - 1.24 * S, c.height - 1.24 * S, 1.0 * S); g.setLineDash([.62 * S, .44 * S]); g.lineCap = 'round'; g.stroke();
    g.strokeStyle = 'rgba(110,74,40,.28)'; g.lineWidth = .06 * S; g.save(); g.translate(.03 * S, .07 * S); g.stroke(); g.restore();
    const slot = ([x, z], col, w = CW, deco) => { const e = .22, a = X(x - w / 2 - e), b = Y(z - CH / 2 - e), W = (w + e * 2) * S, H = (CH + e * 2) * S; g.setLineDash([]); g.fillStyle = 'rgba(106,72,40,.105)'; rr(g, a, b, W, H, .5 * S); g.fill(); g.strokeStyle = col; g.globalAlpha = .62; g.lineWidth = .09 * S; g.stroke(); g.globalAlpha = .17; g.fillStyle = col; deco === false || paw(g, X(x), Y(z), 1.35 * S); g.globalAlpha = 1; };
    slot(B.catDeck, C[0]); slot(B.itemDeck, C[1]); for (let i = 0; i < L.open; i++) { slot(B.cats(i), C[0]); slot(B.market(i), C[1]); } slot(B.s13, C[2]); slot(B.s57, C[2]); slot(B.discard, C[1], B.discardW);
    for (const [t, x, z, k] of B.labels) { g.fillStyle = C[k]; g.font = font(900, 1.02 * S); g.textBaseline = 'middle'; g.textAlign = 'left'; const px = X(x - CW / 2), py = Y(z - CH / 2 - .88); g.save(); g.translate(px, py); paw(g, .5 * S, -.03 * S, .52 * S); g.restore(); g.fillText(t, px + 1.28 * S, py + .03 * S); }
    const m = new THREE.MeshPhysicalMaterial({ map: tex(c, this.stage), normalMap: this.linen(B.w / 1.1, B.h / 1.1), normalScale: new THREE.Vector2(.16, .16), roughness: .62, clearcoat: .1, clearcoatRoughness: .5 }); m.userData.own = true;
    this.boardMesh = this.mesh(slab(B.w, B.h, 1.5, BOARD_T, .07, 3), m, 0, 0, B.z); this.pad(B.w, B.h, 0, B.z, 0, .9, .42);
  }
  linen(u, v) { const t = this.T.linen.clone(); t.repeat.set(u, v); t.needsUpdate = true; return t; }
  // 판 아래에 깔리는 부드러운 접촉 그림자
  pad(w, h, x, z, yaw, blur = .8, a = .4) {
    if (!this.padMat) this.padMat = (w, h, blur, a) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { s: { value: new THREE.Vector2(w / 2, h / 2) }, b: { value: blur }, a: { value: a } }, vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 p; uniform vec2 s; uniform float b,a; void main(){ vec2 q=abs(p)-s+1.4; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-1.4; gl_FragColor=vec4(.09,.045,.02,a*pow(1.-smoothstep(-b*.4,b*1.6,d),1.6)); }' });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w + blur * 4, h + blur * 4).rotateX(-Math.PI / 2), this.padMat(w, h, blur, a)); m.material.userData.own = true; m.position.set(x + .16, .012, z - .12); m.rotation.y = yaw; m.renderOrder = 0; this.g.add(m); return m;
  }
  mat(L, a, seat) {
    const col = { c: SEAT[seat.cat].m || SEAT[seat.cat].c }, S = Math.min(30, 1500 / a.w), [c, g] = canvas(a.w * S, a.d * S), X = x => (x + a.w / 2) * S, Y = z => (z + a.d / 2) * S;
    g.fillStyle = col.c; g.fillRect(0, 0, c.width, c.height); const f = g.createPattern(this.T.felt.image, 'repeat'); g.globalCompositeOperation = 'multiply'; g.globalAlpha = .55; g.fillStyle = f; g.save(); g.scale(S / 46, S / 46); g.fillRect(0, 0, c.width * 46 / S, c.height * 46 / S); g.restore(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.lineCap = 'round'; const st = (x, y, w, h, r, lw, d, al) => { g.save(); g.translate(.05 * S, .07 * S); g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = lw * S; g.setLineDash(d.map(v => v * S)); rr(g, x * S, y * S, w * S, h * S, r * S); g.stroke(); g.restore(); g.strokeStyle = `rgba(255,246,226,${al})`; g.stroke(); };
    st(.55, .55, a.w - 1.1, a.d - 1.1, .9, .13, [.62, .46], .92);
    for (let i = 0; i < 4; i++) if (a.kind !== 'strip' || !i) { const w = a.kind === 'strip' ? CW + 5.1 : CW, x = a.cats.x + (a.kind === 'strip' ? 0 : i * a.cats.pitch); if (a.cats.pitch >= CW || a.kind === 'strip') st(x + a.w / 2 - .02, a.cats.z - CH / 2 + a.d / 2 - .02, w + .04, CH + .04, .4, .07, [.34, .3], .5); else { g.strokeStyle = 'rgba(255,246,226,.4)'; } }
    if (a.cats.pitch < CW && a.kind !== 'strip') st(a.cats.x + a.w / 2, a.cats.z - CH / 2 + a.d / 2, a.cats.pitch * 3 + CW, CH, .4, .07, [.34, .3], .5);
    g.fillStyle = 'rgba(255,246,226,.30)'; paw(g, X(a.scores.x + a.scores.w / 2), Y(a.scores.z), 1.25 * S); heart; 
    const n = this.T.feltN.clone(); n.repeat.set(a.w / 11, a.d / 11); n.needsUpdate = true;
    const m = new THREE.MeshStandardMaterial({ map: tex(c, this.stage), normalMap: n, normalScale: new THREE.Vector2(.55, .55), roughness: .97, envMapIntensity: .7 }); m.userData.own = true;
    const o = this.mesh(slab(a.w, a.d, 1.5, MAT_T, .06, 2), m, a.x, 0, a.z); o.rotation.y = a.yaw; o.userData.seat = a.seat; this.pad(a.w, a.d, a.x, a.z, a.yaw, .7, .36); this.plate(L, a, seat);
  }
  plate(L, a, seat) {
    const [c, g] = canvas(1024, 352), t = tex(c, this.stage), W = 12, H = 4.125, m = new THREE.MeshPhysicalMaterial({ map: t, roughness: .5, clearcoat: .12, clearcoatRoughness: .4 }); m.userData.own = true;
    const grp = new THREE.Group(), p = toWorld(a, ...a.plate); grp.position.set(p.x, a.kind === 'mine' ? MAT_T : 0, p.z); grp.rotation.y = a.plateYaw || 0;
    const face = new THREE.Mesh(slab(W, H, .7, .26, .06, 2), m), foot = new THREE.Mesh(slab(W * .8, 1.5, .35, .5, .1, 2), this.footMat ??= new THREE.MeshStandardMaterial({ map: this.T.wood, roughness: .62, color: '#d9b58e' }));
    face.rotation.x = .86; face.position.set(0, 1.86, -.35); foot.position.set(0, 0, -.15); for (const o of [face, foot]) { o.castShadow = o.receiveShadow = true; o.userData.seat = a.seat; grp.add(o); }
    this.g.add(grp); this.pad(W * .84, 1.7, p.x, p.z - .1, 0, .5, .42); this.plates[a.seat] = { g, t, m, grp, face, seat, last: '', y: grp.position.y };
  }
  drawPlate(i, d) {                                  // d: {points,cats,items,limit,active,asked,last,off}
    const P = this.plates[i]; if (!P) return; const k = JSON.stringify(d); if (P.last === k) return; P.last = k; const { g } = P, col = SEAT[P.seat.cat], W = 1024, H = 352, on = d.active;
    g.fillStyle = on ? col.c : PAPER; g.fillRect(0, 0, W, H); if (!on) { g.fillStyle = col.c; g.fillRect(0, 0, 46, H); }
    g.strokeStyle = on ? 'rgba(255,248,230,.9)' : 'rgba(78,44,32,.30)'; g.lineWidth = 6; g.lineCap = 'round'; g.setLineDash([24, 18]); rr(g, on ? 24 : 66, 24, W - (on ? 48 : 90), H - 48, 34); g.stroke(); g.setLineDash([]);
    const x = on ? 62 : 96; g.fillStyle = on ? '#fffaf0' : INK; g.textBaseline = 'middle'; g.textAlign = 'left'; let px = 112; g.font = font(900, px); while (g.measureText(P.seat.name).width > 560 && px > 50) g.font = font(900, px -= 4); g.fillText(P.seat.name, x, 128);
    g.font = font(700, 58); g.fillStyle = on ? 'rgba(255,250,240,.92)' : '#7c5a49'; g.fillText(d.off ? '연결 끊김' : `고양이 ${d.cats}/4   물품 ${d.items}${d.limit ? '/' + d.limit : ''}`, x, 248);
    g.fillStyle = on ? '#fffaf0' : '#b8443f'; heart(g, 846, 178, 122); g.fillStyle = on ? col.d : '#fff'; g.textAlign = 'center'; g.font = font(900, d.points > 9 ? 116 : 132); g.fillText(d.points, 846, 166); P.t.needsUpdate = true; this.stage.invalidate();
  }
  shelf(L) {                                         // 룰북 소책자와 게임 상자
    const b = L.bounds, T = this.T, n = L.n; let x, z, bx, bz;
    if (L.portrait) { x = -9; z = b.z1 + 15; bx = 11; bz = b.z1 + 17; }
    else if (n === 2) { x = -(L.board.w / 2 + 14); z = L.board.z - 2; bx = L.board.w / 2 + 19; bz = L.board.z - 9; }
    else if (n === 3) { x = -13; z = L.board.z - L.board.h / 2 - 14; bx = 14; bz = z - 1; }
    else { const s = L.areas.find(a => a.kind === 'side'); bx = L.board.w / 2 + 13.5; x = -bx; z = s.z - s.w / 2 - 12.2; bz = z - 1.6; }
    const page = new THREE.MeshPhysicalMaterial({ map: T.cover, roughness: .5, clearcoat: .15, clearcoatRoughness: .4 }), book = new THREE.Group();
    const cv = new THREE.Mesh(slab(14.8, 20.9, .25, .06, .02, 1), page), pg = new THREE.Mesh(slab(14.6, 20.7, .22, .22, .03, 1), new THREE.MeshStandardMaterial({ color: '#f7efdd', roughness: .8 })); cv.position.y = .23; book.add(pg, cv); book.position.set(x, 0, z); book.rotation.y = .10; book.traverse(o => { o.castShadow = o.receiveShadow = true; o.userData.book = true; }); this.g.add(book); this.book = book; this.pad(14.4, 20.4, x, z, .10, .5, .4);
    const lid = new THREE.Group(), W = 17, H = 24, D = 4.6, side = new THREE.MeshStandardMaterial({ color: '#a84432', roughness: .6 }), body = new THREE.Mesh(slab(W, H, .35, D, .12, 3), side), top = new THREE.Mesh(slab(W - .3, H - .3, .25, .05, .02, 1), page); top.position.y = D - .02; lid.add(body, top); lid.position.set(bx, 0, bz); lid.rotation.y = -.13; lid.traverse(o => { o.castShadow = o.receiveShadow = true; }); this.g.add(lid); this.box = { x: bx, z: bz, yaw: -.13, w: W, h: H, d: D }; this.pad(W, H, bx, bz, -.13, 1.1, .5);
  }
  setActive(seat, dt) { this.plates.forEach((p, i) => { const y = p.y + (i === seat ? .55 : 0), d = y - p.grp.position.y; if (Math.abs(d) > .003) { p.grp.position.y += d * Math.min(1, dt * 9); this.stage.invalidate(); } }); }
}
