// 시작점: 에셋을 불러와 각 모듈을 조립
import * as THREE from '../vendor/three.js';
import { makeStage, pickQuality } from './render/stage.js';
import { Cards } from './render/cards.js';
import { Table, FONT } from './render/table.js';
import { Props } from './render/props.js';
import { Rig } from './render/camera.js';
import { advance, runTweens, speed } from './render/anim.js';
import { loadPhysics, Physics } from './physics/world.js';
import { Game } from './app/game.js';
import { menu } from './ui/menu.js';
import { snd } from './ui/audio.js';
import { $, store } from './ui/dom.js';

const settings = { vol: .7, mus: .45, speed: 1, cam: 1, q: null, ...store.get('settings', {}) };
const bar = (k, t) => { $('#load-b').style.width = k * 100 + '%'; if (t) $('#load-t').textContent = t; };
(async () => {
  try {
    const q = pickQuality(settings.q), stage = makeStage($('#gl'), q), TL = new THREE.TextureLoader(), base = 'assets/'; let n = 0; const N = 11, tick = p => p.then(v => { bar(++n / N); return v; }), tx = f => tick(TL.loadAsync(base + f));
    const [atlas, wood, woodN, woodR, felt, feltN, linen, cover, gltf] = await Promise.all([tx(q.atlas), tx('tex/wood.webp'), tx('tex/wood-n.webp'), tx('tex/wood-r.webp'), tx('tex/felt.webp'), tx('tex/felt-n.webp'), tx('tex/linen-n.webp'), tx('rulebook/01.webp'), tick(new THREE.GLTFLoader().loadAsync(base + 'models/cats.glb')), tick(loadPhysics()), tick(Promise.all([500, 700, 900].map(w => document.fonts.load(FONT(w), '집사가 될 고양 0123')))).catch(() => {})]);
    cover.colorSpace = THREE.SRGBColorSpace; cover.anisotropy = q.aniso; const phys = new Physics(), rig = new Rig(stage), cards = new Cards(stage, atlas, linen), table = new Table(stage, { wood, woodN, woodR, felt, feltN, linen, cover }), props = new Props(stage, phys, gltf);
    const game = new Game({ stage, cards, table, props, rig, phys, atlasUrl: base + q.atlas }), apply = () => { snd.volume(settings.vol); snd.music(settings.mus); speed.v = settings.speed; rig.auto = !!settings.cam; }; apply(); menu.init(game, settings, apply);
    stage.resize(); menu.title(); let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => game.resize(), 120); }); for (const k of ['pointerdown', 'pointerup', 'click', 'keydown']) addEventListener(k, () => snd.unlock(), { capture: true });
    const code = new URLSearchParams(location.search).get('room'); if (code) menu.net(code.toUpperCase().slice(0, 5));
    let last = performance.now(); const step = dt => { advance(dt); runTweens(dt); game.update(dt); }; const loop = t => { requestAnimationFrame(loop); const dt = Math.min(.05, (t - last) / 1000); last = t; step(dt); stage.render(); }; requestAnimationFrame(loop);
    // 다른 앱으로 갔다 와도 규칙 진행이 멈추지 않게 함
    setInterval(() => { if (document.hidden) { for (let i = 0; i < 10; i++) step(.05); last = performance.now(); } }, 500);
    document.addEventListener('contextlost', e => e.preventDefault(), true); $('#load').classList.add('off'); setTimeout(() => $('#load').remove(), 600); window.jipsa = { game, menu, stage, step };
  } catch (e) { console.error(e); bar(1, '게임을 열지 못했어요. 새로고침해 주세요. (WebGL을 지원하는 브라우저가 필요해요)'); }
})();
