// 순수 규칙 엔진. 화면·물리·네트워크를 전혀 모릅니다. 브라우저와 Cloudflare 서버가 같은 파일을 씁니다.
// apply(state, seat, action) -> events[]   (state 를 직접 바꾸고, 일어난 일을 순서대로 돌려줌)
import { CARD, ITEM_IDS, CAT_IDS, S13_IDS, S57_IDS, SETUP, START_ITEMS, GOAL, MERGE_BONUS, SCORE_FACES, RULES, DECK_V } from './data.js';

export class RuleError extends Error {}
const no = m => { throw new RuleError(m); };

function rand(s) {                    // mulberry32, 상태를 저장해 같은 판을 그대로 이어감
  s.rng = (s.rng + 0x6D2B79F5) | 0; let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function shuffle(s, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export function create({ seats, seed = (Math.random() * 2 ** 31) | 0, start = null }) {
  const n = seats.length; if (!SETUP[n]) no('2~5명이 함께할 수 있어요.');
  const s = {
    v: DECK_V, n, seed, rng: seed | 0, seats: seats.map(x => ({ ...x })), start: 0, turn: 0, round: 1, turnNo: 1,
    phase: 'action', itemDeck: [], catDeck: [], market: [], cats: [], discard: [], s13: [...S13_IDS], s57: [...S57_IDS],
    players: seats.map(() => ({ items: [], cats: [], scores: [], points: 0 })),
    sel: null, endBy: null, rolls: [], result: null, seq: 0,
  };
  const ev = [];
  // 시작할 사람: 주사위를 굴려 가장 높은 사람 (동점이면 동점자끼리 다시)
  let tied = seats.map((_, i) => i);
  while (tied.length > 1) {
    const r = tied.map(seat => ({ seat, v: 1 + Math.floor(rand(s) * 6) })); s.rolls.push(r);
    const hi = Math.max(...r.map(x => x.v)); tied = r.filter(x => x.v === hi).map(x => x.seat);
  }
  s.start = s.turn = start ?? tied[0];
  ev.push({ e: 'rolls', rolls: s.rolls, start: s.start });
  s.itemDeck = shuffle(s, [...ITEM_IDS]); s.catDeck = shuffle(s, [...CAT_IDS]);
  ev.push({ e: 'shuffle' });
  const { open } = SETUP[n];
  for (let i = 0; i < open; i++) s.cats.push(s.catDeck.pop());
  for (let i = 0; i < open; i++) s.market.push(s.itemDeck.pop());
  ev.push({ e: 'open', cats: [...s.cats], market: [...s.market] });
  const deals = [];
  for (let k = 0; k < START_ITEMS; k++) for (let i = 0; i < n; i++) {
    const seat = (s.start + i) % n, c = s.itemDeck.pop(); s.players[seat].items.push(c); deals.push([seat, c]);
  }
  ev.push({ e: 'deal', deals }); ev.push({ e: 'turn', seat: s.turn, round: 1 });
  return { state: s, events: ev };
}

export const handLimit = s => SETUP[s.n].hand;
export const actor = s => s.phase === 'over' ? null : s.phase === 'select' ? s.sel.order[s.sel.i] : s.turn;

// 필요한 물품 중 손패에서 낼 카드 고르기. 모자란 종류는 missing 으로
export function payment(items, need) {
  const pay = [], missing = [];
  for (const t of need) { const c = items.find(id => CARD[id].type === t && !pay.includes(id)); c ? pay.push(c) : missing.push(t); }
  return { pay, missing };
}
// 지금 이 고양이가 간택 중인지. 간택이면 사료·화장실 외 한 장까지 모자라도 됨
const chosen = (s, cat) => s.phase === 'select' && s.sel?.card === cat;
export function canAdopt(s, seat, cat) {
  if (!cat || s.players[seat].cats.length >= GOAL) return false;
  const { missing } = payment(s.players[seat].items, CARD[cat].need); if (!missing.length) return true;
  return chosen(s, cat) && missing.length <= RULES.selectionLack && !missing.some(t => RULES.selectionMust.includes(t));
}
export const isMerge = (s, seat, cat) => s.players[seat].cats.some(c => CARD[c].breed === CARD[cat].breed);
export const gain = (s, seat, cat) => CARD[cat].pts + (isMerge(s, seat, cat) ? MERGE_BONUS : 0);

function recycle(s, ev) {             // 5쪽: 더미가 비면 버린 물품을 섞어 새 더미
  if (s.itemDeck.length || !s.discard.length) return;
  s.itemDeck = shuffle(s, s.discard); s.discard = []; ev.push({ e: 'reshuffle', n: s.itemDeck.length });
}
function draw(s, ev) { recycle(s, ev); const c = s.itemDeck.pop() ?? null; return c; }
function drawTo(s, ev, seat, k, why) {
  for (let i = 0; i < k; i++) {
    const c = draw(s, ev); if (c == null) break;
    s.players[seat].items.push(c); ev.push({ e: 'draw', seat, card: c, why }); recycle(s, ev);
  }
}
function refill(s, ev) {
  while (s.market.length < SETUP[s.n].open) {
    const c = draw(s, ev); if (c == null) break;
    s.market.push(c); ev.push({ e: 'refill', card: c }); recycle(s, ev);
  }
}
function toDiscard(s, ev, seat, cards, why) {
  const h = s.players[seat].items; for (const c of cards) h.splice(h.indexOf(c), 1);
  s.discard.push(...cards); ev.push({ e: 'discard', seat, cards: [...cards], why });
}

function adopt(s, ev, seat, slot) {
  const cat = s.cats[slot], p = s.players[seat], c = CARD[cat];
  const { pay, missing } = payment(p.items, c.need), merge = isMerge(s, seat, cat), pts = c.pts + (merge ? MERGE_BONUS : 0);
  toDiscard(s, ev, seat, pay, 'adopt');
  s.cats[slot] = null; p.cats.push(cat); p.points += pts;
  let faces = SCORE_FACES[pts];
  if (!s.s57.length) faces = faces.flatMap(v => v === 5 ? [3, 1, 1] : v === 7 ? [3, 3, 1] : [v]);   // 5점/7점 카드가 다 떨어진 경우 거슬러 받음
  const cards = faces.map(v => { const id = (v < 5 ? s.s13 : s.s57).pop(); p.scores.push([id, v]); return [id, v]; });
  ev.push({ e: 'adopt', seat, card: cat, slot, pts, merge, chosen: s.phase === 'select', lack: missing }); ev.push({ e: 'score', seat, cards });
  const fourth = p.cats.length >= GOAL;
  if (merge && !fourth) drawTo(s, ev, seat, 1, 'merge');           // 새 고양이를 펼치기 전에 받음
  if (fourth && s.endBy == null) { s.endBy = seat; ev.push({ e: 'goal', seat }); }
  const fresh = s.catDeck.pop() ?? null; s.cats[slot] = fresh; ev.push({ e: 'catRefill', slot, card: fresh });
  const selection = fresh && !fourth && (s.endBy == null || RULES.selectionAfterGoal);
  if (selection) {
    s.phase = 'select'; s.sel = { slot, card: fresh, by: seat, i: 0, order: Array.from({ length: s.n }, (_, i) => (seat + i) % s.n) };
    ev.push({ e: 'selStart', card: fresh, seat }); offer(s, ev);
  } else { s.sel = null; settle(s, ev); }
}
function offer(s, ev) {               // 낼 수 없는 사람은 자동으로 넘어감 (손패는 모두 공개)
  while (s.sel.i < s.n) {
    const seat = s.sel.order[s.sel.i];
    if (canAdopt(s, seat, s.sel.card)) { ev.push({ e: 'selAsk', seat, card: s.sel.card }); return; }
    ev.push({ e: 'selPass', seat, why: 'short' }); s.sel.i++;
  }
  ev.push({ e: 'selEnd', card: s.sel.card }); s.sel = null; settle(s, ev);
}
function settle(s, ev) {              // 간택까지 끝난 뒤: 차례였던 사람이 손패 정리
  s.phase = 'trim';
  const over = s.players[s.turn].items.length - handLimit(s);
  if (over > 0) ev.push({ e: 'trimAsk', seat: s.turn, n: over }); else next(s, ev);
}
function next(s, ev) {
  const t = (s.turn + 1) % s.n;
  if (t === s.start) { if (s.endBy != null) return finish(s, ev); s.round++; }
  s.turn = t; s.turnNo++; s.phase = 'action'; ev.push({ e: 'turn', seat: t, round: s.round, last: s.endBy != null });
}
export function ranking(s) {
  const r = s.players.map((p, seat) => ({ seat, points: p.points, cats: p.cats.length, faces: p.scores.map(x => x[1]) })).sort((a, b) => b.points - a.points || b.cats - a.cats);
  r.forEach((x, i) => { x.rank = i && r[i - 1].points === x.points && r[i - 1].cats === x.cats ? r[i - 1].rank : i + 1; });
  return r;
}
function finish(s, ev) { s.phase = 'over'; s.result = ranking(s); ev.push({ e: 'over', result: s.result }); }

export function apply(s, seat, a) {
  if (s.phase === 'over') no('이미 끝난 게임이에요.');
  if (seat !== actor(s)) no('지금은 다른 집사의 차례예요.');
  const p = s.players[seat], ev = [];
  switch (`${s.phase}:${a.type}`) {
    case 'action:buy': {
      if (!(a.slot in s.market)) no('진열대에 있는 물품을 골라 주세요.');
      const [c] = s.market.splice(a.slot, 1); p.items.push(c); ev.push({ e: 'buy', seat, card: c, slot: a.slot });
      refill(s, ev); s.phase = 'adopt'; break;
    }
    case 'action:deliver': {
      if (!p.items.includes(a.card)) no('내 물품 중에서 버릴 카드를 골라 주세요.');
      toDiscard(s, ev, seat, [a.card], 'deliver'); drawTo(s, ev, seat, 2, 'deliver');
      if (s.market.length) { const c = s.market.shift(); s.discard.push(c); ev.push({ e: 'sweep', card: c }); }
      refill(s, ev); s.phase = 'adopt'; break;
    }
    case 'adopt:adopt': {
      const cat = s.cats[a.slot]; if (!cat) no('비어 있는 자리예요.');
      if (p.cats.length >= GOAL) no('이미 네 마리를 모두 모았어요.');
      if (!canAdopt(s, seat, cat)) no('필요한 물품이 모자라요.');
      adopt(s, ev, seat, a.slot); break;
    }
    case 'adopt:end': settle(s, ev); break;
    case 'select:adopt': adopt(s, ev, seat, s.sel.slot); break;
    case 'select:pass': ev.push({ e: 'selPass', seat, why: 'pass' }); s.sel.i++; offer(s, ev); break;
    case 'trim:trim': {
      const over = p.items.length - handLimit(s), set = new Set(a.cards);
      if (set.size !== over || [...set].some(c => !p.items.includes(c))) no(`버릴 물품을 ${over}장 골라 주세요.`);
      toDiscard(s, ev, seat, [...set], 'trim'); next(s, ev); break;
    }
    case 'adopt:buy': case 'adopt:deliver': no('물품은 한 차례에 한 번만 가져올 수 있어요.');
    case 'action:adopt': no('먼저 물품을 가져온 뒤에 입양할 수 있어요.');
    default: no('지금은 할 수 없는 행동이에요.');
  }
  s.seq++; return ev;
}

// 입양할 수 있는 고양이가 하나도 없으면 화면에서 차례를 바로 넘겨도 되는지 판단
export const adoptable = (s, seat) => s.cats.map((c, i) => canAdopt(s, seat, c) ? i : -1).filter(i => i >= 0);

// 더미 순서와 난수를 가린, 사람에게 보내도 되는 상태
export function publicView(s) {
  const { rng, seed, itemDeck, catDeck, ...v } = s;
  return { ...v, itemN: itemDeck.length, catN: catDeck.length };
}
