// Galaxy Arena (銀河綜藝館), Galaxy Macau — the first Macau venue. Sources,
// row letters and the per-row seat ranges live in galaxy-arena-seat-data.js.
//
// The bowl is a rounded rectangle on three levels around a 73 m floor with
// the stage end squared off by the back-of-house wall. Each level's front
// row was fitted to the fan-calibrated seat model (≈0.5 m RMS): half-width,
// far-end and stage-end reach and the two corner radii, with every later row
// set back by the row pitch. Seats sit at a fixed pitch, centred on their
// section's polar angle. ESTIMATED: the exact aisle positions, the arena
// floor blocks of both layouts, the wheelchair bays (counts and placement
// read off the official end-stage map) and which stage-end sections are sold
// as restricted view. Floor blocks, rows and seat numbers are a typical
// seated promoter grid, not one published plan.
//
// The interior follows Galaxy Macau's official photos: crimson tip-up seats,
// black level fascias studded with the arena's small backlit pale-blue
// display panels, a gold "銀河綜藝館 GALAXY ARENA" LED ribbon round the
// Level 1 front, glazed hospitality suites at the far end, a black roof deck
// over a square truss grid at the 28 m working height, and a centre-hung
// four-sided LED video board.
import * as THREE from 'three';
import {
  addGround, addOutline, canvasTexture, ceilingFade, createBoxInstances, createLightsticks, createMovingHeads,
  createScreen, createSeatInstances, createTrusses, driveShow, hangTruss, labelTexture, mosaicColor,
} from '../scene.js';
import { rigBoxes } from '../lib/sightlines.js';
import { GALAXY_ARENA_SECTION_DATA } from './galaxy-arena-seat-data.js';

// Published capacities from the Galaxy Macau arena page.
export const GALAXY_ARENA_CAPACITY = { boxing: 16000, 'center-stage': 15000, 'end-stage': 12500, sports: 12600 };

export const GALAXY_ARENA_ROWS = 'ABCDEFGHJKLMNPQRSTUVW'.split('');
const rowsFrom = (first, last) => GALAXY_ARENA_ROWS.slice(GALAXY_ARENA_ROWS.indexOf(first), GALAXY_ARENA_ROWS.indexOf(last) + 1);

// Front-row outline, row pitch and tread heights of each level (metres).
export const GALAXY_ARENA_LEVELS = {
  1: {
    shape: { a: 20.1, south: 26.6, southR: 11.5, north: 29.5, northR: 16.4 },
    rows: rowsFrom('E', 'W'), pitch: 0.85, y0: 1.63, rise: 0.32, base: 0, seatPitch: 0.55,
  },
  2: {
    shape: { a: 32.05, south: 38.65, southR: 25.6, north: 41.7, northR: 32 },
    rows: rowsFrom('A', 'K'), pitch: 0.9, y0: 10.8, rise: 0.47, base: 9.5, seatPitch: 0.55,
  },
  3: {
    shape: { a: 37.45, south: 44.3, southR: 30.9, north: 50, northR: 18 },
    rows: rowsFrom('A', 'M'), pitch: 0.85, y0: 18.5, rise: 0.62, base: 17.1, seatPitch: 0.55,
  },
};

// Back-of-house wall behind the stage end and the event-floor box.
export const GALAXY_ARENA_HALL = {
  northWall: -42.07,
  floor: { x0: -19.85, x1: 19.85, z0: -42.07, z1: 30.07 },
  trussY: 28,
  deckY: 33,
  trussEvery: 12,
  board: { x: 0, y: 19.5, z: -2, w: 9, d: 6, h: 4.6 },
};

function parseRanges(text) {
  return text.split(',').map((part) => {
    const [first, last = first] = part.split('-').map(Number);
    return [first, last];
  });
}

function parseSection([id, span, rowText]) {
  const level = Number(id[0]);
  const rows = {};
  for (const token of rowText.split(' ')) rows[token[0]] = parseRanges(token.slice(1));
  return { id: Number(id), level, span, rows };
}

export const GALAXY_ARENA_SECTIONS = GALAXY_ARENA_SECTION_DATA.map(parseSection);
const SECTION_BY_ID = new Map(GALAXY_ARENA_SECTIONS.map((section) => [section.id, section]));

// Wheelchair bays on Level 1 (the official guidelines put all accessible
// seating there). The Baekhyun 2024, Wu Bai 2026 and LE SSERAFIM 2026
// official maps draw the bays at the outer corners of 103/113 beside 104/112,
// where rows U–W are five seats shorter than row T, and of 106/110 beside
// 105/111, where rows U–W lose their end seats. ESTIMATED: the bay row, the
// number of positions and their spacing.
export const GALAXY_ARENA_WHEELCHAIR_ROW = 'WC';
export const GALAXY_ARENA_WHEELCHAIR_BAYS = [
  { sec: 103, at: 'end', row: 'V', count: 4 },
  { sec: 106, at: 'start', row: 'U', count: 4 },
  { sec: 110, at: 'end', row: 'U', count: 4 },
  { sec: 113, at: 'start', row: 'V', count: 4 },
];
const BAY_SPACING = 1;
const WHEELCHAIR_BY_SEC = new Map(GALAXY_ARENA_WHEELCHAIR_BAYS.map((bay) => [bay.sec, bay]));

// Layouts. End stage follows the official all-seated Wu Bai 2026 and
// LE SSERAFIM 2026 maps: stage at the north wall; 101/115, 201/202/218/219
// and 301/317 beside and behind it not sold; 102/114 and 302/316 sold as
// restricted view.
// Centre stage opens the whole bowl round a four-sided stage.
const FLOOR_COLUMNS = [[-19.2, -7.7], [-6, 6], [7.7, 19.2]];
const column = (i, id, z, face) => ({ id, x: FLOOR_COLUMNS[i], z, face });

export const GALAXY_ARENA_LAYOUTS = [
  {
    id: 'end-stage',
    label: 'End Stage',
    zh: '正面舞台',
    closed: [101, 115, 201, 202, 218, 219, 301, 317],
    restricted: [102, 114, 302, 316],
    stage: { x: 0, z: -34, w: 26, d: 10, top: 1.8 },
    foh: { x: 0, z: 17.6, w: 6, d: 4 },
    floor: [
      column(0, 'A', [-26.5, -15.5], 'north'), column(1, 'B', [-26.5, -15.5], 'north'), column(2, 'C', [-26.5, -15.5], 'north'),
      column(0, 'D', [-13.5, -2.1], 'north'), column(1, 'E', [-13.5, -2.1], 'north'), column(2, 'F', [-13.5, -2.1], 'north'),
      column(0, 'G', [0, 12.4], 'north'), column(1, 'H', [0, 12.4], 'north'), column(2, 'J', [0, 12.4], 'north'),
      column(0, 'K', [14.4, 21], 'north'), column(2, 'L', [14.4, 21], 'north'),
    ],
  },
  {
    id: 'center-stage',
    label: 'Centre Stage',
    zh: '中央舞台',
    closed: [],
    restricted: [],
    stage: { x: 0, z: -2, w: 16, d: 16, top: 1.8 },
    foh: { x: 0, z: -26.4, w: 6, d: 3.6 },
    floor: [
      column(0, 'A', [8, 21.5], 'north'), column(1, 'B', [8, 22.5], 'north'), column(2, 'C', [8, 21.5], 'north'),
      column(0, 'D', [-41.2, -12], 'south'), column(1, 'E', [-41.2, -12], 'south'), column(2, 'F', [-41.2, -12], 'south'),
      { id: 'G', x: [-19.2, -10], z: [-10, 6], face: 'east' },
      { id: 'H', x: [10, 19.2], z: [-10, 6], face: 'west' },
    ],
  },
];

export function galaxyArenaLayout(layoutId) {
  return GALAXY_ARENA_LAYOUTS.find((layout) => layout.id === layoutId) || GALAXY_ARENA_LAYOUTS[0];
}

/* ---------- bowl geometry ---------- */

// Signed distance (m) from the rounded-rectangle outline of a level's front
// row: negative inside, positive behind it. Row k sits at k × pitch.
export function bowlDistance(shape, x, z) {
  const [reach, radius] = z >= 0 ? [shape.south, shape.southR] : [shape.north, shape.northR];
  const qx = Math.abs(x) - (shape.a - radius), qz = Math.abs(z) - (reach - radius);
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - radius;
}

// Polar angle about the lower-bowl centre: 0° at the far (south) end, ±180°
// at the stage (north) end, negative to the west.
export const polarAngle = (x, z) => Math.atan2(x, z) * 180 / Math.PI;

function rayPoint(shape, offset, degrees) {
  const sx = Math.sin(degrees * Math.PI / 180), sz = Math.cos(degrees * Math.PI / 180);
  let lo = 0, hi = 140;
  for (let i = 0; i < 40; i++) {
    const t = (lo + hi) / 2;
    if (bowlDistance(shape, t * sx, t * sz) < offset) lo = t; else hi = t;
  }
  return { x: lo * sx, z: lo * sz };
}

// The outline `offset` metres behind a level's front row, sampled by polar
// angle with cumulative arc length, so seats can be spaced along it.
const outlineCache = new Map();
const OUTLINE_STEP = 0.25;
export function bowlOutline(level, offset) {
  const key = `${level}:${offset.toFixed(3)}`;
  if (outlineCache.has(key)) return outlineCache.get(key);
  const shape = GALAXY_ARENA_LEVELS[level].shape;
  const points = [];
  let s = 0;
  for (let deg = -180; deg <= 180 + 1e-9; deg += OUTLINE_STEP) {
    const p = rayPoint(shape, offset, deg);
    if (points.length) s += Math.hypot(p.x - points.at(-1).x, p.z - points.at(-1).z);
    points.push({ ...p, s, deg });
  }
  const outline = { level, offset, points };
  outlineCache.set(key, outline);
  return outline;
}

export function outlineArcAt(outline, degrees) {
  const f = (degrees + 180) / OUTLINE_STEP;
  const i = Math.max(0, Math.min(outline.points.length - 2, Math.floor(f)));
  const a = outline.points[i], b = outline.points[i + 1];
  return a.s + (b.s - a.s) * (f - i);
}

// Point, outward normal and facing yaw at arc length s along an outline.
export function outlinePoint(outline, s) {
  const pts = outline.points;
  let lo = 0, hi = pts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (pts[mid].s <= s) lo = mid; else hi = mid;
  }
  const a = pts[lo], b = pts[hi];
  const len = b.s - a.s || 1;
  const f = Math.max(0, Math.min(1, (s - a.s) / len));
  const tx = (b.x - a.x) / len, tz = (b.z - a.z) / len;
  const nx = -tz, nz = tx;
  return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, nx, nz, yaw: Math.atan2(-nx, -nz) };
}

/* ---------- seat plan ---------- */

function range(first, last) {
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

export function galaxyArenaRowLabels(sectionId) {
  const section = SECTION_BY_ID.get(Number(sectionId));
  if (!section) return [];
  const rows = Object.keys(section.rows);
  return WHEELCHAIR_BY_SEC.has(section.id) ? [...rows, GALAXY_ARENA_WHEELCHAIR_ROW] : rows;
}

export function galaxyArenaSeatNumbers(sectionId, row) {
  const section = SECTION_BY_ID.get(Number(sectionId));
  if (!section) return [];
  const key = String(row).toUpperCase();
  if (key === GALAXY_ARENA_WHEELCHAIR_ROW) {
    const bay = WHEELCHAIR_BY_SEC.get(section.id);
    return bay ? range(1, bay.count) : [];
  }
  return (section.rows[key] || []).flatMap(([first, last]) => range(first, last));
}

export function galaxyArenaSeatExists(sectionId, row, seat) {
  return galaxyArenaSeatNumbers(sectionId, row).includes(Number(seat));
}

export function galaxyArenaIsWheelchairSeat(sectionId, row, seat) {
  return String(row).toUpperCase() === GALAXY_ARENA_WHEELCHAIR_ROW && galaxyArenaSeatExists(sectionId, row, seat);
}

export function galaxyArenaOpenSections(layoutId) {
  const closed = new Set(galaxyArenaLayout(layoutId).closed);
  return GALAXY_ARENA_SECTIONS.filter((section) => !closed.has(section.id));
}

export function galaxyArenaIsRestrictedView(layoutId, sectionId) {
  return galaxyArenaLayout(layoutId).restricted.includes(Number(sectionId));
}

// Minimum aisle between neighbouring sections along a row (m).
export const GALAXY_ARENA_AISLE = 1.1;

// Arc-length layout of one row all round a level: each section's run of
// seat numbers is centred on the section's polar angle, then neighbours are
// pushed apart until every aisle is at least GALAXY_ARENA_AISLE wide.
const ringCache = new Map();
function ringLayout(levelId, row) {
  const key = `${levelId}:${row}`;
  if (ringCache.has(key)) return ringCache.get(key);
  const level = GALAXY_ARENA_LEVELS[levelId];
  const outline = bowlOutline(levelId, level.rows.indexOf(row) * level.pitch);
  const items = GALAXY_ARENA_SECTIONS
    .filter((section) => section.level === levelId && section.rows[row])
    .map((section) => {
      const ranges = section.rows[row];
      const seats = (ranges.at(-1)[1] - ranges[0][0]) * level.seatPitch;
      const bay = WHEELCHAIR_BY_SEC.get(section.id);
      const bayLength = bay?.row === row ? 1 + (bay.count - 1) * BAY_SPACING : 0;
      return {
        id: section.id, first: ranges[0][0], seats, bayLength, bayAt: bay?.at,
        length: seats + bayLength, centre: outlineArcAt(outline, (section.span[0] + section.span[1]) / 2),
      };
    })
    .sort((a, b) => a.centre - b.centre);
  for (let pass = 0; pass < 200; pass++) {
    let moved = false;
    for (let i = 0; i + 1 < items.length; i++) {
      const a = items[i], b = items[i + 1];
      const gap = (b.centre - b.length / 2) - (a.centre + a.length / 2);
      if (gap < GALAXY_ARENA_AISLE - 1e-6) {
        const push = (GALAXY_ARENA_AISLE - gap) / 2 + 1e-4;
        a.centre -= push; b.centre += push; moved = true;
      }
    }
    if (!moved) break;
  }
  const layout = {
    outline,
    sections: new Map(items.map((item) => {
      const from = item.centre - item.length / 2;
      const start = item.bayAt === 'start' ? from + item.bayLength : from;
      return [item.id, { start, end: start + item.seats, first: item.first }];
    })),
  };
  ringCache.set(key, layout);
  return layout;
}

export function galaxyArenaSectionPlacements(section) {
  const level = GALAXY_ARENA_LEVELS[section.level];
  const placements = [];
  for (const [row, ranges] of Object.entries(section.rows)) {
    const index = level.rows.indexOf(row);
    const { outline, sections } = ringLayout(section.level, row);
    const { start, first: firstSeat } = sections.get(section.id);
    for (const [first, last] of ranges) {
      for (let seat = first; seat <= last; seat++) {
        const p = outlinePoint(outline, start + (seat - firstSeat) * level.seatPitch);
        placements.push({ x: p.x, z: p.z, y: level.y0 + index * level.rise, yaw: p.yaw, sec: section.id, row, seat, level: section.level, rowIndex: index });
      }
    }
  }
  const bay = WHEELCHAIR_BY_SEC.get(section.id);
  if (bay) {
    const index = level.rows.indexOf(bay.row);
    const outline = bowlOutline(section.level, index * level.pitch);
    const spacing = BAY_SPACING;
    const run = section.rows[bay.row] && ringLayout(section.level, bay.row).sections.get(section.id);
    const start = bay.at === 'middle'
      ? outlineArcAt(outline, (section.span[0] + section.span[1]) / 2) - (bay.count - 1) * spacing / 2
      : bay.at === 'end'
        ? run.end + 1
        : run.start - 1 - (bay.count - 1) * spacing;
    for (let seat = 1; seat <= bay.count; seat++) {
      const p = outlinePoint(outline, start + (seat - 1) * spacing);
      placements.push({
        x: p.x, z: p.z, y: level.y0 + index * level.rise, yaw: p.yaw,
        sec: section.id, row: GALAXY_ARENA_WHEELCHAIR_ROW, seat, level: section.level, rowIndex: index, accessible: true,
      });
    }
  }
  return placements;
}

/* ---------- arena floor ---------- */

const FLOOR_SEAT = 0.5, FLOOR_ROW = 0.95;
const FACE_YAW = { north: Math.PI, south: 0, east: Math.PI / 2, west: -Math.PI / 2 };

function insideRect(x, z, rect, margin) {
  return Math.abs(x - rect.x) < rect.w / 2 + margin && Math.abs(z - rect.z) < rect.d / 2 + margin;
}

// Seats of a floor block: row 1 nearest the stage and seat 1 on the
// audience's left. Grid places that fall within 0.7 m of the Level 1 front
// wall, on the stage or on the FOH riser are left out, so the stage-end and
// corner rows lose a few seats.
export function galaxyArenaFloorSeats(block, layout) {
  const [x0, x1] = block.x, [z0, z1] = block.z;
  const alongX = block.face === 'north' || block.face === 'south';
  const [a0, a1] = alongX ? [x0, x1] : [z0, z1];
  const [b0, b1] = alongX ? [z0, z1] : [x0, x1];
  const count = Math.floor((a1 - a0) / FLOOR_SEAT + 1e-9);
  const rows = Math.floor((b1 - b0) / FLOOR_ROW + 1e-9) + 1;
  const pitch = (a1 - a0) / count;
  // Facing north (-z) the left hand is -x; facing south it is +x; facing
  // east (+x) it is -z; facing west it is +z.
  const seatOneAtMin = block.face === 'north' || block.face === 'east';
  const rowOneAtMin = block.face === 'north' || block.face === 'west';
  const shape = GALAXY_ARENA_LEVELS[1].shape;
  const seats = [];
  for (let r = 1; r <= rows; r++) {
    const across = rowOneAtMin ? b0 + (r - 1) * FLOOR_ROW : b1 - (r - 1) * FLOOR_ROW;
    for (let k = 1; k <= count; k++) {
      const along = seatOneAtMin ? a0 + (k - 0.5) * pitch : a1 - (k - 0.5) * pitch;
      const x = alongX ? along : across, z = alongX ? across : along;
      if (Math.abs(polarAngle(x, z)) < 156 && bowlDistance(shape, x, z) > -0.7) continue;
      if (insideRect(x, z, layout.stage, 0.8) || insideRect(x, z, layout.foh, 0.5)) continue;
      seats.push({ x, z, row: r, seat: k });
    }
  }
  return seats;
}

/* ---------- placements and totals ---------- */

const SEAT_MOSAIC = [
  { color: '#b3172c', weight: 0.62 },
  { color: '#7d1022', weight: 0.3 },
  { color: '#2a1d20', weight: 0.08 },
];
const COLORS = { floor: '#25272c', accessible: '#3d7be0', closed: '#121214', label: '#e6c27a' };
const LEVEL_TIER = { 1: 'Level 1', 2: 'Level 2', 3: 'Level 3' };

export function galaxyArenaPlacements(layoutId = 'end-stage') {
  const layout = galaxyArenaLayout(layoutId);
  const placements = [];
  for (const section of galaxyArenaOpenSections(layout.id)) {
    const restricted = layout.restricted.includes(section.id);
    for (const p of galaxyArenaSectionPlacements(section)) {
      const tier = LEVEL_TIER[section.level];
      placements.push({
        ...p,
        tier,
        restricted: restricted && !p.accessible,
        accessible: !!p.accessible,
        zone: p.accessible ? 'Wheelchair position' : restricted ? 'Restricted view' : tier,
        color: p.accessible ? COLORS.accessible : mosaicColor(SEAT_MOSAIC, `${p.sec}-${p.row}-${p.seat}`),
        alt: p.rowIndex % 2,
        widthScale: 0.9,
      });
    }
  }
  for (const block of layout.floor) {
    for (const seat of galaxyArenaFloorSeats(block, layout)) {
      placements.push({
        x: seat.x, z: seat.z, y: 0.05, yaw: FACE_YAW[block.face],
        sec: block.id, row: seat.row, seat: seat.seat,
        tier: 'Arena Floor', zone: 'Arena Floor', floor: true,
        color: COLORS.floor, alt: seat.row % 2, widthScale: 0.8,
      });
    }
  }
  return placements;
}

// Seat counts for a layout: seats (fixed bowl plus floor) and wheelchair
// positions, beside the published capacity.
export function galaxyArenaTotals(layoutId = 'end-stage') {
  const placements = galaxyArenaPlacements(layoutId);
  const wheelchair = placements.filter((p) => p.accessible).length;
  const floor = placements.filter((p) => p.floor).length;
  const seats = placements.length - wheelchair;
  return { seats, bowl: seats - floor, floor, wheelchair, published: GALAXY_ARENA_CAPACITY[galaxyArenaLayout(layoutId).id] };
}

export function galaxyArenaBowlSeatTotal() {
  return GALAXY_ARENA_SECTIONS.reduce((total, section) =>
    total + Object.keys(section.rows).reduce((sum, row) => sum + galaxyArenaSeatNumbers(section.id, row).length, 0), 0);
}

/* ---------- show set-up ---------- */

// Concert rig: trusses over the end stage aimed down the arena with the LED
// backdrop, two IMAG screens and a PA hang off each stage-front corner; or a
// square truss round the centre stage with a four-sided screen cube over it
// and a PA hang at each corner.
export function galaxyArenaShowRig(layoutId = 'end-stage') {
  const layout = galaxyArenaLayout(layoutId);
  const { stage } = layout;
  const rig = { trusses: [], fixtures: [], screens: [], speakers: [] };
  if (layout.id === 'end-stage') {
    const x0 = stage.x - stage.w / 2 + 1, x1 = stage.x + stage.w / 2 - 1;
    const half = (x1 - x0) / 2;
    for (const z of [stage.z - stage.d / 2 + 1.5, stage.z, stage.z + stage.d / 2 - 0.5]) {
      hangTruss(rig, x0, z, x1, z, 14.5, 2.6, (x) => [x / half * 0.5, 1]);
    }
    hangTruss(rig, -16, stage.z + stage.d / 2 + 6, 16, stage.z + stage.d / 2 + 6, 13, 4, (x) => [x / 16 * 0.8, 1]);
    rig.screens.push({ x: stage.x, y: stage.top + 4.8, z: stage.z - stage.d / 2 + 0.3, w: 20, h: 8.4, yaw: 0 });
    for (const side of [-1, 1]) {
      rig.screens.push({ x: side * 16.4, y: 8.8, z: stage.z + stage.d / 2 - 2.2, w: 4.8, h: 7.2, yaw: 0 });
      rig.speakers.push({ x: side * (stage.w / 2 + 1.2), y: 10.6, z: stage.z + stage.d / 2 + 0.3, w: 1.1, h: 6, d: 1.1 });
    }
  } else {
    const r = stage.w / 2 + 2;
    const corners = [[-r, -r], [r, -r], [r, r], [-r, r], [-r, -r]];
    for (let i = 0; i < 4; i++) {
      const [ax, az] = corners[i], [bx, bz] = corners[i + 1];
      hangTruss(rig, stage.x + ax, stage.z + az, stage.x + bx, stage.z + bz, 15, 2.8,
        (x, z) => [x - stage.x, z - stage.z], true);
    }
    const w = 8;
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      rig.screens.push({ x: stage.x + Math.sin(a) * w / 2, y: 11.6, z: stage.z + Math.cos(a) * w / 2, w, h: 4.6, yaw: a });
    }
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      rig.speakers.push({ x: stage.x + sx * (stage.w / 2 + 1), y: 10.8, z: stage.z + sz * (stage.d / 2 + 1), w: 1.1, h: 5.4, d: 1.1 });
    }
  }
  return rig;
}

export function galaxyArenaFohBoxes(layoutId = 'end-stage') {
  const { foh } = galaxyArenaLayout(layoutId);
  return [
    { x: foh.x, y: 0.3, z: foh.z, w: foh.w, h: 0.6, d: foh.d },
    { x: foh.x, y: 1.05, z: foh.z, w: foh.w - 1.2, h: 0.9, d: 1.1 },
  ];
}

// Sight-line model of the show set-up (see src/lib/sightlines.js).
export function galaxyArenaSightlines(layoutId = 'end-stage') {
  const layout = galaxyArenaLayout(layoutId);
  const rig = galaxyArenaShowRig(layout.id);
  return {
    stage: { x: layout.stage.x, z: layout.stage.z, w: layout.stage.w, d: layout.stage.d, top: layout.stage.top },
    screens: rig.screens,
    obstructions: [
      ...rigBoxes(rig),
      ...rig.speakers.map((box) => ({ kind: 'speaker', ...box })),
      ...galaxyArenaFohBoxes(layout.id).map((box) => ({ kind: 'mixDesk', ...box })),
    ],
  };
}

// Concert crowd: seated figures everywhere but the wheelchair bays, and the
// singer at the front of the end stage facing the floor, or turning on the
// centre stage.
export function galaxyArenaCrowdPlan(layoutId = 'end-stage') {
  const { id, stage } = galaxyArenaLayout(layoutId);
  const performer = id === 'end-stage'
    ? { x: stage.x, y: stage.top + 0.01, z: stage.z + stage.d / 2 - 1.6, yaw: 0 }
    : { x: stage.x, y: stage.top + 0.01, z: stage.z, turn: true };
  return { scale: 1, seatY: 0.26, seed: 2023, performer };
}

/* ---------- textures ---------- */

// Black fascia band with rows of the arena's small backlit pale-blue panels.
function panelBandTexture() {
  const tex = canvasTexture(512, 64, (x, w, h) => {
    x.fillStyle = '#0b0c0f'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      const glow = x.createLinearGradient(0, 14, 0, 50);
      glow.addColorStop(0, '#d9f1ff'); glow.addColorStop(1, '#7cc4f2');
      x.fillStyle = glow;
      x.fillRect(i * 128 + 50, 14, 28, 36);
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function ribbonTexture() {
  const labels = ['銀河綜藝館 GALAXY ARENA', '澳門銀河 GALAXY MACAU'];
  const tex = canvasTexture(1024, 64, (x, w, h) => {
    x.fillStyle = '#08080a'; x.fillRect(0, 0, w, h);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '800 30px system-ui, "PingFang HK", "Noto Sans TC", sans-serif';
    labels.forEach((label, i) => {
      x.fillStyle = '#e6c27a'; x.fillText(label, w / 4 + i * w / 2, h / 2 + 2);
    });
  });
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

// Glazed hospitality suites, lit warm from inside.
function suitesTexture() {
  const tex = canvasTexture(1024, 128, (x, w, h) => {
    x.fillStyle = '#0d0e11'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      const grad = x.createLinearGradient(0, 16, 0, h - 16);
      grad.addColorStop(0, '#f7dcab'); grad.addColorStop(1, '#a8784a');
      x.fillStyle = grad; x.fillRect(i * 128 + 8, 16, 112, h - 30);
      x.fillStyle = 'rgba(20,16,12,0.5)'; x.fillRect(i * 128 + 62, 16, 3, h - 30);
    }
  });
  return tex;
}

/* ---------- builders ---------- */

const NORTH_CUT = GALAXY_ARENA_HALL.northWall + 0.3;

// A vertical strip following an outline between two polar angles, cut off
// at the stage-end wall; u runs along the arc in `repeat`-metre tiles.
function curtain(outline, deg0, deg1, y0, y1, material, repeat = 8) {
  const positions = [], uvs = [], index = [];
  for (const p of outline.points) {
    if (p.deg < deg0 || p.deg > deg1 || p.z < NORTH_CUT) continue;
    const k = positions.length / 6;
    positions.push(p.x, y0, p.z, p.x, y1, p.z);
    uvs.push(-p.s / repeat, 0, -p.s / repeat, 1);
    if (k > 0) index.push(2 * k - 2, 2 * k - 1, 2 * k, 2 * k - 1, 2 * k + 1, 2 * k);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

// Angular reach of each level's seating (degrees either side of the far end).
function levelReach(level) {
  const spans = GALAXY_ARENA_SECTIONS.filter((section) => section.level === level).map((section) => section.span);
  return [Math.min(...spans.map((s) => s[0])) - 1.5, Math.max(...spans.map((s) => s[1])) + 1.5];
}

// Concrete treads: one box every ~0.9 m along each row of each level, from
// the level's structural base up to the row's seat height.
function treadBoxes() {
  const boxes = [];
  for (const [id, level] of Object.entries(GALAXY_ARENA_LEVELS)) {
    const [deg0, deg1] = levelReach(Number(id));
    level.rows.forEach((_row, index) => {
      const outline = bowlOutline(Number(id), index * level.pitch);
      const s0 = outlineArcAt(outline, deg0), s1 = outlineArcAt(outline, deg1);
      const y = level.y0 + index * level.rise;
      const n = Math.ceil((s1 - s0) / 0.9);
      const step = (s1 - s0) / n;
      for (let i = 0; i < n; i++) {
        const p = outlinePoint(outline, s0 + (i + 0.5) * step);
        if (p.z < NORTH_CUT + 0.5) continue;
        boxes.push({ x: p.x, y: (level.base + y) / 2, z: p.z, w: step + 0.05, h: y - level.base, d: level.pitch + 0.02, yaw: p.yaw });
      }
    });
  }
  return boxes;
}

function addLabels(scene, placements) {
  const group = new THREE.Group();
  const centres = new Map();
  for (const p of placements) {
    const entry = centres.get(p.sec) || { x: 0, z: 0, y: 0, count: 0, level: p.level };
    entry.x += p.x; entry.z += p.z; entry.y = Math.max(entry.y, p.y); entry.count++;
    centres.set(p.sec, entry);
  }
  for (const [id, entry] of centres) {
    const bowl = typeof id === 'number';
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: labelTexture(bowl ? String(id) : `BLOCK ${id}`, bowl ? `LEVEL ${entry.level}` : 'FLOOR', bowl ? COLORS.label : '#f2f4f7'),
      transparent: true,
      depthTest: false,
    }));
    sprite.position.set(entry.x / entry.count, bowl ? entry.y + 2.4 : 3.4, entry.z / entry.count);
    sprite.scale.set(5.6, 2.8, 1);
    group.add(sprite);
  }
  scene.add(group);
  return group;
}

const sectionList = (level) => {
  const ids = GALAXY_ARENA_SECTIONS.filter((section) => section.level === level).map((section) => section.id);
  return `${ids[0]}–${ids.at(-1)}`;
};
const layoutDims = (layoutId) => {
  const totals = galaxyArenaTotals(layoutId);
  return `${totals.seats.toLocaleString('en-US')} modelled seats · ${totals.wheelchair} wheelchair positions · published ${totals.published.toLocaleString('en-US')}`;
};

export const galaxyArena = {
  id: 'galaxy-arena',
  name: 'Galaxy Arena',
  zh: '銀河綜藝館',
  region: { name: 'Macau', zh: '澳門', country: 'MO' },
  // No official or ticketing source lists Galaxy Arena seat numbers, so
  // every section stays estimated; see galaxy-arena-seat-data.js.
  seatPlan: {
    status: 'estimated',
    note: 'Seat numbers are estimated from a fan-built seat model; no official or ticketing seat-by-seat map is public. Sections, restricted views and wheelchair bays follow official 2024–2026 seat maps, and 20 sections are cross-checked against fan seat posts.',
    noteZh: '座位號碼按網民製作的座位模型估算，官方及票務平台均未公開逐座座位圖。區域、視線受阻區及輪椅席位按 2024 至 2026 年官方座位圖編排，其中 20 個區域已與網民實地座位分享核對。',
  },
  subtitle: 'Galaxy Macau · end-stage and centre-stage concert plans',
  dims: `Level 1 ${sectionList(1)} · Level 2 ${sectionList(2)} · Level 3 ${sectionList(3)} · ${galaxyArenaBowlSeatTotal().toLocaleString('en-US')} fixed seats`,
  planUrl: 'https://www.galaxymacau.com/mice/gicc/concerts/arena/',
  roofLabel: 'Roof truss grid and video board',
  showEffects: true,
  sightlines: galaxyArenaSightlines,
  defaultCamera: { position: [34, 88, 92], target: [0, 2, -8] },
  defaultLayout: 'end-stage',
  layouts: GALAXY_ARENA_LAYOUTS.map((layout) => ({
    id: layout.id,
    label: layout.label,
    zh: layout.zh,
    dims: layoutDims(layout.id),
    planUrl: layout.id === 'end-stage'
      ? 'https://img.galaxymacau.com/2024-06/Baekhyun%20Seatmap%20(2).pdf'
      : 'https://www.galaxymacau.com/mice/gicc/concerts/arena/',
  })),
  sides: [
    { color: SEAT_MOSAIC[0].color, name: 'Crimson seats' },
    { color: SEAT_MOSAIC[1].color, name: 'Maroon seats' },
    { color: COLORS.floor, name: 'Arena floor chairs' },
    { color: COLORS.accessible, name: 'Wheelchair position' },
  ],

  build({ scene }, opts = {}) {
    const layout = galaxyArenaLayout(opts.layout);
    const hall = GALAXY_ARENA_HALL;
    const { stage } = layout;
    addGround(scene, 160, 0x070b11, -0.04);

    /* black event floor with the floor-block outlines */
    {
      const f = hall.floor;
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(f.x1 - f.x0 + 30, f.z1 - f.z0 + 30),
        new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.9 }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(0, 0, (f.z0 + f.z1) / 2 + 15);
      scene.add(floor);
      for (const block of layout.floor) {
        addOutline(scene, (block.x[0] + block.x[1]) / 2, (block.z[0] + block.z[1]) / 2,
          block.x[1] - block.x[0] + 0.4, block.z[1] - block.z[0] + 0.4, 0x6b5530, 0.01);
      }
    }

    const placements = galaxyArenaPlacements(layout.id);

    /* concrete treads under every row of the three levels */
    scene.add(createBoxInstances(treadBoxes(), new THREE.MeshStandardMaterial({ color: 0x34363b, roughness: 0.95 })));

    /* walls: the stage-end back-of-house wall, the outer wall behind Level 3
       and the back walls under the Level 2 and Level 3 overhangs */
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 1, side: THREE.DoubleSide });
    {
      const north = new THREE.Mesh(new THREE.PlaneGeometry(100, hall.deckY), wallMat);
      north.position.set(0, hall.deckY / 2, hall.northWall);
      scene.add(north);
      for (const [level, top] of [[1, GALAXY_ARENA_LEVELS[2].base], [2, GALAXY_ARENA_LEVELS[3].base], [3, hall.deckY]]) {
        const def = GALAXY_ARENA_LEVELS[level];
        const outline = bowlOutline(level, def.rows.length * def.pitch + 0.2);
        scene.add(curtain(outline, -180, 180, def.y0 + (def.rows.length - 1) * def.rise, top, wallMat));
        if (level === 2) {
          const suites = suitesTexture();
          const glass = curtain(bowlOutline(2, def.rows.length * def.pitch + 0.15), -32, 32,
            GALAXY_ARENA_LEVELS[2].y0 + def.rows.length * def.rise + 0.4, GALAXY_ARENA_LEVELS[3].base - 0.4,
            new THREE.MeshBasicMaterial({ map: suites, side: THREE.DoubleSide }), 60);
          scene.add(glass);
        }
      }
    }

    /* level fronts: the Level 1 wall with the gold LED ribbon, and the black
       Level 2 / Level 3 fascias with their backlit pale-blue panels */
    const ribbonMats = [];
    {
      const l1 = GALAXY_ARENA_LEVELS[1];
      const [d0, d1] = levelReach(1);
      const front = bowlOutline(1, -0.45);
      scene.add(curtain(front, d0, d1, 0, l1.y0 - 0.15, wallMat));
      const ribbonMat = new THREE.MeshBasicMaterial({ map: ribbonTexture(), side: THREE.DoubleSide });
      const ribbon = curtain(bowlOutline(1, -0.47), d0, d1, l1.y0 - 1.05, l1.y0 - 0.25, ribbonMat, 22);
      scene.add(ribbon);
      ribbonMats.push(ribbonMat);
      const panels = new THREE.MeshBasicMaterial({ map: panelBandTexture(), side: THREE.DoubleSide });
      for (const level of [2, 3]) {
        const def = GALAXY_ARENA_LEVELS[level];
        const [a0, a1] = levelReach(level);
        scene.add(curtain(bowlOutline(level, -0.45), a0, a1, def.base - 0.1, def.y0 - 0.05, wallMat));
        scene.add(curtain(bowlOutline(level, -0.47), a0, a1, def.base + 0.15, def.y0 - 0.2, panels, 4));
      }
    }

    /* seats: the crimson mosaic, black floor chairs, and the sections the
       layout closes under black drapes */
    const seatBoxes = [
      { size: [0.48, 0.1, 0.42], pos: [0, 0.22, 0.05] },
      { size: [0.48, 0.42, 0.08], pos: [0, 0.42, -0.15] },
    ];
    const { seats, baseColors, seatIndex } = createSeatInstances(placements, {
      boxes: seatBoxes, shade: () => 1, altShade: 0.03, roughness: 0.62,
    });
    scene.add(seats);
    if (layout.closed.length) {
      const closed = GALAXY_ARENA_SECTIONS.filter((section) => layout.closed.includes(section.id))
        .flatMap((section) => galaxyArenaSectionPlacements(section))
        .map((p) => ({ ...p, sec: `closed-${p.sec}`, color: COLORS.closed }));
      scene.add(createSeatInstances(closed, { boxes: seatBoxes, shade: () => 1, altShade: 0 }).seats);
    }

    /* stage deck with a gold LED edge, and the FOH riser */
    const stageMat = new THREE.MeshStandardMaterial({ color: 0x15161b, roughness: 0.6 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1a140a, emissive: 0xe6b450, emissiveIntensity: 0.7 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(stage.w, stage.top - 0.02, stage.d), stageMat);
    deck.position.set(stage.x, (stage.top - 0.02) / 2, stage.z);
    deck.userData.label = layout.id === 'end-stage' ? 'End Stage 舞台' : 'Centre Stage 中央舞台';
    scene.add(deck);
    {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(stage.w + 0.12, 0.06, stage.d + 0.12), trimMat);
      trim.position.set(stage.x, stage.top - 0.1, stage.z);
      scene.add(trim);
      const tex = canvasTexture(1024, 512, (x, w, h) => {
        x.fillStyle = '#1b1d23'; x.fillRect(0, 0, w, h);
        x.textAlign = 'center'; x.fillStyle = '#e6c27a'; x.font = '800 150px system-ui';
        x.fillText('STAGE', w / 2, h / 2 + 10);
        x.fillStyle = '#a0a6b4'; x.font = '600 80px system-ui, "PingFang HK", sans-serif';
        x.fillText('舞台', w / 2, h / 2 + 120);
      });
      const top = new THREE.Mesh(new THREE.PlaneGeometry(stage.w - 1, stage.d - 1), new THREE.MeshBasicMaterial({ map: tex }));
      top.rotation.x = -Math.PI / 2;
      top.position.set(stage.x, stage.top + 0.01, stage.z);
      scene.add(top);
      scene.add(createBoxInstances(galaxyArenaFohBoxes(layout.id), new THREE.MeshStandardMaterial({ color: 0x1c1d22, roughness: 0.8 })));
    }

    /* black roof deck over the square truss grid with rows of house lights,
       and the centre-hung video board; it fades as the camera rises */
    const roofGroup = new THREE.Group();
    {
      const { trussY, deckY, trussEvery } = hall;
      const x0 = -48, x1 = 48, z0 = hall.northWall, z1 = 55;
      const fadeMats = [];
      const fading = (material) => { material.transparent = true; fadeMats.push(material); return material; };
      const deckMat = fading(new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 1, side: THREE.DoubleSide }));
      const roofDeck = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), deckMat);
      roofDeck.rotation.x = Math.PI / 2;
      roofDeck.position.set(0, deckY, (z0 + z1) / 2);

      const chords = [], lamps = [];
      for (let x = -42; x <= 42; x += trussEvery) {
        chords.push({ x, y: trussY, z: (z0 + z1) / 2, w: 0.5, h: 0.5, d: z1 - z0 }, { x, y: deckY - 1, z: (z0 + z1) / 2, w: 0.4, h: 0.4, d: z1 - z0 });
      }
      for (let z = z0 + 6; z <= z1; z += trussEvery) {
        chords.push({ x: 0, y: trussY, z, w: x1 - x0, h: 0.5, d: 0.5 }, { x: 0, y: deckY - 1, z, w: x1 - x0, h: 0.4, d: 0.4 });
        for (let x = -36; x <= 36; x += trussEvery) lamps.push({ x, y: trussY - 0.2, z: z + trussEvery / 2, w: 0.7, h: 0.18, d: 0.7 });
      }
      const chordMat = fading(new THREE.MeshStandardMaterial({ color: 0x2c2f35, roughness: 0.6, metalness: 0.4 }));
      const chordMesh = createBoxInstances(chords, chordMat);
      const lampMat = fading(new THREE.MeshBasicMaterial({ color: 0xf5f1e6 }));
      const lampMesh = createBoxInstances(lamps, lampMat);
      const fadeObjects = [chordMesh, lampMesh];
      roofDeck.frustumCulled = false;
      roofDeck.onBeforeRender = (_renderer, _scene, camera) => {
        const k = ceilingFade(camera.position.y, trussY + 1, deckY + 7);
        for (const m of fadeMats) m.opacity = k;
        deckMat.depthWrite = k > 0.98;
        for (const o of fadeObjects) o.visible = k > 0.02;
      };
      roofGroup.add(roofDeck, chordMesh, lampMesh);

      const { x, y, z, w, d, h } = hall.board;
      const board = new THREE.Group();
      board.position.set(x, y, z);
      const faceTex = canvasTexture(1024, 512, (c, cw, ch) => {
        const grad = c.createLinearGradient(0, 0, cw, ch);
        grad.addColorStop(0, '#1a1208'); grad.addColorStop(1, '#3a2a12');
        c.fillStyle = grad; c.fillRect(0, 0, cw, ch);
        c.textAlign = 'center'; c.fillStyle = '#f3e3bd';
        c.font = '800 130px system-ui, "PingFang HK", "Noto Sans TC", sans-serif'; c.fillText('銀河綜藝館', cw / 2, 240);
        c.font = '700 64px system-ui'; c.fillStyle = '#e6c27a'; c.fillText('GALAXY ARENA', cw / 2, 350);
      });
      const faceMat = new THREE.MeshBasicMaterial({ map: faceTex });
      const backMat = new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.7 });
      for (const [fw, px, pz, rotY] of [[w, 0, d / 2, 0], [w, 0, -d / 2, Math.PI], [d, w / 2, 0, Math.PI / 2], [d, -w / 2, 0, -Math.PI / 2]]) {
        const screen = createScreen(fw, h, faceMat, backMat);
        screen.position.set(px, 0, pz); screen.rotation.y = rotY;
        board.add(screen);
      }
      const hoists = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([-1, 1].flatMap((sx) => [-1, 1].flatMap((sz) => [
        new THREE.Vector3(sx * w / 2, h / 2, sz * d / 2), new THREE.Vector3(sx * w / 2, trussY - y, sz * d / 2),
      ]))), new THREE.LineBasicMaterial({ color: 0x6b717b }));
      board.add(hoists);
      roofGroup.add(board);
    }
    scene.add(roofGroup);

    const houseLight = new THREE.HemisphereLight(0xf6efe4, 0x2a2220, 0.72);
    scene.add(houseLight);

    /* concert show: trusses with moving heads, LED screens, PA hangs,
       colour-chasing ribbon and light-sticks */
    const showGroup = new THREE.Group();
    const showTick = [];
    {
      const BEAM_COLORS = [0xffc247, 0xff3b6b, 0x38d9ff, 0xb46bff, 0xfff4e0];
      const rig = galaxyArenaShowRig(layout.id);
      showGroup.add(createTrusses(rig.trusses, hall.trussY));
      const heads = createMovingHeads(rig.fixtures, { colors: BEAM_COLORS, length: 26 });
      showGroup.add(heads.group);
      showTick.push(heads.tick);

      const liveTex = canvasTexture(1024, 576, (x, w, h) => {
        const grad = x.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#1a0f05'); grad.addColorStop(0.5, '#8a1630'); grad.addColorStop(1, '#e6b450');
        x.fillStyle = grad; x.fillRect(0, 0, w, h);
        x.textAlign = 'center'; x.fillStyle = '#ffffff';
        x.font = '900 120px system-ui, sans-serif'; x.fillText('LIVE', w / 2, 270);
        x.font = '800 54px system-ui, "PingFang HK", sans-serif'; x.fillText('銀河綜藝館演唱會 2026', w / 2, 360);
        x.font = '600 34px system-ui, sans-serif'; x.fillStyle = '#ffe9bf'; x.fillText('GALAXY ARENA · MACAU', w / 2, 420);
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
        chase.setHSL((t * 0.08) % 1, 0.85, 0.62);
        for (const mat of ribbonMats) mat.color.copy(chase);
      });

      const sticks = createLightsticks(placements, { fraction: 0.3, seed: 2023, colors: BEAM_COLORS.slice(0, 4), lift: 0.85, size: 0.2 });
      showGroup.add(sticks.points);
      showTick.push(sticks.tick);
    }
    scene.add(showGroup);
    driveShow(scene, showGroup, showTick, (on) => {
      houseLight.intensity = on ? 0.26 : 0.72;
      if (!on) for (const mat of ribbonMats) mat.color.setRGB(1, 1, 1);
    });

    const labelGroup = addLabels(scene, placements);

    const describe = (placement) => ({
      main: `${typeof placement.sec === 'number' ? 'Sec' : 'Block'} ${placement.sec} · Row ${placement.row} · Seat ${placement.seat}`,
      sub: placement.accessible || placement.restricted
        ? `${placement.zone} — ${placement.tier}, Galaxy Arena`
        : `${placement.tier} — Galaxy Arena`,
    });

    return {
      placements,
      seats,
      baseColors,
      seatIndex,
      wpMeshes: [],
      stage: deck,
      roofGroup,
      labelGroup,
      showGroup,
      describe,
      crowd: galaxyArenaCrowdPlan(layout.id),
    };
  },
};

