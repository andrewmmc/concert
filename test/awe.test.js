import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  AWE_BARRIER_HEIGHT, AWE_BARRIERS, AWE_CATWALK, AWE_CROSS_AISLE, AWE_FLOOR_BLOCKS, AWE_FLOOR_ROWS, AWE_HALL,
  AWE_FRONT_RAIL_HEIGHT, AWE_SEAT_COLORS, AWE_STAGE, AWE_STAND_BLOCKS, AWE_STAND_ROWS, AWE_SUBSTAGE,
  AWE_VOM_RAIL_HEIGHT, AWE_VOM_TOP_ROW,
  awe, aweBlockSigns, aweBlockTotal, awePlacements, aweRiserBoxes, aweRowLabels, aweSeatExists, aweSeatNumbers,
  aweSeatTotal, aweShowRig, aweStandRows,
} from '../src/venues/awe.js';
import {
  AWE_PDF_ROWS, AWE_PDF_STAND_TOTAL, AWE_PDF_FLOOR_TOTAL,
  AWE_PDF_SEAT_TOTAL,
} from '../src/venues/awe-seat-data.js';
import { getVenue, resolveLayout } from '../src/venues/index.js';
import { getVenueText, TRADITIONAL_CHINESE } from '../src/lib/i18n.js';

// Independent upper/lower capacity table printed on Rev4, including asymmetry.
const CAPACITY = [
  [0, 0], [102, 144], [222, 252], [262, 221], [257, 288], [236, 276],
  [272, 158], [429, 191], [360, 136], [429, 183], [272, 156], [236, 276],
  [265, 288], [270, 221], [222, 252], [102, 144], [0, 0],
];
const placements = awePlacements();
const byBlock = (id) => placements.filter((p) => p.sec === id);
const at = (id, row, seat) => placements.find((p) => p.sec === id && p.row === row && p.seat === seat);
const range = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i);
const mean = (seats, key) => seats.reduce((sum, seat) => sum + seat[key], 0) / seats.length;
const inside = (p, rect) => Math.abs(p.x - rect.x) < rect.depth / 2 && Math.abs(p.z - rect.z) < rect.width / 2;
// 2D canvas stand-in: every drawing call is a no-op and gradients accept stops.
const canvasContext = () => new Proxy({}, {
  get: (target, key) => (key in target ? target[key]
    : String(key).startsWith('create') ? () => ({ addColorStop() {} }) : () => {}),
});
const segmentDistance = (px, pz, [x0, z0, x1, z1]) => {
  const dx = x1 - x0, dz = z1 - z0;
  const t = Math.max(0, Math.min(1, ((px - x0) * dx + (pz - z0) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - (x0 + dx * t), pz - (z0 + dz * t));
};

test('Rev4 remains registered at the canonical end-stage route in both languages', () => {
  assert.equal(getVenue('awe'), awe);
  assert.equal(resolveLayout(awe, 'end-stage').id, 'end-stage');
  assert.equal(resolveLayout(awe, 'unknown').id, 'end-stage');
  assert.match(awe.subtitle, /AWA-ES-22297-23 Rev4/);
  assert.match(awe.dims, /9,932.*A-H estimated/);
  const localized = getVenueText(TRADITIONAL_CHINESE, awe, resolveLayout(awe, 'end-stage'));
  assert.match(localized.subtitle, /AWA-ES-22297-23 Rev4/);
  assert.match(localized.dims, /9,932.*A–H.*估算/);
  assert.deepEqual(localized.sides, ['看台座椅', '場地座椅']);
});

test('stand capacity matches the PDF plus the requested Block 9 infill', () => {
  assert.deepEqual(AWE_STAND_BLOCKS.map(({ id }) => id), range(1, 17));
  for (const [index, [upper, lower]] of CAPACITY.entries()) {
    const seats = byBlock(index + 1);
    const estimated = index === 8 ? 272 : 0;
    assert.equal(seats.filter((p) => p.tier === 'Upper Tier').length, upper, `Block ${index + 1} upper`);
    assert.equal(seats.filter((p) => p.tier === 'Lower Tier').length, lower + estimated, `Block ${index + 1} lower`);
    assert.equal(aweBlockTotal(index + 1), upper + lower + estimated);
  }
  assert.equal(placements.filter((p) => p.tier === 'Upper Tier').length, 3936);
  assert.equal(placements.filter((p) => p.tier === 'Lower Tier').length, 3458);
  assert.equal(AWE_PDF_STAND_TOTAL, 7122);
});

test('floor rows restart by block and retain the unusual AA/AB/AC stage-side order', () => {
  assert.deepEqual(AWE_FLOOR_BLOCKS.map(({ id }) => id), ['A', 'B', 'C', 'D']);
  assert.deepEqual(aweRowLabels('A'), ['AA', 'AB', 'AC', ...AWE_STAND_ROWS]);
  assert.deepEqual(aweRowLabels('A'), AWE_FLOOR_ROWS);
  assert.deepEqual(aweRowLabels('B'), AWE_STAND_ROWS.slice(0, 20));
  assert.deepEqual(aweRowLabels('C'), AWE_STAND_ROWS.slice(0, 10));
  for (const [block, total, rowCount] of [['A', 918, 27], ['B', 1080, 20], ['C', 540, 10]]) {
    assert.equal(aweBlockTotal(block), total);
    assert.equal(aweRowLabels(block).length, rowCount);
    const rows = aweRowLabels(block);
    for (let i = 1; i < rows.length; i++) assert.ok(at(block, rows[i - 1], 1).x > at(block, rows[i], 1).x);
    for (const row of rows) {
      assert.deepEqual(aweSeatNumbers(block, row), block === 'A' ? [...range(1, 17), ...range(38, 54)] : range(1, 54));
      assert.ok(at(block, row, 1).z < at(block, row, 54).z);
    }
  }
  assert.equal(AWE_PDF_FLOOR_TOTAL, 2538);
  assert.ok(mean(byBlock('A'), 'x') > mean(byBlock('B'), 'x'));
  assert.ok(mean(byBlock('B'), 'x') > mean(byBlock('C'), 'x'));
});

test('keeps other unsold blocks empty while restoring Block 9 from row A', () => {
  for (const id of [1, 17, 'D', 'missing']) {
    assert.deepEqual(aweRowLabels(id), []);
    assert.deepEqual(aweSeatNumbers(id, 'A'), []);
    assert.equal(aweBlockTotal(id), 0);
    assert.equal(aweSeatExists(id, 'A', 1), false);
  }
  assert.deepEqual(aweRowLabels(9), AWE_STAND_ROWS);
  for (const row of AWE_STAND_ROWS.slice(0, 8)) {
    assert.deepEqual(aweSeatNumbers(9, row), range(2, 35));
    assert.equal(aweSeatExists(9, row, 1), false);
    assert.equal(aweSeatExists(9, row, 36), false);
  }
  for (const row of ['J', 'K', 'L', 'M']) assert.deepEqual(aweSeatNumbers(9, row), range(2, 35));
});

test('preserves actual seat numbers at cuts and boundaries instead of renumbering', () => {
  assert.deepEqual(aweSeatNumbers(2, 'A'), range(10, 21));
  assert.deepEqual(aweSeatNumbers(2, 'N'), range(17, 21));
  assert.deepEqual(aweSeatNumbers(16, 'A'), range(1, 12));
  assert.deepEqual(aweSeatNumbers(5, 'N'), [...range(1, 13), ...range(21, 25)]);
  assert.deepEqual(aweSeatNumbers(4, 'Z'), [...range(1, 12), ...range(21, 25)]);
  assert.equal(aweSeatExists(2, 'A', 9), false);
  assert.equal(aweSeatExists(2, 'A', 10), true);
  assert.equal(aweSeatExists(2, 'A', 22), false);
  assert.equal(aweSeatExists(8, 'Z', 34), true);
  assert.equal(aweSeatExists(8, 'Z', 35), false);
  assert.equal(aweSeatExists(8, 'Z', 36), false);
  assert.equal(aweSeatExists(8, 'Z', 37), true);
  assert.equal(aweSeatExists('a', 'aa', '54'), true);
  for (const row of aweRowLabels('A')) {
    for (const seat of range(18, 37)) assert.equal(aweSeatExists('A', row, seat), false);
  }
  for (const seat of [0, -1, 1.5, NaN, 55]) assert.equal(aweSeatExists('B', 'A', seat), false);
  assert.deepEqual(aweSeatNumbers('A', 'AD'), []);
});

test('retains corner end seats on their printed rows with appropriate facing', () => {
  // PDF coordinates and labels independently checked on enlarged corner crops.
  const references = [
    [8, 'Z', 37, 1138.5, 167.3, 1], [8, 'Y', 36, 1134, 179, 1],
    [10, 'Z', 16, 579.7, 167.4, 3], [10, 'Y', 17, 584.2, 179, 3],
    [8, 'C', 53, 1019.9, 422.8, 2], [10, 'E', 1, 691.3, 400.1, 2],
    [7, 'C', 42, 1134.2, 530.3, 1], [11, 'C', 1, 583.8, 530.3, 3],
    [10, 'E', 46, 587.4, 494.9, 3],
  ];
  for (const [block, row, seat, px, py, yaw] of references) {
    const p = at(block, row, seat);
    assert.ok(p, `${block}/${row}/${seat}`);
    assert.ok(Math.abs(p.x - (py - 1015) * 0.053) < 1e-8);
    assert.ok(Math.abs(p.z - (859 - px) * 0.053) < 1e-8);
    assert.equal(p.yaw, yaw * Math.PI / 4);
  }
});

test('counts the infill once with unique identities and coordinates', () => {
  assert.equal(aweSeatTotal(), 9932);
  assert.equal(AWE_PDF_SEAT_TOTAL, 9660);
  assert.equal(placements.filter((p) => p.estimated).length, 272);
  assert.equal(placements.length, 9932);
  assert.equal(new Set(placements.map(({ sec, row, seat }) => `${sec}-${row}-${seat}`)).size, 9932);
  assert.equal(new Set(placements.map(({ x, z }) => `${x.toFixed(3)},${z.toFixed(3)}`)).size, 9932);
  for (const p of placements) {
    assert.ok([p.x, p.y, p.z, p.yaw, p.widthScale].every(Number.isFinite));
    assert.equal(aweSeatExists(p.sec, p.row, p.seat), true);
  }
  for (const rows of Object.values(AWE_PDF_ROWS)) {
    for (const points of Object.values(rows)) assert.deepEqual(points.map(([seat]) => seat), points.map(([seat]) => seat).sort((a, b) => a - b));
  }
});

test('restored Block 9 rows preserve bank gaps, facing, and lower-tier rise', () => {
  const rows = AWE_STAND_ROWS.slice(0, 9);
  assert.equal(aweBlockTotal(9), 768);
  for (let index = 0; index < rows.length - 1; index++) {
    const row = rows[index];
    for (const seat of range(2, 35)) {
      const p = at(9, row, seat);
      const next = at(9, rows[index + 1], seat);
      assert.equal(p.estimated, true);
      assert.equal(p.tier, 'Lower Tier');
      assert.equal(p.yaw, Math.PI / 2);
      assert.equal(p.z, at(9, 'J', seat).z);
      assert.ok(Math.abs(p.x - next.x - 11.33 * 0.053) < 0.006);
      assert.ok(Math.abs(next.y - p.y - 0.29) < 1e-8);
    }
  }
  assert.equal(at(9, 'J', 2).estimated, false);
  assert.equal(at(9, 'A', 2).y, 0.55);
  assert.ok(at(9, 'A', 2).x > at(9, 'J', 2).x);
  const row = byBlock(9).filter((p) => p.row === 'A');
  const gaps = row.slice(1).map((p, i) => Math.abs(p.z - row[i].z));
  assert.equal(gaps.filter((gap) => gap > Math.min(...gaps) * 2).length, 2);
  // The PDF extraction itself is not relabelled as estimated source data.
  assert.deepEqual(Object.keys(AWE_PDF_ROWS['9']), AWE_STAND_ROWS.slice(8));
});

test('omits wheelchair/helper positions and their legend from Hall 1', () => {
  assert.deepEqual(byBlock('WC'), []);
  assert.deepEqual(aweRowLabels('wc'), []);
  assert.deepEqual(aweSeatNumbers('WC', 'L1'), []);
  assert.equal(aweBlockTotal('WC'), 0);
  assert.equal(aweSeatExists('WC', 'L1', 2), false);
  assert.deepEqual(awe.sides, [
    { name: 'Stand seats', color: AWE_SEAT_COLORS.stand },
    { name: 'Floor chairs', color: AWE_SEAT_COLORS.floor },
  ]);
});

test('keeps numbering, tier rise, and inward facing aligned with the plan', () => {
  for (const id of range(2, 7)) assert.ok(byBlock(id).every((p) => p.z < 0));
  for (const id of range(11, 16)) assert.ok(byBlock(id).every((p) => p.z > 0));
  for (let id = 2; id < 7; id++) assert.ok(mean(byBlock(id), 'x') > mean(byBlock(id + 1), 'x'));
  for (let id = 11; id < 16; id++) assert.ok(mean(byBlock(id), 'x') < mean(byBlock(id + 1), 'x'));
  assert.ok(at(2, 'A', 10).x > at(2, 'A', 21).x);
  assert.ok(at(16, 'A', 1).x < at(16, 'A', 12).x);
  assert.ok(at(9, 'Z', 1).z < at(9, 'Z', 35).z);
  for (const [id, row, seat, yaw] of [[2, 'A', 10, 0], [16, 'A', 1, Math.PI], [9, 'J', 2, Math.PI / 2]]) assert.equal(at(id, row, seat).yaw, yaw);
  for (const id of ['A', 'B', 'C']) assert.ok(byBlock(id).every((p) => p.yaw === Math.PI / 2 && p.y === 0.05));
  for (const [a, b] of [['A', 'M'], ['M', 'N'], ['N', 'Z']]) {
    assert.ok(at(3, a, 21).y < at(3, b, 21).y);
    assert.ok(Math.abs(at(3, a, 21).z) < Math.abs(at(3, b, 21).z));
  }
  const row = byBlock(3).filter((p) => p.row === 'A');
  const gaps = row.slice(1).map((p, i) => Math.abs(p.x - row[i].x));
  assert.ok(Math.max(...gaps) > Math.min(...gaps) * 3);
});

test('the T-shaped performance area connects and does not overlap any seat', () => {
  const front = (r) => r.x - r.depth / 2;
  const back = (r) => r.x + r.depth / 2;
  assert.ok(Math.abs(back(AWE_SUBSTAGE) - front(AWE_CATWALK)) < 1e-8);
  assert.ok(Math.abs(back(AWE_CATWALK) - front(AWE_STAGE)) < 1e-8);
  assert.ok(AWE_SUBSTAGE.width > AWE_CATWALK.width * 8);
  assert.ok(Math.abs(AWE_STAGE.width - 707.04 * 0.053) < 1e-8);
  assert.ok(Math.abs(AWE_CATWALK.width - 33.72 * 0.053) < 1e-8);
  for (const rect of [AWE_STAGE, AWE_SUBSTAGE, AWE_CATWALK]) assert.ok(placements.every((p) => !inside(p, rect)));
  assert.ok(at('A', 'AA', 1).x < front(AWE_STAGE));
});

test('the plan-aligned default camera frames all positions and the stage', () => {
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 800);
  camera.position.set(...awe.defaultCamera.position);
  camera.lookAt(new THREE.Vector3(...awe.defaultCamera.target));
  camera.updateMatrixWorld();
  for (const p of [...placements, { ...AWE_STAGE, y: 0 }]) {
    const projected = new THREE.Vector3(p.x, p.y, p.z).project(camera);
    assert.ok(Math.abs(projected.x) < 1 && Math.abs(projected.y) < 1);
  }
  const right = new THREE.Vector3(at(2, 'A', 10).x, 0, at(2, 'A', 10).z).project(camera);
  const left = new THREE.Vector3(at(16, 'A', 1).x, 0, at(16, 'A', 1).z).project(camera);
  assert.ok(right.y > left.y);
});

test('builds searchable infill seats, finite labels, and one pickable stage mesh without WebGL', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true, value: { createElement: () => ({ getContext: () => canvasContext() }) },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'document', original);
    else delete globalThis.document;
  });
  const scene = new THREE.Scene();
  const model = awe.build({ scene });
  assert.equal(model.seats.count, 9932);
  assert.equal(model.seatIndex.size, 9932);
  assert.equal(model.labelGroup.children.length, 18);
  assert.equal(model.wpMeshes.length, 0);
  assert.ok(model.stage.isMesh);
  assert.ok(model.showGroup.isGroup);
  assert.ok(model.showGroup.children.length > 0);
  assert.ok(model.roofGroup.children.length >= 3);
  assert.ok(model.seatIndex.has('9-A-2'));
  assert.ok(model.seatIndex.has('9-H-35'));
  assert.equal(model.seatIndex.has('WC-L1-2'), false);
  scene.traverse((object) => {
    assert.ok(object.position.toArray().every(Number.isFinite));
    if (object.geometry) {
      object.geometry.computeBoundingBox();
      assert.ok(object.geometry.boundingBox.min.toArray().every(Number.isFinite));
      assert.ok(object.geometry.boundingBox.max.toArray().every(Number.isFinite));
    }
  });
  // Raycasting hits all three surfaces through the stage mesh supplied to the viewer.
  for (const rect of [AWE_STAGE, AWE_SUBSTAGE, AWE_CATWALK]) {
    const ray = new THREE.Raycaster(new THREE.Vector3(rect.x, 20, rect.z), new THREE.Vector3(0, -1, 0));
    assert.ok(ray.intersectObject(model.stage, false).length > 0);
  }
});

test('seats the stands in purple tip-up seats and the floor in black chairs', () => {
  assert.notEqual(AWE_SEAT_COLORS.stand, AWE_SEAT_COLORS.floor);
  const hsl = (hex) => new THREE.Color(hex).getHSL({}, THREE.SRGBColorSpace);
  const stand = hsl(AWE_SEAT_COLORS.stand), floor = hsl(AWE_SEAT_COLORS.floor);
  assert.ok(stand.h > 0.72 && stand.h < 0.85, `stand hue ${stand.h} is purple`);
  assert.ok(stand.s > 0.2, 'stand seats are clearly coloured, not grey');
  assert.ok(floor.s < 0.15 && floor.l < 0.2, 'floor chairs stay near-black');
  assert.equal(awe.sides.find((side) => side.name === 'Stand seats').color, AWE_SEAT_COLORS.stand);
  for (const p of placements) {
    assert.equal(p.color, typeof p.sec === 'number' ? AWE_SEAT_COLORS.stand : AWE_SEAT_COLORS.floor);
  }
  assert.equal(awe.showEffects, true);
});

test('encloses every seat and the stage inside the hall walls, under the girder grid', () => {
  for (const p of placements) {
    assert.ok(p.x > AWE_HALL.west && p.x < AWE_HALL.east, `${p.sec}-${p.row}-${p.seat} x`);
    assert.ok(p.z > AWE_HALL.south && p.z < AWE_HALL.north, `${p.sec}-${p.row}-${p.seat} z`);
    assert.ok(p.y + 1.3 < AWE_HALL.girderY);
  }
  assert.ok(AWE_STAGE.x + AWE_STAGE.depth / 2 < AWE_HALL.east);
  assert.ok(Math.abs(AWE_STAGE.z) + AWE_STAGE.width / 2 < AWE_HALL.north);
  assert.ok(AWE_HALL.deckY > AWE_HALL.girderY);
  // A 19 m ceiling at the drawing's 0.5 m seat pitch.
  const metresPerUnit = 0.5 / Math.abs(at(3, 'A', 11).x - at(3, 'A', 12).x);
  assert.ok(Math.abs(AWE_HALL.deckY * metresPerUnit - 19) < 1);
});

test('hangs a lit block number on the wall behind each sold stand block', () => {
  const signs = aweBlockSigns(placements);
  assert.deepEqual(signs.map(({ id }) => id), range(2, 16));
  for (const sign of signs) {
    const wall = sign.id <= 7 ? Math.abs(sign.z - AWE_HALL.south)
      : sign.id <= 10 ? Math.abs(sign.x - AWE_HALL.west) : Math.abs(sign.z - AWE_HALL.north);
    assert.ok(wall < 0.1, `Block ${sign.id} sign sits on its wall`);
    assert.ok(sign.y > 8 && sign.y < AWE_HALL.girderY);
    // The sign faces into the hall (planes face +Z before rotation).
    const nx = Math.sin(sign.rotY), nz = Math.cos(sign.rotY);
    assert.ok(nx * -sign.x + nz * -sign.z > 0, `Block ${sign.id} sign faces inward`);
  }
});

test('splits every stand row into seats with aisle stairs across the printed aisles', () => {
  const rows = aweStandRows(placements);
  const stand = placements.filter((p) => typeof p.sec === 'number');
  assert.equal(rows.reduce((n, row) => n + row.segments.filter((s) => s.kind === 'seat').length, 0), stand.length);
  for (const row of rows) {
    for (const p of stand.filter((s) => s.sec === row.sec && s.row === row.row)) assert.equal(p.y, row.y);
  }
  const block3A = rows.find((row) => row.sec === 3 && row.row === 'A');
  const aisles = block3A.segments.filter((s) => s.kind === 'aisle');
  assert.equal(aisles.length, 1);
  assert.ok(Math.abs(aisles[0].w - (1.46 - 0.37)) < 0.03);
  for (const segment of rows.flatMap((row) => row.segments)) assert.ok(segment.w > 0);
});

test('builds risers with two amber-nosed steps per aisle row, the cross-aisle and the back infill', () => {
  const r = aweRiserBoxes(placements);
  const aisleCount = aweStandRows(placements).reduce((n, row) => n + row.segments.filter((s) => s.kind === 'aisle').length, 0);
  assert.equal(r.stairs.length, aisleCount * 2);
  assert.equal(r.nosings.length, aisleCount * 2);
  for (const box of [...r.treads, ...r.stairs, ...r.walkways]) {
    assert.ok([box.x, box.y, box.z, box.w, box.h, box.d].every(Number.isFinite));
    assert.ok(box.h > 0 && box.d > 0);
    assert.ok(box.x > AWE_HALL.west - 0.3 && box.x < AWE_HALL.east && box.z > AWE_HALL.south - 0.3 && box.z < AWE_HALL.north + 0.3);
  }
  // The cross-aisle in front of row N meets the back of row M at row M's height.
  const n = at(3, 'N', 21), m = at(3, 'M', 21);
  assert.ok(Math.abs((n.z + 0.22 + AWE_CROSS_AISLE) - (m.z - (11.33 * 0.053 - 0.22))) < 0.02);
  const walk = r.walkways.find((box) => Math.abs(box.x - n.x) < 1e-6 && box.z > n.z && box.z < m.z);
  assert.ok(walk);
  assert.ok(Math.abs(walk.h - m.y) < 1e-9);
  // Infill behind Block 3's back row runs to the south wall.
  const z = at(3, 'Z', 21);
  assert.ok(r.treads.some((box) => Math.abs(box.x - z.x) < 1e-6 && Math.abs(box.z - box.d / 2 - AWE_HALL.south) < 1e-6));
  // Stand-front panels stay below the front row's seated eye line.
  for (const panel of r.panels) assert.ok(panel.y + panel.h / 2 < 0.55 + 1.28);
});

test('guards the stand fronts and vomitories with open picket balustrades, not glass', () => {
  const r = aweRiserBoxes(placements);
  const top = (box) => box.y + box.h / 2;
  assert.equal('glass' in r, false);
  // Rails, pickets and posts only: nothing solid enough to be a glazed or panelled infill.
  for (const box of r.rails) assert.ok(Math.min(box.w, box.d) <= 0.05 && (box.h <= 0.05 || Math.max(box.w, box.d) <= 0.05));
  assert.equal(AWE_STAND_ROWS[AWE_VOM_TOP_ROW], 'T');
  assert.ok(Math.abs(AWE_FRONT_RAIL_HEIGHT * 1.35 - 0.8) < 1e-9 && Math.abs(AWE_VOM_RAIL_HEIGHT * 1.35 - 1.1) < 1e-9);

  // Block 3 faces +z: an 0.8 m front rail runs along row A, across the aisle foot too.
  const a = at(3, 'A', 10);
  const aisle = aweStandRows(placements).find((row) => row.sec === 3 && row.row === 'A').segments.find((s) => s.kind === 'aisle');
  for (const x of [a.x, aisle.x]) {
    assert.ok(r.rails.some((b) => Math.abs(b.x - x) < 0.05 && Math.abs(b.z - (a.z + 0.19)) < 0.02
      && Math.abs(top(b) - (a.y + AWE_FRONT_RAIL_HEIGHT)) < 1e-9), `front rail at x ${x}`);
  }

  // Its vomitory between seats 9 and 16 of rows N-S gets 1.1 m side rails and a front rail along row T.
  for (const row of ['N', 'P', 'Q', 'R', 'S']) {
    const left = at(3, row, 9), right = at(3, row, 16);
    for (const seat of [left, right]) {
      const inward = Math.sign((left.x + right.x) / 2 - seat.x);
      assert.ok(r.rails.some((b) => Math.abs(b.x - (seat.x + inward * 0.215)) < 0.01 && Math.abs(b.z - seat.z) < 0.4
        && Math.abs(top(b) - (seat.y + AWE_VOM_RAIL_HEIGHT)) < 1e-9), `vomitory side rail by ${row}-${seat.seat}`);
    }
  }
  for (const seat of range(10, 15).map((n) => at(3, 'T', n))) {
    assert.ok(r.rails.some((b) => Math.abs(b.x - seat.x) < 0.01 && Math.abs(b.z - (seat.z + 0.19)) < 0.02
      && Math.abs(top(b) - (seat.y + AWE_VOM_RAIL_HEIGHT)) < 1e-9), `vomitory front rail at T-${seat.seat}`);
  }
  // No balustrade along the cross-aisle in front of row N.
  const n = at(3, 'N', 3);
  const blockX = byBlock(3).map((p) => p.x);
  assert.equal(r.rails.some((b) => b.x > Math.min(...blockX) && b.x < Math.max(...blockX)
    && b.z > n.z + 0.3 && b.z < n.z + 0.22 + AWE_CROSS_AISLE - 0.1), false);

  // Every sold block has at least one vomitory guard round rows N-T.
  for (const id of range(2, 16)) {
    const upper = byBlock(id).filter((p) => AWE_STAND_ROWS.indexOf(p.row) >= 12 && AWE_STAND_ROWS.indexOf(p.row) <= AWE_VOM_TOP_ROW);
    assert.ok(r.rails.some((b) => upper.some((p) => Math.hypot(b.x - p.x, b.z - p.z) < 0.6
      && Math.abs(top(b) - (p.y + AWE_VOM_RAIL_HEIGHT)) < 1e-9)), `Block ${id} vomitory guard`);
  }
});

test('hangs a grey hoop grab handle on both aisle seats of each stepped row', () => {
  const { hoops } = aweRiserBoxes(placements);
  const aisles = aweStandRows(placements).flatMap((row) => row.segments
    .filter((s) => s.kind === 'aisle' && s.w >= 0.8 && !(row.rowIndex >= 12 && row.rowIndex < AWE_VOM_TOP_ROW && s.w > 1.35))
    .map((s) => ({ ...s, y: row.y })));
  assert.equal(hoops.length, aisles.length * 2);
  for (const aisle of aisles) {
    const pair = hoops.filter((h) => Math.hypot(h.x - aisle.x, h.z - aisle.z) < aisle.w / 2 + 0.1 && Math.abs(h.y - aisle.y - 0.5) < 1e-9);
    assert.ok(pair.length >= 2);
  }
  for (const hoop of hoops) assert.ok([hoop.x, hoop.y, hoop.z, hoop.yaw].every(Number.isFinite));
});

test('keeps the white pit barriers clear of every seat and the performance area', () => {
  assert.ok(AWE_BARRIER_HEIGHT < 1.28);
  for (const barrier of AWE_BARRIERS) {
    for (const p of placements) assert.ok(segmentDistance(p.x, p.z, barrier) > 0.3, `${p.sec}-${p.row}-${p.seat}`);
    for (const rect of [AWE_STAGE, AWE_SUBSTAGE, AWE_CATWALK]) {
      for (const f of [0, 0.5, 1]) {
        const point = { x: barrier[0] + (barrier[2] - barrier[0]) * f, z: barrier[1] + (barrier[3] - barrier[1]) * f };
        assert.equal(inside(point, rect), false);
      }
    }
  }
});

test('hangs the show rig over the stage and substage, aimed out at the audience', () => {
  const { trusses, fixtures } = aweShowRig();
  assert.equal(trusses.length, 7);
  assert.ok(fixtures.length >= 40);
  const stageFront = AWE_STAGE.x - AWE_STAGE.depth / 2;
  for (const f of fixtures) {
    assert.ok(f.y > 9 && f.y < AWE_HALL.girderY, `fixture height ${f.y}`);
    assert.ok(Math.abs(Math.hypot(f.dirX, f.dirZ) - 1) < 1e-9);
    if (f.x > stageFront) assert.ok(f.dirX < 0, 'stage fixtures face down the hall');
    else assert.ok((f.x - AWE_SUBSTAGE.x) * f.dirX + f.z * f.dirZ > 0, 'substage fixtures face outward');
  }
});
