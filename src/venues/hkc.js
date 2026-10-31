// Hong Kong Coliseum (香港體育館) — centre-stage 四面台 360° and end-stage
// 三面台 configurations, modelled from the official LCSD arena plans
// (hkc_center_stage.pdf "HKC_NCS_AW_July2024", hkc_end_stage.pdf) and LCSD
// technical data:
//   · arena floor 40 m × 40 m · indoor ceiling 23 m · inverted-pyramid roof 41 m
//   · 40 aisles (gates): Red 40-49, Blue 50-59, Green 60-69, Yellow 70-79
//   · rows 1-15 lower tier (retractable rows 1-8 in front of the five straight
//     blocks, rows 9-15 continuing round the curved corner blocks) with
//     eleven wheelchair platforms on rows 14-15
//   · rows 16-20 inner upper tier · rows 21-39 outer upper tier
//   · seat numbers span 81-98: seats 90-98 of a gate lie in the block before
//     its aisle and seats 81-89 in the block after it
import * as THREE from 'three';
import {
  addFrameHook, addGround, addOutline, ceilingFade, createBoxInstances, createLightBeam, createSeatInstances,
  makeRingR, pickLightsticks, ringStripGeo,
} from '../scene.js';

const DEG = Math.PI / 180;
// Ten aisles per gate colour, 9° apart in the radial upper tier; each
// side's axis lies midway between its fifth and sixth aisles (e.g. 44|45).
const SEC_DEG = 9;
const SIDE_CENTERS = [270 * DEG, 360 * DEG, 90 * DEG, 180 * DEG];
const P_SUPER = 3.2;
const ringR = makeRingR(P_SUPER);
// Rows 1-20 run parallel to the side, so their aisles keep the along-side
// offsets the radial aisles have on this ring.
const PARALLEL_AISLE_REF_S = 44;

// The PDF numbers entrance aisles (gates), not self-contained rectangular
// sections.  Each physical block between two aisles is shared by two gates:
// seats 90-98 belong to the higher gate and seats 81-89 to the lower one, so
// a gate's seats run continuously (e.g. 84-96) across two neighbouring
// blocks.  Seat 90 and seat 89 sit beside their own gate's aisle, so along a
// block the numbers run 89,88…81 then 98…91,90.
export const ROW_LIMITS_BY_GATE = [
  [39, 36, 36, 36, 36, 36, 36, 36, 39, 39], // Red 40-49
  [39, 36, 36, 36, 36, 36, 36, 36, 39, 39], // Blue 50-59
  [39, 36, 33, 34, 34, 34, 33, 36, 39, 39], // Green 60-69
  [39, 36, 36, 36, 36, 36, 36, 36, 39, 39], // Yellow 70-79
];

// Each platform replaces rows 14-15 of the lower block after `aisle`.
export const WHEELCHAIR_PLATFORMS = [
  { id: 6, aisle: 42 },
  { id: 7, aisle: 44 },
  { id: 8, aisle: 46 },
  { id: 9, aisle: 52 },
  { id: 10, aisle: 54 },
  { id: 11, aisle: 56 },
  { id: 1, aisle: 62 },
  { id: 2, aisle: 66 },
  { id: 3, aisle: 72 },
  { id: 4, aisle: 74 },
  { id: 5, aisle: 76 },
];

/* Rows 1-20.  Each row of a block lists the 80s half of its lower gate and
   the 90s half of its higher gate as inclusive [first, last] seat ranges.
   `layout` says how the row sits between the block's two aisles:
   'grid' keeps each half anchored at its own aisle on a 13-seat grid,
   'fill' spreads a short row across the block, 'centre' centres it on the
   13-seat grid and 'low' runs it on from the 80s aisle. */
const blockRow = (low, high, layout = 'grid') => ({ low, high, layout });
const FULL_ROW = blockRow([84, 89], [90, 96]);

// (55) platform blocks WP2-WP11: rows 9-13 only.
function compactPlatformRow(row) {
  if (row === 9 || row === 10) return blockRow([85, 89], [90, 94], 'fill');
  if (row === 11) return blockRow([85, 89], [90, 95], 'fill');
  if (row === 12 || row === 13) return blockRow([84, 89], [90, 95], 'fill');
  return null;
}
// (35) WP1 block at Green: rows 11-13 only.
function smallPlatformRow(row) {
  if (row === 11) return blockRow([85, 89], [90, 95], 'fill');
  if (row === 12 || row === 13) return blockRow([84, 89], [90, 95], 'fill');
  return null;
}
// (195) Red/Blue straight blocks.
const fullBlockRow = (row) => (row <= 15 ? FULL_ROW : null);
// (169) WP4/WP7/WP10 blocks: rows 1-13 in front of the central platform.
const centrePlatformRow = (row) => (row <= 13 ? FULL_ROW : null);
// (171) Yellow straight blocks: ten seats in rows 1-8.
const yellowBlockRow = (row) => (row <= 8 ? blockRow([85, 89], [90, 94], 'low') : FULL_ROW);
// Green (179) | (159) | (179): the centre block frames a vomitory in rows
// 9-15 and the flanking blocks step round it.
function greenBlockRow63(row) {
  if (row <= 8) return FULL_ROW;
  if (row <= 12) return blockRow([84, 89], [90, 95]);
  if (row === 13) return blockRow([84, 89], [93, 95]);
  return blockRow([81, 89], null);
}
function greenBlockRow64(row) {
  if (row <= 8) return FULL_ROW;
  if (row <= 10) return blockRow([86, 89], [90, 93]);
  if (row === 11) return null;
  if (row <= 14) return blockRow([82, 89], [90, 90]);
  return blockRow([82, 89], [90, 93]);
}
function greenBlockRow65(row) {
  if (row <= 8) return FULL_ROW;
  if (row <= 12) return blockRow([84, 89], [90, 95]);
  if (row === 13) return blockRow([84, 86], [90, 95]);
  return blockRow(null, [90, 98]);
}
// (68) curved corner blocks, rows 9-15, between aisle base+7 of one side
// and aisle base+2 of the next (e.g. gate 47's 80s and gate 52's 90s).
const CORNER_ROWS = {
  9: [87, 92], 10: [87, 93], 11: [86, 94], 12: [85, 94], 13: [85, 95], 14: [84, 95], 15: [84, 96],
};
function cornerBlockRow(row) {
  const limits = CORNER_ROWS[row];
  return limits ? blockRow([limits[0], 89], [90, limits[1]], 'fill') : null;
}

// Lower straight blocks after aisles base+2 … base+6 of each side.
const LOWER_BLOCKS = [
  [compactPlatformRow, fullBlockRow, centrePlatformRow, fullBlockRow, compactPlatformRow],
  [compactPlatformRow, fullBlockRow, centrePlatformRow, fullBlockRow, compactPlatformRow],
  [smallPlatformRow, greenBlockRow63, greenBlockRow64, greenBlockRow65, compactPlatformRow],
  [compactPlatformRow, yellowBlockRow, centrePlatformRow, yellowBlockRow, compactPlatformRow],
];

// Rows 16-20 after aisles base+1 … base+7, identical on all four sides:
// (36) | (16)(12) | (43) | (12)(12) | (43) | (12)(16) | (36).
function shoulderRow(row) {
  const low = row === 16 ? [88, 89] : row === 17 ? [87, 89] : [86, 89];
  const high = row <= 17 ? [90, 92] : row <= 19 ? [90, 93] : [90, 94];
  return blockRow(low, high, 'centre');
}
function innerStraightRow(row) {
  return blockRow([86, 89], row <= 17 ? [90, 93] : [90, 94], 'centre');
}
const INNER_UPPER_BLOCKS = {
  1: shoulderRow,
  2: (row) => (row >= 19 ? blockRow(row === 19 ? [83, 89] : [81, 89], [90, 95]) : null),
  3: innerStraightRow,
  4: (row) => (row >= 19 ? blockRow([84, 89], [90, 95]) : null),
  5: innerStraightRow,
  6: (row) => (row >= 19 ? blockRow([84, 89], row === 19 ? [90, 96] : [90, 98]) : null),
  7: shoulderRow,
};

// End-stage 三面台 arena floor (Brown Gate 啡閘 aisles 62-67), placed from
// the plan's own coordinates (PDF points around the arena centre) at a scale
// that keeps the outer columns clear of the curved corner stands.  With the
// retractable rows 1-8 withdrawn the floor reaches row 9 on every side; the
// stage stands at the Red Gate end.
const END_STAGE_PLAN = { cx: 537, cy: 536.6, scale: 0.112 };
const planX = (x) => (x - END_STAGE_PLAN.cx) * END_STAGE_PLAN.scale;
const planZ = (y) => (y - END_STAGE_PLAN.cy) * END_STAGE_PLAN.scale;
const STAGE_PLAN = { x0: 454.6, x1: 619.3, y0: 336.5, y1: 473.7 };
export const END_STAGE_STAGE = {
  w: (STAGE_PLAN.x1 - STAGE_PLAN.x0) * END_STAGE_PLAN.scale,
  d: (STAGE_PLAN.y1 - STAGE_PLAN.y0) * END_STAGE_PLAN.scale,
  z: planZ((STAGE_PLAN.y0 + STAGE_PLAN.y1) / 2),
};
// Five columns from the Yellow side (-x) to the Blue side (+x) between
// Brown Gate aisles 67 | 66 | 65 | 64 | 63 | 62.
const FLOOR_COLUMNS = [
  { x0: 354.9, x1: 411.9, seats: 10 },
  { x0: 421.5, x1: 490.8, seats: 12 },
  { x0: 502.1, x1: 571.4, seats: 12 },
  { x0: 582.3, x1: 651.6, seats: 12 },
  { x0: 663.0, x1: 720.3, seats: 10 },
];
// Row centres of the first and last row in each bank.
const FLOOR_BANKS = [
  { rowOffset: 0, rows: 7, y0: 499.6, y1: 549.6, columns: [1, 2, 3] },
  { rowOffset: 7, rows: 10, y0: 567.9, y1: 651.8, columns: [0, 1, 2, 3, 4] },
  { rowOffset: 17, rows: 9, y0: 672.1, y1: 739.8, columns: [0, 1, 2, 3, 4] },
];

// gateHigh/gateLow own the 90s/80s halves of each block; x/z are the centre
// of its first row (nearest the stage) and rows step towards +Z.
export const END_STAGE_FLOOR_BLOCKS = FLOOR_BANKS.flatMap((bank) => bank.columns.map((column) => {
  const { x0, x1, seats } = FLOOR_COLUMNS[column];
  return {
    gateHigh: 67 - column,
    gateLow: 66 - column,
    x: planX((x0 + x1) / 2),
    z: planZ(bank.y0),
    rows: bank.rows,
    seats,
    rowOffset: bank.rowOffset,
    seatPitch: (x1 - x0) / seats * END_STAGE_PLAN.scale,
    rowPitch: (bank.y1 - bank.y0) / (bank.rows - 1) * END_STAGE_PLAN.scale,
  };
}));

// The two arena-floor wheelchair seating zones (WZ) flanking the back bank.
export const END_STAGE_FLOOR_WZ = [
  { x0: 354.7, x1: 411.9, y0: 534.3, y1: 552.7 },
  { x0: 662.9, x1: 720.1, y0: 534.3, y1: 552.7 },
].map(({ x0, x1, y0, y1 }) => ({
  x: planX((x0 + x1) / 2),
  z: planZ((y0 + y1) / 2),
  w: (x1 - x0) * END_STAGE_PLAN.scale,
  d: (y1 - y0) * END_STAGE_PLAN.scale,
}));

// Rows AA-AG in the back bank, then A-S across the middle and front banks.
export const FLOOR_ROW_LETTERS = [
  'AA', 'AB', 'AC', 'AD', 'AE', 'AF', 'AG',
  ...'ABCDEFGHIJKLMNOPQRS',
];

// Seat numbers within a floor block from the Yellow side (-x) to the Blue
// side (+x): 90…(89+half) of the higher gate, then (90-half)…89 of the lower
// gate, so seats 90 and 89 sit beside their own gate's aisle.
export function floorBlockSeatNumbers(seats) {
  const half = seats / 2;
  return Array.from({ length: seats }, (_, s) => (s < half ? 90 + s : 90 - seats + s));
}

// Normalized position within a physical block.  Each area's shortened seat
// range fills its own half, so the 8X and 9X seats remain together without
// either area crossing the block's midpoint.
export function standSeatPositionInBlock(seat, lowCount, highCount) {
  if (seat <= 89) return (89 - seat + 0.5) / (lowCount * 2);
  const highMax = 89 + highCount;
  return 0.5 + (highMax - seat + 0.5) / (highCount * 2);
}

const previousAisle = (aisle) => aisle === 40 ? 79 : aisle - 1;
const nextAisle = (aisle) => aisle === 79 ? 40 : aisle + 1;
const gateAndOffset = (aisle) => {
  const normalized = aisle - 40;
  return { gate: Math.floor(normalized / 10), offset: normalized % 10 };
};
// Seats 90-98 of a gate lie in the block before its aisle (between aisles
// N-1 and N); seats 81-89 lie in the block after it (between aisles N and
// N+1).
const blockAfterAisleForSeat = (aisle, seat) => seat >= 90 ? previousAisle(aisle) : aisle;
const rowLimitAfterAisle = (aisle) => {
  const { gate, offset } = gateAndOffset(aisle);
  return ROW_LIMITS_BY_GATE[gate][offset];
};

// Row layout of the rows 1-20 block whose 80s half belongs to `aisle`.
function blockRowAfterAisle(aisle, row) {
  const { gate, offset } = gateAndOffset(aisle);
  if (row <= 15) {
    if (offset >= 2 && offset <= 6) return LOWER_BLOCKS[gate][offset - 2](row);
    return offset === 7 ? cornerBlockRow(row) : null;
  }
  return INNER_UPPER_BLOCKS[offset]?.(row) ?? null;
}

// Seat range of one gate's half in rows 1-20.
function innerHalfRange(aisle, row, seat) {
  if (seat <= 89) return blockRowAfterAisle(aisle, row)?.low ?? null;
  const { gate, offset } = gateAndOffset(aisle);
  if (row <= 15) {
    if (offset < 2 || offset > 7) return null;
    // The corner block before a side's first straight aisle.
    const blockAisle = offset === 2 ? 40 + ((gate + 3) % 4) * 10 + 7 : aisle - 1;
    return blockRowAfterAisle(blockAisle, row)?.high ?? null;
  }
  return blockRowAfterAisle(previousAisle(aisle), row)?.high ?? null;
}

function narrowOuterRange(row, extraHighSeat = 0) {
  let highCount;
  let lowCount;
  if (row === 21) { highCount = 3; lowCount = 3; }
  else if (row <= 23) { highCount = 4; lowCount = 3; }
  else if (row <= 25) { highCount = 4; lowCount = 4; }
  else if (row <= 27) { highCount = 5; lowCount = 4; }
  else if (row <= 30) { highCount = 5; lowCount = 5; }
  else if (row <= 32) { highCount = 6; lowCount = 5; }
  else if (row <= 36) { highCount = 6 + (row === 36 ? 1 : 0); lowCount = 6; }
  else if (row === 37) { highCount = 6; lowCount = 6; }
  else if (row === 38) { highCount = 4; lowCount = 4; }
  else { highCount = 3; lowCount = 3; }
  highCount = Math.min(9, highCount + extraHighSeat);
  return { highMax: 89 + highCount, lowMin: 90 - lowCount };
}

function mirrorRange({ highMax, lowMin }) {
  const highCount = highMax - 89;
  const lowCount = 90 - lowMin;
  return { highMax: 89 + lowCount, lowMin: 90 - highCount };
}

// Rows 21-39 of the block after `aisle`.
function outerRangeAfterAisle(aisle, row) {
  const { gate, offset } = gateAndOffset(aisle);
  if (offset === 0 || offset === 8) {
    // The two shoulders total 188 seats at Red/Blue, 186 at Green.  Yellow
    // is asymmetric in the drawing: 186 seats on its 70-side and 187 on
    // its 78-side.
    const narrowShoulder = gate === 2 || (gate === 3 && offset === 0);
    const widen = narrowShoulder ? row >= 32 && row <= 36 : row >= 30 && row <= 36;
    const range = narrowOuterRange(row, widen ? 1 : 0);
    if (gate === 3 && offset === 8 && row === 30) range.highMax -= 1;
    return offset === 8 ? mirrorRange(range) : range;
  }
  if (offset === 9) {
    // The gate-corner block totals 205 seats, or 199 at Green Gate.
    const range = narrowOuterRange(row, gate === 2 ? (row <= 38 ? 1 : 0) : 1);
    if (gate !== 2 && row >= 30 && row <= 34) range.lowMin -= 1;
    return mirrorRange(range);
  }
  if (offset === 1 || offset === 7) {
    // These tapering blocks total 154 seats, or 152 at Green Gate.
    const range = narrowOuterRange(row);
    if ((gate === 2 && row >= 33 && row <= 35) || (gate !== 2 && row === 35)) {
      range.highMax -= 1;
    }
    return offset === 7 ? mirrorRange(range) : range;
  }

  // The central Red/Blue/Yellow block is shortened on its final three rows:
  // the PDF prints 203 seats at Red and 204 at Blue/Yellow.  Management
  // seats remain part of these fixed-seat totals.
  if (offset === 4 && gate !== 2 && row >= 34) {
    return { highMax: row === 34 && gate !== 0 ? 90 : 89, lowMin: 83 };
  }

  // Green straight blocks contain 13 seats per row.  Other gates contain
  // 14, except the two 214-seat blocks which widen from 13 to 14 seats for
  // their final six rows.  Blocks on the latter half of a gate are mirrored.
  if (gate === 2) {
    const range = { highMax: 96, lowMin: 84 };
    return offset === 6 ? mirrorRange(range) : range;
  }
  if ((offset === 2 || offset === 6) && row <= 30) {
    const range = { highMax: 96, lowMin: 84 };
    return offset === 6 ? mirrorRange(range) : range;
  }
  return { highMax: 96, lowMin: 83 };
}

// Whether gate `aisle` has `seat` in `row`.  The end-stage layout withdraws
// the retractable rows 1-8 all round the bowl.
export function seatExistsOnPlan(aisle, row, seat, layout = 'center-stage') {
  if (!Number.isInteger(aisle) || aisle < 40 || aisle > 79 ||
      !Number.isInteger(row) || row < 1 || row > 39 ||
      !Number.isInteger(seat) || seat < 81 || seat > 98) return false;
  if (layout === 'end-stage' && row <= 8) return false;

  if (row <= 20) {
    const range = innerHalfRange(aisle, row, seat);
    return !!range && seat >= range[0] && seat <= range[1];
  }

  const blockAisle = blockAfterAisleForSeat(aisle, seat);
  if (row > rowLimitAfterAisle(blockAisle)) return false;
  const { highMax, lowMin } = outerRangeAfterAisle(blockAisle, row);
  return seat >= 90 ? seat <= highMax : seat >= lowMin;
}

// Angle of an aisle line in the radial outer upper tier (rows 21-39).
export function radialAisleAngle(aisle) {
  const { gate, offset } = gateAndOffset(aisle);
  return SIDE_CENTERS[gate] + (offset - 4.5) * SEC_DEG * DEG;
}

// Angle at which aisle `aisle` crosses ring S in rows 1-20, where aisles run
// parallel to their side rather than towards the arena centre.
export function parallelAisleAngle(aisle, S) {
  const { gate, offset } = gateAndOffset(aisle);
  const d0 = (offset - 4.5) * SEC_DEG * DEG;
  const u = ringR(d0, PARALLEL_AISLE_REF_S) * Math.sin(d0);
  let lo = -85 * DEG;
  let hi = 85 * DEG;
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2;
    if (ringR(mid, S) * Math.sin(mid) < u) lo = mid; else hi = mid;
  }
  return SIDE_CENTERS[gate] + (lo + hi) / 2;
}

const TIER = {
  lower: { r0: 22.5, y0: 1.00, dr: 0.80, dy: 0.42 },
  prom: { r0: 32.9, y0: 6.04, dr: 0.80, dy: 0.42 },
  upperInner: { r0: 34.9, y0: 7.30, dr: 0.85, dy: 0.50 },
  upperOuter: { r0: 39.55, y0: 10.14, dr: 0.85, dy: 0.50 },
};
const rowGeo = (i) => {
  if (i < 13) { const k = i; return { S: TIER.lower.r0 + k * TIER.lower.dr, y: TIER.lower.y0 + k * TIER.lower.dy, name: 'Lower Tier' }; }
  if (i < 15) { const k = i - 13; return { S: TIER.prom.r0 + k * TIER.prom.dr, y: TIER.prom.y0 + k * TIER.prom.dy, name: 'Promenade Level' }; }
  if (i < 20) { const k = i - 15; return { S: TIER.upperInner.r0 + k * TIER.upperInner.dr, y: TIER.upperInner.y0 + k * TIER.upperInner.dy, name: 'Upper Tier' }; }
  const k = i - 20; return { S: TIER.upperOuter.r0 + k * TIER.upperOuter.dr, y: TIER.upperOuter.y0 + k * TIER.upperOuter.dy, name: 'Upper Tier' };
};
const PLATFORM_S = { S0: TIER.prom.r0 - 0.05, S1: TIER.prom.r0 + TIER.prom.dr * 2 - 0.05 };

// Angles spanned by the block between two aisles on ring S, unwrapped so
// that t1 > t0.
function blockSpan(lowAisle, highAisle, S, radial) {
  const t0 = radial ? radialAisleAngle(lowAisle) : parallelAisleAngle(lowAisle, S);
  let t1 = radial ? t0 + SEC_DEG * DEG : parallelAisleAngle(highAisle, S);
  while (t1 <= t0) t1 += Math.PI * 2;
  return { t0, t1 };
}

// Centre angle of a wheelchair platform slab on rows 14-15.
export function platformCenterAngle(aisle) {
  const { t0, t1 } = blockSpan(aisle, nextAisle(aisle), (PLATFORM_S.S0 + PLATFORM_S.S1) / 2, false);
  return (t0 + t1) / 2;
}

// Seat positions along one block row, normalized from the 80s aisle (0) to
// the 90s aisle (1).
function rowPositions(lowSeats, highSeats, layout) {
  if (layout !== 'grid') {
    const run = [...lowSeats.slice().reverse(), ...highSeats.slice().reverse()];
    const count = layout === 'fill' ? run.length : 13;
    const start = layout === 'centre' ? (13 - run.length) / 2 : 0;
    return run.map((seat, i) => ({ seat, pos: (start + i + 0.5) / count, step: 1 / count }));
  }
  const lowSpan = lowSeats.length ? 90 - lowSeats[0] : 0;
  const highSpan = highSeats.length ? highSeats[highSeats.length - 1] - 89 : 0;
  const slots = Math.max(13, lowSpan + highSpan);
  return [
    ...lowSeats.map((seat) => ({ seat, pos: (89 - seat + 0.5) / slots, step: 1 / slots })),
    ...highSeats.map((seat) => ({ seat, pos: 1 - (seat - 90 + 0.5) / slots, step: 1 / slots })),
  ];
}

// Inward-facing yaw at a point on the superellipse ring.
function ringYaw(x, z) {
  const gx = Math.sign(x) * Math.abs(x) ** (P_SUPER - 1);
  const gz = Math.sign(z) * Math.abs(z) ** (P_SUPER - 1);
  return Math.atan2(-gx, -gz);
}

// Every stand seat of a layout as { sec, row, seat, side, tier, x, y, z,
// yaw, spacing }.
export function hkcStandPlacements(layout = 'center-stage') {
  const aisleInset = 0.45;
  const placements = [];
  const blocks = [];
  for (let side = 0; side < 4; side++) {
    const base = 40 + side * 10;
    for (let offset = 0; offset < 10; offset++) {
      const low = base + offset;
      blocks.push({ low, high: nextAisle(low), firstRow: 16 });
      if (offset >= 2 && offset <= 6) blocks.push({ low, high: low + 1, firstRow: 1, lastRow: 15 });
    }
    // Lower corner block from aisle base+7 to the next side's aisle base+2.
    blocks.push({ low: base + 7, high: 40 + ((side + 1) % 4) * 10 + 2, firstRow: 9, lastRow: 15 });
  }

  for (const block of blocks) {
    for (let row = block.firstRow; row <= (block.lastRow ?? 39); row++) {
      const lowSeats = [];
      const highSeats = [];
      for (let seat = 81; seat <= 89; seat++) {
        if (seatExistsOnPlan(block.low, row, seat, layout)) lowSeats.push(seat);
      }
      for (let seat = 90; seat <= 98; seat++) {
        if (seatExistsOnPlan(block.high, row, seat, layout)) highSeats.push(seat);
      }
      if (!lowSeats.length && !highSeats.length) continue;

      const rg = rowGeo(row - 1);
      const radial = row > 20;
      const span = blockSpan(block.low, block.high, rg.S, radial);
      const rMid = ringR((span.t0 + span.t1) / 2, rg.S);
      const tL = span.t0 + aisleInset / rMid;
      const tR = span.t1 - aisleInset / rMid;
      const seats = radial
        ? [
          ...lowSeats.map((seat) => ({ seat, pos: standSeatPositionInBlock(seat, lowSeats.length, highSeats.length), step: 1 / (lowSeats.length * 2) })),
          ...highSeats.map((seat) => ({ seat, pos: standSeatPositionInBlock(seat, lowSeats.length, highSeats.length), step: 1 / (highSeats.length * 2) })),
        ]
        : rowPositions(lowSeats, highSeats, blockRowAfterAisle(block.low, row)?.layout ?? 'grid');

      for (const { seat, pos, step } of seats) {
        const t = tL + pos * (tR - tL);
        const at = (angle) => {
          const rad = ringR(angle, rg.S) + 0.16;
          return [rad * Math.cos(angle), rad * Math.sin(angle)];
        };
        const [x, z] = at(t);
        const half = (step * (tR - tL)) / 2;
        const [bx, bz] = at(t - half);
        const [ax, az] = at(t + half);
        const sec = seat >= 90 ? block.high : block.low;
        placements.push({
          sec, row, seat, side: gateAndOffset(sec).gate, tier: rg.name,
          x, y: rg.y, z, yaw: ringYaw(x, z), spacing: Math.hypot(ax - bx, az - bz),
        });
      }
    }
  }
  return placements;
}

const tierOfRow = (row) => (row <= 13 ? TIER.lower : row <= 15 ? TIER.prom : row <= 20 ? TIER.upperInner : TIER.upperOuter);
const LAST_TIER_ROWS = new Set([13, 15, 20, 39]);

// Concrete aisle stairs: wherever an aisle's gate has seats in a row, a tread
// runs along the aisle line, with a half-step on its back half up to the
// next row of the same tier.
export function hkcAisleSteps(layout = 'center-stage') {
  const steps = [];
  for (let aisle = 40; aisle <= 79; aisle++) {
    for (let row = 1; row <= 39; row++) {
      let used = false;
      for (let seat = 81; seat <= 98 && !used; seat++) used = seatExistsOnPlan(aisle, row, seat, layout);
      if (!used) continue;
      const { S, y } = rowGeo(row - 1);
      const { dr, dy } = tierOfRow(row);
      const t = row > 20 ? radialAisleAngle(aisle) : parallelAisleAngle(aisle, S);
      steps.push({ aisle, row, t, S, y, dr, halfStep: LAST_TIER_ROWS.has(row) ? 0 : dy / 2 });
    }
  }
  return steps;
}

// Rows 16-18 of the inner upper blocks after aisles base+2, base+4 and
// base+6 are vomitory tunnels opening onto the promenade.
export const VOMITORIES = [0, 1, 2, 3].flatMap((side) => [2, 4, 6].map((offset) => {
  const low = 40 + side * 10 + offset;
  return { low, high: low + 1, rows: [16, 18] };
}));

// Interior fit-out after the 2008-09 renovation: four seat colour zones,
// LED displays (6.72 m × 3.84 m) at the four corners and a double-layer
// steel space-frame roof clearing the arena by 23 m.
export const INTERIOR = {
  ceilingY: 23,
  deckY: 25,
  frameGrid: 5,
  girderEvery: 3,
  screen: { w: 6.72, h: 3.84, y: 21.4 },
  cornerAngles: SIDE_CENTERS.map((center) => center + 45 * DEG),
};

// Invented advertisers for the illuminated boards; no real sponsors.
export const SPONSOR_BOARDS = [
  { zh: '香港體育館', en: 'HONG KONG COLISEUM' },
  { zh: '東港銀行', en: 'EASTPORT BANK' },
  { zh: '誠信保險', en: 'TRUSTLIFE INSURANCE' },
  { zh: '維港電訊', en: 'HARBOURTEL' },
];

// Concert lighting rig: trusses hung over the stage with moving-head
// fixtures along them.  Each fixture aims away from the stage (dirX/dirZ)
// towards the audience it washes.
export function hkcShowRig(layout = 'center-stage') {
  const trusses = [];
  const fixtures = [];
  const addTruss = (x0, z0, x1, z1, y, spacing, aim, closed = false) => {
    trusses.push({ x0, z0, x1, z1, y });
    const length = Math.hypot(x1 - x0, z1 - z0);
    const count = Math.max(2, Math.round(length / spacing) + 1);
    // A side of a closed loop leaves its end fixture to the next side.
    for (let i = 0; i < count - (closed ? 1 : 0); i++) {
      const f = i / (count - 1);
      const x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f;
      const [dx, dz] = aim(x, z);
      const n = Math.hypot(dx, dz) || 1;
      fixtures.push({ x, y, z, dirX: dx / n, dirZ: dz / n, phase: fixtures.length * 0.9 });
    }
  };
  if (layout === 'end-stage') {
    const { w, d, z } = END_STAGE_STAGE;
    const hx = w / 2 + 1, y = 12;
    for (const tz of [z - d / 2 + 1.5, z, z + d / 2 + 1.5]) {
      addTruss(-hx, tz, hx, tz, y, 2.6, (x) => [x / hx * 0.6, 1]);
    }
  } else {
    const hx = 11, hz = 9, y = 14;
    const outward = (x, z) => [x, z];
    addTruss(-hx, -hz, hx, -hz, y, 3, outward, true);
    addTruss(hx, -hz, hx, hz, y, 3, outward, true);
    addTruss(hx, hz, -hx, hz, y, 3, outward, true);
    addTruss(-hx, hz, -hx, -hz, y, 3, outward, true);
  }
  return { trusses, fixtures };
}

export const hkc = {
  id: 'hkc',
  name: 'Hong Kong Coliseum',
  zh: '香港體育館',
  subtitle: 'Centre Stage 360° configuration',
  dims: 'Arena 40 m × 40 m · ceiling 23 m · inverted-pyramid roof 41 m',
  planUrl: 'https://www.lcsd.gov.hk/en/hkc/common/form/hkc_center_stage.pdf',
  showEffects: true,
  defaultLayout: 'center-stage',
  layouts: [
    {
      id: 'center-stage',
      label: 'Centre Stage',
      zh: '四面台',
      planUrl: 'https://www.lcsd.gov.hk/en/hkc/common/form/hkc_center_stage.pdf',
    },
    {
      id: 'end-stage',
      label: 'End Stage',
      zh: '三面台',
      planUrl: 'https://www.lcsd.gov.hk/en/hkc/common/form/hkc_end_stage.pdf',
    },
  ],

  sides: [
    { base: 40, center: SIDE_CENTERS[0], color: '#e5352c', name: 'Red Gate 40s' },
    { base: 50, center: SIDE_CENTERS[1], color: '#2a6fd6', name: 'Blue Gate 50s' },
    { base: 60, center: SIDE_CENTERS[2], color: '#1fa24c', name: 'Green Gate 60s' },
    { base: 70, center: SIDE_CENTERS[3], color: '#f4b71a', name: 'Yellow Gate 70s' },
  ],

  build(ctx, opts = {}) {
    const { scene } = ctx;
    // The end-stage 三面台 layout withdraws rows 1-8, puts the stage at the
    // Red Gate end and fills the enlarged floor with Brown Gate blocks.
    const endStage = opts.layout === 'end-stage';
    const layoutId = endStage ? 'end-stage' : 'center-stage';
    const SIDES = this.sides;
    // Cross-aisle walkways behind rows 15 and 20.
    const WALK = { S0: rowGeo(14).S + TIER.prom.dr, S1: 35.2, y: 6.9 };
    const UPPER_WALK = { S0: rowGeo(19).S + TIER.upperInner.dr, S1: 39.8, y: 9.74 };

    const terraceMat = new THREE.MeshStandardMaterial({ color: 0x55585e, roughness: 0.95, metalness: 0.02 });
    const strip = (rings) => ringStripGeo(ringR, rings);

    function buildTierRows(rowStart, rowEnd, base) {
      const rings = [];
      for (let r = rowStart; r <= rowEnd; r++) {
        const g = rowGeo(r - 1), dr = base;
        rings.push({ S: g.S, y: g.y }, { S: g.S + dr * 0.995, y: g.y });
        if (r < rowEnd) rings.push({ S: g.S + dr * 0.995, y: g.y + (rowGeo(r).y - g.y) });
      }
      return new THREE.Mesh(strip(rings), terraceMat);
    }
    const firstLowerRow = endStage ? 9 : 1;
    scene.add(buildTierRows(firstLowerRow, 13, TIER.lower.dr));
    scene.add(buildTierRows(14, 15, TIER.prom.dr));
    scene.add(buildTierRows(16, 20, TIER.upperInner.dr));
    scene.add(buildTierRows(21, 39, TIER.upperOuter.dr));

    const walkwayMat = new THREE.MeshStandardMaterial({ color: 0x66696f, roughness: 0.9 });
    scene.add(new THREE.Mesh(strip([{ S: WALK.S0, y: WALK.y }, { S: WALK.S1, y: WALK.y }]), walkwayMat));
    scene.add(new THREE.Mesh(strip([{ S: UPPER_WALK.S0, y: UPPER_WALK.y }, { S: UPPER_WALK.S1, y: UPPER_WALK.y }]), walkwayMat));
    const darkWallMat = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 1, side: THREE.DoubleSide });
    const floorEdgeS = rowGeo(firstLowerRow - 1).S + 0.05;
    scene.add(new THREE.Mesh(strip([{ S: 20.0, y: 0.02 }, { S: floorEdgeS, y: 0.02 }]), terraceMat));
    // Black front wall of the lowest row (row 9 once the retractable rows
    // 1-8 are withdrawn).
    scene.add(new THREE.Mesh(strip([{ S: floorEdgeS, y: 0 }, { S: floorEdgeS, y: rowGeo(firstLowerRow - 1).y }]), darkWallMat));

    /* concrete aisle stairs */
    {
      const boxes = [];
      const tread = (t, S, y, d, h) => {
        const r = ringR(t, S), x = r * Math.cos(t), z = r * Math.sin(t);
        return { x, y, z, yaw: ringYaw(x, z), w: 0.85, h, d };
      };
      for (const s of hkcAisleSteps(layoutId)) {
        boxes.push(tread(s.t, s.S + s.dr / 2, s.y + 0.012, s.dr * 0.99, 0.024));
        if (s.halfStep) boxes.push(tread(s.t, s.S + s.dr * 0.75, s.y + s.halfStep / 2, s.dr / 2, s.halfStep));
      }
      scene.add(createBoxInstances(boxes, new THREE.MeshStandardMaterial({ color: 0x8d9096, roughness: 0.9 })));
    }

    /* white fascias and glass balustrades along the two cross-aisle walkways */
    const fasciaMat = new THREE.MeshStandardMaterial({ color: 0xe2e4e7, roughness: 0.7, side: THREE.DoubleSide });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xc4dcea, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false,
    });
    const railMat = new THREE.LineBasicMaterial({ color: 0xb4bcc6 });
    const ringLine = (S, y, mat) => {
      const pts = [];
      for (let i = 0; i < 320; i++) {
        const t = (i / 320) * Math.PI * 2, r = ringR(t, S);
        pts.push(new THREE.Vector3(r * Math.cos(t), y, r * Math.sin(t)));
      }
      scene.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), mat));
    };
    const band = (S, y0, y1, mat) => scene.add(new THREE.Mesh(strip([{ S, y: y0 }, { S, y: y1 }]), mat));
    for (const [walk, lastRow, nextTier] of [[WALK, 15, TIER.upperInner], [UPPER_WALK, 20, TIER.upperOuter]]) {
      band(walk.S0, rowGeo(lastRow - 1).y, walk.y, fasciaMat);
      band(nextTier.r0, walk.y, nextTier.y0, fasciaMat);
      band(walk.S0, walk.y, walk.y + 0.95, glassMat);
      ringLine(walk.S0, walk.y + 0.95, railMat);
    }

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40),
      new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = 0; scene.add(floor);
    addOutline(scene, 0, 0, 40, 40, 0x5a606b);

    const topRow = rowGeo(38);
    const backS = topRow.S + TIER.upperOuter.dr;
    scene.add(new THREE.Mesh(strip([{ S: backS, y: topRow.y + TIER.upperOuter.dy },
      { S: backS + 2.6, y: 0 }]), darkWallMat));
    addGround(scene, 220, 0x090d14, -0.02);

    /* back wall behind row 39, seen only from inside the bowl, carrying the
       ring of red illuminated boards beneath the roof */
    scene.add(new THREE.Mesh(strip([{ S: backS, y: topRow.y }, { S: backS, y: INTERIOR.deckY }]),
      new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 1, side: THREE.BackSide })));
    {
      // One 512 × 128 panel per board, about 4 m × 1 m round the ring.
      const panelW = 512;
      const c = document.createElement('canvas'); c.width = panelW * SPONSOR_BOARDS.length; c.height = 128;
      const x = c.getContext('2d');
      x.fillStyle = '#111215'; x.fillRect(0, 0, c.width, 128);
      x.textAlign = 'center'; x.textBaseline = 'middle';
      SPONSOR_BOARDS.forEach((board, i) => {
        const left = i * panelW;
        x.fillStyle = '#d4202b'; x.fillRect(left + 10, 8, panelW - 20, 112);
        x.fillStyle = '#fff4ef';
        x.font = '800 54px system-ui, "PingFang HK", "Noto Sans TC", sans-serif';
        x.fillText(board.zh, left + panelW / 2, 50);
        x.font = '700 26px system-ui, sans-serif';
        x.fillText(board.en, left + panelW / 2, 98);
      });
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace;
      scene.add(new THREE.Mesh(ringStripGeo(ringR, [{ S: backS - 0.05, y: 20.3 }, { S: backS - 0.05, y: 21.3 }], 640, 0, Math.PI * 2, 27),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide })));
    }

    /* LED displays at the four corners */
    {
      const { w, h, y } = INTERIOR.screen;
      const c = document.createElement('canvas'); c.width = 672; c.height = 384;
      const x = c.getContext('2d');
      const grad = x.createLinearGradient(0, 0, 0, 384);
      grad.addColorStop(0, '#1b2b52'); grad.addColorStop(1, '#090d1c');
      x.fillStyle = grad; x.fillRect(0, 0, 672, 384);
      x.textAlign = 'center'; x.fillStyle = '#ffffff';
      x.font = '800 92px system-ui, "PingFang HK", "Noto Sans TC", sans-serif'; x.fillText('香港體育館', 336, 190);
      x.font = '700 40px system-ui'; x.fillStyle = '#ffd34d'; x.fillText('HONG KONG COLISEUM', 336, 262);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      // One-sided so a screen seen from behind does not hide the stand.
      const frameMat = new THREE.MeshBasicMaterial({ color: 0x0d0e11 });
      const screenMat = new THREE.MeshBasicMaterial({ map: tex });
      for (const t of INTERIOR.cornerAngles) {
        const r = ringR(t, backS - 0.6);
        const screen = new THREE.Group();
        screen.position.set(r * Math.cos(t), y, r * Math.sin(t));
        screen.rotation.y = Math.atan2(-screen.position.x, -screen.position.z);
        const frame = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.3, h + 0.3), frameMat);
        frame.position.z = -0.02;
        const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMat);
        screen.add(frame, face);
        scene.add(screen);
      }
    }

    /* vomitories through rows 16-18, with lit exit headers over the mouth */
    {
      const exitTex = (() => {
        const c = document.createElement('canvas'); c.width = 512; c.height = 128;
        const x = c.getContext('2d');
        x.fillStyle = '#f4f5f6'; x.fillRect(0, 0, 512, 128);
        x.fillStyle = '#cf1f2a'; x.fillRect(0, 84, 512, 44);
        x.fillStyle = '#12a150'; x.fillRect(176, 12, 160, 62);
        x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.font = '800 34px system-ui, "PingFang HK", sans-serif'; x.fillText('出口 EXIT', 256, 44);
        const sponsor = SPONSOR_BOARDS[2];
        x.font = '700 26px system-ui, "PingFang HK", sans-serif'; x.fillText(`${sponsor.zh}  ${sponsor.en}`, 256, 107);
        const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
      })();
      const mouthMat = new THREE.MeshBasicMaterial({ color: 0x050506, side: THREE.DoubleSide });
      const headerMat = new THREE.MeshBasicMaterial({ map: exitTex });
      const S0 = TIER.upperInner.r0 - 0.03, S1 = rowGeo(18).S;
      const y0 = WALK.y, y1 = rowGeo(18).y;
      const corner = (t, S) => { const r = ringR(t, S); return [r * Math.cos(t), r * Math.sin(t)]; };
      for (const v of VOMITORIES) {
        const front = blockSpan(v.low, v.high, S0, false), back = blockSpan(v.low, v.high, S1, false);
        const inset = 0.45 / ringR((front.t0 + front.t1) / 2, S0);
        const fl = corner(front.t0 + inset, S0), fr = corner(front.t1 - inset, S0);
        const bl = corner(back.t0 + inset, S1), br = corner(back.t1 - inset, S1);
        const quads = [
          [fl, fr, 1], // mouth
          [fl, bl, 0], [br, fr, 0], // side walls
        ];
        const pos = [];
        const g = new THREE.BufferGeometry();
        quads.forEach(([a, b, m], i) => {
          pos.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y0, a[1], b[0], y1, b[1], a[0], y1, a[1]);
          g.addGroup(i * 6, 6, m);
        });
        // Lintel slab level with row 19.
        pos.push(fl[0], y1, fl[1], fr[0], y1, fr[1], br[0], y1, br[1], fl[0], y1, fl[1], br[0], y1, br[1], bl[0], y1, bl[1]);
        g.addGroup(18, 6, 0);
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.computeVertexNormals();
        scene.add(new THREE.Mesh(g, [fasciaMat, mouthMat]));

        const tMid = (front.t0 + front.t1) / 2, rMid = ringR(tMid, S0 - 0.04);
        const width = Math.hypot(fr[0] - fl[0], fr[1] - fl[1]) * 0.8;
        const header = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4), headerMat);
        header.position.set(rMid * Math.cos(tMid), y1 - width / 8 - 0.05, rMid * Math.sin(tMid));
        header.rotation.y = ringYaw(header.position.x, header.position.z);
        scene.add(header);
      }
    }

    /* gate number plates at the head of each upper-tier aisle */
    for (let aisle = 40; aisle <= 79; aisle++) {
      const c = document.createElement('canvas'); c.width = 128; c.height = 72;
      const x = c.getContext('2d');
      x.fillStyle = '#121316'; x.fillRect(0, 0, 128, 72);
      x.fillStyle = SIDES[gateAndOffset(aisle).gate].color; x.fillRect(0, 0, 128, 10);
      x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = '800 50px system-ui'; x.fillText(String(aisle), 64, 44);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const t = radialAisleAngle(aisle), r = ringR(t, TIER.upperOuter.r0 - 0.04);
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.45), new THREE.MeshBasicMaterial({ map: tex }));
      plate.position.set(r * Math.cos(t), UPPER_WALK.y + 0.24, r * Math.sin(t));
      plate.rotation.y = ringYaw(plate.position.x, plate.position.z);
      scene.add(plate);
    }

    /* stage — 四面台: centred box; 三面台: the plan's stage rectangle at the
       Red Gate end (-Z), its front facing +Z */
    const STAGE = endStage
      ? { ...END_STAGE_STAGE, title: 'END STAGE', zh: '三面台', arrow: '正面 ↓', front: 1 }
      : { w: 16, d: 12, z: 0, title: 'CENTRE STAGE', zh: '中央舞台', arrow: '正面 →', front: 1 };
    const stageGroup = new THREE.Group();
    const stage = new THREE.Mesh(new THREE.BoxGeometry(STAGE.w, 1.2, STAGE.d),
      new THREE.MeshStandardMaterial({ color: 0x2a3242, roughness: 0.6 }));
    stage.position.set(0, 0.6, STAGE.z); stage.name = 'stage';
    stage.userData.label = endStage ? 'End Stage 三面台' : 'Centre Stage 中央舞台';
    stageGroup.add(stage);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(STAGE.w + 0.3, 0.12, STAGE.d + 0.3),
      new THREE.MeshStandardMaterial({ color: 0x111622, emissive: 0xffc44d, emissiveIntensity: 0.55 }));
    trim.position.set(0, 1.22, STAGE.z); stageGroup.add(trim);
    {
      const c = document.createElement('canvas'); c.width = 1024; c.height = endStage ? 864 : 768;
      const x = c.getContext('2d');
      x.fillStyle = '#232b3a'; x.fillRect(0, 0, 1024, c.height);
      x.fillStyle = '#ffd34d'; x.font = '700 96px system-ui'; x.textAlign = 'center';
      x.fillText(STAGE.title, 512, c.height / 2 - 44);
      x.font = '600 56px system-ui'; x.fillStyle = '#8fa3c0'; x.fillText(STAGE.zh, 512, c.height / 2 + 52);
      x.font = '600 44px system-ui'; x.fillStyle = '#46d39a'; x.fillText(STAGE.arrow, 512, c.height - 40);
      const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4;
      const top = new THREE.Mesh(new THREE.PlaneGeometry(STAGE.w - 1.5, STAGE.d - 1.2), new THREE.MeshBasicMaterial({ map: tex }));
      top.rotation.x = -Math.PI / 2;
      top.position.set(0, 1.33, STAGE.z); stageGroup.add(top);
      const front = new THREE.Mesh(new THREE.BoxGeometry(STAGE.w + 0.3, 0.16, 0.5),
        new THREE.MeshStandardMaterial({ color: 0x111622, emissive: 0x46d39a, emissiveIntensity: 0.7 }));
      front.position.set(0, 1.22, STAGE.z + (STAGE.d / 2 + 0.15) * STAGE.front); stageGroup.add(front);
    }
    scene.add(stageGroup);

    /* wheelchair platforms WP1–WP11 on rows 14-15 */
    const wpMeshes = [];
    function wpLabelTexture(text) {
      const c = document.createElement('canvas'); c.width = 256; c.height = 128;
      const x = c.getContext('2d');
      x.fillStyle = '#e8edf4'; x.fillRect(0, 0, 256, 128);
      x.fillStyle = '#1c2432'; x.font = '800 78px system-ui'; x.textAlign = 'center'; x.fillText(text, 128, 92);
      return new THREE.CanvasTexture(c);
    }
    function addFloorDecal(text, x, z, rotationZ = 0, w = 1.9, h = 0.95, y = 0.1) {
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: wpLabelTexture(text) }));
      decal.position.set(x, y, z);
      decal.rotation.x = -Math.PI / 2; decal.rotation.z = rotationZ;
      scene.add(decal);
    }
    {
      const wpMat = new THREE.MeshStandardMaterial({ color: 0x6b7684, roughness: 0.85, side: THREE.DoubleSide });
      const topY = TIER.prom.y0 + TIER.prom.dy + 0.06;
      for (const wp of WHEELCHAIR_PLATFORMS) {
        const inner = blockSpan(wp.aisle, wp.aisle + 1, PLATFORM_S.S0, false);
        const outer = blockSpan(wp.aisle, wp.aisle + 1, PLATFORM_S.S1, false);
        const segs = 16, pos = [], idx = [];
        for (let k = 0; k <= segs; k++) {
          const f = k / segs;
          const tIn = inner.t0 + f * (inner.t1 - inner.t0);
          const tOut = outer.t0 + f * (outer.t1 - outer.t0);
          const rIn = ringR(tIn, PLATFORM_S.S0), rOut = ringR(tOut, PLATFORM_S.S1);
          pos.push(rIn * Math.cos(tIn), topY, rIn * Math.sin(tIn), rOut * Math.cos(tOut), topY, rOut * Math.sin(tOut));
          pos.push(rIn * Math.cos(tIn), TIER.prom.y0 - 0.2, rIn * Math.sin(tIn));
        }
        for (let k = 0; k < segs; k++) {
          const a = k * 3, b = a + 1, c = a + 3, d = a + 4, fa = a + 2, fc = a + 5;
          idx.push(a, c, b, b, c, d, fa, c, a, fa, fc, c);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setIndex(idx); g.computeVertexNormals();
        const p = new THREE.Mesh(g, wpMat);
        p.userData.wp = wp.id;
        scene.add(p); wpMeshes.push(p);

        const tMid = platformCenterAngle(wp.aisle);
        const labelS = (PLATFORM_S.S0 + PLATFORM_S.S1) / 2;
        const rMid = ringR(tMid, labelS);
        const x = rMid * Math.cos(tMid), z = rMid * Math.sin(tMid);
        addFloorDecal(`WP${wp.id}`, x, z, ringYaw(x, z), 1.9, 0.95, topY + 0.02);
      }
    }

    /* stand seats (instanced) */
    const seatWidth = 0.56;
    const placements = hkcStandPlacements(layoutId).map((p) => ({
      ...p,
      widthScale: Math.min(p.tier === 'Upper Tier' ? 1.12 : 1, p.spacing * 0.82 / seatWidth),
    }));

    /* centre stage: the two WZ wheelchair zones on the floor in front of
       Green rows 1-8 */
    const wzMat = new THREE.MeshStandardMaterial({ color: 0x3a4a42, roughness: 0.85 });
    const addWz = (x, z, w, d, rotationY = 0) => {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), wzMat);
      slab.position.set(x, 0.04, z); slab.rotation.y = rotationY;
      slab.userData.label = 'Arena Floor Wheelchair Seating Zone 輪椅座位區';
      scene.add(slab);
      addFloorDecal('WZ', x, z, rotationY, 2.2, 1.1);
    };
    if (!endStage) {
      for (const aisle of [63, 65]) {
        const S = TIER.lower.r0 - 1.3;
        const { t0, t1 } = blockSpan(aisle, aisle + 1, S, false);
        const t = (t0 + t1) / 2, r = ringR(t, S);
        addWz(r * Math.cos(t), r * Math.sin(t), 5.6, 1.8);
      }
    }

    /* arena floor seats (end stage 三面台 only) — Brown Gate 啡閘 blocks
       facing the stage at the Red Gate end, rows stepping towards +Z */
    if (endStage) {
      for (const block of END_STAGE_FLOOR_BLOCKS) {
        const seatNumbers = floorBlockSeatNumbers(block.seats);
        for (let r = 0; r < block.rows; r++) {
          for (let s = 0; s < block.seats; s++) {
            const seat = seatNumbers[s];
            placements.push({
              x: block.x + (s - (block.seats - 1) / 2) * block.seatPitch,
              y: 0,
              z: block.z + r * block.rowPitch,
              yaw: Math.PI,
              sec: seat >= 90 ? block.gateHigh : block.gateLow,
              row: FLOOR_ROW_LETTERS[block.rowOffset + r], seat,
              tier: 'Arena Floor', zone: 'Brown Gate 啡閘', color: '#c42f52', side: 0,
              alt: r % 2,
              widthScale: Math.min(1, block.seatPitch * 0.82 / seatWidth),
            });
          }
        }
      }
      for (const zone of END_STAGE_FLOOR_WZ) addWz(zone.x, zone.z, zone.w, zone.d);
    }

    // Stand seats inherit their gate-side colour; floor blocks carry their own.
    for (const p of placements) p.color ??= SIDES[p.side].color;
    const { seats, baseColors, seatIndex } = createSeatInstances(placements, {
      // Moulded tip-up seat: pan and a slightly reclined shell back.
      boxes: [
        { size: [seatWidth, 0.08, 0.40], pos: [0, 0.30, 0.04] },
        { size: [seatWidth, 0.50, 0.06], pos: [0, 0.58, -0.17], rotX: -0.2 },
      ],
      shade: (p) => (p.tier === 'Upper Tier' ? 0.88 : p.tier === 'Promenade Level' ? 0.92 : 0.96),
      altShade: 0.03,
      roughness: 0.55,
      metalness: 0.05,
    });
    scene.add(seats);

    /* double-layer steel space-frame roof: bottom chords at the 23 m
       clearance, top chords offset half a bay and tied by diagonals, black
       deck above, primary girders, catwalks and house lights.  It fades out
       as the camera rises above it so overhead views see into the bowl. */
    const roofGroup = new THREE.Group();
    {
      const { ceilingY, deckY, frameGrid: g, girderEvery } = INTERIOR;
      const roofS = backS + 0.6;
      const halfSpan = (c) => Math.max(0, roofS ** P_SUPER - Math.abs(c) ** P_SUPER) ** (1 / P_SUPER);
      const inside = (x, z) => Math.abs(x) ** P_SUPER + Math.abs(z) ** P_SUPER <= roofS ** P_SUPER;
      const n = Math.floor(roofS / g);

      const deckShape = new THREE.Shape();
      for (let i = 0; i <= 256; i++) {
        const t = (i / 256) * Math.PI * 2, r = ringR(t, roofS);
        if (i === 0) deckShape.moveTo(r * Math.cos(t), r * Math.sin(t)); else deckShape.lineTo(r * Math.cos(t), r * Math.sin(t));
      }
      const deckGeo = new THREE.ShapeGeometry(deckShape, 4);
      deckGeo.rotateX(Math.PI / 2); deckGeo.translate(0, deckY, 0);
      const deckMat = new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 1, side: THREE.DoubleSide, transparent: true });
      const deck = new THREE.Mesh(deckGeo, deckMat);

      const pts = [];
      const seg = (ax, ay, az, bx, by, bz) => pts.push(new THREE.Vector3(ax, ay, az), new THREE.Vector3(bx, by, bz));
      for (let k = -n; k <= n; k++) {
        const c = k * g, e = halfSpan(c);
        seg(-e, ceilingY, c, e, ceilingY, c); seg(c, ceilingY, -e, c, ceilingY, e);
        const ct = c + g / 2, et = halfSpan(ct);
        if (et > 0) { seg(-et, deckY, ct, et, deckY, ct); seg(ct, deckY, -et, ct, deckY, et); }
      }
      for (let i = -n; i < n; i++) {
        for (let j = -n; j < n; j++) {
          const tx = (i + 0.5) * g, tz = (j + 0.5) * g;
          if (!inside(tx, tz)) continue;
          for (const [bx, bz] of [[i * g, j * g], [(i + 1) * g, j * g], [i * g, (j + 1) * g], [(i + 1) * g, (j + 1) * g]]) {
            if (inside(bx, bz)) seg(tx, deckY, tz, bx, ceilingY, bz);
          }
        }
      }
      const frameMat = new THREE.LineBasicMaterial({ color: 0x343840, transparent: true });
      const frame = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), frameMat);

      const girders = [];
      for (let k = -n; k <= n; k += girderEvery) {
        const c = k * g, e = halfSpan(c);
        girders.push({ x: 0, y: (ceilingY + deckY) / 2, z: c, w: 2 * e, h: deckY - ceilingY, d: 0.5 });
        girders.push({ x: c, y: (ceilingY + deckY) / 2, z: 0, w: 0.5, h: deckY - ceilingY, d: 2 * e });
      }
      const girderMat = new THREE.MeshStandardMaterial({ color: 0x08090b, roughness: 0.95, transparent: true });
      const girderMesh = createBoxInstances(girders, girderMat);

      const catwalks = [];
      for (const half of [12, 24]) {
        for (const sgn of [-1, 1]) {
          catwalks.push({ x: 0, y: ceilingY - 0.4, z: sgn * half, w: 2 * half + 0.9, h: 0.12, d: 0.9 });
          catwalks.push({ x: sgn * half, y: ceilingY - 0.4, z: 0, w: 0.9, h: 0.12, d: 2 * half + 0.9 });
        }
      }
      const catwalkMat = new THREE.MeshStandardMaterial({ color: 0x9aa1ab, roughness: 0.5, metalness: 0.6, transparent: true });
      const catwalkMesh = createBoxInstances(catwalks, catwalkMat);

      const lamps = [];
      for (let i = -n; i <= n; i += 2) {
        for (let j = -n; j <= n; j += 2) {
          if (inside(i * g, j * g)) lamps.push({ x: i * g, y: ceilingY - 0.1, z: j * g, w: 0.55, h: 0.12, d: 0.55 });
        }
      }
      const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff3d6, transparent: true });
      const lampMesh = createBoxInstances(lamps, lampMat);

      const fadeMats = [deckMat, frameMat, girderMat, catwalkMat, lampMat];
      const fadeObjects = [frame, girderMesh, catwalkMesh, lampMesh];
      deck.frustumCulled = false;
      deck.onBeforeRender = (_renderer, _scene, camera) => {
        const k = ceilingFade(camera.position.y, ceilingY + 1, deckY + 7);
        for (const m of fadeMats) m.opacity = k;
        deckMat.depthWrite = k > 0.98;
        for (const o of fadeObjects) o.visible = k > 0.02;
      };
      roofGroup.add(deck, frame, girderMesh, catwalkMesh, lampMesh);
    }
    scene.add(roofGroup);

    // Warm house lights from the roof so the far stands keep their colour;
    // dimmed while the show effects run.
    const houseLight = new THREE.HemisphereLight(0xfff1dc, 0x2a2620, 0.75);
    scene.add(houseLight);

    /* concert show: lighting rig with moving-head beams, LED screens and
       light-sticks in the crowd (toggled through showGroup) */
    const showGroup = new THREE.Group();
    const showTick = [];
    {
      const BEAM_COLORS = [0xff3bd4, 0x2fd8ff, 0xffb347, 0x8a5cff, 0xfff4e0];
      const rig = hkcShowRig(layoutId);
      const trussMat = new THREE.MeshStandardMaterial({ color: 0x9aa1ab, roughness: 0.45, metalness: 0.7 });
      const trussBoxes = rig.trusses.map(({ x0, z0, x1, z1, y }) => ({
        x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, yaw: Math.atan2(x1 - x0, z1 - z0),
        w: 0.5, h: 0.5, d: Math.hypot(x1 - x0, z1 - z0) + 0.5,
      }));
      showGroup.add(createBoxInstances(trussBoxes, trussMat));
      const chains = [];
      for (const { x0, z0, x1, z1, y } of rig.trusses) {
        for (const [cx, cz] of [[x0, z0], [x1, z1]]) chains.push(new THREE.Vector3(cx, y, cz), new THREE.Vector3(cx, INTERIOR.ceilingY, cz));
      }
      showGroup.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(chains),
        new THREE.LineBasicMaterial({ color: 0x6b717b })));

      const headGeo = new THREE.BoxGeometry(0.45, 0.5, 0.45);
      const headMat = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.6 });
      const beams = rig.fixtures.map((f, i) => {
        const head = new THREE.Mesh(headGeo, headMat);
        head.position.set(f.x, f.y - 0.5, f.z);
        const beam = createLightBeam(BEAM_COLORS[i % BEAM_COLORS.length], 22, 2.1);
        beam.position.set(f.x, f.y - 0.75, f.z);
        const lens = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: beam.material.color }));
        lens.position.copy(beam.position);
        showGroup.add(head, beam, lens);
        return { f, i, beam, lens };
      });
      showTick.push((t) => {
        const cue = Math.floor(t / 4);
        for (const { f, i, beam, lens } of beams) {
          const tilt = 0.55 + 0.3 * Math.sin(t * 0.8 + f.phase);
          const pan = 0.35 * Math.sin(t * 0.55 + f.phase * 1.7);
          const ax = f.dirX * Math.cos(pan) - f.dirZ * Math.sin(pan);
          const az = f.dirX * Math.sin(pan) + f.dirZ * Math.cos(pan);
          beam.rotation.set(-az * tilt, 0, ax * tilt);
          beam.material.color.setHex(BEAM_COLORS[(i + cue) % BEAM_COLORS.length]);
          lens.material.color.copy(beam.material.color);
        }
      });

      /* LED screens: a four-sided cube over the centre stage, or a backdrop
         wall and two side screens for the end stage */
      const c = document.createElement('canvas'); c.width = 1024; c.height = 576;
      const x = c.getContext('2d');
      const grad = x.createLinearGradient(0, 0, 1024, 576);
      grad.addColorStop(0, '#3a0d5c'); grad.addColorStop(0.55, '#b0136b'); grad.addColorStop(1, '#ff7a3d');
      x.fillStyle = grad; x.fillRect(0, 0, 1024, 576);
      x.textAlign = 'center'; x.fillStyle = '#ffffff';
      x.font = '900 120px system-ui, sans-serif'; x.fillText('LIVE', 512, 270);
      x.font = '800 54px system-ui, "PingFang HK", sans-serif'; x.fillText('紅館演唱會 2026', 512, 360);
      x.font = '600 34px system-ui, sans-serif'; x.fillStyle = '#ffe3f2'; x.fillText('HONG KONG COLISEUM', 512, 420);
      const showTex = new THREE.CanvasTexture(c); showTex.colorSpace = THREE.SRGBColorSpace;
      const screenMat = new THREE.MeshBasicMaterial({ map: showTex });
      const panelMat = new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.7 });
      const addScreen = (w, h, px, py, pz, rotY) => {
        const screen = new THREE.Group();
        screen.position.set(px, py, pz); screen.rotation.y = rotY;
        const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, h + 0.3, 0.3), panelMat);
        back.position.z = -0.16;
        screen.add(back, new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMat));
        showGroup.add(screen);
      };
      if (endStage) {
        const { w, d, z } = END_STAGE_STAGE;
        addScreen(w - 2, 7, 0, 1.32 + 3.6, z - d / 2 + 0.4, 0);
        for (const sx of [-1, 1]) addScreen(4.5, 6.5, sx * (w / 2 + 3.2), 7.5, z + 1, 0);
      } else {
        const cw = 8, ch = 4.5, cy = 18.5;
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI / 2;
          addScreen(cw, ch, Math.sin(a) * cw / 2, cy, Math.cos(a) * cw / 2, a);
        }
      }
      showTick.push((t) => screenMat.color.setScalar(0.82 + 0.18 * Math.sin(t * 2.1)));

      /* light-sticks and phone torches across the audience */
      const picked = pickLightsticks(placements, 0.32, 1983);
      const stickPos = new Float32Array(picked.length * 3);
      const stickCol = new Float32Array(picked.length * 3);
      const stickColor = new THREE.Color();
      picked.forEach((index, k) => {
        const p = placements[index];
        stickPos.set([p.x, p.y + 1.05, p.z], k * 3);
        stickColor.setHex(k % 5 === 0 ? 0xfff6e6 : BEAM_COLORS[k % 3]);
        stickCol.set([stickColor.r, stickColor.g, stickColor.b], k * 3);
      });
      const stickGeo = new THREE.BufferGeometry();
      stickGeo.setAttribute('position', new THREE.Float32BufferAttribute(stickPos, 3));
      stickGeo.setAttribute('color', new THREE.Float32BufferAttribute(stickCol, 3));
      const glow = document.createElement('canvas'); glow.width = glow.height = 64;
      const gx = glow.getContext('2d');
      const halo = gx.createRadialGradient(32, 32, 0, 32, 32, 32);
      halo.addColorStop(0, 'rgba(255,255,255,1)'); halo.addColorStop(0.25, 'rgba(255,255,255,0.85)');
      halo.addColorStop(1, 'rgba(255,255,255,0)');
      gx.fillStyle = halo; gx.fillRect(0, 0, 64, 64);
      const stickMat = new THREE.PointsMaterial({
        size: 0.22, map: new THREE.CanvasTexture(glow), vertexColors: true, transparent: true, opacity: 0.9,
        blending: THREE.AdditiveBlending, depthWrite: false,
      });
      showGroup.add(new THREE.Points(stickGeo, stickMat));
      showTick.push((t) => { stickMat.opacity = 0.7 + 0.25 * Math.sin(t * 3.3); });
    }
    scene.add(showGroup);
    addFrameHook(scene, () => {
      houseLight.intensity = showGroup.visible ? 0.3 : 0.75;
      if (!showGroup.visible) return;
      const t = performance.now() / 1000;
      for (const tick of showTick) tick(t);
    });

    /* side labels */
    const labelGroup = new THREE.Group();
    function makeLabel(text, sub, color) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 200;
      const x = c.getContext('2d'); x.textAlign = 'center';
      x.fillStyle = color; x.font = '800 88px system-ui'; x.fillText(text, 256, 88);
      x.fillStyle = '#c8d4e8'; x.font = '600 42px system-ui'; x.fillText(sub, 256, 160);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
      sp.scale.set(13, 5.1, 1); return sp;
    }
    const SIDE_SUB = ['Red Gate', 'Blue Gate', 'Green Gate', 'Yellow Gate'];
    SIDES.forEach((s, i) => {
      const t = s.center, rad = ringR(t, topRow.S + 13);
      const sp = makeLabel(`${s.base}–${s.base + 9}`, SIDE_SUB[i], s.color);
      sp.position.set(rad * Math.cos(t), topRow.y + 8, rad * Math.sin(t));
      labelGroup.add(sp);
    });
    scene.add(labelGroup);

    const describe = (p) => ({ main: `Sec ${p.sec} · Row ${p.row} · Seat ${p.seat}`, sub: `${p.zone || SIDES[p.side].name} — ${p.tier}` });

    return { placements, seats, baseColors, seatIndex, wpMeshes, stage, roofGroup, labelGroup, showGroup, describe };
  },
};
