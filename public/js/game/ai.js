// AI 집사. 공개된 정보(손패·진열대·고양이·버린 물품)만 보고 판단하며 더미 순서는 보지 않습니다.
import { CARD, ITEMS, GOAL, MERGE_BONUS, CAT_IDS } from './data.js';
import { payment, canAdopt, isMerge, handLimit } from './engine.js';

export const LEVELS = { 1: '느긋한 집사', 2: '부지런한 집사', 3: '노련한 집사' };
export const W = { 1: { noise: 5, unseen: 0, deny: 0, wait: 0 }, 2: { noise: 1.8, unseen: .06, deny: 0, wait: .35 }, 3: { noise: 0, unseen: 0, deny: .22, wait: 1 } };

const counts = items => { const c = new Array(9).fill(0); for (const i of items) c[CARD[i].type]++; return c; };
function miss(cnt, need) { let m = 0; for (const t of need) if (!cnt[t]) m++; return m; }
const NEAR = [1, .60, .30, .12, .05, .02];

function unseenCats(s) {
  const seen = new Set([...s.cats.filter(Boolean), ...s.players.flatMap(p => p.cats)]); return CAT_IDS.filter(c => !seen.has(c));
}
// 손패의 잠재 가치
function handValue(s, seat, cnt, cats, w, unseen) {
  const val = c => CARD[c].pts + (isMerge(s, seat, c) ? MERGE_BONUS + 1 : 0); let v = [], u = 0;
  for (const c of cats) if (c) { const m = miss(cnt, CARD[c].need); v.push(val(c) * NEAR[m]); }
  v.sort((a, b) => b - a); let t = 0; v.forEach((x, i) => t += x * [1, .42, .22, .12, .08][i]);
  if (w.unseen && unseen.length) { for (const c of unseen) u += val(c) * NEAR[miss(cnt, CARD[c].need)] ** 1.15; t += u / unseen.length * w.unseen * 6; }
  // 짝이 되는 사료·화장실 여분은 다음 입양의 밑천
  t += .55 * Math.min(cnt[0], cnt[1], 3) + .12 * Math.min(cnt[0] + cnt[1], 6); return t;
}
function bestAdopt(s, seat, cnt, cats, w, unseen) {      // 지금 입양하는 것과 기다리는 것 비교
  const p = s.players[seat], left = GOAL - p.cats.length, hold = handValue(s, seat, cnt, cats, w, unseen); let best = { v: hold, slot: -1 };
  if (!left) return best;
  const lead = p.points - Math.max(0, ...s.players.filter((_, i) => i !== seat).map(o => o.points));
  cats.forEach((c, slot) => {
    if (!c || miss(cnt, CARD[c].need)) return;
    const pts = CARD[c].pts + (isMerge(s, seat, c) ? MERGE_BONUS : 0), after = [...cnt]; for (const t of CARD[c].need) after[t]--;
    let v = pts * 1.35 + 2.2 + (isMerge(s, seat, c) && left > 1 ? 1.2 : 0) + handValue(s, seat, after, cats.map((x, i) => i === slot ? null : x), w, unseen);
    if (w.wait) {
      if (pts <= 3 && left <= 2) v -= 2.4 * w.wait;                         // 자리가 얼마 없으면 3점은 아껴 둠
      if (left === 1) v += lead + pts > 0 ? 7 : lead + pts < 0 && s.endBy == null ? -9 : 0;   // 지는 판을 스스로 끝내지 않음
      if (s.endBy != null) v += pts * 2 + 5;                                // 마지막 차례
    }
    if (v > best.v) best = { v, slot, pts };
  });
  return best;
}
export function choose(s, seat, level = 2, rnd = Math.random) {
  const w = W[level] || W[2], p = s.players[seat], unseen = unseenCats(s), cats = s.cats, jit = () => (rnd() - .5) * 2 * w.noise;
  if (s.phase === 'select') {
    if (level === 1 && rnd() < .15) return { type: 'pass' };
    return bestAdopt(s, seat, counts(p.items), cats.map((c, i) => i === s.sel.slot ? c : c), w, unseen).slot === s.sel.slot || worthTaking(s, seat, w, unseen) ? { type: 'adopt' } : { type: 'pass' };
  }
  if (s.phase === 'adopt') {
    if (level === 1 && rnd() < .12) return { type: 'end' };
    const b = bestAdopt(s, seat, counts(p.items), cats, w, unseen); return b.slot >= 0 ? { type: 'adopt', slot: b.slot } : { type: 'end' };
  }
  if (s.phase === 'trim') {
    let items = [...p.items]; const out = [];
    while (items.length > handLimit(s)) {
      const kinds = [...new Set(items.map(i => CARD[i].type))];
      let b = null; for (const t of kinds) { const id = items.find(i => CARD[i].type === t), rest = items.filter(i => i !== id), v = handValue(s, seat, counts(rest), cats, w, unseen) + jit() * .3; if (!b || v > b.v) b = { v, id }; }
      out.push(b.id); items = items.filter(i => i !== b.id);
    }
    return { type: 'trim', cards: out };
  }
  // action: 진열대 구매와 랜덤 배송의 기대값 비교
  const cnt = counts(p.items), ev = c => bestAdopt(s, seat, c, cats, w, unseen).v; let best = null;
  const threat = t => {                                                      // 다음 사람들이 바로 입양하게 될 물품 가로채기
    if (!w.deny) return 0; let m = 0;
    for (let k = 1; k < s.n; k++) { const o = (seat + k) % s.n, q = s.players[o]; if (q.cats.length >= GOAL) continue; const oc = counts(q.items);
      for (const c of cats) if (c) { const need = CARD[c].need; if (!oc[t] && need.includes(t) && miss(oc, need) === 1) m = Math.max(m, CARD[c].pts / k); } }
    return m * w.deny;
  };
  s.market.forEach((id, slot) => { const c = [...cnt]; c[CARD[id].type]++; const v = ev(c) + threat(CARD[id].type) + jit(); if (!best || v > best.v) best = { v, a: { type: 'buy', slot } }; });
  if (p.items.length) {
    const pool = ITEMS.map(i => i.n); for (const i of [...s.market, ...s.discard, ...s.players.flatMap(q => q.items)]) pool[CARD[i].type]--;
    if (pool.reduce((a, b) => a + b, 0) < 2) for (const i of s.discard) pool[CARD[i].type]++;
    const N = pool.reduce((a, b) => a + b, 0);
    if (N > 1) for (const t of new Set(p.items.map(i => CARD[i].type))) {
      let v = 0; for (let a = 0; a < 9; a++) if (pool[a]) for (let b = a; b < 9; b++) { const pr = a === b ? pool[a] * (pool[a] - 1) / N / (N - 1) : 2 * pool[a] * pool[b] / N / (N - 1); if (pr <= 0) continue; const c = [...cnt]; c[t]--; c[a]++; c[b]++; v += pr * ev(c); }
      v += jit(); if (!best || v > best.v) best = { v, a: { type: 'deliver', card: p.items.find(i => CARD[i].type === t) } };
    }
  }
  return best?.a ?? { type: 'deliver', card: p.items[0] };
}
function worthTaking(s, seat, w, unseen) {      // 간택은 공짜 한 수. 자리와 순위에 손해가 없으면 받음
  const p = s.players[seat], c = s.sel.card, left = GOAL - p.cats.length, pts = CARD[c].pts + (isMerge(s, seat, c) ? MERGE_BONUS : 0);
  if (!w.wait) return true; const lead = p.points + pts - Math.max(0, ...s.players.filter((_, i) => i !== seat).map(o => o.points));
  if (left === 1) return lead > 0; return !(pts <= 3 && left === 2 && w.wait >= 1);
}
