// 카드 데이터 (2026-12-28 밸런스 조정: 사료·화장실 14->12, 나머지 물품 4->5, 1점/3점 12->10, 5점/7점 20->19, 전체 108장 유지)
// 카드 번호는 물품 1~59, 고양이 60~79, 점수 80~108
export const DECK_V = 3;             // 카드 구성이 바뀔 때마다 올림. 예전 구성의 저장 파일을 걸러냄
// [기호, 이름, 장수]. 같은 물품은 모두 같은 그림
export const ITEMS = [
  ['food', '사료', 12], ['litter', '화장실', 12], ['toy', '장난감', 5], ['house', '숨숨집', 5], ['tower', '캣타워', 5],
  ['scratch', '스크래처', 5], ['snack', '간식', 5], ['cushion', '방석', 5], ['box', '택배 상자', 5],
].map(([key, name, n]) => ({ key, name, n }));
export const BREEDS = ['치즈냥', '하양냥', '고등어냥', '삼색냥', '턱시도냥'];
const F = 0, L = 1, T = 2, H = 3, W = 4, S = 5, N = 6, C = 7, B = 8;
const CATS = [
  ['망고', 3, [F, L, T]], ['호박', 5, [F, L, H, W]], ['치토', 5, [F, L, S, N]], ['택이', 8, [F, L, C, B, T]],
  ['설기', 3, [F, L, H]], ['솜이', 5, [F, L, W, S]], ['두부', 5, [F, L, N, C]], ['구름', 8, [F, L, B, T, H]],
  ['후추', 3, [F, L, W]], ['고등이', 5, [F, L, N, T]], ['무늬', 5, [F, L, B, N]], ['뭉치', 8, [F, L, T, H, W]],
  ['보리', 3, [F, L, S]], ['모찌', 5, [F, L, S, C]], ['나비', 5, [F, L, B, T]], ['단풍', 8, [F, L, H, W, S]],
  ['감자', 3, [F, L, N]], ['콩이', 5, [F, L, C, B]], ['밤이', 5, [F, L, C, H]], ['까미', 8, [F, L, W, S, N]],
];
export const CARD = [null];          // CARD[1..108]
ITEMS.forEach((it, type) => { for (let i = 0; i < it.n; i++) CARD.push({ id: CARD.length, kind: 'item', type, name: it.name }); });
CATS.forEach(([name, pts, need], i) => CARD.push({ id: CARD.length, kind: 'cat', name, pts, need, breed: i >> 2, breedName: BREEDS[i >> 2] }));
for (let i = 0; i < 10; i++) CARD.push({ id: CARD.length, kind: 'score', sides: [1, 3] });
for (let i = 0; i < 19; i++) CARD.push({ id: CARD.length, kind: 'score', sides: [5, 7] });

export const ITEM_IDS = CARD.filter(c => c?.kind === 'item').map(c => c.id);
export const CAT_IDS = CARD.filter(c => c?.kind === 'cat').map(c => c.id);
export const S13_IDS = CARD.filter(c => c?.sides?.[0] === 1).map(c => c.id);
export const S57_IDS = CARD.filter(c => c?.sides?.[0] === 5).map(c => c.id);

// 룰북 4쪽 표
export const SETUP = { 2: { open: 3, hand: 10 }, 3: { open: 3, hand: 8 }, 4: { open: 4, hand: 8 }, 5: { open: 5, hand: 8 } };
export const START_ITEMS = 3, GOAL = 4, MERGE_BONUS = 2;
// 룰북 7쪽 표: 합계 점수 -> 점수 카드의 보이는 숫자
export const SCORE_FACES = { 3: [3], 5: [5], 7: [7], 8: [7, 1], 10: [7, 3] };

// 룰북 문장이 두 가지로 읽히는 곳만 모아 둔 스위치
export const RULES = {
  // 10쪽 "네 번째 입양 뒤에는 고양이를 보충해도 간택은 없어요."
  // false: 종료 예고 뒤에는 남은 차례에서도 간택이 없음 / true: 네 번째가 아닌 입양에는 간택이 계속 있음
  selectionAfterGoal: false,
  // 간택 완화 (2026-12-28): 간택 때는 사료·화장실만 꼭 있으면 나머지 물품은 이 장수까지 모자라도 됨. 0 이면 완화 없음
  selectionLack: 1,
  selectionMust: [0, 1],          // 간택 때도 꼭 있어야 하는 물품 (사료, 화장실)
};
