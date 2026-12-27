// 룰북 열람: 넓은 화면은 두 쪽, 좁은 화면은 한 쪽씩
import { modal, closeModal } from './dom.js';
import { snd } from './audio.js';
export function openBook(page = 1) {
  const wide = innerWidth > innerHeight * 1.15, N = 12; let p = wide ? (page <= 1 ? 1 : page - page % 2) : page; const el = modal('', 'book' + (wide ? '' : ' one'));
  const src = i => `assets/rulebook/${String(i).padStart(2, '0')}.webp`, show = () => { const two = wide && p > 1 && p < N; el.innerHTML = `<img src="${src(p)}" alt="룰북 ${p}쪽">${two ? `<img src="${src(p + 1)}" alt="룰북 ${p + 1}쪽">` : ''}<div class="nav"><button class="btn p" data-d="-1" ${p <= 1 ? 'disabled' : ''}>이전</button><span>${two ? `${p}-${p + 1}` : p} / ${N}</span><button class="btn p" data-d="1" ${p >= N || (two && p + 1 >= N) ? 'disabled' : ''}>다음</button><button class="btn" data-d="0">덮기</button></div>`; };
  const go = d => { const q = wide ? (d > 0 ? (p === 1 ? 2 : p + 2) : (p === 2 ? 1 : p - 2)) : p + d; if (q < 1 || q > N) return; p = q; snd.play('page'); show(); };
  el.onclick = e => { const b = e.target.closest('button'); if (b) { +b.dataset.d ? go(+b.dataset.d) : closeModal(); } else if (e.target.tagName === 'IMG') go(e.clientX > innerWidth / 2 ? 1 : -1); else if (e.target === el) closeModal(); };
  const key = e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); }; addEventListener('keydown', key); document.querySelector('#modal').onclose2 = () => { removeEventListener('keydown', key); snd.play('bookClose'); };
  let sx = 0; el.ontouchstart = e => { sx = e.touches[0].clientX; }; el.ontouchend = e => { const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 50) go(d < 0 ? 1 : -1); }; snd.play('bookOpen'); show();
}
