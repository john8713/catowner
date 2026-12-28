// 게임 중 최소한의 화면 글자: 안내 천 라벨, 행동 버튼, 카드 옆 꼬리표, 도구 단추
import { $, PAW, esc } from './dom.js';
import { ATLAS_COLS, ATLAS_ROWS } from '../render/cards.js';
import { SEAT } from '../render/table.js';
const I = {
  home: '<svg viewBox="0 0 24 24"><path d="M4 11.5 12 5l8 6.5M6.5 10v9h11v-9"/></svg>',
  seat: '<svg viewBox="0 0 24 24"><rect x="3.5" y="13" width="17" height="7" rx="1.6"/><rect x="8.5" y="4" width="7" height="5" rx="1.2"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M12 6.5C10 5 7 4.6 4 5v13c3-.4 6 0 8 1.5 2-1.5 5-1.9 8-1.5V5c-3-.4-6 0-8 1.5zm0 0v13"/></svg>',
  log: '<svg viewBox="0 0 24 24"><path d="M6 4h12v16H6zM9 9h6M9 12.5h6M9 16h3.5"/></svg>',
  menu: '<svg viewBox="0 0 24 24"><path d="M5 7h14M5 12h14M5 17h14"/></svg>',
};
export const hud = {
  init(on) { $('#tools').innerHTML = [['home', '기본 시점으로'], ['seat', '다른 집사 자리 보기'], ['book', '룰북 보기'], ['log', '게임 기록'], ['menu', '메뉴']].map(([k, t]) => `<button type="button" data-k="${k}" title="${t}" aria-label="${t}">${I[k]}</button>`).join(''); $('#tools').onclick = e => { const b = e.target.closest('button'); b && on(b.dataset.k); }; },
  show(v) { $('#hud').hidden = !v; },
  prompt(main, sub = '', cat = 3) { const p = $('#prompt'); p.style.setProperty('--c', SEAT[cat].c); p.querySelector('.dot').innerHTML = PAW; $('#p-main').textContent = main; $('#p-sub').textContent = sub; },
  acts(list = []) { const a = $('#acts'); a.innerHTML = list.map((b, i) => `<button type="button" class="btn ${b.c || ''}" data-i="${i}" ${b.off ? 'disabled' : ''}>${esc(b.t)}</button>`).join(''); a.onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) list[b.dataset.i].f(); }; },
  // 카드 옆에 붙는 꼬리표
  tag(o) { const t = $('#tag'); this.anchor = o; if (!o) { t.hidden = true; return; } t.hidden = false; t.innerHTML = o.f ? `<button type="button" class="btn ${o.c || ''}">${esc(o.t)}</button>` : `<p>${esc(o.t)}</p>`; t.onclick = o.f ? () => o.f() : null; t.style.pointerEvents = o.f ? 'auto' : 'none'; },
  place(x, y, w, h) { const t = $('#tag'), r = t.offsetWidth / 2 + 8; t.style.left = Math.max(r, Math.min(w - r, x)) + 'px'; t.style.top = Math.max(t.offsetHeight + 6, Math.min(h - 6, y)) + 'px'; },
  peek(cell, src, right) {
    const p = $('#peek');
    if (cell == null) { p.classList.remove('on'); return; }
    const col = cell % ATLAS_COLS, row = Math.floor(cell / ATLAS_COLS);
    p.style.backgroundImage = `url("${src}")`;
    p.style.backgroundSize = `${ATLAS_COLS * 100}% ${ATLAS_ROWS * 100}%`;
    p.style.backgroundPosition = `${100 * col / (ATLAS_COLS - 1)}% ${100 * row / (ATLAS_ROWS - 1)}%`;
    p.classList.toggle('r', !!right);
    p.classList.add('on');
  },
  async shout(t, s = '', cat = 4, ms = 1300) { const d = document.createElement('div'); d.className = 'shout'; d.style.setProperty('--c', SEAT[cat].c); d.innerHTML = `<b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}`; document.body.append(d); requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('on'))); await new Promise(r => setTimeout(r, ms)); d.classList.remove('on'); setTimeout(() => d.remove(), 260); },
};
