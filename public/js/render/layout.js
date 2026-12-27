// 테이블 위 모든 것의 자리를 계산하는 순수 함수 모음. 단위는 cm (카드 63×88mm 실제 비율)
export const CW = 6.3, CH = 8.8, CT = .045;
export const BOARD_T = .38, MAT_T = .22, EPS = .006;
const PX = 7.15, LAB = 1.55, PAD = 1.7, GAP = 1.0;

function boardLandscape(k) {
  const w = PAD * 2 + PX * (k + 3) - (PX - CW) + GAP * 2, h = PAD * 1.6 + 2 * (CH + LAB) + .7;
  const x0 = -w / 2 + PAD + CW / 2, rowZ = r => -h / 2 + PAD * .8 + LAB + CH / 2 + r * (CH + LAB + .7);
  const xo = i => x0 + PX + GAP + i * PX, xr = i => x0 + PX * (k + 1) + GAP * 2 + i * PX;
  return { w, h, catDeck: [x0, rowZ(0)], itemDeck: [x0, rowZ(1)], cats: i => [xo(i), rowZ(0)], market: i => [xo(i), rowZ(1)],
    s13: [xr(0), rowZ(0)], s57: [xr(1), rowZ(0)], discard: [(xr(0) + xr(1)) / 2, rowZ(1)], discardW: PX + CW,
    labels: [['고양이', xo(0), rowZ(0), 0], ['물품 진열대', xo(0), rowZ(1), 1], ['점수 카드', xr(0), rowZ(0), 2], ['버린 물품', xr(0), rowZ(1), 1]] };
}
function boardPortrait(k) {
  const w = PAD * 2 + PX * k - (PX - CW), h = PAD * 1.6 + 4 * (CH + LAB) + 1.2;
  const x0 = -w / 2 + PAD + CW / 2, rowZ = r => -h / 2 + PAD * .8 + LAB + CH / 2 + r * (CH + LAB + .4), x = i => x0 + i * PX;
  const dw = PX * (k - 2) + CW;
  return { w, h, catDeck: [x(0), rowZ(0)], itemDeck: [x(0), rowZ(3)], cats: i => [x(i), rowZ(1)], market: i => [x(i), rowZ(2)],
    s13: [x(k - 2), rowZ(0)], s57: [x(k - 1), rowZ(0)], discard: [(x(1) + x(k - 1)) / 2, rowZ(3)], discardW: dw,
    labels: [['고양이', x(0), rowZ(1), 0], ['물품 진열대', x(0), rowZ(2), 1], ['점수 카드', x(k - 2), rowZ(0), 2], ['버린 물품', x(1), rowZ(3), 1]] };
}

// 개인 영역. rows: 손패/고양이/점수 카드가 놓이는 띠 (영역 중심 기준)
function areaSpec(kind) {
  const S = {
    mine: { w: 63, d: 20.6, cats: { x: -30.4, z: -4.95, pitch: 6.75 }, scores: { x: -2.4, z: -4.95, w: 15.6 }, items: { x: 0, z: 4.95, w: 60.6, pitch: 6.75 }, plate: [24.2, -4.2], figure: [15.7, -4.4], fwd: [15.7, -8.6], coin: [15.7, -1.2] },
    mineP: { w: 38.4, d: 20.4, cats: { x: -18.1, z: -4.9, pitch: 6.6 }, scores: { x: 8.9, z: -4.9, w: 9.4 }, items: { x: 0, z: 4.9, w: 36.4, pitch: 6.75 }, plate: [-12, -12.4], figure: [15.4, -12.2], fwd: [10.8, -12.4], coin: [-2.6, -12.2] },
    side: { w: 34.5, d: 19.8, cats: { x: -16.3, z: -4.75, pitch: 5.0 }, scores: { x: 6.2, z: -4.75, w: 10.1 }, items: { x: 0, z: 4.75, w: 32.6, pitch: 5.4 } },
    top: { w: 36, d: 19.8, cats: { x: -17, z: -4.75, pitch: 5.3 }, scores: { x: 6.6, z: -4.75, w: 10.4 }, items: { x: 0, z: 4.75, w: 34, pitch: 5.6 } },
    top5: { w: 30.8, d: 19.8, cats: { x: -14.5, z: -4.75, pitch: 4.0 }, scores: { x: 4.6, z: -4.75, w: 9.8 }, items: { x: 0, z: 4.75, w: 29, pitch: 5.4 } },
    strip: { w: 38.4, d: 10.4, items: { x: -9.6, z: 0, w: 17.6, pitch: 4.6 }, cats: { x: 0, z: 0, pitch: 1.7 }, scores: { x: 11.8, z: 0, w: 6.8 } },
  };
  return S[kind];
}

export function makeLayout({ n, open, viewer, portrait }) {
  const board = portrait ? boardPortrait(open) : boardLandscape(open);
  const areas = new Array(n), rel = i => (viewer + i) % n, g = 2.2;
  const put = (seat, kind, x, z, yaw, extra = {}) => { areas[seat] = { ...areaSpec(kind), kind, x, z, yaw, seat, ...extra }; };
  if (!portrait) {
    const bz = -1; board.z = bz;
    put(rel(0), 'mine', 0, bz + board.h / 2 + g + 10.3, 0);
    const T = { 2: ['t'], 3: ['l', 'r'], 4: ['l', 't', 'r'], 5: ['l', 'tl', 'tr', 'r'] }[n];
    const sx = board.w / 2 + g + 9.9, tz = bz - board.h / 2 - g - 9.9;
    T.forEach((p, i) => {
      const s = rel(i + 1), sz = bz + board.h / 2 + g - 1.5 - 17.25;
      if (p === 'l') put(s, 'side', -sx, sz, -Math.PI / 2, { plate: [21.4, 6.6], figure: [26.6, .6], fwd: [22.4, -1.6], coin: [26.4, 4.6], plateYaw: .12 });
      if (p === 'r') put(s, 'side', sx, sz, Math.PI / 2, { plate: [-21.4, 6.6], figure: [-26.6, .6], fwd: [-22.4, -1.6], coin: [-26.4, 4.6], plateYaw: -.12 });
      if (p === 't') put(s, 'top', 0, tz, Math.PI, { plate: [25.4, 1.5], figure: [-20.8, 3], fwd: [-20.8, -5], coin: [-20.8, 7], plateYaw: .08 });
      if (p === 'tl') put(s, 'top5', -16.5, tz, Math.PI, { plate: [5, 11.8], figure: [-8, 12], fwd: [-12.6, 11.8], coin: [-4, 12], plateYaw: .06 });
      if (p === 'tr') put(s, 'top5', 16.5, tz, Math.PI, { plate: [5, 11.8], figure: [-8, 12], fwd: [-12.6, 11.8], coin: [-4, 12], plateYaw: -.06 });
    });
  } else {
    board.z = 0; const mz = board.h / 2 + 5.4 + 10.2; put(rel(0), 'mineP', 0, mz, 0);
    for (let i = 1; i < n; i++) put(rel(i), 'strip', 0, -board.h / 2 - 1.6 - 5.2 - (i - 1) * 14.6, 0, { plate: [-12, -7.0], figure: [15.4, -6.9], fwd: [10.8, -7.0], coin: [-2.6, -6.9], plateYaw: 0 });
  }
  const L = { n, open, viewer, portrait, board, areas };
  // 전체 범위
  let x0 = -board.w / 2, x1 = board.w / 2, z0 = board.z - board.h / 2, z1 = board.z + board.h / 2;
  for (const a of areas) { const side = Math.abs(Math.sin(a.yaw)) > .5, hw = (side ? a.d : a.w) / 2, hd = (side ? a.w : a.d) / 2; x0 = Math.min(x0, a.x - hw); x1 = Math.max(x1, a.x + hw); z0 = Math.min(z0, a.z - hd - (a.plate && !side && a.z < 0 ? 4 : 0)); z1 = Math.max(z1, a.z + hd); }
  for (const a of areas) { const p = toWorld(a, ...a.plate); x0 = Math.min(x0, p.x - 7); x1 = Math.max(x1, p.x + 7); z1 = Math.max(z1, p.z + 2); }
  L.bounds = { x0, x1, z0, z1 };
  const mine = areas[viewer];
  L.core = { x0: Math.min(-board.w / 2, mine.x - mine.w / 2), x1: Math.max(board.w / 2, mine.x + mine.w / 2), z0: board.z - board.h / 2 - (portrait ? 13 : 0), z1: mine.z + mine.d / 2 };
  L.diceZone = { x: 0, z: board.z + (portrait ? 0 : 0), w: board.w, h: board.h };
  return L;
}
export function toWorld(a, lx, lz) { const c = Math.cos(a.yaw), s = Math.sin(a.yaw); return { x: a.x + lx * c + lz * s, z: a.z - lx * s + lz * c }; }

const hash = i => { let t = Math.imul(i + 11, 2654435761) >>> 0; t ^= t >>> 15; t = Math.imul(t, 2246822519) >>> 0; return ((t ^ (t >>> 13)) >>> 0) / 4294967296; };
export const jitter = (i, k) => hash(i * 7 + k * 131) * 2 - 1;

// 각 자리의 최종 위치: {x,y,z,yaw,up}  up=true 앞면
const onBoard = (L, [x, z], y = 0) => ({ x, y: BOARD_T + CT / 2 + EPS + y, z: z + L.board.z, yaw: 0, up: true });
export const place = {
  market: (L, i) => onBoard(L, L.board.market(i)),
  cats: (L, i) => onBoard(L, L.board.cats(i)),
  itemDeck: (L, i) => ({ ...onBoard(L, L.board.itemDeck, i * (CT + .001)), up: false, yaw: jitter(i, 1) * .012, x: L.board.itemDeck[0] + jitter(i, 2) * .03 }),
  catDeck: (L, i) => ({ ...onBoard(L, L.board.catDeck, i * (CT + .001)), up: false, yaw: jitter(i, 3) * .012, x: L.board.catDeck[0] + jitter(i, 4) * .03 }),
  s13: (L, i) => ({ ...onBoard(L, L.board.s13, i * (CT + .001)), yaw: jitter(i, 5) * .014 }),
  s57: (L, i) => ({ ...onBoard(L, L.board.s57, i * (CT + .001)), yaw: jitter(i, 6) * .014 }),
  discard: (L, i, id) => { const p = onBoard(L, L.board.discard, i * (CT + .002)), r = Math.max(0, L.board.discardW - CW) / 2; return { ...p, x: p.x + jitter(id, 1) * Math.min(1.5, r), z: p.z + jitter(id, 2) * .25, yaw: jitter(id, 3) * .16 }; },
  row(L, seat, spec, i, n, xs) {
    const a = L.areas[seat], p = toWorld(a, xs, spec.z);
    return { x: p.x, z: p.z, y: MAT_T + CT / 2 + EPS + i * (CT + .004), yaw: a.yaw + jitter(seat * 31 + i, 9) * .008, up: true };
  },
  hand(L, seat, i, types) {                     // 같은 종류끼리 조금 더 겹쳐서 펼침
    const s = L.areas[seat].items, n = types.length; let xs = 0, tot = 0; const k = [];
    for (let j = 0; j < n; j++) { if (j) tot += types[j] === types[j - 1] ? .62 : 1; k.push(tot); }
    const full = (n - 1) * s.pitch + CW <= s.w; const pos = full ? j => j * s.pitch : j => k[j] * Math.min(s.pitch, (s.w - CW) / Math.max(1, tot));
    const total = n ? pos(n - 1) : 0; xs = s.x - total / 2 + pos(i); return place.row(L, seat, s, i, n, xs);
  },
  cat: (L, seat, i) => { const s = L.areas[seat].cats; return place.row(L, seat, s, i, 4, s.x + CW / 2 + i * s.pitch); },
  score: (L, seat, i, n) => { const s = L.areas[seat].scores, p = Math.min(3.3, (s.w - CW) / Math.max(1, n - 1)); const r = place.row(L, seat, s, i, n, s.x + CW / 2 + i * p); if (L.areas[seat].kind === 'strip') r.y += .2; return r; },
};
