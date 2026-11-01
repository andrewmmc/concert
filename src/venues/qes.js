// Queen Elizabeth Stadium (伊利沙伯體育館) — modelled from the five official
// LCSD seating plans in misc/qes (central_stage_layout.pdf,
// end_stage_layout.pdf, 3_side_end_stage_layout.pdf, boxing_ring_layout.pdf,
// central_court_layout.pdf).  The plans are pure-vector drawings with all text
// converted to outlines, so the seat rectangles, section dividers, row bands
// and printed seat numbers were recovered geometrically and by OCR, then
// reconciled against the section totals printed on each plan.
//
// The stadium seats surround a rectangular arena on four raked stands spread
// over three levels:
//   · 3/F (ground) — the arena floor plus the low north/south rows C-G
//   · 4/F          — north/south rows H-L and east/west rows F-L
//   · 5/F          — north/south rows M-P and east/west rows M-U
// Eight numbered stand sections wrap the arena (page placement: 6 = NW,
// 7 = NE, 3 = SW, 2 = SE, 5 = W-north, 4 = W-south, 8 = E-north, 1 = E-south).
// The arena floor carries sections 9 (south half) and 10 (north half) whenever
// a layout uses floor seating.
//
// The interior follows the LCSD arena photos: a red/amber/green/blue seat
// mosaic on grey concrete terraces with light-grey aisle stairs and steel
// handrails, navy stand fronts round a light-grey arena floor of red folding
// chairs, navy upper walls with white section numbers, the red dot-matrix
// welcome board and clock, and a black ceiling over lighting bridges with
// the central and end speaker clusters.
import * as THREE from 'three';
import {
  addGround, canvasTexture, ceilingFade, createBoxInstances, createLightsticks, createMovingHeads, createScreen,
  createSeatInstances, createTrusses, driveShow, hangTruss, hashUnit, labelTexture, mosaicColor,
} from '../scene.js';
import { rigBoxes } from '../lib/sightlines.js';

const QES_LABEL = {
  font: '800 70px system-ui',
  subFont: '600 36px system-ui',
  subColor: '#c8d4e8',
  textY: 104,
  subY: 170,
};

// ---------------------------------------------------------------------------
// Stand sections.  Totals are read directly off the plans and are identical in
// every layout that keeps the section open.  `stand` is the physical side;
// `sideIndex` indexes the four legend gates below.  Sections 1/4/5/8 each hide
// a 10-seat wheelchair platform (5 wheelchair + 5 minder) inside their total
// that is drawn as a platform slab rather than individual seats, so the
// per-row seat specs below sum to `total - platform`.
// ---------------------------------------------------------------------------
export const QES_STAND_SECTIONS = [
  { id: 1, total: 413, stand: 'east',  sideIndex: 1, platform: '1W' },
  { id: 2, total: 345, stand: 'south', sideIndex: 2, platform: null },
  { id: 3, total: 337, stand: 'south', sideIndex: 2, platform: null },
  { id: 4, total: 396, stand: 'west',  sideIndex: 3, platform: '4W' },
  { id: 5, total: 389, stand: 'west',  sideIndex: 3, platform: '5W' },
  { id: 6, total: 325, stand: 'north', sideIndex: 0, platform: null },
  { id: 7, total: 274, stand: 'north', sideIndex: 0, platform: null },
  { id: 8, total: 413, stand: 'east',  sideIndex: 1, platform: '8W' },
];

// Compact per-section seat data.  `|` separates physically-separate blocks
// (aisle gaps); `,` separates seat-number skips *within* one contiguous block;
// `a-b` is an inclusive range.  Row keys are letter ranges (`G-L`) or comma
// groups (`P,Q`) expanded by expandRows().
const STAND_ROWS_RAW = {
  1: [
    ['F', '29-33 | 36-47'], ['G-L', '22-33 | 36-47'],
    ['M', '3-10 | 14-17 | 20-26 | 32-34 | 37-47'],
    ['N', '5-12 | 14-17 | 20-26 | 32-34 | 37-47'],
    ['O', '6-12 | 13-17 | 20-26 | 32-34 | 37-47'],
    ['P-S', '14-17 | 20-34 | 37-47'],
    ['T', '28-34 | 37-39 | 43-47'], ['U', '37-39 | 43-47'],
  ],
  2: [
    ['C', '30-32,34-35 | 37-39,41-43 | 48-57'],
    ['D-G', '30-32,34-35 | 37-39,41-43 | 48-60'],
    ['H-L', '38-51 | 54-67'],
    ['M', '45-56 | 59-69 | 72'], ['N', '45-56 | 59-68'], ['O', '45-56 | 59-67'],
    ['P', '42-47 | 50-55 | 58-63 | 65-67'],
  ],
  3: [
    ['C-G', '13-25'], ['H-L', '6-19 | 22-35'],
    ['M', '1 | 4-14 | 17-28 | 31-42'], ['N', '5-14 | 17-28 | 31-42'],
    ['O', '6-14 | 17-28 | 31-42'],
    ['P', '6-8 | 10-15 | 18-23 | 26-31 | 33-40'],
  ],
  4: [
    ['F', '51-62 | 65-69'], ['G-L', '51-62 | 65-76'],
    ['M', '51-61 | 64-66 | 72-78 | 81-84 | 86-93'],
    ['N', '51-61 | 64-66 | 72-78 | 81-84 | 87-91'],
    ['O', '51-61 | 64-66 | 72-78 | 81 | 86-89'],
    ['P,Q', '51-61 | 64-78 | 81'], ['R,S', '51-61 | 64-78 | 81-82'],
    ['T', '51-55 | 59-61 | 64-70'], ['U', '51-55 | 59-61 | 64-66'],
  ],
  5: [
    ['F', '30-34 | 37-48'], ['G-L', '23-34 | 37-48'],
    ['M', '6-13 | 15-18 | 21-27 | 33-35 | 38-48'],
    ['N', '8-12 | 15-18 | 21-27 | 33-35 | 38-48'],
    ['O', '10-13 | 21-27 | 33-35 | 38-48'],
    ['P-S', '21-35 | 38-48'],
    ['T', '29-35 | 38-40 | 44-48'], ['U', '33-35 | 38-40 | 44-48'],
  ],
  6: [
    ['C-G', '30-32,34-35 | 37-39,41-43 | 48-60'], ['H-L', '38-51 | 54-67'],
    ['M,N', '48-51 | 54-64 | 67-72'], ['O', '47-55 | 58-71'],
  ],
  7: [
    ['C', '16-25'], ['D-G', '13-25'], ['H-L', '6-19 | 22-35'],
    ['M', '1-7 | 16-22 | 25-34 | 37-41'], ['N', '16-22 | 25-34 | 37-41'],
    ['O', '18-31 | 33-39'],
  ],
  8: [
    ['F', '50-61 | 64-68'], ['G-L', '50-61 | 64-75'],
    ['M', '50-60 | 63-65 | 71-77 | 80-83 | 87-94'],
    ['N', '50-60 | 63-65 | 71-77 | 80-84 | 86-92'],
    ['O', '50-60 | 63-65 | 71-77 | 80-84 | 85-91'],
    ['P-S', '50-60 | 63-77 | 80-83'],
    ['T', '50-54 | 58-60 | 63-69'], ['U', '50-54 | 58-60'],
  ],
};

/* Expand a row-letter key such as 'G-L' or 'P,Q' into individual letters. */
export function expandRows(key) {
  const out = [];
  for (const part of key.split(',')) {
    if (part.includes('-')) {
      const a = part.charCodeAt(0), b = part.charCodeAt(part.length - 1);
      for (let c = a; c <= b; c++) out.push(String.fromCharCode(c));
    } else {
      out.push(part);
    }
  }
  return out;
}

/* QES_STAND_ROWS[section][rowLetter] = compact seat spec string. */
export const QES_STAND_ROWS = (() => {
  const map = {};
  for (const [sec, rows] of Object.entries(STAND_ROWS_RAW)) {
    map[sec] = {};
    for (const [key, spec] of rows) {
      for (const row of expandRows(key)) map[sec][row] = spec;
    }
  }
  return map;
})();

/* Parse "a-b" / "a" (ascending or descending) into an array of seat numbers. */
function parseRange(token) {
  const parts = token.split('-');
  if (parts.length === 1) return [Number(parts[0])];
  const a = Number(parts[0]), b = Number(parts[1]);
  const step = a <= b ? 1 : -1, out = [];
  for (let n = a; ; n += step) { out.push(n); if (n === b) break; }
  return out;
}

/* Parse a seat spec into an array of physical blocks, each an array of seat
   numbers.  `|` = new physical block; `,` = number skip within a block. */
export function parseSeatSpec(spec) {
  return spec.split('|').map((block) =>
    block.trim().split(',').flatMap((tok) => parseRange(tok.trim())));
}

/* Number of drawn seats a row spec contains. */
export function standRowSeatCount(spec) {
  return parseSeatSpec(spec).reduce((sum, block) => sum + block.length, 0);
}

// ---------------------------------------------------------------------------
// Floor level (3/F / 4/F / 5/F) for a stand section + row.  North/south stands
// gain a 3/F ground tier (rows C-G); east/west stands start at 4/F (row F).
// ---------------------------------------------------------------------------
const NS_SECTIONS = [2, 3, 6, 7];

export function tierOf(section, row) {
  const c = row.charCodeAt(0) - 64; // A = 1
  if (NS_SECTIONS.includes(section)) {
    if (c <= 7) return '3/F';   // C-G
    if (c <= 12) return '4/F';  // H-L
    return '5/F';               // M-P
  }
  if (c <= 12) return '4/F';    // F-L
  return '5/F';                 // M-U
}

// ---------------------------------------------------------------------------
// Layouts.  Floor holds the arena sections 9/10 published totals (including
// their arena-floor wheelchair zones); closedStands lists stand sections hidden
// behind an end stage.  Wheelchair platforms are the E/W stand slabs.
// ---------------------------------------------------------------------------
export const QES_LAYOUTS = [
  {
    id: 'end-stage', label: 'End Stage', zh: '正面舞台',
    closedStands: [], floor: { 9: 308, 10: 302 },
    platforms: ['1W', '4W', '5W', '8W'], floorZones: ['10W'], stage: 'west',
  },
  {
    id: '3-side-end-stage', label: '3-Side End Stage', zh: '三面舞台',
    closedStands: [4, 5], floor: { 9: 302, 10: 302 },
    platforms: ['1W', '8W'], floorZones: ['9W', '10W'], stage: 'west',
  },
  {
    id: 'central-stage', label: 'Central Stage', zh: '中央舞台',
    closedStands: [], floor: { 9: 320, 10: 314 },
    platforms: ['1W', '4W', '5W', '8W'], floorZones: ['10W'], stage: 'center',
  },
  {
    id: 'boxing-ring', label: 'Boxing Ring', zh: '擂台',
    closedStands: [], floor: { 9: 240, 10: 222 },
    platforms: ['1W', '4W', '5W', '8W'], floorZones: ['10W'], stage: 'ring',
  },
  {
    id: 'central-court', label: 'Central Court', zh: '中央場地',
    closedStands: [], floor: {},
    platforms: ['1W', '4W', '5W', '8W'], floorZones: [], stage: 'center',
    seatPlan: {
      status: 'verified',
      note: 'No arena-floor seating; stand sections 1-8 follow the LCSD plan.',
      noteZh: '沒有場地座位；看台 1 至 8 區依照康文署座位表。',
    },
  },
];

/* Resolve a layout id, falling back to the default end-stage plan. */
export function qesLayout(id) {
  return QES_LAYOUTS.find((l) => l.id === id) || QES_LAYOUTS[0];
}

/* Total modelled seats for a layout: open stand totals + floor section totals. */
export function layoutSeatTotal(id) {
  const layout = qesLayout(id);
  let total = 0;
  for (const s of QES_STAND_SECTIONS) {
    if (!layout.closedStands.includes(s.id)) total += s.total;
  }
  for (const t of Object.values(layout.floor)) total += t;
  return total;
}

// ---------------------------------------------------------------------------
// Geometry mapping.  Plan coordinates are A3 points; the arena centre sits at
// (481.85, 389.70).  Seat numbers map to the along-row axis by the linear fits
// recovered from the plan; row bands give the perpendicular (depth) position.
// ---------------------------------------------------------------------------
const PDF_CX = 481.85, PDF_CY = 389.70;
const SCALE = 0.06; // points → world units
const toX = (px) => (px - PDF_CX) * SCALE;
const toZ = (py) => (py - PDF_CY) * SCALE;

// Along-row seat-number → plan-coordinate fits (central-stage extraction).
const SEAT_FIT = {
  north: (n) => -6.8506 * n + 735.95, // → plan x
  south: (n) => 7.0420 * n + 227.81,  // → plan x
  west: (n) => 6.7733 * n + 47.46,    // → plan y
  east: (n) => -6.7699 * n + 710.88,  // → plan y
};

// Perpendicular row-band plan coordinate (arena-side row first).
const WEST_BANDS = {
  U: 42, T: 54, S: 64, R: 76, Q: 88, P: 100, O: 110, N: 122, M: 134,
  L: 162, K: 174, J: 186, I: 196, H: 208, G: 220, F: 230,
};
const ROW_BANDS = {
  west: WEST_BANDS,
  east: Object.fromEntries(Object.entries(WEST_BANDS).map(([r, v]) => [r, 964 - v])),
  north: {
    O: 64, N: 76, M: 86, L: 120, K: 132, J: 142, I: 154, H: 166,
    G: 190, F: 200, E: 212, D: 224, C: 234,
  },
  south: {
    C: 538, D: 550, E: 560, F: 572, G: 584, H: 606, I: 618, J: 630,
    K: 640, L: 652, M: 682, N: 692, O: 704, P: 716,
  },
};

/* Raked seat height: rows step up away from the arena, with a jump at each
   floor-level boundary so the three tiers read as separate decks. */
function rowHeight(section, row) {
  const c = row.charCodeAt(0) - 64;
  const idx = NS_SECTIONS.includes(section) ? c - 3 : c - 6; // 0 at arena row
  const tier = tierOf(section, row);
  const off = tier === '3/F' ? 0 : tier === '4/F' ? 2.6 : 5.2;
  return 1.0 + idx * 0.34 + off;
}

// Stand seats are fitted in a random red / amber / green / blue mosaic; the
// arena-floor seating is red folding chairs.
export const QES_SEAT_MOSAIC = [
  { color: '#d6332e', weight: 1, name: 'Red seats' },
  { color: '#f1a321', weight: 1, name: 'Amber seats' },
  { color: '#1f9a58', weight: 1, name: 'Green seats' },
  { color: '#2b63c6', weight: 1, name: 'Blue seats' },
];
export const QES_FLOOR_CHAIR = '#c3242c';
const SIDE_NAME = [
  'North Stand 北看台', 'East Stand 東看台',
  'South Stand 南看台', 'West Stand 西看台',
];
const STAND_LABELS = [
  { base: 'N', name: `${SIDE_NAME[0]} (6–7)` },
  { base: 'E', name: `${SIDE_NAME[1]} (1 · 8)` },
  { base: 'S', name: `${SIDE_NAME[2]} (2–3)` },
  { base: 'W', name: `${SIDE_NAME[3]} (4–5)` },
];
const LABEL_COLOR = '#f2f4f8';

// Wheelchair-platform plan anchors (arena-side row F band, section centre).
const PLATFORM_ANCHOR = {
  '1W': { stand: 'east', sec: 1 }, '8W': { stand: 'east', sec: 8 },
  '4W': { stand: 'west', sec: 4 }, '5W': { stand: 'west', sec: 5 },
};

/* Every modelled seat for a layout: raked stand seats plus the arena-floor
   sections 9 (south half) and 10 (north half). */
export function qesPlacements(layoutId) {
  const layout = qesLayout(layoutId);
  const closed = new Set(layout.closedStands);
  const placements = [];

  for (const s of QES_STAND_SECTIONS) {
    if (closed.has(s.id)) continue;
    const bands = ROW_BANDS[s.stand];
    const fit = SEAT_FIT[s.stand];
    const rows = QES_STAND_ROWS[s.id];
    for (const [row, spec] of Object.entries(rows)) {
      const depth = bands[row];
      if (depth == null) continue;
      const y = rowHeight(s.id, row);
      const seats = parseSeatSpec(spec).flat();
      for (const n of seats) {
        let x3, z3;
        if (s.stand === 'north' || s.stand === 'south') {
          x3 = toX(fit(n)); z3 = toZ(depth);
        } else {
          z3 = toZ(fit(n)); x3 = toX(depth);
        }
        placements.push({
          x: x3, y, z: z3, yaw: Math.atan2(-x3, -z3),
          sec: s.id, row, seat: n, tier: tierOf(s.id, row), stand: s.stand,
          zone: SIDE_NAME[s.sideIndex], side: s.sideIndex,
          color: mosaicColor(QES_SEAT_MOSAIC, `${s.id}-${row}-${n}`),
          alt: row.charCodeAt(0) % 2, widthScale: 0.72,
        });
      }
    }
  }

  const focus = layout.stage === 'west' ? [toX(250), 0] : [0, 0];
  for (const [secStr, total] of Object.entries(layout.floor)) {
    const sec = Number(secStr);
    const north = sec === 10;
    const yr = north ? [252, 378] : [388, 516];
    const perRow = 24;
    const rowN = Math.ceil(total / perRow);
    let placed = 0;
    for (let r = 0; r < rowN && placed < total; r++) {
      const py = yr[0] + (rowN === 1 ? 0.5 : r / (rowN - 1)) * (yr[1] - yr[0]);
      const inRow = Math.min(perRow, total - placed);
      for (let sIdx = 0; sIdx < inRow; sIdx++) {
        const px = 258 + (sIdx / (perRow - 1)) * (712 - 258);
        const x3 = toX(px), z3 = toZ(py);
        placements.push({
          x: x3, y: 0, z: z3,
          yaw: Math.atan2(focus[0] - x3, focus[1] - z3),
          sec, row: 'AA', seat: placed + 1, tier: '3/F',
          zone: 'Arena Floor 場地', color: QES_FLOOR_CHAIR, side: 2,
          alt: r % 2, widthScale: 0.7,
        });
        placed++;
      }
    }
  }
  return placements;
}

// Each stand's depth axis: `axis` is the world axis running away from the
// arena and `sign` its outward direction.
const STAND_AXIS = {
  north: { axis: 'z', sign: -1 }, south: { axis: 'z', sign: 1 },
  west: { axis: 'x', sign: -1 }, east: { axis: 'x', sign: 1 },
};
const ROW_HALF = 0.36;
const SEAT_HALF = 0.22;
const ROW_STEP = 0.34;
const AISLE_MAX = 1.6;
const WALKWAY = 0.9;

// Building shell in scene units (≈1.1 m each): back walls just behind the
// top rows, the arena floor bounded by the stand fronts, and the black
// ceiling over lighting bridges hung at the arena's 14 m rigging height.
export const QES_HALL = {
  north: -20.3, south: 20.3, west: -27.2, east: 27.2,
  floor: { north: -9.7, south: 8.54, west: -14.75, east: 14.75 },
  bridgeY: 14.2,
  deckY: 16,
};
const BACK = { north: -QES_HALL.north, south: QES_HALL.south, west: -QES_HALL.west, east: QES_HALL.east };

/* Stand rows as { stand, row, tier, r, y, pieces }, sorted front to back in
   each stand.  `r` is the row's distance out from the arena centre and
   `pieces` its along-row spans: seat blocks, aisle stairs between nearby
   blocks and solid fill across wider gaps. */
export function qesStandRows(placements) {
  const rows = new Map();
  for (const p of placements) {
    if (!p.stand) continue;
    const key = `${p.stand}|${p.row}`;
    if (!rows.has(key)) rows.set(key, { stand: p.stand, row: p.row, tier: p.tier, y: p.y, seats: [] });
    rows.get(key).seats.push(p);
  }
  return [...rows.values()].map(({ seats, ...row }) => {
    const { axis, sign } = STAND_AXIS[row.stand];
    const along = axis === 'z' ? 'x' : 'z';
    const r = seats.reduce((sum, p) => sum + sign * p[axis], 0) / seats.length;
    const values = seats.map((p) => p[along]).sort((a, b) => a - b);
    const blocks = [];
    for (const v of values) {
      const last = blocks.at(-1);
      if (last && v - last[1] < SEAT_HALF * 3) last[1] = v;
      else blocks.push([v, v]);
    }
    const pieces = [];
    blocks.forEach(([a0, a1], i) => {
      pieces.push({ kind: 'seats', a0: a0 - SEAT_HALF, a1: a1 + SEAT_HALF });
      const next = blocks[i + 1];
      if (!next) return;
      const gap = [a1 + SEAT_HALF, next[0] - SEAT_HALF];
      if (gap[1] > gap[0]) pieces.push({ kind: gap[1] - gap[0] <= AISLE_MAX ? 'aisle' : 'fill', a0: gap[0], a1: gap[1] });
    });
    return { ...row, r, pieces };
  }).sort((a, b) => a.stand.localeCompare(b.stand) || a.r - b.r);
}

/* Boxes for the concrete terraces: treads under every row, two-step aisle
   stairs, infill back to the wall, the walkway in front of each tier with
   its parapet (navy where it faces the arena floor) and steel handrails. */
export function qesTerraceBoxes(placements) {
  const out = { treads: [], stairs: [], walkways: [], fronts: [], parapets: [], rails: [] };
  const rows = qesStandRows(placements);
  const span = (row) => [row.pieces[0].a0, row.pieces.at(-1).a1];
  const covers = (row, a) => { const [a0, a1] = span(row); return a >= a0 && a <= a1; };
  const box = (stand, a0, a1, r0, r1, y0, y1) => {
    const { axis, sign } = STAND_AXIS[stand];
    const r = sign * (r0 + r1) / 2, a = (a0 + a1) / 2;
    return axis === 'z'
      ? { x: a, z: r, y: (y0 + y1) / 2, w: a1 - a0, h: y1 - y0, d: r1 - r0 }
      : { x: r, z: a, y: (y0 + y1) / 2, w: r1 - r0, h: y1 - y0, d: a1 - a0 };
  };
  for (const row of rows) {
    const stand = rows.filter((other) => other.stand === row.stand);
    const k = stand.indexOf(row);
    const prev = stand[k - 1], next = stand[k + 1];
    const front = prev?.tier === row.tier ? (prev.r + row.r) / 2 : row.r - ROW_HALF;
    const back = next?.tier === row.tier ? (row.r + next.r) / 2 : row.r + ROW_HALF;
    for (const piece of row.pieces) {
      const { a0, a1 } = piece;
      const mid = (a0 + a1) / 2;
      if (piece.kind === 'aisle') {
        const step = (front + back) / 2;
        out.stairs.push(box(row.stand, a0, a1, front, step, 0, row.y - ROW_STEP / 2), box(row.stand, a0, a1, step, back, 0, row.y));
      } else {
        out.treads.push(box(row.stand, a0, a1, front, back, 0, row.y));
      }
      if (!stand.slice(k + 1).some((later) => covers(later, mid))) {
        out.treads.push(box(row.stand, a0, a1, back, BACK[row.stand], 0, row.y));
      }
      if (prev?.tier === row.tier && covers(prev, mid)) continue;
      // First row of its tier here: a walkway in front with a parapet.
      const below = stand.slice(0, k).reverse().find((earlier) => covers(earlier, mid));
      const walkFront = below ? below.r + ROW_HALF : front - WALKWAY;
      const walkY = row.y - ROW_STEP;
      out.walkways.push(box(row.stand, a0, a1, walkFront, front, 0, walkY));
      if (below) {
        out.parapets.push(box(row.stand, a0, a1, walkFront, walkFront + 0.08, 0, walkY + 0.12));
        out.rails.push(box(row.stand, a0, a1, walkFront, walkFront + 0.06, walkY + 0.5, walkY + 0.55));
      } else {
        out.fronts.push(box(row.stand, a0, a1, walkFront, walkFront + 0.08, 0, walkY + 0.9));
      }
      out.rails.push(box(row.stand, a0, a1, walkFront, walkFront + 0.08, walkY + 0.92, walkY + 0.98));
    }
  }
  return out;
}

/* White section numbers on the navy back wall above each open section. */
export function qesSectionSigns(placements) {
  const signs = [];
  for (const s of QES_STAND_SECTIONS) {
    const seats = placements.filter((p) => p.sec === s.id);
    if (!seats.length) continue;
    const { axis, sign } = STAND_AXIS[s.stand];
    const along = axis === 'z' ? 'x' : 'z';
    const a = seats.reduce((sum, p) => sum + p[along], 0) / seats.length;
    const y = Math.max(...seats.map((p) => p.y)) + 1.6;
    const wall = sign * (BACK[s.stand] - 0.06);
    // Planes face +Z before rotation; turn each to face back into the arena.
    const rotY = axis === 'z' ? (sign < 0 ? 0 : Math.PI) : (sign < 0 ? Math.PI / 2 : -Math.PI / 2);
    signs.push(axis === 'z' ? { id: s.id, x: a, y, z: wall, rotY } : { id: s.id, x: wall, y, z: a, rotY });
  }
  return signs;
}

const STAGE_SIZE = {
  west: { w: 3.0, d: 14.0 },
  ring: { w: 8.0, d: 8.0 },
  center: { w: 10.0, d: 10.0 },
};
const WEST_STAGE_X = toX(250);

/* Stage deck of a layout: the west end stage, the boxing ring or the
   centre stage. */
export function qesStage(layoutId) {
  const layout = qesLayout(layoutId);
  const kind = layout.stage === 'west' ? 'west' : layout.stage === 'ring' ? 'ring' : 'center';
  return { kind, x: kind === 'west' ? WEST_STAGE_X : 0, ...STAGE_SIZE[kind], height: kind === 'ring' ? 1.0 : 1.2 };
}

/* The house speaker clusters hung from the ceiling: one over the arena
   centre and one over the end away from the stage. */
export function qesSpeakerClusters(layoutId) {
  const endX = qesLayout(layoutId).stage === 'west' ? -11 : 11;
  return [{ x: 0, y: 12.6, z: 0, w: 1.8, h: 2.2, d: 1.8 }, { x: endX, y: 12.9, z: 0, w: 1.4, h: 1.8, d: 3.2 }];
}

/* Concert rig: trusses over the end stage aimed down the arena, or a square
   truss round the centre stage / ring aimed out at all four stands; LED
   screens (IMAG beside the end stage plus a backdrop once the west stand is
   closed, or a cube over the centre stage / ring) and the end-stage PA. */
export function qesShowRig(layoutId) {
  const layout = qesLayout(layoutId);
  const stage = qesStage(layoutId);
  const rig = { trusses: [], fixtures: [], screens: [], speakers: [] };
  if (layout.stage === 'west') {
    const half = STAGE_SIZE.west.d / 2 + 0.5;
    const aim = (_x, z) => [1, -z * 0.05];
    for (const [x, y] of [[WEST_STAGE_X + 2.6, 12.2], [WEST_STAGE_X - 0.4, 12.8]]) {
      hangTruss(rig, x, -half, x, half, y, 2.4, aim);
    }
    for (const side of [-1, 1]) {
      hangTruss(rig, WEST_STAGE_X + 4.5, side * (half + 0.4), WEST_STAGE_X + 11, side * (half + 0.4), 12.4, 2.6,
        (_x, z) => [0.7, -Math.sign(z) * 0.7]);
    }
  } else {
    const half = STAGE_SIZE[layout.stage === 'ring' ? 'ring' : 'center'].w / 2 + 1.6;
    const corners = [[-half, -half], [half, -half], [half, half], [-half, half]];
    corners.forEach(([x0, z0], i) => {
      const [x1, z1] = corners[(i + 1) % 4];
      hangTruss(rig, x0, z0, x1, z1, 12.2, 2.4, (x, z) => [x, z], true);
    });
  }
  if (stage.kind === 'west') {
    const yaw = Math.PI / 2;
    if (layout.closedStands.includes(4) && layout.closedStands.includes(5)) {
      rig.screens.push({ x: stage.x - stage.w / 2 - 0.4, y: stage.height + 3.4, z: 0, w: 13, h: 6.2, yaw });
    }
    for (const side of [-1, 1]) {
      rig.screens.push({ x: stage.x + 3.2, y: 9.2, z: side * 5.4, w: 4.2, h: 2.4, yaw });
      rig.speakers.push({ x: stage.x + 1.6, y: 9.0, z: side * 7.8, w: 0.8, h: 3.6, d: 0.8 });
    }
  } else {
    const w = stage.kind === 'ring' ? 4 : 5;
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      rig.screens.push({ x: Math.sin(a) * w / 2, y: 9.6, z: Math.cos(a) * w / 2, w, h: 2.6, yaw: a });
    }
  }
  return rig;
}

// Wheelchair platform slabs on the row F tread of the open E/W sections.
const PLATFORM_SLAB = { w: 2.6, d: 2.0 };
export function qesWheelchairPlatforms(layoutId) {
  const layout = qesLayout(layoutId);
  return layout.platforms.flatMap((id) => {
    const a = PLATFORM_ANCHOR[id];
    if (!a || layout.closedStands.includes(a.sec)) return [];
    const along = SEAT_FIT[a.stand](a.stand === 'west' && a.sec === 4 ? 60 : 46);
    return [{ id, x: toX(ROW_BANDS[a.stand].F), y: rowHeight(a.sec, 'F'), z: toZ(along), ...PLATFORM_SLAB }];
  });
}

/* Concert crowd data (scene units ≈ 1.1 m): seated figures only, as every
   layout seats its arena floor, none on the seats under a wheelchair
   platform slab, and the singer at the front of the west end stage or
   turning in the middle of the centre stage / ring. */
export function qesCrowdPlan(layoutId) {
  const layout = qesLayout(layoutId);
  const height = layout.stage === 'ring' ? 1.0 : 1.2;
  const performer = layout.stage === 'west'
    ? { x: WEST_STAGE_X + STAGE_SIZE.west.w / 2 - 0.7, y: height, z: 0, yaw: Math.PI / 2 }
    : { x: 0, y: height, z: 0, turn: true };
  const platforms = qesWheelchairPlatforms(layout.id);
  const exclude = (p) => platforms.some((s) => Math.abs(p.x - s.x) < s.w / 2 + 0.25
    && Math.abs(p.z - s.z) < s.d / 2 + 0.25 && Math.abs(p.y - s.y) < 1);
  return { scale: 1 / 1.1, seatY: 0.29, seed: 1980, exclude, performer };
}

// Sight-line model of the show set-up (see src/lib/sightlines.js), with the
// house speaker clusters overhead.
export function qesSightlines(layoutId) {
  const rig = qesShowRig(layoutId);
  const stage = qesStage(layoutId);
  return {
    stage: { x: stage.x, z: 0, w: stage.w, d: stage.d, top: stage.height },
    screens: rig.screens,
    obstructions: [
      ...rigBoxes(rig),
      ...[...rig.speakers, ...qesSpeakerClusters(layoutId)].map((box) => ({ kind: 'speaker', ...box })),
    ],
  };
}

function signTexture(text) {
  return canvasTexture(256, 256, (x, w, h) => {
    x.fillStyle = '#1b2746'; x.fillRect(0, 0, w, h);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#f4f6fa'; x.font = '700 190px system-ui, sans-serif';
    x.fillText(text, w / 2, h / 2 + 10);
  });
}

function boardTexture() {
  return canvasTexture(1024, 288, (x, w, h) => {
    x.fillStyle = '#07080a'; x.fillRect(0, 0, w, h);
    x.textAlign = 'center'; x.fillStyle = '#ff6a2b';
    x.font = '700 64px "Courier New", monospace';
    x.fillText('Welcome to Queen Elizabeth Stadium', w / 2, 120);
    x.font = '700 70px "PingFang HK", "Noto Sans CJK TC", sans-serif';
    x.fillText('歡迎蒞臨 伊利沙伯體育館', w / 2, 220);
    // Dot-matrix grid over the lettering.
    x.fillStyle = 'rgba(0,0,0,0.45)';
    for (let i = 0; i < w; i += 6) x.fillRect(i, 0, 2, h);
    for (let j = 0; j < h; j += 6) x.fillRect(0, j, w, 2);
  });
}

function clockTexture() {
  return canvasTexture(256, 256, (x, w, h) => {
    x.fillStyle = '#1b2746'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#f4f6fa'; x.beginPath(); x.arc(w / 2, h / 2, 118, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#111'; x.lineWidth = 10; x.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      x.beginPath(); x.moveTo(w / 2 + Math.sin(a) * 96, h / 2 - Math.cos(a) * 96);
      x.lineTo(w / 2 + Math.sin(a) * 108, h / 2 - Math.cos(a) * 108); x.stroke();
    }
    x.beginPath(); x.moveTo(w / 2, h / 2); x.lineTo(w / 2 + 50, h / 2 + 22); x.stroke();
    x.beginPath(); x.moveTo(w / 2, h / 2); x.lineTo(w / 2 - 12, h / 2 - 82); x.stroke();
  });
}

function floorTexture() {
  const tex = canvasTexture(512, 512, (x, w, h) => {
    x.fillStyle = '#a7aeb6'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      const t = hashUnit(`q${i}`);
      x.fillStyle = `rgba(${t > 0.5 ? '255,255,255' : '40,48,60'},${0.03 + t * 0.03})`;
      x.fillRect(hashUnit(`qx${i}`) * w, hashUnit(`qy${i}`) * h, 4 + t * 10, 4 + t * 10);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function addStage(scene, layout) {
  const { kind, w, d, x, height } = qesStage(layout.id);
  const stage = new THREE.Mesh(new THREE.BoxGeometry(w, height, d),
    new THREE.MeshStandardMaterial({ color: kind === 'ring' ? 0x2a4d8f : 0x16181c, roughness: 0.6 }));
  stage.position.set(x, height / 2, 0);
  stage.name = 'stage';
  stage.userData.label = `${layout.label} ${layout.zh}`;
  scene.add(stage);

  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0d1418, emissive: 0xfff1d6, emissiveIntensity: 0.6 });
  if (kind === 'ring') {
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: 0.5 });
    const posts = [], ropes = [];
    for (const [px, pz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      posts.push({ x: px * (w / 2 - 0.2), y: height + 0.7, z: pz * (d / 2 - 0.2), w: 0.18, h: 1.4, d: 0.18 });
    }
    for (const ry of [0.45, 0.85, 1.25]) {
      for (const side of [-1, 1]) {
        ropes.push({ x: 0, y: height + ry, z: side * (d / 2 - 0.2), w: w - 0.4, h: 0.05, d: 0.05 });
        ropes.push({ x: side * (w / 2 - 0.2), y: height + ry, z: 0, w: 0.05, h: 0.05, d: d - 0.4 });
      }
    }
    scene.add(createBoxInstances(posts, new THREE.MeshStandardMaterial({ color: 0xc8202a, roughness: 0.5 })));
    scene.add(createBoxInstances(ropes, ropeMat));
  } else {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.05, d + 0.1), trimMat);
    trim.position.set(x, height - 0.06, 0);
    scene.add(trim);
  }
  return { stage, trimMat, kind, x, w, d, height };
}

export const qes = {
  id: 'qes',
  name: 'Queen Elizabeth Stadium',
  zh: '伊利沙伯體育館',
  subtitle: 'Multi-purpose arena — five official seating configurations',
  dims: 'Arena stands over three levels (3/F ground · 4/F · 5/F) around a central floor',
  roofLabel: 'Ceiling and lighting bridges',
  showEffects: true,
  sightlines: qesSightlines,
  seatPlan: {
    status: 'partial',
    note: 'Stand sections 1-8 follow the LCSD plans. Arena-floor sections 9 and 10 use only the plans’ section totals, so their rows and seat numbers are estimated.',
    noteZh: '看台 1 至 8 區依照康文署座位表。場地 9 及 10 區只按座位表的座位總數排列，行號及座位號碼為估算。',
    sections: { 9: 'estimated', 10: 'estimated' },
  },
  defaultCamera: { position: [30, 66, 50], target: [0, 2, 0] },
  defaultLayout: 'end-stage',
  layouts: QES_LAYOUTS.map((l) => ({ id: l.id, label: l.label, zh: l.zh, ...(l.seatPlan && { seatPlan: l.seatPlan }) })),

  sides: [
    ...QES_SEAT_MOSAIC.map(({ color, name }) => ({ color, name })),
    { color: QES_FLOOR_CHAIR, name: 'Arena floor chairs' },
  ],

  build(ctx, opts = {}) {
    const { scene } = ctx;
    const layout = qesLayout(opts.layout);
    const closed = new Set(layout.closedStands);
    const hall = QES_HALL;
    const hallW = hall.east - hall.west, hallD = hall.south - hall.north;
    addGround(scene, 80, 0x090d14, -0.05);

    /* dark concourse floor under the stands and the light-grey arena floor */
    {
      const base = new THREE.Mesh(new THREE.PlaneGeometry(hallW, hallD),
        new THREE.MeshStandardMaterial({ color: 0x24272c, roughness: 0.95 }));
      base.rotation.x = -Math.PI / 2; base.position.y = -0.01;
      scene.add(base);
      const f = hall.floor, fw = f.east - f.west, fd = f.south - f.north;
      const tex = floorTexture(); tex.repeat.set(fw / 8, fd / 8);
      const arena = new THREE.Mesh(new THREE.PlaneGeometry(fw, fd),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.02 }));
      arena.rotation.x = -Math.PI / 2;
      arena.position.set((f.east + f.west) / 2, 0, (f.north + f.south) / 2);
      scene.add(arena);
    }

    const placements = qesPlacements(layout.id);

    /* stepped concrete terraces, aisle stairs, walkways and handrails */
    {
      const t = qesTerraceBoxes(placements);
      scene.add(createBoxInstances(t.treads, new THREE.MeshStandardMaterial({ color: 0x80848b, roughness: 0.92 })));
      scene.add(createBoxInstances(t.stairs, new THREE.MeshStandardMaterial({ color: 0xb6b9be, roughness: 0.9 })));
      scene.add(createBoxInstances(t.walkways, new THREE.MeshStandardMaterial({ color: 0x8e9299, roughness: 0.9 })));
      scene.add(createBoxInstances(t.parapets, new THREE.MeshStandardMaterial({ color: 0x9a9ea5, roughness: 0.9 })));
      scene.add(createBoxInstances(t.fronts, new THREE.MeshStandardMaterial({ color: 0x1d2b52, roughness: 0.7 })));
      scene.add(createBoxInstances(t.rails, new THREE.MeshStandardMaterial({ color: 0xd5d9de, roughness: 0.3, metalness: 0.7 })));
    }

    /* seats */
    const { seats, baseColors, seatIndex } = createSeatInstances(placements, {
      boxes: [
        { size: [0.42, 0.10, 0.36], pos: [0, 0.24, 0.03] },
        { size: [0.42, 0.42, 0.08], pos: [0, 0.44, -0.16] },
      ],
      shade: (p) => (p.stand ? 0.92 : 0.86),
      altShade: 0.03,
      roughness: 0.6,
      metalness: 0.05,
    });
    scene.add(seats);

    /* wheelchair platforms on the row F tread */
    const wpMeshes = [];
    const wpMat = new THREE.MeshStandardMaterial({ color: 0x6b7684, roughness: 0.85, side: THREE.DoubleSide });
    for (const { id, x: x3, y, z: z3 } of qesWheelchairPlatforms(layout.id)) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(PLATFORM_SLAB.w, 0.12, PLATFORM_SLAB.d), wpMat);
      slab.position.set(x3, y + 0.06, z3); slab.userData.wp = id;
      scene.add(slab); wpMeshes.push(slab);
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9),
        new THREE.MeshBasicMaterial({ map: labelTexture(id, 'Wheelchair', '#e8edf4', QES_LABEL) }));
      decal.position.set(x3, y + 0.13, z3); decal.rotation.x = -Math.PI / 2; scene.add(decal);
    }

    const stageInfo = addStage(scene, layout);
    const { stage, trimMat } = stageInfo;

    /* navy walls with section numbers, the dot-matrix board, clock and the
       glazed control room */
    const boardMat = new THREE.MeshBasicMaterial({ map: boardTexture() });
    {
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x1b2746, roughness: 0.95 });
      const walls = [
        { length: hallW, x: 0, z: hall.north, rotY: 0 },
        { length: hallW, x: 0, z: hall.south, rotY: Math.PI },
        { length: hallD, x: hall.west, z: 0, rotY: Math.PI / 2 },
        { length: hallD, x: hall.east, z: 0, rotY: -Math.PI / 2 },
      ];
      for (const wall of walls) {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wall.length, hall.deckY), wallMat);
        mesh.rotation.y = wall.rotY;
        mesh.position.set(wall.x, hall.deckY / 2, wall.z);
        scene.add(mesh);
      }
      for (const sign of qesSectionSigns(placements)) {
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: signTexture(String(sign.id)) }));
        plate.rotation.y = sign.rotY;
        plate.position.set(sign.x, sign.y, sign.z);
        scene.add(plate);
      }
      const board = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 2.4), boardMat);
      board.position.set(0, 14.1, hall.north + 0.08);
      const clock = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: clockTexture() }));
      clock.position.set(5.3, 14.1, hall.north + 0.08);
      const windows = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.6),
        new THREE.MeshStandardMaterial({ color: 0x2c3a52, emissive: 0x3a4f6e, emissiveIntensity: 0.5, roughness: 0.15, metalness: 0.4 }));
      windows.rotation.y = Math.PI;
      windows.position.set(0, 13.9, hall.south - 0.08);
      scene.add(board, clock, windows);
    }

    /* black ceiling over the lighting bridges, downlights and the central
       and end speaker clusters; it fades out for overhead views */
    const roofGroup = new THREE.Group();
    {
      const { bridgeY, deckY } = hall;
      const fadeMats = [];
      const fading = (material) => { material.transparent = true; fadeMats.push(material); return material; };
      const deckMat = fading(new THREE.MeshBasicMaterial({ color: 0x060709, side: THREE.DoubleSide }));
      const deck = new THREE.Mesh(new THREE.PlaneGeometry(hallW, hallD), deckMat);
      deck.rotation.x = Math.PI / 2;
      deck.position.y = deckY;
      const f = hall.floor;
      const bridges = [], lamps = [], clusters = [];
      for (const z of [-7, -2.4, 2.4, 7]) {
        bridges.push({ x: 0, y: bridgeY, z, w: f.east - f.west, h: 0.35, d: 0.7 });
        for (let x = f.west + 1; x < f.east; x += 1.5) lamps.push({ x, y: bridgeY - 0.3, z: z + 0.2, w: 0.3, h: 0.3, d: 0.3 });
      }
      for (const x of [-11, 11]) bridges.push({ x, y: bridgeY + 0.1, z: 0, w: 0.7, h: 0.35, d: f.south - f.north });
      for (const x of [-20, 20]) {
        for (let z = hall.north + 3; z < hall.south - 2; z += 4) lamps.push({ x, y: deckY - 0.1, z, w: 0.5, h: 0.08, d: 0.5 });
      }
      for (const z of [-15.5, 15.5]) {
        for (let x = hall.west + 4; x < hall.east - 3; x += 4.5) lamps.push({ x, y: deckY - 0.1, z, w: 0.5, h: 0.08, d: 0.5 });
      }
      clusters.push(...qesSpeakerClusters(layout.id));
      const bridgeMesh = createBoxInstances(bridges, fading(new THREE.MeshStandardMaterial({ color: 0x3a3e45, roughness: 0.6, metalness: 0.5 })));
      const lampMesh = createBoxInstances(lamps, fading(new THREE.MeshBasicMaterial({ color: 0xfff1d6 })));
      const clusterMesh = createBoxInstances(clusters, fading(new THREE.MeshStandardMaterial({ color: 0x111215, roughness: 0.8 })));
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12),
        fading(new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.15, metalness: 0.9 })));
      ball.position.set(0, 11.0, 2.4);
      deck.frustumCulled = false;
      deck.onBeforeRender = (_renderer, _scene, camera) => {
        const k = ceilingFade(camera.position.y, bridgeY, deckY + 6);
        for (const m of fadeMats) m.opacity = k;
        deckMat.depthWrite = k > 0.98;
        bridgeMesh.visible = clusterMesh.visible = ball.visible = k > 0.02;
        lampMesh.visible = k > 0.6;
      };
      roofGroup.add(deck, bridgeMesh, lampMesh, clusterMesh, ball);
    }
    scene.add(roofGroup);

    const labelGroup = new THREE.Group();
    const SIDE_POS = [
      new THREE.Vector3(0, 18, hall.north - 3),
      new THREE.Vector3(hall.east + 3, 18, 0),
      new THREE.Vector3(0, 18, hall.south + 3),
      new THREE.Vector3(hall.west - 3, 18, 0),
    ];
    STAND_LABELS.forEach((s, i) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: labelTexture(s.base, s.name, LABEL_COLOR, QES_LABEL),
        transparent: true,
        depthTest: false,
      }));
      sp.scale.set(12, 3.75, 1); sp.position.copy(SIDE_POS[i]); labelGroup.add(sp);
    });
    scene.add(labelGroup);

    // Warm house lighting from the ceiling, dimmed while the show runs.
    const houseLight = new THREE.HemisphereLight(0xfff3e0, 0x26241f, 0.75);
    scene.add(houseLight);

    /* concert show: lighting trusses with moving heads, LED screens (a cube
       over the centre stage or ring, IMAG screens beside the end stage and
       a backdrop once the west stand is closed), PA hangs and light-sticks */
    const showGroup = new THREE.Group();
    const showTick = [];
    {
      const BEAM_COLORS = [0xff3b6b, 0x2fd8ff, 0xffc23d, 0x8a5cff, 0xfff4e0];
      const rig = qesShowRig(layout.id);
      showGroup.add(createTrusses(rig.trusses, hall.bridgeY));
      const heads = createMovingHeads(rig.fixtures, { colors: BEAM_COLORS, length: 14, radius: 1.3 });
      showGroup.add(heads.group);
      showTick.push(heads.tick);

      const liveTex = canvasTexture(1024, 576, (x, w, h) => {
        const grad = x.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#0b1d4a'); grad.addColorStop(0.5, '#1f7a8c'); grad.addColorStop(1, '#ffb347');
        x.fillStyle = grad; x.fillRect(0, 0, w, h);
        x.textAlign = 'center'; x.fillStyle = '#ffffff';
        x.font = '900 120px system-ui, sans-serif'; x.fillText('LIVE', w / 2, 270);
        x.font = '800 60px system-ui, "PingFang HK", sans-serif'; x.fillText('伊館演唱會 2026', w / 2, 370);
        x.font = '600 36px system-ui, sans-serif'; x.fillStyle = '#e3f4ff'; x.fillText('QUEEN ELIZABETH STADIUM', w / 2, 430);
      });
      const screenMat = new THREE.MeshBasicMaterial({ map: liveTex });
      const panelMat = new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.7 });
      for (const { x: px, y: py, z: pz, w, h, yaw } of rig.screens) {
        const screen = createScreen(w, h, screenMat, panelMat);
        screen.position.set(px, py, pz); screen.rotation.y = yaw;
        showGroup.add(screen);
      }
      showGroup.add(createBoxInstances(rig.speakers, new THREE.MeshStandardMaterial({ color: 0x111215, roughness: 0.8 })));
      showTick.push((t) => screenMat.color.setScalar(0.82 + 0.18 * Math.sin(t * 2.1)));

      const trimColor = new THREE.Color();
      showTick.push((t) => {
        trimColor.setHSL((t * 0.07) % 1, 0.85, 0.6);
        trimMat.emissive.copy(trimColor);
        boardMat.color.setHSL((t * 0.05) % 1, 0.6, 0.75);
      });

      const sticks = createLightsticks(placements, { fraction: 0.3, seed: 1980, colors: BEAM_COLORS.slice(0, 3), lift: 0.8, size: 0.16 });
      showGroup.add(sticks.points);
      showTick.push(sticks.tick);
    }
    scene.add(showGroup);
    driveShow(scene, showGroup, showTick, (on) => {
      houseLight.intensity = on ? 0.22 : 0.75;
      if (!on) { trimMat.emissive.setHex(0xfff1d6); boardMat.color.setHex(0xffffff); }
    });

    const describe = (p) => ({
      main: `Sec ${p.sec} · Row ${p.row} · Seat ${p.seat}`,
      sub: `${p.zone} — ${p.tier}`,
    });

    return {
      placements, seats, baseColors, seatIndex, wpMeshes, stage, roofGroup, labelGroup, showGroup, describe,
      crowd: qesCrowdPlan(layout.id),
    };
  },
};
