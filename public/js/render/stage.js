// 렌더러·조명·환경·품질 설정
import * as THREE from '../../vendor/three.js';

export function makeStage(canvas, quality) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;   // 카드 인쇄색을 그대로 지키는 톤매핑
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 8, 900);

  // 큰 창이 있는 따뜻한 방 -> 반사·간접광용 환경맵
  const room = new THREE.Scene(), box = (w, h, d, x, y, z, c, e = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), e ? new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(e) }) : new THREE.MeshStandardMaterial({ color: c, roughness: 1 })); m.position.set(x, y, z); room.add(m); return m; };
  const wall = new THREE.Mesh(new THREE.BoxGeometry(60, 30, 60), new THREE.MeshStandardMaterial({ color: '#e9e0cf', roughness: 1, side: THREE.BackSide })); wall.position.y = 9; room.add(wall);
  box(60, .5, 60, 0, -5.8, 0, '#8a5f3c'); box(18, 13, .4, -12, 11, -29.5, '#fffaf2', 9); box(.7, 13, .8, -12, 11, -29.2, '#a8743f'); box(18, .7, .8, -12, 11, -29.2, '#a8743f');
  box(.4, 12, 14, -29.6, 11, 6, '#fff8ec', 6); box(16, .3, 16, 6, 23.6, 4, '#fff8ec', 3.2);
  box(12, 9, 2, 16, 2, -28, '#7c5230'); box(8, 5, 1.6, 16, 9, -28, '#4d7f61'); box(3, 18, 3, 27, 4, -20, '#5d7f4b'); box(2, 9, 16, 28, 2, 10, '#a65742');
  const lp = new THREE.PointLight('#fff1da', 900, 0, 2); lp.position.set(0, 18, 0); room.add(lp);
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(room, .035).texture;
  scene.environment = env; scene.environmentIntensity = .80; scene.background = env; scene.backgroundBlurriness = .38; scene.backgroundIntensity = .62;

  const key = new THREE.DirectionalLight('#fff7ec', 1.95); key.castShadow = true;
  key.shadow.mapSize.setScalar(quality.shadow); key.shadow.bias = -.0004; key.shadow.normalBias = .035; key.shadow.radius = 5; key.shadow.intensity = .82;
  const fill = new THREE.DirectionalLight('#e6ebf2', .50); scene.add(key, key.target, fill);

  const stage = {
    THREE, renderer, scene, camera, key, quality, dirty: 3,
    invalidate(n = 2) { this.dirty = Math.max(this.dirty, n); },
    frameShadow(b) {                                   // 그림자 범위를 테이블 크기에 맞춤
      const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, r = Math.hypot(b.x1 - b.x0, b.z1 - b.z0) / 2 + 8;
      key.target.position.set(cx, 0, cz); key.position.set(cx - 50, 108, cz + 34); fill.position.set(cx + 60, 70, cz - 40);
      const c = key.shadow.camera; c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 20; c.far = 260; c.updateProjectionMatrix(); this.invalidate();
    },
    resize() {
      const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality.dpr)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); this.invalidate(); return { w, h };
    },
    render() { if (this.dirty > 0) { this.dirty--; renderer.render(scene, camera); return true; } return false; },
  };
  return stage;
}

export function pickQuality(saved) {
  const mobile = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600;
  const Q = { high: { name: 'high', shadow: 4096, dpr: 2, atlas: 'cards-v5.webp', aniso: 16 }, mid: { name: 'mid', shadow: 2048, dpr: mobile ? 2 : 1.5, atlas: mobile ? 'cards-v5-half.webp' : 'cards-v5.webp', aniso: 8 }, low: { name: 'low', shadow: 1024, dpr: 1, atlas: 'cards-v5-half.webp', aniso: 4 } };
  try { const g = document.createElement('canvas').getContext('webgl2'); if (g && g.getParameter(g.MAX_TEXTURE_SIZE) < 5720) for (const k in Q) Q[k].atlas = 'cards-v5-half.webp'; g?.getExtension('WEBGL_lose_context')?.loseContext(); } catch {}
  return Q[saved] || (mobile ? Q.mid : Q.high);
}
