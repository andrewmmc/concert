// Kai Tak Arena (啟德體藝館) — end-stage concert plan from the two reference
// drawings in misc/kta. Seat ranges follow the official concert plan
// (kta2.jpg): every seat cell was sampled row by row, which keeps the stepped
// 106/107/108/109 corners, the vomitory notches in rows L-Q beside each
// central aisle and the row-R wheelchair bays. The bowl uses one seat-number
// line per stand, so placements come straight from that plan's seat grid.
import * as THREE from 'three';
import { addGround, addOutline, createSeatInstances, labelTexture } from '../scene.js';

export const KTA_OMITTED_ROWS = ['I', 'O', 'U', 'W'];

const SINGLE_ROWS = Array.from({ length: 24 }, (_, i) => String.fromCharCode(65 + i))
  .filter((row) => !KTA_OMITTED_ROWS.includes(row));
export const KTA_BOWL_ROWS = SINGLE_ROWS;
export const KTA_UPPER_ROWS = ['AA', 'BB', 'CC', 'DD', 'EE', 'FF', 'GG', 'HH'];
const VOMITORY_ROWS = ['L', 'M', 'N', 'P', 'Q'];

function rowsBetween(first, last, rows = SINGLE_ROWS) {
  return rows.slice(rows.indexOf(first), rows.indexOf(last) + 1);
}

const COLORS = {
  lower: '#7310dc',
  west: '#ed65ed',
  restricted: '#24c4cf',
  floor: '#9b6cff',
  accessible: '#31b85b',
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

function sectionColor(section, seat) {
  if (section.restricted && seat >= section.restricted[0] && seat <= section.restricted[1]) return COLORS.restricted;
  if (section.stand === 'west' || section.stand === 'west-upper') return COLORS.west;
  if (section.outer && seat >= section.outer[0] && seat <= section.outer[1]) return COLORS.west;
  return COLORS.lower;
}

function addBowlPlacements(placements) {
  for (const section of KTA_BOWL_SECTIONS) {
    const tier = section.stand === 'west-upper' ? 'Upper West Stand' : 'Lower Bowl';
    for (const row of Object.keys(section.rows)) {
      for (const seat of ktaSeatNumbers(section.id, row)) {
        const accessible = ktaIsWheelchairSeat(section.id, row, seat);
        placements.push({
          ...ktaBowlPlacement(section, row, seat),
          sec: section.id,
          row,
          seat,
          tier,
          zone: accessible ? 'Wheelchair position' : tier,
          accessible,
          color: accessible ? COLORS.accessible : sectionColor(section, seat),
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

function addStage(scene) {
  const material = new THREE.MeshStandardMaterial({ color: 0xc9005c, roughness: 0.72 });
  const main = planRect(1269, 831, 1409, 1206);
  const stage = new THREE.Mesh(new THREE.BoxGeometry(main.w, 0.9, main.d), material);
  stage.position.set(main.x, 0.47, main.z);
  stage.userData.label = 'End Stage 舞台';
  scene.add(stage);
  const runway = planRect(712, 966, 1269, 1067);
  const thrust = new THREE.Mesh(new THREE.BoxGeometry(runway.w, 0.9, runway.d), material);
  thrust.position.set(runway.x, 0.47, runway.z);
  scene.add(thrust);
  return stage;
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
    const color = bowl ? (id >= 106 && id <= 109 || id >= 200 ? COLORS.west : COLORS.lower) : COLORS.floor;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: labelTexture(text, sub, color),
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
  dims: `Blocks 102-113, 207-208 and arena-floor Blocks A-J · ${ktaSeatTotal().toLocaleString()} modelled seats`,
  roofLabel: 'Arena roof structure',
  defaultCamera: { position: [26, 64, 80], target: [-2, 3, 0] },
  defaultLayout: 'end-stage',
  layouts: [{ id: 'end-stage', label: 'End Stage', zh: '正面舞台' }],
  sides: [
    { color: COLORS.lower, name: 'Lower Bowl' },
    { color: COLORS.west, name: 'West Bowl' },
    { color: COLORS.restricted, name: 'Restricted View' },
    { color: COLORS.floor, name: 'Arena Floor' },
    { color: COLORS.accessible, name: 'Wheelchair position' },
  ],

  build({ scene }) {
    addGround(scene, 150, 0x070b11, -0.04);

    const floor = planRect(310, 783, 1409, 1250);
    const arenaFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(floor.w, floor.d),
      new THREE.MeshStandardMaterial({ color: 0x111823, roughness: 0.94 }),
    );
    arenaFloor.rotation.x = -Math.PI / 2;
    arenaFloor.position.set(floor.x, 0, floor.z);
    scene.add(arenaFloor);

    const terraceMaterial = new THREE.MeshStandardMaterial({ color: 0x1b2433, roughness: 0.96 });
    for (const [x0, y0, x1, y1] of [
      [300, 1250, 1350, 1368], [300, 665, 1350, 783], [225, 764, 312, 1263], [112, 683, 170, 1350],
    ]) {
      const rect = planRect(x0, y0, x1, y1);
      const terrace = new THREE.Mesh(new THREE.BoxGeometry(rect.w, 0.18, rect.d), terraceMaterial);
      terrace.position.set(rect.x, 0.05, rect.z);
      scene.add(terrace);
    }

    for (const block of KTA_FLOOR_BLOCKS) {
      const [a0, a1] = [block.halves[0][0], block.halves.at(-1)[1]];
      const rect = block.seatAxis === 'x'
        ? planRect(a0, block.span[0], a1, block.span[1])
        : planRect(block.span[0], a0, block.span[1], a1);
      addOutline(scene, rect.x, rect.z, rect.w + 0.4, rect.d + 0.4);
    }

    const placements = ktaPlacements();
    const { seats, baseColors, seatIndex } = createSeatInstances(placements, {
      boxes: [
        { size: [0.45, 0.10, 0.32], pos: [0, 0.21, 0.03] },
        { size: [0.45, 0.37, 0.08], pos: [0, 0.39, -0.14] },
      ],
      shade: (p) => (p.accessible ? 1 : p.tier === 'Arena Floor' ? 0.92 : 0.78),
    });
    scene.add(seats);

    const stage = addStage(scene);
    const labelGroup = addLabels(scene, placements);
    const roofGroup = new THREE.Group();
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(96, 0.3, 66),
      new THREE.MeshBasicMaterial({ color: 0x315b73, transparent: true, opacity: 0.055, depthWrite: false }),
    );
    roof.position.set(-4, 26, 0);
    roofGroup.add(roof);
    scene.add(roofGroup);

    const describe = (placement) => ({
      main: `${typeof placement.sec === 'number' ? 'Sec' : 'Block'} ${placement.sec} · Row ${placement.row} · Seat ${placement.seat}`,
      sub: placement.accessible
        ? `Wheelchair position — ${placement.tier}, Kai Tak Arena`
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
      describe,
    };
  },
};
