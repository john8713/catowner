// 소리: 배경음악(곡을 이어서 재생)과 효과음(실제 녹음 묶음). 화면·규칙을 모름
import { SFX } from './sfx-map.js';
const base = new URL('../../assets/audio/', import.meta.url).href, SONGS = { title: ['bgm1'], game: ['bgm2', 'bgm3', 'bgm1'] };
let ac = null, out = null, mus = null, duck = null, buf = null, vol = .7, mvol = .5, el = null, src = null, list = [], at = 0, scene = null, tm = 0, asked = false;
const turnOf = {}, urls = {};
export const snd = {
  // 브라우저는 첫 터치·클릭 뒤에만 소리를 허락함
  unlock() {
    if (ac) { if (ac.state !== 'running') ac.resume?.().catch(() => {}); this.tune(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)(); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 6; lim.connect(ac.destination); out = ac.createGain(); out.gain.value = vol; out.connect(lim); mus = ac.createGain(); mus.gain.value = 0; duck = ac.createGain(); duck.connect(mus); mus.connect(ac.destination);
      fetch(base + 'sfx.wav').then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => { buf = b; }).catch(() => {}); this.tune();
    } catch { ac = null; }
  },
  volume(v) { vol = v; if (out) out.gain.value = v; },
  music(v) { mvol = v; if (mus) mus.gain.setTargetAtTime(v * 1.1, ac.currentTime, .25); if (!v) el?.pause(); else this.tune(); },
  play(k, v = 1, delay = 0) {
    const L = SFX[k]; if (!L || !ac || ac.state !== 'running' || !buf || !vol) return; const i = turnOf[k] = ((turnOf[k] ?? Math.floor(Math.random() * L.length)) + 1) % L.length, [t, d] = L[i], s = ac.createBufferSource(), g = ac.createGain(), tune = /^(turn|bell|point|merge|goal|no|win)$/.test(k);
    s.buffer = buf; s.playbackRate.value = tune ? 1 : k === 'meow' ? .84 + Math.random() * .24 : .94 + Math.random() * .12; g.gain.value = v * (tune ? 1 : .88 + Math.random() * .2) * 1.5; s.connect(g).connect(out); s.start(ac.currentTime + delay, t, d);
    if (/^(win|goal|merge|bell)$/.test(k)) { const n = ac.currentTime; duck.gain.cancelScheduledValues(n); duck.gain.setTargetAtTime(.32, n, .08); duck.gain.setTargetAtTime(1, n + d * .75, .9); }
  },
  // 장면에 맞는 곡 목록으로 부드럽게 넘어감
  scene(name) { if (scene === name) return; const first = scene === null; scene = name; list = [...SONGS[name]]; at = 0; if (name === 'game' && Math.random() < .5) [list[0], list[1]] = [list[1], list[0]]; if (first || !el) { this.tune(); return; } const e = el; clearTimeout(tm); if (duck) { const n = ac.currentTime; duck.gain.cancelScheduledValues(n); duck.gain.setTargetAtTime(.0001, n, .45); } tm = setTimeout(() => { if (el === e) { e.pause(); asked = false; duck?.gain.cancelScheduledValues(0); duck?.gain.setTargetAtTime(1, ac.currentTime, .3); this.song(); } }, 1700); },
  tune() { if (!ac || !scene || !mvol) return; mus.gain.setTargetAtTime(mvol * 1.1, ac.currentTime, .6); if (!asked) this.song(); else if (el?.paused && !el.ended && el.src && !document.hidden) el.play().catch(() => {}); },
  async song() {
    if (!ac || !mvol) return; asked = true; const name = list[at % list.length], me = scene; if (!el) { el = new Audio(); el.preload = 'auto'; src = ac.createMediaElementSource(el); src.connect(duck); el.onended = () => { at++; tm = setTimeout(() => this.song(), 2600); }; }
    try { urls[name] ??= URL.createObjectURL(await (await fetch(base + name + '.mp3')).blob()); if (scene !== me || list[at % list.length] !== name) return; el.src = urls[name]; if (!document.hidden) await el.play(); } catch { asked = false; }
  },
  get state() { return { ctx: ac?.state, sfx: !!buf, song: list[at % list.length], t: el?.currentTime ?? 0, playing: !!el && !el.paused, scene }; },
};
document.addEventListener('visibilitychange', () => { if (document.hidden) el?.pause(); else snd.tune(); });
