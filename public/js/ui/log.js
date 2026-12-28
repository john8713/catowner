// 진행 기록: 사건을 사람이 읽는 문장으로
import { $, esc, josa } from './dom.js';
import { CARD, ITEMS } from '../game/data.js';
import { SEAT } from '../render/table.js';
const nm = id => CARD[id].name, list = ids => { const m = new Map(); ids.forEach(i => m.set(nm(i), (m.get(nm(i)) || 0) + 1)); return [...m].map(([k, n]) => n > 1 ? `${k} ${n}장` : k).join(', '); };
export function lines(events, seats) {
  const out = []; let dr = null; const flush = () => { if (dr) { out.push({ s: dr.s, t: dr.why === 'merge' ? `형제 보너스로 ${josa(list(dr.c), '을/를')} 받았어요` : `배송으로 ${josa(list(dr.c), '을/를')} 받았어요` }); dr = null; } };
  for (const e of events) {
    if (e.e === 'draw') { if (dr && dr.s === e.seat && dr.why === e.why) dr.c.push(e.card); else { flush(); dr = { s: e.seat, why: e.why, c: [e.card] }; } continue; } if (e.e === 'reshuffle') { out.push({ t: '버린 물품을 섞어 새 더미를 만들었어요' }); continue; } flush();
    if (e.e === 'rolls') out.push({ s: e.start, t: '주사위가 가장 높아 먼저 시작해요' }); if (e.e === 'turn' && (e.round !== lines.r || out.r)) { out.push({ h: `${e.round}라운드${e.last ? ' (마지막)' : ''}`, r: e.round }); lines.r = e.round; }
    if (e.e === 'buy') out.push({ s: e.seat, t: `진열대에서 ${josa(nm(e.card), '을/를')} 가져왔어요` }); if (e.e === 'discard' && e.why !== 'adopt') out.push({ s: e.seat, t: e.why === 'trim' ? `손패를 정리해 ${josa(list(e.cards), '을/를')} 버렸어요` : `${josa(list(e.cards), '을/를')} 버리고 랜덤 배송을 시켰어요` });
    if (e.e === 'sweep') out.push({ t: `진열대 맨 왼쪽 ${josa(nm(e.card), '이/가')} 버려졌어요` }); if (e.e === 'adopt') out.push({ s: e.seat, t: `${josa(nm(e.card), '을/를')} ${e.chosen ? '간택으로 ' : ''}입양하고 ${e.pts}점${e.merge ? ' (형제 +2)' : ''}${e.lack?.length ? `, ${ITEMS[e.lack[0]].name} 없이` : ''}` });
    if (e.e === 'selPass' && e.why === 'pass') out.push({ s: e.seat, t: '간택을 다음 사람에게 넘겼어요' }); if (e.e === 'goal') out.push({ s: e.seat, t: '네 마리를 모두 모았어요. 마지막 차례예요' }); if (e.e === 'over') out.push({ h: '게임 끝' });
  } flush(); return out;
}
export function render(log, seats) { $('#log').innerHTML = `<h2>게임 기록<button class="cl" type="button">닫기</button></h2>` + log.map(l => l.h ? `<h3>${esc(l.h)}</h3>` : `<p style="--c:${l.s != null ? SEAT[seats[l.s].cat].c : '#7c5a49'}">${l.s != null ? `<b>${esc(seats[l.s].name)}</b> ` : ''}${esc(l.t)}</p>`).join(''); const el = $('#log'); el.querySelector('.cl').onclick = () => toggle(false); el.scrollTop = 1e6; }
export function toggle(v) { const el = $('#log'), on = v ?? !el.classList.contains('on'); el.classList.toggle('on', on); el.inert = !on; document.querySelector('[data-k=log]')?.classList.toggle('on', on); if (on) el.scrollTop = 1e6; return on; }
