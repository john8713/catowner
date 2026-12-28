// 카드 108장 + 더미용 카드를 인스턴싱 한 번으로 그림. 접촉 그림자와 선택 테두리도 여기서 담당
import * as THREE from '../../vendor/three.js';
import { CARD, ITEM_IDS, CAT_IDS, ITEMS } from '../game/data.js';
import { CW, CH, CT } from './layout.js';

export const POOL2 = 108 + ITEM_IDS.length;      // 0~107 실제 카드, 그다음 물품 더미, 그다음 고양이 더미
// 그림판(8칸 x 5줄) 순서. tools/cards_atlas.py 와 같아야 함
export const ATLAS_COLS = 8, ATLAS_ROWS = 5;
const A = 2 + ITEMS.length, S = A + CAT_IDS.length, CELL = { itemBack: 0, catBack: 1, item: k => 2 + k, cat: i => A + i, score: { 1: S, 3: S + 1, 5: S + 2, 7: S + 3 } };
export function faces(id) {
  const c = CARD[id];
  if (c.kind === 'item') return [CELL.item(c.type), CELL.itemBack];
  if (c.kind === 'cat') return [CELL.cat(id - CAT_IDS[0]), CELL.catBack];
  return [CELL.score[c.sides[0]], CELL.score[c.sides[1]]];
}

function cardGeometry() {
  const r = .32, b = .013, w = CW / 2 - b, h = CH / 2 - b, s = new THREE.Shape(), q = r - b;
  s.moveTo(-w + q, -h); s.lineTo(w - q, -h); s.absarc(w - q, -h + q, q, -Math.PI / 2, 0); s.lineTo(w, h - q); s.absarc(w - q, h - q, q, 0, Math.PI / 2);
  s.lineTo(-w + q, h); s.absarc(-w + q, h - q, q, Math.PI / 2, Math.PI); s.lineTo(-w, -h + q); s.absarc(-w + q, -h + q, q, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: CT - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 5 });
  g.translate(0, 0, -(CT - 2 * b) / 2); g.rotateX(-Math.PI / 2);                 // 앞면 +y, 위쪽 -z
  const p = g.attributes.position, n = g.attributes.normal, side = new Float32Array(p.count), uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const ny = n.getY(i); side[i] = ny > .6 ? 0 : ny < -.6 ? 1 : 2; const u = p.getX(i) / CW + .5; uv[i * 2] = side[i] === 1 ? 1 - u : u; uv[i * 2 + 1] = .5 - p.getZ(i) / CH; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aSide', new THREE.BufferAttribute(side, 1)); return g;
}

const _m = new THREE.Matrix4(), _s = new THREE.Vector3(1, 1, 1), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export class Cards {
  constructor(stage, atlas, linen) {
    this.stage = stage; const N = this.N = POOL2 + CAT_IDS.length, g = cardGeometry();
    this.cells = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); g.setAttribute('iCell', this.cells);
    this.fx = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); g.setAttribute('iFx', this.fx);
    atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = Math.min(stage.quality.aniso, stage.renderer.capabilities.getMaxAnisotropy()); atlas.minFilter = THREE.LinearMipmapLinearFilter;
    linen.wrapS = linen.wrapT = THREE.RepeatWrapping;
    const mat = new THREE.MeshPhysicalMaterial({ map: atlas, normalMap: linen, normalScale: new THREE.Vector2(.10, .10), roughness: .56, clearcoat: .16, clearcoatRoughness: .42 });
    mat.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSide; attribute vec2 iCell; attribute float iFx; varying vec2 vC; varying float vS; varying float vFx; flat varying float vCell;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvC=uv; vS=aSide; vFx=iFx; vCell=aSide>.5&&aSide<1.5?iCell.y:iCell.x;\n#ifdef USE_NORMALMAP\nvNormalMapUv=uv*vec2(7.,9.8);\n#endif');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vC; varying float vS; varying float vFx; flat varying float vCell;')
        .replace('#include <map_fragment>', `
          float cell=floor(vCell+.5); vec2 cu=clamp(vC,vec2(.003),vec2(.997));
          vec2 auv=vec2((mod(cell,${ATLAS_COLS}.)+cu.x)/${ATLAS_COLS}., 1.-(floor(cell/${ATLAS_COLS}.)+1.-cu.y)/${ATLAS_ROWS}.);
          vec4 tx=texture2D(map,auv); vec3 paper=vec3(.86,.83,.77);
          diffuseColor.rgb*=vS>1.5?paper:tx.rgb; diffuseColor.rgb*=1.+vFx;`);
    };
    this.mesh = new THREE.InstancedMesh(g, mat, N); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    // 접촉 그림자 / 테두리: 둥근 사각형 거리장 셰이더
    const quad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const soft = (count, order) => {
      const q = quad.clone(), P = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4), C = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4), Z = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2);
      q.setAttribute('iP', P); q.setAttribute('iC', C); q.setAttribute('iZ', Z);              // iP: 번짐, 선굵기(0이면 채움), 모서리
      const m = new THREE.InstancedMesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
        vertexShader: 'attribute vec4 iP; attribute vec4 iC; attribute vec2 iZ; varying vec2 vP; varying vec4 vQ; varying vec4 vCol; varying vec2 vZ; void main(){ vZ=iZ; vQ=iP; vCol=iC; vec2 e=iZ+vec2(iP.x*2.+iP.y+.1); vP=position.xz*2.*e; vec4 w=instanceMatrix*vec4(vP.x,0.,vP.y,1.); gl_Position=projectionMatrix*viewMatrix*w; }',
        fragmentShader: 'varying vec2 vP; varying vec4 vQ; varying vec4 vCol; varying vec2 vZ; void main(){ vec2 q=abs(vP)-vZ+vQ.z; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-vQ.z; if(vQ.y>0.) d=abs(d)-vQ.y; float a=1.-smoothstep(-vQ.x,vQ.x,d); if(vQ.w>0.){ float s=(abs(q.x)>abs(q.y)?vP.y:vP.x); a*=smoothstep(.42,.5,abs(fract(s/vQ.w)-.5)*2.); } gl_FragColor=vec4(vCol.rgb,vCol.a*a); #include <colorspace_fragment>\n}'.replace('#include <colorspace_fragment>', '\n#include <colorspace_fragment>'),
      }), count); m.frustumCulled = false; m.renderOrder = order; Object.assign(m.userData, { P, C, Z }); return m;
    };
    this.shadow = soft(N, 1); this.halo = soft(64, 2); this.halo.count = 0;
    this.list = []; this.byId = new Map();
    for (let i = 0; i < N; i++) {
      const c = { i, id: i < 108 ? i + 1 : null, pos: new THREE.Vector3(0, -50, 0), quat: new THREE.Quaternion(), ground: 0, lift: 0, liftTo: 0, vis: false, fx: 0, tw: null, zone: null };
      const f = i < 108 ? faces(i + 1) : i < POOL2 ? [0, 0] : [1, 1]; this.cells.setXY(i, ...f); this.list.push(c); if (c.id) this.byId.set(c.id, c);
      this.mesh.setMatrixAt(i, ZERO); this.shadow.setMatrixAt(i, ZERO);
    }
    this.poolItem = this.list.slice(108, POOL2); this.poolCat = this.list.slice(POOL2);
    this.group = new THREE.Group(); this.group.add(this.mesh, this.shadow, this.halo); stage.scene.add(this.group); this.halos = []; this.time = 0;
  }
  static quat(yaw, up, out = new THREE.Quaternion()) { out.setFromAxisAngle(_v.set(0, 1, 0), yaw); if (!up) out.multiply(_q.setFromAxisAngle(_v.set(0, 0, 1), Math.PI)); return out; }
  set(c, p, vis = true) { c.pos.set(p.x, p.y, p.z); Cards.quat(p.yaw, p.up, c.quat); c.ground = p.y; c.rest = p; c.vis = vis; c.tw = null; c.dirty = true; }
  update(dt) {
    this.time += dt; let moved = false; const { P, C, Z } = this.shadow.userData;
    for (const c of this.list) {
      if (c.tw) { c.tw(dt); c.dirty = true; }
      if (Math.abs(c.liftTo - c.lift) > .002) { c.lift += (c.liftTo - c.lift) * Math.min(1, dt * 14); c.dirty = true; } else if (c.lift !== c.liftTo) { c.lift = c.liftTo; c.dirty = true; }
      if (!c.dirty) continue; c.dirty = false; moved = true;
      if (!c.vis) { this.mesh.setMatrixAt(c.i, ZERO); this.shadow.setMatrixAt(c.i, ZERO); continue; }
      _v.copy(c.pos); _v.y += c.lift; _m.compose(_v, c.quat, _s); this.mesh.setMatrixAt(c.i, _m); this.fx.setX(c.i, c.fx);
      const h = Math.max(0, _v.y - c.ground); _o.set(0, 0, -1).applyQuaternion(c.quat); const yaw = Math.atan2(-_o.x, -_o.z), up = Math.abs(_d.set(0, 1, 0).applyQuaternion(c.quat).y);
      _m.makeRotationY(yaw); _m.setPosition(_v.x + h * .22, c.ground - CT / 2 - .003, _v.z - h * .18); this.shadow.setMatrixAt(c.i, _m);
      const blur = .14 + h * .20; P.setXYZW(c.i, blur, 0, .35, 0); Z.setXY(c.i, CW / 2 * Math.max(.12, up) - blur * .15, CH / 2 - blur * .15); C.setXYZW(c.i, .10, .055, .03, .34 / (1 + h * .55));
    }
    if (moved) { this.mesh.instanceMatrix.needsUpdate = this.shadow.instanceMatrix.needsUpdate = this.fx.needsUpdate = P.needsUpdate = C.needsUpdate = Z.needsUpdate = true; }
    if (this.halos.length || this.halo.count) {
      const u = this.halo.userData, pulse = .5 + .5 * Math.sin(this.time * 3.2); let k = 0;
      for (const h of this.halos) {
        if (k >= 64) break; const c = h.card, hw = h.w ?? CW, hh = h.h ?? CH;
        if (c) { _v.copy(c.pos); _v.y = c.ground + .01 - CT / 2 + (h.above ? .06 : 0); _o.set(0, 0, -1).applyQuaternion(c.quat); _m.makeRotationY(Math.atan2(-_o.x, -_o.z)); _m.setPosition(_v); }
        else { _m.makeRotationY(h.yaw || 0); _m.setPosition(h.x, h.y, h.z); }
        this.halo.setMatrixAt(k, _m); const col = h.color || HALO; u.P.setXYZW(k, h.fill ? .5 : .10, h.fill ? 0 : h.t ?? .17, h.r ?? .42, h.dash || 0); u.Z.setXY(k, hw / 2 + (h.fill ? 0 : .20), hh / 2 + (h.fill ? 0 : .20)); u.C.setXYZW(k, col.r, col.g, col.b, (h.a ?? .95) * (h.still ? 1 : .62 + .38 * pulse)); k++;
      }
      this.halo.count = k; this.halo.instanceMatrix.needsUpdate = u.P.needsUpdate = u.C.needsUpdate = u.Z.needsUpdate = true; if (k) moved = true;
    }
    if (moved) this.stage.invalidate(); return moved;
  }
  // 광선에 맞은 가장 가까운 카드
  pick(ray, filter) {
    let best = null, bt = 1e9;
    for (const c of this.list) {
      if (!c.vis || (filter && !filter(c))) continue;
      _q.copy(c.quat).invert(); _v.copy(c.pos); _v.y += c.lift; _o.copy(ray.origin).sub(_v).applyQuaternion(_q); _d.copy(ray.direction).applyQuaternion(_q);
      if (Math.abs(_d.y) < 1e-6) continue; const t = -_o.y / _d.y; if (t < 0 || t >= bt) continue;
      if (Math.abs(_o.x + _d.x * t) <= CW / 2 && Math.abs(_o.z + _d.z * t) <= CH / 2) { bt = t; best = c; }
    }
    return best && { card: best, t: bt };
  }
}
const HALO = new THREE.Color('#f7941d');
export const COL = { gold: HALO, red: new THREE.Color('#d4533d'), green: new THREE.Color('#8fd6b4'), cream: new THREE.Color('#fff3d2') };
