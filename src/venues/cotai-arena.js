// Cotai Arena (威尼斯人綜藝館), The Venetian Macao — renamed The Venetian Arena
// in 2024.  Seat data, sources and estimates are documented in
// ./cotai-arena-data.js.
//
// Geometry (scene units = metres): the bowl wraps a chamfered rectangle — the
// official 26 m × 61 m floor inside the fully extended telescopic rows — with
// the 120 end at −z and the 107 end (where end stages go) at +z.  Each row
// runs along the eight sides of that octagon offset outward by the row's
// depth (mitred, so the sides meet at the corners); ticket sections share a
// side in plan order, clockwise on the official plan, which is also the seat
// numbering direction on the Cotai Ticketing maps.  The plan is not to scale,
// so section widths come from their seat counts.
//
// The interior follows the venue photos: dark navy seats on charcoal
// terraces with light-grey aisle stairs, purple VIP-box recliners, a glazed
// suite band at the back of the lower bowl, the orange 360° LED ribbon along
// the upper-bowl front, black walls and an open black roof grid of steel
// trusses and rigging, with the four-sided centre-hung scoreboard.
import * as THREE from 'three';
import {
  addGround, canvasTexture, ceilingFade, createBoxInstances, createLightsticks, createMovingHeads, createScreen,
  createSeatInstances, createTrusses, driveShow, hangTruss, hashUnit, labelTexture, mosaicColor,
} from '../scene.js';
import { rigBoxes } from '../lib/sightlines.js';
import {
  COTAI_LOWER_SECTIONS, COTAI_UPPER_SECTIONS, COTAI_VIP_BOXES, COTAI_WHEELCHAIR_PER_BAY, cotaiLayout, COTAI_LAYOUTS,
  cotaiSectionConfidence, rowLetters,
} from './cotai-arena-data.js';

export { COTAI_LAYOUTS, cotaiLayout };

// Floor inside the telescopic front rows (official plan: 26 m × 61 m), with
// chamfered corners.
export const COTAI_FLOOR = { hx: 13, hz: 30.5, chamfer: 5 };
const LOWER = { d0: 0.5, pitch: 0.85, y0: 0.45, rise: 0.36 };
const UPPER = { d0: 21.5, pitch: 0.85, y0: 11, rise: 0.55, base: 9.4 };
const SUITE_DEPTH = 19.8;
const WALL_DEPTH = 34;
const AISLE = 0.9;
const MIN_PITCH = 0.46;
const SEAT_PITCH = 0.52;
export const COTAI_HALL = { trussY: 24, deckY: 27, scoreboard: { y: 20.5, w: 8, d: 5, h: 3.6 } };

export const COTAI_COLORS = {
  seats: ['#26314c', '#2d3a58'],
  vip: '#4b4c8a',
  floor: '#25272c',
  accessible: '#3d7be0',
  ribbon: '#ff7a1f',
};
const SEAT_MOSAIC = [{ color: COTAI_COLORS.seats[0], weight: 0.6 }, { color: COTAI_COLORS.seats[1], weight: 0.4 }];

// ---------------------------------------------------------------------------
// Octagon frame: base vertices clockwise on the plan (x right, z down).
// ---------------------------------------------------------------------------
const BASE = (() => {
  const { hx, hz, chamfer: c } = COTAI_FLOOR;
  return [[-hx + c, -hz], [hx - c, -hz], [hx, -hz + c], [hx, hz - c], [hx - c, hz], [-hx + c, hz], [-hx, hz - c], [-hx, -hz + c]];
})();
const NORMALS = BASE.map((p, i) => {
  const q = BASE[(i + 1) % 8];
  const dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz);
  return [dz / len, -dx / len];
});
const MITRES = NORMALS.map((n, i) => {
  const m = NORMALS[(i + 7) % 8];
  const k = 1 + n[0] * m[0] + n[1] * m[1];
  return [(n[0] + m[0]) / k, (n[1] + m[1]) / k];
});

/* Side `i` of the octagon offset outward by depth `d`. */
export function cotaiSide(i, d) {
  const j = (i + 1) % 8;
  const p0 = [BASE[i][0] + MITRES[i][0] * d, BASE[i][1] + MITRES[i][1] * d];
  const p1 = [BASE[j][0] + MITRES[j][0] * d, BASE[j][1] + MITRES[j][1] * d];
  const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  return { p0, p1, len, dir: [(p1[0] - p0[0]) / len, (p1[1] - p0[1]) / len], n: NORMALS[i] };
}

// Section fractions along each side, weighted by seats per row.
function sideRanges(sections, weight) {
  const ranges = new Map();
  for (let side = 0; side < 8; side++) {
    const list = sections.filter((s) => s.side === side);
    const total = list.reduce((sum, s) => sum + weight(s), 0);
    let f = 0;
    for (const s of list) {
      const w = weight(s) / total;
      ranges.set(s.id, [f, f + w]);
      f += w;
    }
  }
  return ranges;
}
const rowsOf = ([first, last]) => rowLetters(first, last);
const LOWER_RANGES = sideRanges(COTAI_LOWER_SECTIONS, (s) => Math.max(
  s.tel ? s.tel[2] / rowsOf(s.tel).length : 0, s.fixed[2] / rowsOf(s.fixed).length));
const UPPER_RANGES = sideRanges(COTAI_UPPER_SECTIONS, (s) => s.total / rowsOf(s.rows).length);

const rowIndex = (row) => row.charCodeAt(0) - 65;
const lowerDepth = (row) => LOWER.d0 + rowIndex(row) * LOWER.pitch;
const lowerY = (row) => LOWER.y0 + rowIndex(row) * LOWER.rise;
const upperDepth = (row) => UPPER.d0 + rowIndex(row) * UPPER.pitch;
const upperY = (row) => UPPER.y0 + rowIndex(row) * UPPER.rise;

/* Usable along-row span [start, end] in metres from the side's first vertex. */
function span(range, side, d) {
  const { len } = cotaiSide(side, d);
  return [range[0] * len + AISLE / 2, range[1] * len - AISLE / 2];
}

/* Split `total` seats over rows in proportion to their lengths (largest
   remainder), keeping each row at or above the minimum seat pitch while the
   other rows have room. */
export function splitSeats(total, lengths, minPitch = 0) {
  const caps = lengths.map((l) => (minPitch ? Math.max(1, Math.floor(l / minPitch)) : Infinity));
  const out = lengths.map(() => 0);
  let open = lengths.map((_, i) => i), left = total;
  while (left > 0 && open.length) {
    const sum = open.reduce((a, i) => a + lengths[i], 0);
    const share = open.map((i) => [i, (left * lengths[i]) / sum]);
    const over = share.filter(([i, e]) => out[i] + e > caps[i]);
    if (over.length && over.length < open.length) {
      for (const [i] of over) { left -= caps[i] - out[i]; out[i] = caps[i]; }
      open = open.filter((i) => !over.some(([j]) => j === i));
      continue;
    }
    const floors = share.map(([i, e]) => [i, Math.floor(e), e - Math.floor(e)]);
    for (const [i, f] of floors) out[i] += f;
    let rest = left - floors.reduce((a, [, f]) => a + f, 0);
    floors.sort((a, b) => b[2] - a[2] || a[0] - b[0]);
    for (let k = 0; rest > 0; k++, rest--) out[floors[k % floors.length][0]]++;
    left = 0;
  }
  return out;
}

/* Along-row offsets for `n` seats in [a0, a1]: evenly at up to the seat pitch,
   or in two halves round a central vomitory when the row is much longer. */
export function rowOffsets(n, a0, a1) {
  const length = a1 - a0, mid = (a0 + a1) / 2;
  const pitch = Math.min(SEAT_PITCH, length / n);
  if (length / n > SEAT_PITCH * 1.25 && n >= 6) {
    const left = Math.ceil(n / 2), right = n - left, gap = 1.4;
    return [
      ...Array.from({ length: left }, (_, k) => mid - gap / 2 - (left - 0.5 - k) * SEAT_PITCH),
      ...Array.from({ length: right }, (_, k) => mid + gap / 2 + (k + 0.5) * SEAT_PITCH),
    ];
  }
  return Array.from({ length: n }, (_, k) => mid + (k - (n - 1) / 2) * pitch);
}

function point(side, d, a) {
  const s = cotaiSide(side, d);
  return { x: s.p0[0] + s.dir[0] * a, z: s.p0[1] + s.dir[1] * a, yaw: Math.atan2(-s.n[0], -s.n[1]) };
}

// Seat counts per row for each block (telescopic / fixed / upper), fixed for
// every layout so retracting rows never renumbers the rest.  Pinned rows take
// their printed counts; straight side blocks spread the rest evenly, others in
// proportion to row length.
function blockRows({ side, even = false, pins = {} }, range, rows, total, depthOf) {
  const free = rows.filter((row) => pins[row] === undefined);
  const lengths = free.map((row) => { const [a0, a1] = span(range, side, depthOf(row)); return even ? 1 : a1 - a0; });
  const pinned = rows.reduce((sum, row) => sum + (pins[row] ?? 0), 0);
  const counts = splitSeats(total - pinned, lengths, even ? 0 : MIN_PITCH);
  return rows.map((row) => ({ row, n: pins[row] ?? counts[free.indexOf(row)] }));
}

export const COTAI_ROW_COUNTS = (() => {
  const map = new Map();
  for (const s of COTAI_LOWER_SECTIONS) {
    const range = LOWER_RANGES.get(s.id);
    const tel = s.tel ? blockRows(s, range, rowsOf(s.tel), s.tel[2], lowerDepth).map((r) => ({ ...r, block: `T${s.id}` })) : [];
    const fixed = blockRows(s, range, rowsOf(s.fixed), s.fixed[2], lowerDepth).map((r) => ({ ...r, block: String(s.id) }));
    map.set(s.id, [...tel, ...fixed]);
  }
  for (const s of COTAI_UPPER_SECTIONS) {
    map.set(s.id, blockRows(s, UPPER_RANGES.get(s.id), rowsOf(s.rows), s.total, upperDepth)
      .map((r) => ({ ...r, block: String(s.id) })));
  }
  return map;
})();

const LOWER_BY_ID = new Map(COTAI_LOWER_SECTIONS.map((s) => [s.id, s]));

function lowerPlacements(layout, out) {
  const closed = new Set(layout.closed);
  const telFrom = rowIndex(layout.telFrom);
  for (const s of COTAI_LOWER_SECTIONS) {
    if (closed.has(s.id)) continue;
    const range = LOWER_RANGES.get(s.id);
    const rows = COTAI_ROW_COUNTS.get(s.id);
    for (const { row, n, block } of rows) {
      const telescopic = block.startsWith('T');
      if (telescopic && rowIndex(row) < telFrom) continue;
      const d = lowerDepth(row);
      const [a0, a1] = span(range, s.side, d);
      const widthScale = Math.min(0.92, (a1 - a0) / n / 0.5);
      rowOffsets(n, a0, a1).forEach((a, k) => {
        out.push({
          ...point(s.side, d, a), y: lowerY(row), sec: s.id, row, seat: k + 1, block, side: s.side, stand: 'lower', depth: d,
          tier: 'Lower Bowl', zone: telescopic ? 'Telescopic seats' : 'Fixed seats',
          color: mosaicColor(SEAT_MOSAIC, `${s.id}-${row}-${k}`), alt: rowIndex(row) % 2, widthScale,
        });
      });
    }
    const last = rows.at(-1).row;
    if (s.wheelchair) {
      const d = lowerDepth(last) + 1.25;
      const [a0, a1] = span(range, s.side, d);
      for (let k = 0; k < COTAI_WHEELCHAIR_PER_BAY; k++) {
        const a = s.wheelchair === 'start' ? a0 + 0.5 + k * 0.95 : a1 - 0.5 - (COTAI_WHEELCHAIR_PER_BAY - 1 - k) * 0.95;
        out.push({
          ...point(s.side, d, a), y: lowerY(last) + 0.2, sec: s.id, row: 'Y', seat: k + 1, block: 'Y', side: s.side, stand: 'lower', depth: d,
          tier: 'Lower Bowl', zone: 'Wheelchair position', accessible: true, color: COTAI_COLORS.accessible, widthScale: 1.4,
        });
      }
    }
  }
  for (const box of COTAI_VIP_BOXES) {
    const s = LOWER_BY_ID.get(box.parent);
    if (closed.has(s.id)) continue;
    const range = LOWER_RANGES.get(s.id);
    const last = COTAI_ROW_COUNTS.get(s.id).at(-1).row;
    const counts = splitSeats(box.seats, [1, 1]);
    ['A', 'B'].forEach((row, r) => {
      const d = lowerDepth(last) + 1.1 + r * 0.95;
      let [a0, a1] = span(range, s.side, d);
      if (box.part !== undefined) {
        const mid = (a0 + a1) / 2;
        [a0, a1] = box.part === 0 ? [a0, mid - 0.3] : [mid + 0.3, a1];
      }
      const n = counts[r];
      Array.from({ length: n }, (_, k) => (a0 + a1) / 2 + (k - (n - 1) / 2) * 0.78).forEach((a, k) => {
        out.push({
          ...point(s.side, d, a), y: lowerY(last) + 0.45 + r * 0.4, sec: box.id, row, seat: k + 1, block: box.id, side: s.side,
          stand: 'vip', depth: d, tier: 'VIP Box', zone: 'VIP seats', color: COTAI_COLORS.vip, alt: r, widthScale: 1.35,
        });
      });
    });
  }
}

function upperPlacements(layout, out) {
  const restricted = new Set(layout.restricted);
  for (const s of COTAI_UPPER_SECTIONS) {
    const range = UPPER_RANGES.get(s.id);
    for (const { row, n } of COTAI_ROW_COUNTS.get(s.id)) {
      const d = upperDepth(row);
      const [a0, a1] = span(range, s.side, d);
      rowOffsets(n, a0, a1).forEach((a, k) => {
        out.push({
          ...point(s.side, d, a), y: upperY(row), sec: s.id, row, seat: k + 1, block: String(s.id), side: s.side, stand: 'upper',
          depth: d, tier: 'Upper Bowl', zone: restricted.has(s.id) ? 'Restricted view' : 'Upper Bowl',
          restricted: restricted.has(s.id), color: mosaicColor(SEAT_MOSAIC, `${s.id}-${row}-${k}`), alt: rowIndex(row) % 2, widthScale: 0.92,
        });
      });
    }
  }
}

// ---------------------------------------------------------------------------
// Stages and concert floor (estimated blocks, see cotai-arena-data.js).
// ---------------------------------------------------------------------------
const STAGES = {
  end: { x: 0, z: 25, w: 20, d: 12, top: 1.8 },
  centre: { x: 0, z: 0, w: 16, d: 12, top: 1.5 },
};
export function cotaiStage(layoutId) {
  return STAGES[cotaiLayout(layoutId).stage];
}

const FLOOR_ROW_PITCH = 0.95;
const FLOOR_AISLE = 1.6;

/* Floor blocks: { id, rows, halves, z0 (row A), dir (rows run toward dir) }. */
export function cotaiFloorBlocks(layoutId) {
  const layout = cotaiLayout(layoutId);
  const stage = cotaiStage(layoutId);
  if (layout.stage === 'end') {
    const front = stage.z - stage.d / 2 - 2.2;
    const [vip, rest] = layout.floor;
    return [
      { ...vip, z0: front, dir: -1 },
      { ...rest, z0: front - vip.rows.length * FLOOR_ROW_PITCH, dir: -1 },
    ];
  }
  const gap = stage.d / 2 + 2;
  return layout.floor.map((block) => ({ ...block, z0: block.id === 'FN' ? gap : -gap, dir: block.id === 'FN' ? 1 : -1 }));
}

function floorPlacements(layoutId, out) {
  for (const block of cotaiFloorBlocks(layoutId)) {
    const yaw = block.dir > 0 ? Math.PI : 0;
    block.rows.forEach((row, r) => {
      const z = block.z0 + block.dir * r * FLOOR_ROW_PITCH;
      for (let k = 0; k < block.halves * 2; k++) {
        const half = k < block.halves ? -1 : 1;
        const local = k < block.halves ? block.halves - 1 - k : k - block.halves;
        // Seat 1 at the house-left end of each row as seen from the stage.
        const x = -block.dir * half * (FLOOR_AISLE / 2 + (local + 0.5) * 0.5);
        out.push({
          x, y: 0.05, z, yaw, sec: block.id, row, seat: k + 1, block: block.id, stand: 'floor',
          tier: 'Arena Floor', zone: 'Arena Floor', color: COTAI_COLORS.floor, alt: r % 2, widthScale: 0.9,
        });
      }
    });
  }
}

/* Every modelled seat and wheelchair space for a layout. */
export function cotaiPlacements(layoutId) {
  const layout = cotaiLayout(layoutId);
  const out = [];
  lowerPlacements(layout, out);
  upperPlacements(layout, out);
  floorPlacements(layout.id, out);
  return out;
}

/* Modelled seats (wheelchair spaces counted separately). */
export function cotaiSeatTotals(layoutId) {
  const placements = cotaiPlacements(layoutId);
  const totals = { lower: 0, vip: 0, upper: 0, floor: 0, wheelchair: 0 };
  for (const p of placements) {
    if (p.accessible) totals.wheelchair++;
    else totals[p.stand]++;
  }
  totals.seats = totals.lower + totals.vip + totals.upper + totals.floor;
  return totals;
}

// ---------------------------------------------------------------------------
// Show rig, sight lines and crowd.
// ---------------------------------------------------------------------------
export function cotaiShowRig(layoutId) {
  const stage = cotaiStage(layoutId);
  const rig = { trusses: [], fixtures: [], screens: [], speakers: [] };
  if (cotaiLayout(layoutId).stage === 'end') {
    const back = stage.z + stage.d / 2;
    for (const z of [stage.z - 4.5, stage.z, stage.z + 4]) {
      hangTruss(rig, -stage.w / 2, z, stage.w / 2, z, 13.5, 2.5, (x) => [x * 0.04, -1]);
    }
    for (const side of [-1, 1]) {
      hangTruss(rig, side * 9, stage.z - 7, side * 9, stage.z - 20, 12.5, 3, () => [-side * 0.6, -0.8]);
    }
    rig.screens.push({ x: 0, y: stage.top + 4.6, z: back - 0.4, w: 18, h: 8, yaw: Math.PI });
    for (const side of [-1, 1]) {
      rig.screens.push({ x: side * 15.5, y: 9.5, z: stage.z - 2, w: 6.4, h: 3.6, yaw: Math.PI });
      rig.speakers.push({ x: side * 11.8, y: 10, z: stage.z - stage.d / 2 + 0.5, w: 1.1, h: 5.4, d: 1.1 });
    }
  } else {
    const hx = stage.w / 2 + 2, hz = stage.d / 2 + 2;
    const corners = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]];
    corners.forEach(([x0, z0], i) => {
      const [x1, z1] = corners[(i + 1) % 4];
      hangTruss(rig, x0, z0, x1, z1, 13.5, 2.6, (x, z) => [x, z], true);
    });
    const w = 8, d = 5;
    rig.screens.push(
      { x: 0, y: 11, z: d / 2, w, h: 4, yaw: 0 }, { x: 0, y: 11, z: -d / 2, w, h: 4, yaw: Math.PI },
      { x: w / 2, y: 11, z: 0, w: d, h: 4, yaw: Math.PI / 2 }, { x: -w / 2, y: 11, z: 0, w: d, h: 4, yaw: -Math.PI / 2 },
    );
    for (const [x, z] of corners) rig.speakers.push({ x: x * 0.92, y: 10.5, z: z * 0.92, w: 1.1, h: 4.6, d: 1.1 });
  }
  return rig;
}

// Sight-line model of the show set-up (see src/lib/sightlines.js), with the
// house scoreboard hung over the centre of the floor.
export function cotaiSightlines(layoutId) {
  const rig = cotaiShowRig(layoutId);
  const stage = cotaiStage(layoutId);
  const { y, w, d, h } = COTAI_HALL.scoreboard;
  return {
    stage: { x: stage.x, z: stage.z, w: stage.w, d: stage.d, top: stage.top },
    screens: rig.screens,
    obstructions: [
      ...rigBoxes(rig),
      ...rig.speakers.map((box) => ({ kind: 'speaker', ...box })),
      { kind: 'screen', x: 0, y, z: 0, w, h, d },
    ],
  };
}

export function cotaiCrowdPlan(layoutId) {
  const stage = cotaiStage(layoutId);
  const performer = cotaiLayout(layoutId).stage === 'end'
    ? { x: 0, y: stage.top + 0.01, z: stage.z - stage.d / 2 + 1.2, yaw: Math.PI }
    : { x: 0, y: stage.top + 0.01, z: 0, turn: true };
  return { scale: 1, seatY: 0.26, seed: 2007, performer };
}

// ---------------------------------------------------------------------------
// Terraces: a tread per section row (solid down to its base), light aisle
// stairs at the section joins, and the walkway / suite band behind the lower
// bowl.
// ---------------------------------------------------------------------------
function sideBox(side, a0, a1, r0, r1, y0, y1) {
  const s = cotaiSide(side, (r0 + r1) / 2);
  const a = (a0 + a1) / 2;
  return {
    x: s.p0[0] + s.dir[0] * a, z: s.p0[1] + s.dir[1] * a, y: (y0 + y1) / 2,
    w: a1 - a0, h: y1 - y0, d: r1 - r0, yaw: Math.atan2(s.n[0], s.n[1]),
  };
}

export function cotaiTerraceBoxes(placements) {
  const rows = new Map();
  for (const p of placements) {
    if (p.stand !== 'lower' && p.stand !== 'upper') continue;
    if (p.accessible) continue;
    const key = `${p.stand}|${p.sec}|${p.row}`;
    if (!rows.has(key)) rows.set(key, { stand: p.stand, sec: p.sec, row: p.row, side: p.side, depth: p.depth, y: p.y });
  }
  const treads = [], stairs = [];
  for (const r of rows.values()) {
    const range = (r.stand === 'lower' ? LOWER_RANGES : UPPER_RANGES).get(r.sec);
    const { len } = cotaiSide(r.side, r.depth);
    const a0 = range[0] * len, a1 = range[1] * len;
    const base = r.stand === 'lower' ? 0 : UPPER.base;
    const half = (r.stand === 'lower' ? LOWER.pitch : UPPER.pitch) / 2;
    treads.push(sideBox(r.side, a0 + AISLE / 2, a1 - AISLE / 2, r.depth - half, r.depth + half, base, r.y));
    for (const edge of [a0, a1]) {
      stairs.push(sideBox(r.side, edge - AISLE / 2, edge + AISLE / 2, r.depth - half, r.depth + half, base, r.y - 0.12));
    }
  }
  return { treads, stairs };
}

function bandBoxes(layoutId) {
  const closed = new Set(cotaiLayout(layoutId).closed);
  const boxes = [];
  for (let side = 0; side < 8; side++) {
    const list = COTAI_LOWER_SECTIONS.filter((s) => s.side === side);
    const backRow = list.reduce((m, s) => Math.max(m, rowIndex(s.fixed[1])), 0);
    const back = LOWER.d0 + backRow * LOWER.pitch + LOWER.pitch / 2;
    const top = LOWER.y0 + backRow * LOWER.rise;
    const { len } = cotaiSide(side, (back + SUITE_DEPTH) / 2);
    boxes.push(sideBox(side, 0, len, back, SUITE_DEPTH, 0, top));
    // Closed sections behind an end stage keep their fixed concrete rake.
    for (const s of list.filter((x) => closed.has(x.id))) {
      const range = LOWER_RANGES.get(s.id);
      const d0 = lowerDepth(s.fixed[0]) - LOWER.pitch / 2;
      const { len: l } = cotaiSide(side, (d0 + back) / 2);
      boxes.push(sideBox(side, range[0] * l, range[1] * l, d0, back, 0, top * 0.6));
    }
  }
  return boxes;
}

function suiteBandBoxes() {
  const boxes = [];
  for (let side = 0; side < 8; side++) {
    const { len } = cotaiSide(side, (SUITE_DEPTH + UPPER.d0) / 2);
    boxes.push(sideBox(side, 0, len, SUITE_DEPTH, UPPER.d0 - UPPER.pitch / 2, 0, UPPER.base));
  }
  return boxes;
}

// ---------------------------------------------------------------------------
// Textures.
// ---------------------------------------------------------------------------
function ribbonTexture() {
  const tex = canvasTexture(2048, 64, (x, w, h) => {
    const grad = x.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#ff5a14'); grad.addColorStop(0.5, '#ffa23a'); grad.addColorStop(1, '#ff5a14');
    x.fillStyle = grad; x.fillRect(0, 0, w, h);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff6e8';
    x.font = '800 34px system-ui, "PingFang HK", "Noto Sans TC", sans-serif';
    for (const [i, text] of ['威尼斯人綜藝館', 'THE VENETIAN ARENA', '澳門威尼斯人', 'COTAI ARENA'].entries()) {
      x.fillText(text, (i + 0.5) * (w / 4), h / 2 + 2);
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

// Glazed VIP suites with small TV screens, lit from inside.
function suitesTexture() {
  const tex = canvasTexture(1024, 128, (x, w, h) => {
    x.fillStyle = '#0d0e12'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < w / 128; i++) {
      const lit = hashUnit(`cotai-suite${i}`);
      const grad = x.createLinearGradient(0, 14, 0, h - 10);
      grad.addColorStop(0, lit > 0.2 ? '#e9c79a' : '#3b3f48');
      grad.addColorStop(1, lit > 0.2 ? '#8e6a45' : '#1f2228');
      x.fillStyle = grad; x.fillRect(i * 128 + 6, 14, 116, h - 26);
      x.fillStyle = '#4f8fe8'; x.fillRect(i * 128 + 50, 34, 28, 18);
    }
    x.fillStyle = '#c3c6cc'; x.fillRect(0, h - 6, w, 6);
  });
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function floorTexture() {
  const tex = canvasTexture(512, 512, (x, w, h) => {
    x.fillStyle = '#55585e'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 600; i++) {
      const t = hashUnit(`cf${i}`);
      x.fillStyle = `rgba(${t > 0.5 ? '255,255,255' : '0,0,0'},${0.03 + t * 0.03})`;
      x.fillRect(hashUnit(`cfx${i}`) * w, hashUnit(`cfy${i}`) * h, 3 + t * 8, 3 + t * 8);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function addLabels(scene, placements) {
  const group = new THREE.Group();
  const centres = new Map();
  for (const p of placements) {
    if (p.stand === 'vip' || p.accessible) continue;
    const e = centres.get(p.sec) || { x: 0, z: 0, y: 0, n: 0, floor: p.stand === 'floor' };
    e.x += p.x; e.z += p.z; e.y = Math.max(e.y, p.y); e.n++;
    centres.set(p.sec, e);
  }
  for (const [id, e] of centres) {
    const sub = e.floor ? 'FLOOR' : Number(id) >= 200 ? 'UPPER' : 'LOWER';
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: labelTexture(String(id), sub, e.floor ? '#f2f4f7' : '#ffa45c'), transparent: true, depthTest: false,
    }));
    sprite.position.set(e.x / e.n, e.floor ? 3.2 : e.y + 2.2, e.z / e.n);
    sprite.scale.set(5.2, 2.6, 1);
    group.add(sprite);
  }
  scene.add(group);
  return group;
}

// No section has every seat number on a public map, so the plan stays
// estimated; sections whose row letters and seat-number range a ticketing
// map prints are partial.
export const COTAI_SEAT_PLAN = {
  status: 'estimated',
  note: 'Section totals from the official floor plan; row letters, seat-1 ends and some seat ranges from Cotai Ticketing maps. Seats per row are estimated — no public map lists every seat.',
  noteZh: '各區座位總數取自官方平面圖；行號、1 號座位方向及部分座位號碼範圍取自金光票務座位圖。每行座位數為估算，並無公開資料列出每個座位。',
  sections: Object.fromEntries([
    ...COTAI_LOWER_SECTIONS.map((s) => s.id), ...COTAI_UPPER_SECTIONS.map((s) => s.id),
    ...COTAI_VIP_BOXES.map((b) => b.id), 'VIP', 'AR', 'FN', 'FS',
  ].map((id) => [String(id), cotaiSectionConfidence(id) === 'seats' ? 'partial' : 'estimated'])),
};

export const cotaiArena = {
  id: 'cotai-arena',
  name: 'Cotai Arena',
  zh: '威尼斯人綜藝館',
  region: { name: 'Macau', zh: '澳門', country: 'MO' },
  subtitle: 'The Venetian Arena, The Venetian Macao — end-stage and 360° concert layouts',
  dims: 'Lower bowl 101–126 with telescopic rows, VIP boxes and upper bowl 201–232 round a 26 m × 61 m floor · up to 14,000',
  roofLabel: 'Roof grid and rigging',
  showEffects: true,
  seatPlan: COTAI_SEAT_PLAN,
  sightlines: cotaiSightlines,
  defaultCamera: { position: [58, 66, -96], target: [0, 3, 2] },
  defaultLayout: 'end-stage',
  layouts: COTAI_LAYOUTS.map((l) => ({ id: l.id, label: l.label, zh: l.zh })),
  sides: [
    { color: COTAI_COLORS.seats[0], name: 'Navy bowl seats' },
    { color: COTAI_COLORS.vip, name: 'VIP box seats' },
    { color: COTAI_COLORS.floor, name: 'Arena floor chairs' },
    { color: COTAI_COLORS.accessible, name: 'Wheelchair position' },
    { color: COTAI_COLORS.ribbon, name: 'LED ribbon' },
  ],

  build({ scene }, opts = {}) {
    const layout = cotaiLayout(opts.layout);
    const stageSpec = cotaiStage(layout.id);
    addGround(scene, 160, 0x07090d, -0.05);

    /* dark concrete floor inside the hall walls */
    {
      const shape = new THREE.Shape(Array.from({ length: 8 }, (_, i) => {
        const { p0 } = cotaiSide(i, WALL_DEPTH);
        return new THREE.Vector2(p0[0], -p0[1]);
      }));
      const tex = floorTexture(); tex.repeat.set(0.1, 0.1);
      const floor = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
      floor.rotation.x = -Math.PI / 2;
      scene.add(floor);
    }

    const placements = cotaiPlacements(layout.id);

    /* charcoal terraces with light-grey aisle stairs, the walkway and suite
       band behind the lower bowl */
    {
      const t = cotaiTerraceBoxes(placements);
      scene.add(createBoxInstances(t.treads, new THREE.MeshStandardMaterial({ color: 0x2c2f35, roughness: 0.95 })));
      scene.add(createBoxInstances(t.stairs, new THREE.MeshStandardMaterial({ color: 0x9a9da3, roughness: 0.85 })));
      scene.add(createBoxInstances(bandBoxes(layout.id), new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.95 })));
      scene.add(createBoxInstances(suiteBandBoxes(), new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.9 })));
    }

    /* seats */
    const { seats, baseColors, seatIndex } = createSeatInstances(placements, {
      boxes: [
        { size: [0.46, 0.1, 0.4], pos: [0, 0.24, 0.03] },
        { size: [0.46, 0.46, 0.08], pos: [0, 0.46, -0.17] },
      ],
      shade: (p) => (p.stand === 'vip' ? 1.05 : 1),
      altShade: 0.03,
      roughness: 0.7,
    });
    scene.add(seats);

    /* glazed suite windows under the upper bowl and the orange 360° LED
       ribbon along its front fascia; black hall walls */
    const ribbonMats = [];
    {
      const suites = suitesTexture(), ribbon = ribbonTexture();
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 1 });
      for (let side = 0; side < 8; side++) {
        const face = (d, height, y, material, repeat) => {
          const s = cotaiSide(side, d);
          const mesh = new THREE.Mesh(new THREE.PlaneGeometry(s.len, height), material);
          mesh.position.set((s.p0[0] + s.p1[0]) / 2, y, (s.p0[1] + s.p1[1]) / 2);
          mesh.rotation.y = Math.atan2(-s.n[0], -s.n[1]);
          if (repeat && material.map) { material.map = material.map.clone(); material.map.repeat.set(s.len / repeat, 1); material.map.needsUpdate = true; }
          scene.add(mesh);
          return material;
        };
        face(SUITE_DEPTH - 0.02, 1.8, 8.4, new THREE.MeshBasicMaterial({ map: suites }), 18);
        ribbonMats.push(face(UPPER.d0 - UPPER.pitch / 2 - 0.03, 0.9, UPPER.base + 0.5,
          new THREE.MeshBasicMaterial({ map: ribbon }), 36));
        face(WALL_DEPTH, COTAI_HALL.deckY, COTAI_HALL.deckY / 2, wallMat);
      }
    }

    /* stage deck */
    const stage = new THREE.Mesh(new THREE.BoxGeometry(stageSpec.w, stageSpec.top, stageSpec.d),
      new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.6 }));
    stage.position.set(stageSpec.x, stageSpec.top / 2, stageSpec.z);
    stage.name = 'stage';
    stage.userData.label = `${layout.label} ${layout.zh}`;
    scene.add(stage);
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1b0f08, emissive: 0xff8a2a, emissiveIntensity: 0.8 });
    {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(stageSpec.w + 0.12, 0.06, stageSpec.d + 0.12), trimMat);
      trim.position.set(stageSpec.x, stageSpec.top - 0.1, stageSpec.z);
      scene.add(trim);
    }

    /* open black roof: steel truss grid over the black deck with house
       lights, and the four-sided centre-hung scoreboard; fades out for
       overhead views */
    const roofGroup = new THREE.Group();
    {
      const { trussY, deckY, scoreboard } = COTAI_HALL;
      const fadeMats = [];
      const fading = (m) => { m.transparent = true; fadeMats.push(m); return m; };
      const extent = cotaiSide(2, WALL_DEPTH).p0[0], zExtent = cotaiSide(0, WALL_DEPTH).p0[1];
      const deckMat = fading(new THREE.MeshBasicMaterial({ color: 0x050608, side: THREE.DoubleSide }));
      const deck = new THREE.Mesh(new THREE.PlaneGeometry(2 * extent, -2 * zExtent), deckMat);
      deck.rotation.x = Math.PI / 2; deck.position.y = deckY;
      const chords = [], lamps = [];
      for (let x = -extent + 4; x < extent; x += 6) chords.push({ x, y: trussY, z: 0, w: 0.5, h: 0.6, d: -2 * zExtent });
      for (let z = zExtent + 4; z < -zExtent; z += 6) {
        chords.push({ x: 0, y: trussY + 1.2, z, w: 2 * extent, h: 0.4, d: 0.4 });
        for (let x = -extent + 7; x < extent - 3; x += 6) lamps.push({ x, y: trussY - 0.3, z, w: 0.45, h: 0.2, d: 0.45 });
      }
      const chordMesh = createBoxInstances(chords, fading(new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.6, metalness: 0.5 })));
      const lampMesh = createBoxInstances(lamps, fading(new THREE.MeshBasicMaterial({ color: 0xdfe8ff })));
      const faceTex = canvasTexture(1024, 384, (c, w, h) => {
        c.fillStyle = '#0b0d14'; c.fillRect(0, 0, w, h);
        c.textAlign = 'center'; c.fillStyle = '#ffffff';
        c.font = '800 110px system-ui, "PingFang HK", "Noto Sans TC", sans-serif'; c.fillText('威尼斯人綜藝館', w / 2, 170);
        c.font = '700 60px system-ui'; c.fillStyle = '#ffa23a'; c.fillText('THE VENETIAN ARENA', w / 2, 280);
      });
      const faceMat = fading(new THREE.MeshBasicMaterial({ map: faceTex }));
      const backMat = fading(new THREE.MeshStandardMaterial({ color: 0x0d0e11 }));
      const board = new THREE.Group();
      board.position.y = scoreboard.y;
      for (const [fw, px, pz, rotY] of [[scoreboard.w, 0, scoreboard.d / 2, 0], [scoreboard.w, 0, -scoreboard.d / 2, Math.PI],
        [scoreboard.d, scoreboard.w / 2, 0, Math.PI / 2], [scoreboard.d, -scoreboard.w / 2, 0, -Math.PI / 2]]) {
        const screen = createScreen(fw, scoreboard.h, faceMat, backMat);
        screen.position.set(px, 0, pz); screen.rotation.y = rotY;
        board.add(screen);
      }
      deck.frustumCulled = false;
      deck.onBeforeRender = (_r, _s, camera) => {
        const k = ceilingFade(camera.position.y, trussY + 1, deckY + 8);
        for (const m of fadeMats) m.opacity = k;
        deckMat.depthWrite = k > 0.98;
        chordMesh.visible = board.visible = k > 0.02;
        lampMesh.visible = k > 0.5;
      };
      roofGroup.add(deck, chordMesh, lampMesh, board);
    }
    scene.add(roofGroup);

    const labelGroup = addLabels(scene, placements);

    const houseLight = new THREE.HemisphereLight(0xeef2ff, 0x1f1d1a, 0.8);
    scene.add(houseLight);

    /* concert show: trusses with moving heads, LED screens (backdrop and
       IMAG for the end stage, a screen cube over the centre stage), PA hangs,
       the colour-chasing LED ribbon and light-sticks */
    const showGroup = new THREE.Group();
    const showTick = [];
    {
      const BEAM_COLORS = [0xff7a1f, 0x38d9ff, 0xff4fc8, 0x8a5cff, 0xfff4e0];
      const rig = cotaiShowRig(layout.id);
      showGroup.add(createTrusses(rig.trusses, COTAI_HALL.trussY));
      const heads = createMovingHeads(rig.fixtures, { colors: BEAM_COLORS, length: 24 });
      showGroup.add(heads.group);
      showTick.push(heads.tick);

      const liveTex = canvasTexture(1024, 576, (x, w, h) => {
        const grad = x.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#2a0a3a'); grad.addColorStop(0.5, '#b8401a'); grad.addColorStop(1, '#ffb347');
        x.fillStyle = grad; x.fillRect(0, 0, w, h);
        x.textAlign = 'center'; x.fillStyle = '#ffffff';
        x.font = '900 120px system-ui, sans-serif'; x.fillText('LIVE', w / 2, 270);
        x.font = '800 56px system-ui, "PingFang HK", sans-serif'; x.fillText('威尼斯人綜藝館演唱會', w / 2, 360);
        x.font = '600 34px system-ui, sans-serif'; x.fillStyle = '#fff1dc'; x.fillText('COTAI ARENA · MACAU', w / 2, 420);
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

      const chase = new THREE.Color();
      showTick.push((t) => {
        chase.setHSL((t * 0.07) % 1, 0.9, 0.62);
        for (const m of ribbonMats) m.color.copy(chase);
        trimMat.emissive.copy(chase);
      });

      const sticks = createLightsticks(placements, { fraction: 0.3, seed: 2007, colors: BEAM_COLORS.slice(0, 3), lift: 0.85, size: 0.2 });
      showGroup.add(sticks.points);
      showTick.push(sticks.tick);
    }
    scene.add(showGroup);
    driveShow(scene, showGroup, showTick, (on) => {
      houseLight.intensity = on ? 0.25 : 0.8;
      if (!on) {
        for (const m of ribbonMats) m.color.setRGB(1, 1, 1);
        trimMat.emissive.setHex(0xff8a2a);
      }
    });

    const describe = (p) => ({
      main: `Sec ${p.sec} · Row ${p.row} · Seat ${p.seat}`,
      sub: `${p.zone} — ${p.tier}, Cotai Arena`,
    });

    return {
      placements, seats, baseColors, seatIndex, wpMeshes: [], stage, roofGroup, labelGroup, showGroup, describe,
      crowd: cotaiCrowdPlan(layout.id),
    };
  },
};
