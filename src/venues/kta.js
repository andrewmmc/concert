// Kai Tak Arena (啟德體藝館) — end-stage concert plan from the two reference
// drawings in misc/kta. Seat ranges follow the official concert plan
// (kta2.jpg): every seat cell was sampled row by row, which keeps the stepped
// 106/107/108/109 corners, the vomitory notches in rows L-Q beside each
// central aisle and the row-R wheelchair bays. The bowl uses one seat-number
// line per stand, so placements come straight from that plan's seat grid.
// The Grand Hall interior follows photos of the venue: emerald / charcoal /
// silver seat mosaic, red LED ribbon boards, a glazed suite band, a black
// long-span truss roof with a centre-hung LED cube, a maple floor and the
// triangulated timber feature wall at the stage end.
import * as THREE from 'three';
import {
  addGround, addOutline, canvasTexture, ceilingFade, createBoxInstances, createLightsticks, createMovingHeads,
  createScreen, createSeatInstances, createTrusses, driveShow, hangTruss, hashUnit, labelTexture, mosaicColor,
} from '../scene.js';
import { rigBoxes } from '../lib/sightlines.js';

export const KTA_OMITTED_ROWS = ['I', 'O', 'U', 'W'];

const SINGLE_ROWS = Array.from({ length: 24 }, (_, i) => String.fromCharCode(65 + i))
  .filter((row) => !KTA_OMITTED_ROWS.includes(row));
export const KTA_BOWL_ROWS = SINGLE_ROWS;
export const KTA_UPPER_ROWS = ['AA', 'BB', 'CC', 'DD', 'EE', 'FF', 'GG', 'HH'];
const VOMITORY_ROWS = ['L', 'M', 'N', 'P', 'Q'];

function rowsBetween(first, last, rows = SINGLE_ROWS) {
  return rows.slice(rows.indexOf(first), rows.indexOf(last) + 1);
}

// The Grand Hall's tip-up seats are a random mosaic of emerald, charcoal and
// silver; concert floor chairs are black folding chairs.
export const KTA_SEAT_MOSAIC = [
  { color: '#2e8b73', weight: 0.42 },
  { color: '#2b3236', weight: 0.36 },
  { color: '#a3a8a8', weight: 0.22 },
];
const COLORS = {
  floor: '#34373d',
  accessible: '#3d7be0',
  label: '#46d6ae',
};

// Straight blocks: two bands either side of a two-seat aisle. Rows L-Q lose
// the three seats beside the aisle to the vomitory; row R has four wheelchair
// places on each side of it.
function straightBlock(id, stand, [a0, a1], [b0, b1], restricted = null) {
  const rows = {};
  for (const row of SINGLE_ROWS) {
    rows[row] = VOMITORY_ROWS.includes(row) ? [[a0, a1 - 3], [b0 + 3, b1]] : [[a0, a1], [b0, b1]];
  }
  return { id, stand, rows, accessible: { R: [[a1 - 3, a1], [b0, b0 + 3]] }, restricted };
}

function rowTable(entries) {
  const rows = {};
  for (const [rowList, ranges] of entries) {
    for (const row of rowList) rows[row] = [...(rows[row] || []), ...ranges];
  }
  return rows;
}

export const KTA_BOWL_SECTIONS = [
  straightBlock(102, 'north', [31, 44], [47, 60], [31, 44]),
  straightBlock(103, 'north', [61, 74], [77, 90]),
  straightBlock(104, 'north', [91, 104], [107, 120]),
  straightBlock(105, 'north', [121, 134], [137, 150]),
  {
    id: 106,
    stand: 'north',
    rows: rowTable([
      [['B'], [[151, 152]]], [['C'], [[151, 154]]], [['D'], [[151, 155]]],
      [['E'], [[151, 157]]], [['F'], [[151, 159]]], [['G'], [[151, 160]]],
      [['H'], [[151, 162]]], [['J', 'K'], [[151, 164]]],
      [VOMITORY_ROWS, [[151, 161], [170, 179]]],
      [rowsBetween('R', 'X'), [[151, 164], [167, 179]]],
    ]),
    accessible: { R: [[162, 164]], S: [[163, 164]] },
    outer: [167, 179],
  },
  {
    id: 107,
    stand: 'west',
    rows: rowTable([
      [['A'], [[203, 221]]], [['B'], [[201, 221]]], [['C'], [[199, 221]]],
      [['D'], [[198, 221]]], [['E'], [[196, 221]]], [rowsBetween('F', 'M'), [[195, 221]]],
    ]),
  },
  {
    id: 108,
    stand: 'west',
    rows: rowTable([
      [rowsBetween('A', 'M'), [[224, 250]]],
      [['A'], [[253, 271]]], [['B'], [[253, 273]]], [['C'], [[253, 275]]],
      [['D'], [[253, 276]]], [['E'], [[253, 278]]], [rowsBetween('F', 'M'), [[253, 279]]],
    ]),
  },
  {
    id: 109,
    stand: 'south',
    rows: rowTable([
      [['B'], [[323, 324]]], [['C'], [[321, 324]]], [['D'], [[320, 324]]],
      [['E'], [[318, 324]]], [['F'], [[316, 324]]], [['G'], [[315, 324]]],
      [['H'], [[313, 324]]], [['J', 'K'], [[311, 324]]],
      [VOMITORY_ROWS, [[296, 305], [314, 324]]],
      [rowsBetween('R', 'X'), [[296, 308], [311, 324]]],
    ]),
    accessible: { R: [[311, 312]] },
    outer: [296, 308],
  },
  straightBlock(110, 'south', [325, 338], [341, 354]),
  straightBlock(111, 'south', [355, 368], [371, 384]),
  straightBlock(112, 'south', [385, 398], [401, 414]),
  straightBlock(113, 'south', [415, 428], [431, 444], [431, 444]),
  {
    id: 207,
    stand: 'west-upper',
    rows: rowTable([
      [rowsBetween('BB', 'HH', KTA_UPPER_ROWS), [[180, 192]]],
      [['AA'], [[196, 220]]],
      [rowsBetween('BB', 'HH', KTA_UPPER_ROWS), [[195, 221]]],
    ]),
  },
  {
    id: 208,
    stand: 'west-upper',
    rows: rowTable([
      [['FF', 'GG', 'HH'], [[224, 249]]],
      [['AA'], [[253, 277]]],
      [rowsBetween('BB', 'GG', KTA_UPPER_ROWS), [[252, 278]]],
      [['HH'], [[252, 273]]],
      [['BB', 'CC', 'DD'], [[281, 293]]], [['EE'], [[281, 291]]],
      [['FF'], [[281, 289]]], [['GG'], [[281, 284]]],
    ]),
  },
].map((section) => ({
  ...section,
  rows: Object.fromEntries(Object.entries(section.rows)
    .sort(([a], [b]) => rowOrder(a) - rowOrder(b))
    .map(([row, ranges]) => [row, ranges.sort((x, y) => x[0] - y[0])])),
}));

function rowOrder(row) {
  const upper = KTA_UPPER_ROWS.indexOf(row);
  return upper >= 0 ? upper : SINGLE_ROWS.indexOf(row);
}

// Floor blocks with their seat rectangles on the concert plan (image pixels).
// `seatAxis` is the plan axis that seat numbers run along; seat 1 sits at the
// `seatOneAt` end and row A at the `rowAAt` end.
export const KTA_FLOOR_BLOCKS = [
  { id: 'A', rows: rowsBetween('A', 'J'), halves: [[1046, 1129], [1144, 1227]], span: [1133, 1185], seatAxis: 'x', seatOneAt: 'max', rowAAt: 'min', yaw: Math.PI },
  { id: 'B', rows: rowsBetween('A', 'J'), halves: [[829, 912], [927, 1010]], span: [1133, 1185], seatAxis: 'x', seatOneAt: 'max', rowAAt: 'min', yaw: Math.PI },
  { id: 'C', rows: rowsBetween('A', 'J'), halves: [[710, 793]], span: [1133, 1185], seatAxis: 'x', seatOneAt: 'max', rowAAt: 'min', yaw: Math.PI },
  { id: 'D', rows: rowsBetween('A', 'K'), halves: [[1064, 1132], [1145, 1214]], span: [436, 505], seatAxis: 'y', seatOneAt: 'max', rowAAt: 'max', yaw: Math.PI / 2 },
  { id: 'E', rows: rowsBetween('A', 'K'), halves: [[976, 1045]], span: [436, 505], seatAxis: 'y', seatOneAt: 'max', rowAAt: 'max', yaw: Math.PI / 2 },
  { id: 'F', rows: rowsBetween('A', 'K'), halves: [[807, 875], [894, 963]], span: [436, 505], seatAxis: 'y', seatOneAt: 'max', rowAAt: 'max', yaw: Math.PI / 2 },
  { id: 'G', rows: rowsBetween('A', 'J'), halves: [[710, 793]], span: [842, 899], seatAxis: 'x', seatOneAt: 'max', rowAAt: 'max', yaw: 0 },
  { id: 'H', rows: rowsBetween('A', 'J'), halves: [[829, 912], [927, 1010]], span: [842, 899], seatAxis: 'x', seatOneAt: 'max', rowAAt: 'max', yaw: 0 },
  { id: 'J', rows: rowsBetween('A', 'J'), halves: [[1046, 1129], [1144, 1227]], span: [842, 899], seatAxis: 'x', seatOneAt: 'max', rowAAt: 'max', yaw: 0 },
].map((block) => ({ ...block, seats: block.halves.length === 2 ? [1, 12, 15, 26] : [1, 12] }));

const BOWL_BY_ID = new Map(KTA_BOWL_SECTIONS.map((section) => [section.id, section]));
const FLOOR_BY_ID = new Map(KTA_FLOOR_BLOCKS.map((block) => [block.id, block]));

function range(first, last) {
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

function floorSeatNumbers(block) {
  return block.halves.length === 2 ? [...range(1, 12), ...range(15, 26)] : range(1, 12);
}

export function ktaRowLabels(sectionId) {
  const key = String(sectionId).toUpperCase();
  const section = BOWL_BY_ID.get(Number(key));
  if (section) return Object.keys(section.rows);
  return FLOOR_BY_ID.get(key)?.rows.slice() || [];
}

export function ktaSeatNumbers(sectionId, row) {
  const key = String(sectionId).toUpperCase();
  const normalizedRow = String(row).toUpperCase();
  const section = BOWL_BY_ID.get(Number(key));
  if (section) return (section.rows[normalizedRow] || []).flatMap(([first, last]) => range(first, last));
  const block = FLOOR_BY_ID.get(key);
  return block?.rows.includes(normalizedRow) ? floorSeatNumbers(block) : [];
}

export function ktaSeatExists(sectionId, row, seat) {
  return ktaSeatNumbers(sectionId, row).includes(Number(seat));
}

export function ktaIsWheelchairSeat(sectionId, row, seat) {
  const ranges = BOWL_BY_ID.get(Number(sectionId))?.accessible?.[String(row).toUpperCase()] || [];
  return ranges.some(([first, last]) => seat >= first && seat <= last);
}

export function ktaSeatTotal() {
  return [...KTA_BOWL_SECTIONS, ...KTA_FLOOR_BLOCKS].reduce((total, section) =>
    total + ktaRowLabels(section.id).reduce((sum, row) => sum + ktaSeatNumbers(section.id, row).length, 0), 0);
}

// The concert plan draws one seat cell as ~7.0 px across and ~5.84 px down;
// scene coordinates keep that grid at half a unit per cell.
const PLAN = { cx: 825, cy: 1016.5, cellX: 7.0, cellY: 5.84, unit: 0.5 };

export function ktaPlanPoint(x, y) {
  return {
    x: ((x - PLAN.cx) / PLAN.cellX) * PLAN.unit,
    z: ((y - PLAN.cy) / PLAN.cellY) * PLAN.unit,
  };
}

// Plan position of a bowl seat: each stand is a single numbered line.
export function ktaBowlPlanPoint(section, row, seat) {
  const rowIndex = rowOrder(row);
  if (section.stand === 'north') {
    return { x: 1342.5 - (seat - 31) * 6.993, y: 1250 + 5.85 * (rowIndex + 0.5) };
  }
  if (section.stand === 'south') {
    return { x: 307.5 + (seat - 296) * 6.993, y: 783 - 5.85 * (rowIndex + 0.5) };
  }
  const y = 1345.1 - (seat - 180) * 5.83;
  if (section.stand === 'west') return { x: 310 - 7.0 * (rowIndex + 0.5), y };
  return { x: 168 - 6.9 * (rowIndex + 0.5), y };
}

const STAND_YAW = { north: Math.PI, south: 0, west: Math.PI / 2, 'west-upper': Math.PI / 2 };

export function ktaBowlPlacement(section, row, seat) {
  const rowIndex = rowOrder(row);
  const upper = section.stand === 'west-upper';
  const plan = ktaBowlPlanPoint(section, row, seat);
  return {
    ...ktaPlanPoint(plan.x, plan.y),
    y: upper ? 5.4 + rowIndex * 0.42 : 0.55 + rowIndex * 0.32,
    yaw: STAND_YAW[section.stand],
  };
}

export function ktaIsRestrictedView(sectionId, seat) {
  const restricted = BOWL_BY_ID.get(Number(sectionId))?.restricted;
  return !!restricted && seat >= restricted[0] && seat <= restricted[1];
}

function addBowlPlacements(placements) {
  for (const section of KTA_BOWL_SECTIONS) {
    const tier = section.stand === 'west-upper' ? 'Upper West Stand' : 'Lower Bowl';
    for (const row of Object.keys(section.rows)) {
      for (const seat of ktaSeatNumbers(section.id, row)) {
        const accessible = ktaIsWheelchairSeat(section.id, row, seat);
        const restricted = ktaIsRestrictedView(section.id, seat);
        placements.push({
          ...ktaBowlPlacement(section, row, seat),
          sec: section.id,
          row,
          seat,
          tier,
          stand: section.stand,
          zone: accessible ? 'Wheelchair position' : restricted ? 'Restricted view' : tier,
          accessible,
          restricted,
          color: accessible ? COLORS.accessible : mosaicColor(KTA_SEAT_MOSAIC, `${section.id}-${row}-${seat}`),
          alt: rowOrder(row) % 2,
          widthScale: 0.84,
        });
      }
    }
  }
}

// Seat cells inside a floor block half, in plan pixels.
export function ktaFloorPlanPoint(block, row, seat) {
  const rowIndex = block.rows.indexOf(row);
  const halfIndex = block.halves.length === 2 && seat >= 15 ? 0 : block.halves.length - 1;
  const [h0, h1] = block.halves[halfIndex];
  const local = halfIndex === block.halves.length - 1 ? seat - 1 : seat - 15;
  const seatPitch = (h1 - h0 + 1) / 12;
  const along = block.seatOneAt === 'max' ? h1 + 1 - (local + 0.5) * seatPitch : h0 + (local + 0.5) * seatPitch;
  const [s0, s1] = block.span;
  const rowPitch = (s1 - s0 + 1) / block.rows.length;
  const across = block.rowAAt === 'min' ? s0 + (rowIndex + 0.5) * rowPitch : s1 + 1 - (rowIndex + 0.5) * rowPitch;
  return block.seatAxis === 'x' ? { x: along, y: across } : { x: across, y: along };
}

function addFloorPlacements(placements) {
  for (const block of KTA_FLOOR_BLOCKS) {
    block.rows.forEach((row, rowIndex) => {
      for (const seat of floorSeatNumbers(block)) {
        const plan = ktaFloorPlanPoint(block, row, seat);
        placements.push({
          ...ktaPlanPoint(plan.x, plan.y),
          y: 0.05,
          yaw: block.yaw,
          sec: block.id,
          row,
          seat,
          tier: 'Arena Floor',
          color: COLORS.floor,
          alt: rowIndex % 2,
          widthScale: 0.78,
        });
      }
    });
  }
}

export function ktaPlacements() {
  const placements = [];
  addBowlPlacements(placements);
  addFloorPlacements(placements);
  return placements;
}

function planRect(x0, y0, x1, y1) {
  const a = ktaPlanPoint(x0, y0);
  const b = ktaPlanPoint(x1, y1);
  return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, w: b.x - a.x, d: b.z - a.z };
}

export const KTA_STAGE = planRect(1269, 831, 1409, 1206);
export const KTA_RUNWAY = planRect(712, 966, 1269, 1067);
const STAGE_TOP = 0.92;

// Grand Hall shell (scene units ≈ metres): the walls behind the north, south
// and west stands and the feature wall behind the stage, the long-span steel
// roof trusses and the centre-hung LED cube.
export const KTA_HALL = {
  west: -52,
  east: 44.5,
  north: 31.2,
  south: -31.2,
  westConcourseY: 4.6,
  trussY: 20,
  deckY: 24,
  trussEvery: 8,
  scoreboard: { x: -4, y: 16.5, w: 12, d: 7, h: 3.6 },
};

// Concert crowd data (scene units ≈ metres): seated figures on the bowl and
// arena-floor chairs, none on the row R / S wheelchair positions, and the
// singer at the head of the runway on the stage front, facing west.
export function ktaCrowdPlan() {
  return {
    scale: 1, seatY: 0.26, seed: 2025,
    performer: { x: KTA_STAGE.x - KTA_STAGE.w / 2 + 1.6, y: STAGE_TOP + 0.01, z: KTA_STAGE.z, yaw: -Math.PI / 2 },
  };
}

// Concert rig: three trusses across the stage aimed back over the floor and
// two along the runway aimed at the side stands, the LED backdrop and side
// screens facing the floor, and a PA hang off each front corner of the stage.
export function ktaShowRig() {
  const rig = { trusses: [], fixtures: [], screens: [], speakers: [] };
  const z0 = KTA_STAGE.z - KTA_STAGE.d / 2 + 1, z1 = KTA_STAGE.z + KTA_STAGE.d / 2 - 1;
  const half = (z1 - z0) / 2;
  for (const x of [KTA_STAGE.x - KTA_STAGE.w / 2 + 1, KTA_STAGE.x, KTA_STAGE.x + KTA_STAGE.w / 2 - 1]) {
    hangTruss(rig, x, z0, x, z1, 13, 2.6, (_x, z) => [-1, (z - KTA_STAGE.z) / half * 0.6]);
  }
  const runwayStart = KTA_RUNWAY.x - KTA_RUNWAY.w / 2 + 2, runwayEnd = KTA_RUNWAY.x + KTA_RUNWAY.w / 2;
  for (const side of [-1, 1]) {
    hangTruss(rig, runwayStart, KTA_RUNWAY.z + side * 5, runwayEnd, KTA_RUNWAY.z + side * 5, 11, 4, () => [0, side]);
  }
  const yaw = -Math.PI / 2;
  rig.screens.push({ x: KTA_STAGE.x + KTA_STAGE.w / 2 - 0.4, y: STAGE_TOP + 4.4, z: KTA_STAGE.z, w: KTA_STAGE.d - 6, h: 8.5, yaw });
  for (const side of [-1, 1]) {
    rig.screens.push({ x: KTA_STAGE.x + 1.5, y: 7, z: KTA_STAGE.z + side * (KTA_STAGE.d / 2 + 2.2), w: 5.5, h: 8, yaw });
    rig.speakers.push({ x: KTA_STAGE.x - KTA_STAGE.w / 2 + 0.6, y: 9, z: KTA_STAGE.z + side * (KTA_STAGE.d / 2 + 1.2), w: 1, h: 5.2, d: 1 });
  }
  return rig;
}

// Sight-line model of the show set-up (see src/lib/sightlines.js).
export function ktaSightlines() {
  const rig = ktaShowRig();
  return {
    stage: { x: KTA_STAGE.x, z: KTA_STAGE.z, w: KTA_STAGE.w, d: KTA_STAGE.d, top: STAGE_TOP },
    screens: rig.screens,
    obstructions: [...rigBoxes(rig), ...rig.speakers.map((box) => ({ kind: 'speaker', ...box }))],
  };
}

// One concrete tread per stand row under its seats (stepped corners included),
// with black stair treads across the aisle gaps between seats.
export function ktaStandRows(placements) {
  const rows = new Map();
  for (const p of placements) {
    if (!p.stand) continue;
    const key = `${p.stand}|${p.row}`;
    if (!rows.has(key)) rows.set(key, { stand: p.stand, row: p.row, y: p.y, seats: [] });
    rows.get(key).seats.push(p);
  }
  return [...rows.values()].map((row) => {
    const alongX = row.stand === 'north' || row.stand === 'south';
    const along = row.seats.map((p) => (alongX ? p.x : p.z)).sort((a, b) => a - b);
    const across = row.seats.reduce((sum, p) => sum + (alongX ? p.z : p.x), 0) / row.seats.length;
    const aisles = [];
    for (let i = 1; i < along.length; i++) {
      if (along[i] - along[i - 1] > 0.9) aisles.push([along[i - 1] + 0.3, along[i] - 0.3]);
    }
    return {
      stand: row.stand, row: row.row, y: row.y, alongX, across,
      from: along[0] - 0.3, to: along.at(-1) + 0.3, aisles,
      base: row.stand === 'west-upper' ? KTA_HALL.westConcourseY : 0,
    };
  });
}

function stripeTexture(panels, { width = 512, height = 64, background, text = '#ffffff' }) {
  return canvasTexture(width * panels.length, height, (x) => {
    x.textAlign = 'center'; x.textBaseline = 'middle';
    panels.forEach((label, i) => {
      x.fillStyle = background; x.fillRect(i * width, 0, width, height);
      x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(i * width, 0, 4, height);
      x.fillStyle = text; x.font = `800 ${Math.round(height * 0.5)}px system-ui, "PingFang HK", "Noto Sans TC", sans-serif`;
      x.fillText(label, i * width + width / 2, height / 2 + 2);
    });
  });
}

function woodTexture() {
  const tex = canvasTexture(1024, 512, (x, w, h) => {
    const plank = 16;
    for (let y = 0; y < h; y += plank) {
      for (let start = -((y / plank) % 4) * 64; start < w; start += 256) {
        const tone = hashUnit(`${y}:${start}`);
        x.fillStyle = `hsl(${31 + tone * 4}, ${42 + tone * 10}%, ${58 + tone * 8}%)`;
        x.fillRect(start, y, 256, plank);
        x.fillStyle = 'rgba(70,40,10,0.18)'; x.fillRect(start, y, 2, plank);
      }
      x.fillStyle = 'rgba(70,40,10,0.22)'; x.fillRect(0, y, w, 1);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// The beige-and-grey triangulated timber panels on the wall behind the stage.
function featureWallTexture() {
  const tex = canvasTexture(1024, 512, (x, w, h) => {
    x.fillStyle = '#1d1e21'; x.fillRect(0, 0, w, h);
    const tones = ['#b89c78', '#a88d6b', '#8f8d88', '#7d7b75', '#c4ab88', '#9a9892'];
    const cell = 128;
    for (let i = -1; i <= w / cell; i++) {
      for (let j = 0; j < 2; j++) {
        const x0 = i * cell, y0 = j * 256;
        const tri = (pts, tone) => {
          x.fillStyle = tone; x.beginPath(); x.moveTo(...pts[0]); x.lineTo(...pts[1]); x.lineTo(...pts[2]); x.closePath(); x.fill();
          x.strokeStyle = 'rgba(30,28,24,0.45)'; x.lineWidth = 2; x.stroke();
        };
        const pick = (k) => tones[Math.floor(hashUnit(`${i}:${j}:${k}`) * tones.length)];
        tri([[x0, y0], [x0 + cell, y0], [x0 + cell / 2, y0 + 256]], pick(0));
        tri([[x0 + cell, y0], [x0 + cell * 1.5, y0 + 256], [x0 + cell / 2, y0 + 256]], pick(1));
      }
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

// Glazed hospitality boxes along the top of the stands, lit from inside.
function suitesTexture() {
  const tex = canvasTexture(1024, 128, (x, w, h) => {
    x.fillStyle = '#111316'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < w / 64; i++) {
      const lit = hashUnit(`suite${i}`);
      const grad = x.createLinearGradient(0, 18, 0, h - 14);
      grad.addColorStop(0, lit > 0.25 ? '#f6d9a6' : '#4a4e55');
      grad.addColorStop(1, lit > 0.25 ? '#b88a52' : '#26292e');
      x.fillStyle = grad; x.fillRect(i * 64 + 6, 18, 52, h - 32);
    }
    x.fillStyle = '#c9ccd0'; x.fillRect(0, h - 8, w, 8);
  });
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function addLabels(scene, placements) {
  const group = new THREE.Group();
  const centres = new Map();
  for (const p of placements) {
    const entry = centres.get(p.sec) || { x: 0, z: 0, y: 0, count: 0 };
    entry.x += p.x;
    entry.z += p.z;
    entry.y = Math.max(entry.y, p.y);
    entry.count++;
    centres.set(p.sec, entry);
  }
  for (const [id, entry] of centres) {
    const bowl = typeof id === 'number';
    const text = bowl ? String(id) : `BLOCK ${id}`;
    const sub = bowl ? (id >= 200 ? 'UPPER' : 'BOWL') : 'FLOOR';
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: labelTexture(text, sub, bowl ? COLORS.label : '#f2f4f7'),
      transparent: true,
      depthTest: false,
    }));
    sprite.position.set(entry.x / entry.count, bowl ? entry.y + 2.2 : 3.2, entry.z / entry.count);
    sprite.scale.set(5.8, 2.9, 1);
    group.add(sprite);
  }
  scene.add(group);
  return group;
}

export const kta = {
  id: 'kta',
  name: 'Kai Tak Arena',
  zh: '啟德體藝館',
  subtitle: 'End-stage concert seating plan',
  seatPlan: {
    status: 'verified',
    note: 'Blocks, rows and seat ranges follow a promoter’s end-stage ticketing map. Arena-floor Blocks A-J can differ between shows.',
    noteZh: '區域、行及座位範圍依照主辦單位的正面舞台售票座位圖。場地 A 至 J 區或因演出而異。',
  },
  dims: `Blocks 102-113, 207-208 and arena-floor Blocks A-J · ${ktaSeatTotal().toLocaleString()} modelled seats`,
  roofLabel: 'Arena roof structure',
  showEffects: true,
  sightlines: ktaSightlines,
  defaultCamera: { position: [26, 64, 80], target: [-2, 3, 0] },
  defaultLayout: 'end-stage',
  layouts: [{ id: 'end-stage', label: 'End Stage', zh: '正面舞台' }],
  sides: [
    { color: KTA_SEAT_MOSAIC[0].color, name: 'Emerald seats' },
    { color: KTA_SEAT_MOSAIC[1].color, name: 'Charcoal seats' },
    { color: KTA_SEAT_MOSAIC[2].color, name: 'Silver seats' },
    { color: COLORS.floor, name: 'Arena floor chairs' },
    { color: COLORS.accessible, name: 'Wheelchair position' },
  ],

  build({ scene }) {
    const hall = KTA_HALL;
    addGround(scene, 150, 0x070b11, -0.04);

    /* maple sports floor, running under the stage to the feature wall */
    {
      const court = planRect(310, 783, 1409, 1250);
      const x0 = court.x - court.w / 2, x1 = hall.east;
      const tex = woodTexture();
      tex.repeat.set((x1 - x0) / 16, court.d / 8);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, court.d),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.05 }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.set((x0 + x1) / 2, 0, court.z);
      scene.add(floor);
    }
    for (const block of KTA_FLOOR_BLOCKS) {
      const [a0, a1] = [block.halves[0][0], block.halves.at(-1)[1]];
      const rect = block.seatAxis === 'x'
        ? planRect(a0, block.span[0], a1, block.span[1])
        : planRect(block.span[0], a0, block.span[1], a1);
      addOutline(scene, rect.x, rect.z, rect.w + 0.4, rect.d + 0.4, 0x6b4f33, 0.01);
    }

    const placements = ktaPlacements();

    /* stepped concrete stands with black aisle stairs */
    {
      const treads = [], stairs = [];
      for (const r of ktaStandRows(placements)) {
        const h = r.y - r.base;
        const mid = (r.from + r.to) / 2, len = r.to - r.from;
        const box = (centre, length, height, y) => (r.alongX
          ? { x: centre, y, z: r.across, w: length, h: height, d: 0.5 }
          : { x: r.across, y, z: centre, w: 0.5, h: height, d: length });
        treads.push(box(mid, len, h, r.base + h / 2));
        for (const [a, b] of r.aisles) stairs.push(box((a + b) / 2, b - a, 0.02, r.y + 0.01));
      }
      scene.add(createBoxInstances(treads, new THREE.MeshStandardMaterial({ color: 0x3b3f45, roughness: 0.95 })));
      scene.add(createBoxInstances(stairs, new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.8 })));
    }

    /* concourse slabs: the west walkway between the lower and upper west
       stands, the corners beside it, behind the top rows and the dark
       back-of-house block beside the stage */
    const slabMat = new THREE.MeshStandardMaterial({ color: 0x2c2f34, roughness: 0.95 });
    const slab = (x0, x1, z0, z1, top) => ({ x: (x0 + x1) / 2, y: top / 2, z: (z0 + z1) / 2, w: x1 - x0, h: top, d: z1 - z0 });
    const northTop = Math.max(...placements.filter((p) => p.stand === 'north').map((p) => p.y));
    const northBack = Math.max(...placements.filter((p) => p.stand === 'north').map((p) => p.z)) + 0.25;
    const westBack = Math.min(...placements.filter((p) => p.stand === 'west').map((p) => p.x)) - 0.25;
    const upperFront = Math.max(...placements.filter((p) => p.stand === 'west-upper').map((p) => p.x)) + 0.25;
    const upperBack = Math.min(...placements.filter((p) => p.stand === 'west-upper').map((p) => p.x)) - 0.25;
    const upperTop = Math.max(...placements.filter((p) => p.stand === 'west-upper').map((p) => p.y));
    const standEast = Math.max(...placements.filter((p) => p.stand === 'north').map((p) => p.x)) + 0.3;
    const standWest = -36.9;
    scene.add(createBoxInstances([
      slab(upperFront, westBack, hall.south, hall.north, hall.westConcourseY),
      slab(hall.west, upperFront, hall.south, hall.north, hall.westConcourseY),
      slab(westBack, standWest, 20.8, hall.north, hall.westConcourseY),
      slab(westBack, standWest, hall.south, -21.4, hall.westConcourseY),
      slab(hall.west, hall.east, northBack, hall.north, northTop),
      slab(hall.west, hall.east, hall.south, -northBack, northTop),
      slab(hall.west, upperBack, hall.south, hall.north, upperTop),
      slab(standEast, hall.east, 20, northBack, northTop),
      slab(standEast, hall.east, -northBack, -20, northTop),
    ], slabMat));
    {
      // Light grey fascia with a glass balustrade along the upper west front.
      const fascia = new THREE.Mesh(new THREE.PlaneGeometry(hall.north - hall.south, 1),
        new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.7 }));
      fascia.rotation.y = Math.PI / 2;
      fascia.position.set(upperFront + 0.02, hall.westConcourseY + 0.5, 0);
      scene.add(fascia);
    }

    /* red LED ribbon boards along the front of the three stands */
    const ribbonTex = stripeTexture(['啟德體藝館 KAI TAK ARENA', '啟德體育園 KAI TAK SPORTS PARK'], { background: '#d4193b' });
    ribbonTex.wrapS = THREE.RepeatWrapping;
    const ribbonMat = new THREE.MeshBasicMaterial({ map: ribbonTex });
    const addRibbon = (length, x, z, rotY) => {
      const tex = ribbonTex.clone();
      tex.repeat.set(length / 9, 1); tex.needsUpdate = true;
      const mat = ribbonMat.clone(); mat.map = tex;
      const board = new THREE.Mesh(new THREE.PlaneGeometry(length, 0.85), mat);
      board.position.set(x, 0.48, z); board.rotation.y = rotY;
      scene.add(board);
      return mat;
    };
    const frontZ = Math.min(...placements.filter((p) => p.stand === 'north').map((p) => p.z)) - 0.7;
    const frontX = Math.max(...placements.filter((p) => p.stand === 'west').map((p) => p.x)) + 0.7;
    const ribbonMats = [
      addRibbon(standEast - standWest, (standEast + standWest) / 2, frontZ, Math.PI),
      addRibbon(standEast - standWest, (standEast + standWest) / 2, -frontZ, 0),
      addRibbon(2 * frontZ, frontX, 0, Math.PI / 2),
    ];

    /* hall walls: seen only from inside, with the concourse fascia band and
       the lit hospitality boxes under the roof */
    {
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 1 });
      const fasciaMat = new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.7 });
      const suites = suitesTexture();
      const walls = [
        { length: hall.east - hall.west, x: (hall.west + hall.east) / 2, z: hall.north, rotY: Math.PI },
        { length: hall.east - hall.west, x: (hall.west + hall.east) / 2, z: hall.south, rotY: 0 },
        { length: hall.north - hall.south, x: hall.west, z: 0, rotY: Math.PI / 2 },
      ];
      for (const wall of walls) {
        const add = (h, y, material, inset) => {
          const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wall.length, h), material);
          mesh.rotation.y = wall.rotY;
          mesh.position.set(wall.x + Math.sin(wall.rotY) * inset, y, wall.z + Math.cos(wall.rotY) * inset);
          scene.add(mesh);
        };
        add(hall.deckY, hall.deckY / 2, wallMat, 0);
        add(1, 7.9, fasciaMat, 0.02);
        const tex = suites.clone(); tex.repeat.set(wall.length / 16, 1); tex.needsUpdate = true;
        add(2.4, 10.4, new THREE.MeshBasicMaterial({ map: tex }), 0.02);
      }

      const feature = featureWallTexture();
      feature.repeat.set((hall.north - hall.south) / 12, 1);
      const east = (h, y, material, inset) => {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(hall.north - hall.south, h), material);
        mesh.rotation.y = -Math.PI / 2;
        mesh.position.set(hall.east - inset, y, 0);
        scene.add(mesh);
      };
      east(hall.deckY, hall.deckY / 2, wallMat, 0);
      east(9.6, 2.4 + 4.8, new THREE.MeshStandardMaterial({ map: feature, roughness: 0.8 }), 0.02);
    }

    /* seats: the emerald / charcoal / silver mosaic and black floor chairs */
    const { seats, baseColors, seatIndex } = createSeatInstances(placements, {
      boxes: [
        { size: [0.45, 0.10, 0.32], pos: [0, 0.21, 0.03] },
        { size: [0.45, 0.37, 0.08], pos: [0, 0.39, -0.14] },
      ],
      shade: () => 1,
      altShade: 0.02,
      roughness: 0.6,
    });
    scene.add(seats);

    /* stage and runway: black decks edged with magenta LED */
    const stageMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.6 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1a0d16, emissive: 0xff2d8a, emissiveIntensity: 0.8 });
    const deck = (rect) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(rect.w, STAGE_TOP - 0.02, rect.d), stageMat);
      mesh.position.set(rect.x, (STAGE_TOP - 0.02) / 2, rect.z);
      scene.add(mesh);
      // Sits just below the deck surface so only its edge lip shows.
      const trim = new THREE.Mesh(new THREE.BoxGeometry(rect.w + 0.12, 0.06, rect.d + 0.12), trimMat);
      trim.position.set(rect.x, STAGE_TOP - 0.1, rect.z);
      scene.add(trim);
      return mesh;
    };
    const stage = deck(KTA_STAGE);
    stage.userData.label = 'End Stage 舞台';
    deck(KTA_RUNWAY);
    {
      const tex = canvasTexture(512, 1024, (x, w, h) => {
        x.fillStyle = '#1c1f26'; x.fillRect(0, 0, w, h);
        x.save(); x.translate(w / 2, h / 2); x.rotate(Math.PI / 2);
        x.textAlign = 'center'; x.fillStyle = '#ff5fa8'; x.font = '800 120px system-ui';
        x.fillText('STAGE', 0, 10);
        x.fillStyle = '#9aa3b5'; x.font = '600 64px system-ui, "PingFang HK", sans-serif'; x.fillText('舞台', 0, 100);
        x.restore();
      });
      const top = new THREE.Mesh(new THREE.PlaneGeometry(KTA_STAGE.w - 1.2, KTA_STAGE.d - 1.2), new THREE.MeshBasicMaterial({ map: tex }));
      top.rotation.x = -Math.PI / 2;
      top.position.set(KTA_STAGE.x, STAGE_TOP + 0.01, KTA_STAGE.z);
      scene.add(top);
    }

    /* long-span steel truss roof over the black deck, with rows of sports
       lights, and the centre-hung LED cube; it fades out as the camera
       rises so overhead views see into the hall */
    const roofGroup = new THREE.Group();
    {
      const { trussY, deckY, trussEvery } = hall;
      const topY = deckY - 0.4;
      const span = hall.north - hall.south;
      const fadeMats = [];
      const fading = (material) => { material.transparent = true; fadeMats.push(material); return material; };

      const deckMat = fading(new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 1, side: THREE.DoubleSide }));
      const roofDeck = new THREE.Mesh(new THREE.PlaneGeometry(hall.east - hall.west, span), deckMat);
      roofDeck.rotation.x = Math.PI / 2;
      roofDeck.position.set((hall.west + hall.east) / 2, deckY, 0);

      const chords = [], web = [];
      const trussXs = [];
      for (let x = hall.west + 4; x < hall.east; x += trussEvery) trussXs.push(x);
      for (const x of trussXs) {
        chords.push({ x, y: trussY, z: 0, w: 0.4, h: 0.4, d: span }, { x, y: topY, z: 0, w: 0.4, h: 0.4, d: span });
        for (let z = hall.south, k = 0; z < hall.north - 0.1; z += 3, k++) {
          const z1 = Math.min(hall.north, z + 3);
          web.push(new THREE.Vector3(x, trussY, z), new THREE.Vector3(x, topY, k % 2 ? z : z1));
          web.push(new THREE.Vector3(x, k % 2 ? trussY : topY, z1), new THREE.Vector3(x, k % 2 ? topY : trussY, z1));
        }
      }
      for (let z = hall.south + 3; z < hall.north; z += 4) {
        web.push(new THREE.Vector3(hall.west, topY, z), new THREE.Vector3(hall.east, topY, z));
      }
      const chordMat = fading(new THREE.MeshStandardMaterial({ color: 0x3c4046, roughness: 0.6, metalness: 0.4 }));
      const chordMesh = createBoxInstances(chords, chordMat);
      const webMat = fading(new THREE.LineBasicMaterial({ color: 0x4a4e55 }));
      const webLines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(web), webMat);

      const lamps = [];
      for (let i = 0; i < trussXs.length - 1; i++) {
        for (let z = hall.south + 4; z < hall.north - 2; z += 4) {
          lamps.push({ x: (trussXs[i] + trussXs[i + 1]) / 2, y: trussY - 0.15, z, w: 0.6, h: 0.18, d: 0.6 });
        }
      }
      const lampMat = fading(new THREE.MeshBasicMaterial({ color: 0xf6f3ea }));
      const lampMesh = createBoxInstances(lamps, lampMat);

      const fadeObjects = [chordMesh, webLines, lampMesh];
      roofDeck.frustumCulled = false;
      roofDeck.onBeforeRender = (_renderer, _scene, camera) => {
        const k = ceilingFade(camera.position.y, trussY + 1, deckY + 7);
        for (const m of fadeMats) m.opacity = k;
        deckMat.depthWrite = k > 0.98;
        for (const o of fadeObjects) o.visible = k > 0.02;
      };
      roofGroup.add(roofDeck, chordMesh, webLines, lampMesh);

      const { x, y, w, d, h } = hall.scoreboard;
      const cube = new THREE.Group();
      cube.position.set(x, y, 0);
      const faceTex = canvasTexture(1024, 320, (c, cw, ch) => {
        const grad = c.createLinearGradient(0, 0, cw, ch);
        grad.addColorStop(0, '#0e1a3a'); grad.addColorStop(1, '#0a3b38');
        c.fillStyle = grad; c.fillRect(0, 0, cw, ch);
        c.textAlign = 'center'; c.fillStyle = '#ffffff';
        c.font = '800 110px system-ui, "PingFang HK", "Noto Sans TC", sans-serif'; c.fillText('啟德體藝館', cw / 2, 160);
        c.font = '700 54px system-ui'; c.fillStyle = '#46d6ae'; c.fillText('KAI TAK ARENA', cw / 2, 250);
      });
      const faceMat = new THREE.MeshBasicMaterial({ map: faceTex });
      const backMat = new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.7 });
      for (const [fw, px, pz, rotY] of [[w, 0, d / 2, 0], [w, 0, -d / 2, Math.PI], [d, w / 2, 0, Math.PI / 2], [d, -w / 2, 0, -Math.PI / 2]]) {
        const screen = createScreen(fw, h, faceMat, backMat);
        screen.position.set(px, 0, pz); screen.rotation.y = rotY;
        cube.add(screen);
      }
      const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.8, h + 1.4, d + 0.8)),
        new THREE.LineBasicMaterial({ color: 0xc3c8d0 }));
      const hoists = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([-1, 1].flatMap((sx) => [-1, 1].flatMap((sz) => [
        new THREE.Vector3(sx * (w / 2 + 0.4), h / 2 + 0.7, sz * (d / 2 + 0.4)), new THREE.Vector3(sx * (w / 2 + 0.4), trussY - y, sz * (d / 2 + 0.4)),
      ]))), new THREE.LineBasicMaterial({ color: 0x6b717b }));
      cube.add(frame, hoists);
      roofGroup.add(cube);
    }
    scene.add(roofGroup);

    // Cool white sports lighting from the roof, dimmed for the show.
    const houseLight = new THREE.HemisphereLight(0xf2f4f7, 0x2a2724, 0.7);
    scene.add(houseLight);

    /* concert show: stage trusses with moving heads, the LED backdrop and
       side screens, colour-chasing ribbon boards and light-sticks */
    const showGroup = new THREE.Group();
    const showTick = [];
    {
      const BEAM_COLORS = [0xff3bd4, 0x2fd8ff, 0x7dffb0, 0x8a5cff, 0xfff4e0];
      const rig = ktaShowRig();
      showGroup.add(createTrusses(rig.trusses, hall.trussY));
      const heads = createMovingHeads(rig.fixtures, { colors: BEAM_COLORS, length: 26 });
      showGroup.add(heads.group);
      showTick.push(heads.tick);

      const liveTex = canvasTexture(1024, 576, (x, w, h) => {
        const grad = x.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#071a3a'); grad.addColorStop(0.5, '#0f6d68'); grad.addColorStop(1, '#ff4f9a');
        x.fillStyle = grad; x.fillRect(0, 0, w, h);
        x.textAlign = 'center'; x.fillStyle = '#ffffff';
        x.font = '900 120px system-ui, sans-serif'; x.fillText('LIVE', w / 2, 270);
        x.font = '800 54px system-ui, "PingFang HK", sans-serif'; x.fillText('啟德體藝館演唱會 2026', w / 2, 360);
        x.font = '600 34px system-ui, sans-serif'; x.fillStyle = '#d9fff3'; x.fillText('KAI TAK ARENA', w / 2, 420);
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
        chase.setHSL((t * 0.08) % 1, 0.9, 0.62);
        for (const mat of ribbonMats) mat.color.copy(chase);
      });

      const sticks = createLightsticks(placements, { fraction: 0.3, seed: 2025, colors: BEAM_COLORS.slice(0, 3), lift: 0.85, size: 0.2 });
      showGroup.add(sticks.points);
      showTick.push(sticks.tick);
    }
    scene.add(showGroup);
    driveShow(scene, showGroup, showTick, (on) => {
      houseLight.intensity = on ? 0.25 : 0.7;
      if (!on) for (const mat of ribbonMats) mat.color.setRGB(1, 1, 1);
    });

    const labelGroup = addLabels(scene, placements);

    const describe = (placement) => ({
      main: `${typeof placement.sec === 'number' ? 'Sec' : 'Block'} ${placement.sec} · Row ${placement.row} · Seat ${placement.seat}`,
      sub: placement.accessible || placement.restricted
        ? `${placement.zone} — ${placement.tier}, Kai Tak Arena`
        : `${placement.tier} — Kai Tak Arena`,
    });

    return {
      placements,
      seats,
      baseColors,
      seatIndex,
      wpMeshes: [],
      stage,
      roofGroup,
      labelGroup,
      showGroup,
      describe,
      crowd: ktaCrowdPlan(),
    };
  },
};
