import assert from 'node:assert/strict';
import { create, apply, actor, adoptable, handLimit, publicView, canAdopt, ranking, RuleError } from '../public/js/game/engine.js';
import { choose } from '../public/js/game/ai.js';
import { CARD, SETUP, SCORE_FACES } from '../public/js/game/data.js';
const seats = (n, lv = []) => Array.from({ length: n }, (_, i) => ({ name: 'P' + i, kind: 'ai', level: lv[i] ?? 2 }));
const T = (type, k = 0) => CARD.filter(c => c?.kind === 'item' && c.type === type)[k].id;
const cat = name => CARD.find(c => c?.name === name && c.kind === 'cat').id;
const err = (f, re) => assert.throws(f, e => e instanceof RuleError && re.test(e.message));
const [F, L, TOY, H, W, S, N, C, B] = [0, 1, 2, 3, 4, 5, 6, 7, 8];
let ok = 0; const test = (name, f) => { f(); ok++; console.log('  통과  ' + name); };

test('구성: 물품 59(사료·화장실 12, 나머지 5), 고양이 20, 점수 10+19, 모두 108', () => {
  assert.equal(CARD.length - 1, 108); assert.equal(CARD.filter(c => c?.kind === 'item').length, 59); assert.equal(CARD[60].name, '망고'); assert.equal(CARD[79].name, '까미'); for (let t = 0; t < 9; t++) assert.equal(CARD.filter(c => c?.type === t).length, t < 2 ? 12 : 5); assert.equal(CARD.filter(c => c?.sides?.[0] === 1).length, 10);
  for (let b = 0; b < 5; b++) assert.deepEqual(CARD.filter(c => c?.breed === b).map(c => c.pts), [3, 5, 5, 8]);
  for (const c of CARD) if (c?.kind === 'cat') assert.equal(c.need.length, { 3: 3, 5: 4, 8: 5 }[c.pts]);
});
test('카드 v7: 물품 그림 41종과 바뀐 고양이 조건', () => { assert.equal(new Set(CARD.filter(c => c?.kind === 'item').map(c => c.art)).size, 41); for (const k of ['연어맛', '참치맛', '닭고기맛', '민트색', '분홍색', '하늘색']) assert.equal(CARD.filter(c => c?.look === k).length, 4); const need = { 치토: [S, N], 고등이: [N, TOY], 두부: [N, C], 모찌: [S, C], 무늬: [B, N], 콩이: [C, B], 밤이: [C, H] }; for (const k in need) assert.deepEqual(CARD[cat(k)].need, [F, L, ...need[k]]); });
test('준비: 인원별 공개 장수와 손패 3장', () => { for (const n of [2, 3, 4, 5]) { const { state: s } = create({ seats: seats(n), seed: n }); assert.equal(s.cats.length, SETUP[n].open); assert.equal(s.market.length, SETUP[n].open); assert(s.players.every(p => p.items.length === 3)); } assert.equal(SETUP[2].hand, 10); assert.equal(SETUP[5].hand, 8); });

// 상황을 직접 만들어 확인
function scene(n, o) {
  const { state: s } = create({ seats: seats(n), seed: 5, start: 0 });
  const used = new Set([...(o.market || []), ...(o.hands || []).flat()]), rest = CARD.filter(c => c?.kind === 'item' && !used.has(c.id)).map(c => c.id);
  s.players.forEach((p, i) => p.items = [...(o.hands?.[i] || [])]); s.market = o.market ? [...o.market] : rest.splice(0, SETUP[n].open); s.itemDeck = rest; s.discard = [];
  s.cats = o.cats.map(cat); s.catDeck = CARD.filter(c => c?.kind === 'cat' && !o.cats.includes(c.name) && !(o.next || []).includes(c.name) && !(o.own || []).flat().includes(c.name)).map(c => c.id).concat((o.next || []).map(cat).reverse());
  (o.own || []).forEach((l, i) => s.players[i].cats = l.map(cat)); return s;
}
test('5쪽 일반 구매: 왼쪽으로 밀고 오른쪽 보충', () => { const m = [T(F), T(TOY), T(B)], s = scene(3, { cats: ['택이', '구름', '뭉치'], market: m, hands: [[], [], []] }); const top = s.itemDeck.at(-1); apply(s, 0, { type: 'buy', slot: 1 }); assert.deepEqual(s.market, [m[0], m[2], top]); assert.deepEqual(s.players[0].items, [m[1]]); });
test('5쪽 랜덤 배송: 1장 버리고 2장, 맨 왼쪽 진열품 버림', () => { const m = [T(F), T(TOY), T(B)], s = scene(3, { cats: ['택이', '구름', '뭉치'], market: m, hands: [[T(S)], [], []] }); apply(s, 0, { type: 'deliver', card: T(S) }); assert.equal(s.players[0].items.length, 2); assert.deepEqual(s.discard, [T(S), m[0]]); assert.deepEqual(s.market.slice(0, 2), [m[1], m[2]]); assert.equal(s.market.length, 3); });
test('손패가 없으면 랜덤 배송 불가, 한 차례에 한 번만', () => { const s = scene(3, { cats: ['택이', '구름', '뭉치'], hands: [[], [], []] }); err(() => apply(s, 0, { type: 'deliver', card: T(S) }), /버릴 카드/); apply(s, 0, { type: 'buy', slot: 0 }); err(() => apply(s, 0, { type: 'buy', slot: 0 }), /한 번만/); err(() => apply(s, 1, { type: 'end' }), /다른 집사/); });
test('9쪽 예시 그대로: 망고 3점 -> 호박 간택 7점 + 물품 1장', () => {
  const s = scene(4, { cats: ['망고', '구름', '뭉치', '단풍'], next: ['호박', '까미'], market: [T(TOY), T(S), T(N), T(C)], hands: [[T(F), T(L), T(F, 1), T(L, 1), T(H), T(W)], [], [], []] });
  apply(s, 0, { type: 'buy', slot: 0 }); const e = apply(s, 0, { type: 'adopt', slot: 0 });
  assert.equal(s.players[0].points, 3); assert.equal(s.phase, 'select'); assert.equal(actor(s), 0); assert(e.some(x => x.e === 'selAsk' && x.seat === 0));
  const e2 = apply(s, 0, { type: 'adopt' }); assert.equal(s.players[0].points, 10); assert.deepEqual(s.players[0].scores.map(x => x[1]), [3, 7]);
  assert(e2.findIndex(x => x.e === 'draw' && x.why === 'merge') < e2.findIndex(x => x.e === 'catRefill')); assert.equal(s.players[0].items.length, 1); assert.equal(s.turn, 1);
});
test('8쪽 예시: 봄이 간택받으면 다음은 봄부터, 끝나면 나리의 다음 준', () => {
  const s = scene(4, { cats: ['망고', '구름', '뭉치', '단풍'], next: ['설기', '감자', '택이'], market: [T(TOY), T(S), T(C), T(C, 1)], hands: [[T(F), T(L)], [T(F, 1), T(L, 1), T(H)], [T(F, 2), T(L, 2), T(H, 1), T(F, 4), T(L, 4), T(N)], []] });
  apply(s, 0, { type: 'buy', slot: 0 }); apply(s, 0, { type: 'adopt', slot: 0 }); assert.equal(actor(s), 1); apply(s, 1, { type: 'pass' }); assert.equal(actor(s), 2); apply(s, 2, { type: 'adopt' }); assert.equal(s.sel.by, 2); assert.equal(actor(s), 2); assert.deepEqual(s.sel.order, [2, 3, 0, 1]);
  apply(s, 2, { type: 'adopt' }); assert.equal(s.players[2].cats.length, 2); assert.equal(s.phase, 'action'); assert.equal(s.turn, 1);
});
const pick = (hand, next) => { const s = scene(3, { cats: ['망고', '구름', '뭉치'], next: [next, '까미'], market: [T(TOY), T(C), T(C, 1)], hands: [[T(F), T(L)], hand, []] }); apply(s, 0, { type: 'buy', slot: 0 }); apply(s, 0, { type: 'adopt', slot: 0 }); return s; };
test('간택: 사료·화장실이 있으면 다른 한 장은 모자라도 됨, 가진 것은 모두 냄', () => {
  const s = pick([T(F, 1), T(L, 1), T(H), T(N)], '호박'); assert.equal(actor(s), 1); const e = apply(s, 1, { type: 'adopt' }).find(x => x.e === 'adopt'); assert.deepEqual(e.lack, [W]); assert.deepEqual(s.players[1].items, [T(N)]); assert.equal(s.players[1].points, 5);
});
test('간택: 사료나 화장실이 없거나 두 장이 모자라면 안 됨', () => { assert.notEqual(pick([T(F, 1), T(H), T(W)], '호박').phase, 'select'); assert.notEqual(pick([T(L, 1), T(H), T(W)], '호박').phase, 'select'); assert.notEqual(pick([T(F, 1), T(L, 1)], '호박').phase, 'select'); assert.equal(pick([T(F, 1), T(L, 1)], '설기').phase, 'select'); });
test('자기 차례 입양에는 완화가 없음', () => { const s = scene(3, { cats: ['호박', '구름', '뭉치'], market: [T(S), T(C), T(C, 1)], hands: [[T(F), T(L), T(H)], [], []] }); apply(s, 0, { type: 'buy', slot: 0 }); err(() => apply(s, 0, { type: 'adopt', slot: 0 }), /모자라요/); });
test('10쪽: 네 번째 입양은 간택을 건너뛰고 시작 직전까지만 진행, 합사 물품 없음', () => {
  const s = scene(4, { cats: ['망고', '구름', '뭉치', '단풍'], own: [[], ['호박', '설기', '후추']], next: ['보리'], market: [T(TOY), T(S), T(C), T(C, 1)], hands: [[], [T(F), T(L)], [T(F, 1), T(L, 1), T(S, 1)], []] });
  s.turn = 1; apply(s, 1, { type: 'buy', slot: 0 }); const e = apply(s, 1, { type: 'adopt', slot: 0 });
  assert.equal(s.players[1].points, 5); assert.equal(s.players[1].items.length, 0); assert(!e.some(x => x.e === 'selStart')); assert.equal(s.endBy, 1); assert.equal(s.turn, 2);
  apply(s, 2, { type: 'buy', slot: 0 }); const e2 = apply(s, 2, { type: 'adopt', slot: 0 }); assert(!e2.some(x => x.e === 'selStart')); assert.equal(s.turn, 3);
  apply(s, 3, { type: 'buy', slot: 0 }); apply(s, 3, { type: 'end' }); assert.equal(s.phase, 'over');
});
test('네 마리를 모은 사람은 물품만 가져감', () => { const s = scene(3, { cats: ['망고', '구름', '뭉치'], own: [['호박', '설기', '후추', '보리']], hands: [[T(F), T(L), T(TOY)], [], []] }); s.endBy = 0; apply(s, 0, { type: 'buy', slot: 0 }); err(() => apply(s, 0, { type: 'adopt', slot: 0 }), /네 마리/); });
test('손패 정리: 초과한 만큼만', () => { const h = [0, 1, 2, 3, 4, 5, 6, 7].map(i => T(F, i)), s = scene(3, { cats: ['택이', '구름', '뭉치'], market: [T(L), T(L, 1), T(L, 2)], hands: [h, [], []] }); apply(s, 0, { type: 'buy', slot: 0 }); apply(s, 0, { type: 'end' }); assert.equal(s.phase, 'trim'); err(() => apply(s, 0, { type: 'trim', cards: [] }), /1장/); apply(s, 0, { type: 'trim', cards: [h[0]] }); assert.equal(s.turn, 1); });
test('더미가 비면 버린 물품을 섞음', () => { const s = scene(3, { cats: ['택이', '구름', '뭉치'], hands: [[T(S)], [], []] }); s.discard = s.itemDeck.splice(1); const e = apply(s, 0, { type: 'deliver', card: T(S) }); assert(e.some(x => x.e === 'reshuffle')); assert.equal(s.players[0].items.length, 2); });
test('동점이면 고양이 수, 그것도 같으면 공동 승리', () => { const s = scene(3, { cats: ['택이', '구름', '뭉치'], own: [['망고'], ['설기', '후추'], ['보리', '감자']] }); s.players.forEach(p => p.points = 10); assert.deepEqual(ranking(s).map(r => [r.seat, r.rank]), [[1, 1], [2, 1], [0, 3]]); });
test('온라인용 상태에는 더미 순서가 없음', () => { const v = publicView(create({ seats: seats(3) }).state); assert(!('itemDeck' in v || 'rng' in v || 'seed' in v || 'catDeck' in v)); });

test('5점/7점 카드가 떨어져도 점수가 맞음', () => { const s = scene(3, { cats: ['호박', '구름', '뭉치'], market: [T(TOY), T(S), T(C)], hands: [[T(F), T(L), T(H), T(W)], [], []] }); s.s57 = []; apply(s, 0, { type: 'buy', slot: 0 }); apply(s, 0, { type: 'adopt', slot: 0 }); assert.equal(s.players[0].points, 5); assert.deepEqual(s.players[0].scores.map(x => x[1]), [3, 1, 1]); });

function check(s) {
  const all = [...s.itemDeck, ...s.market, ...s.discard, ...s.players.flatMap(p => p.items)]; assert.equal(new Set(all).size, 59); assert.equal(all.length, 59);
  const c = [...s.catDeck, ...s.cats.filter(Boolean), ...s.players.flatMap(p => p.cats)]; assert.equal(new Set(c).size, 20); assert.equal(c.length, 20);
  assert.equal(s.s13.length + s.s57.length + s.players.flatMap(p => p.scores).length, 29);
  for (const p of s.players) { assert.equal(p.points, p.scores.reduce((a, x) => a + x[1], 0)); assert(p.cats.length <= 4); }
}
export function play(n, lv, seed) {
  const { state: s } = create({ seats: seats(n, lv), seed }); let k = 0, r = seed;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  while (s.phase !== 'over') { const a = actor(s), v = publicView(s), act = choose(v, a, s.seats[a].level, rnd); apply(s, a, act); check(s); assert(++k < 3000, '끝나지 않는 판'); }
  return s;
}
test('자동 대전 1,200판: 카드가 사라지거나 늘지 않고 모두 끝남', () => {
  for (const n of [2, 3, 4, 5]) { let t = 0, q = 0; for (let i = 1; i <= 300; i++) { const s = play(n, [1, 2, 3, 2, 1], i * 7 + n); t += s.round; q += s.result[0].points; } console.log(`        ${n}인 평균 ${(t / 300).toFixed(1)}라운드, 1등 평균 ${(q / 300).toFixed(1)}점`); }
});
test('AI 난이도 차이', () => {
  for (const [a, b] of [[3, 2], [2, 1], [3, 1]]) { let w = 0; const G = 600; for (let i = 1; i <= G; i++) { const lv = i % 2 ? [a, b] : [b, a], s = play(2, lv, i * 13 + 1), top = s.result.filter(r => r.rank === 1); for (const r of top) if (lv[r.seat] === a) w += 1 / top.length; } console.log(`        난이도 ${a} vs ${b}: 승률 ${(w / G * 100).toFixed(0)}%`); assert(w / G > .52); }
});
console.log(`\n${ok}개 항목 모두 통과`);
