import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  AWE_ACCESSIBLE_PLATFORMS, AWE_CATWALK, AWE_FLOOR_BLOCKS, AWE_FLOOR_ROWS,
  AWE_STAGE, AWE_STAND_BLOCKS, AWE_STAND_ROWS, AWE_SUBSTAGE,
  awe, aweBlockTotal, awePlacements, aweRowLabels, aweSeatExists, aweSeatNumbers, aweSeatTotal,
} from '../src/venues/awe.js';
import {
  AWE_PDF_ROWS, AWE_PDF_STAND_TOTAL, AWE_PDF_FLOOR_TOTAL,
  AWE_PDF_SEAT_TOTAL, AWE_PDF_ACCESSIBLE_TOTAL, AWE_PDF_GROSS_TOTAL,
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

test('Rev4 remains registered at the canonical end-stage route in both languages', () => {
  assert.equal(getVenue('awe'), awe);
  assert.equal(resolveLayout(awe, 'end-stage').id, 'end-stage');
  assert.equal(resolveLayout(awe, 'unknown').id, 'end-stage');
  assert.match(awe.subtitle, /AWA-ES-22297-23 Rev4/);
  assert.match(awe.dims, /9,660.*9,668/);
  const localized = getVenueText(TRADITIONAL_CHINESE, awe, resolveLayout(awe, 'end-stage'));
  assert.match(localized.subtitle, /AWA-ES-22297-23 Rev4/);
  assert.match(localized.dims, /9,660.*9,668/);
});

test('each stand block and tier matches the printed capacity table', () => {
  assert.deepEqual(AWE_STAND_BLOCKS.map(({ id }) => id), range(1, 17));
  for (const [index, [upper, lower]] of CAPACITY.entries()) {
    const seats = byBlock(index + 1);
    assert.equal(seats.filter((p) => p.tier === 'Upper Tier').length, upper, `Block ${index + 1} upper`);
    assert.equal(seats.filter((p) => p.tier === 'Lower Tier').length, lower, `Block ${index + 1} lower`);
    assert.equal(aweBlockTotal(index + 1), upper + lower);
  }
  assert.equal(placements.filter((p) => p.tier === 'Upper Tier').length, 3936);
  assert.equal(placements.filter((p) => p.tier === 'Lower Tier').length, 3186);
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

test('excludes grey unsold blocks and the eight unsold lower rows of Block 9', () => {
  for (const id of [1, 17, 'D', 'missing']) {
    assert.deepEqual(aweRowLabels(id), []);
    assert.deepEqual(aweSeatNumbers(id, 'A'), []);
    assert.equal(aweBlockTotal(id), 0);
    assert.equal(aweSeatExists(id, 'A', 1), false);
  }
  assert.deepEqual(aweRowLabels(9), AWE_STAND_ROWS.slice(8));
  for (const row of AWE_STAND_ROWS.slice(0, 8)) assert.deepEqual(aweSeatNumbers(9, row), []);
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

test('counts accessible positions separately from net capacity with unique identities and coordinates', () => {
  assert.equal(aweSeatTotal(), 9660);
  assert.equal(aweSeatTotal({ includeAccessible: true }), 9668);
  assert.equal(AWE_PDF_SEAT_TOTAL, 9660);
  assert.equal(AWE_PDF_ACCESSIBLE_TOTAL, 8);
  assert.equal(AWE_PDF_GROSS_TOTAL, 9668);
  assert.equal(placements.length, 9668);
  assert.equal(new Set(placements.map(({ sec, row, seat }) => `${sec}-${row}-${seat}`)).size, 9668);
  assert.equal(new Set(placements.map(({ x, z }) => `${x.toFixed(3)},${z.toFixed(3)}`)).size, 9668);
  for (const p of placements) {
    assert.ok([p.x, p.y, p.z, p.yaw, p.widthScale].every(Number.isFinite));
    assert.equal(aweSeatExists(p.sec, p.row, p.seat), true);
  }
  for (const rows of Object.values(AWE_PDF_ROWS)) {
    for (const points of Object.values(rows)) assert.deepEqual(points.map(([seat]) => seat), points.map(([seat]) => seat).sort((a, b) => a - b));
  }
});

test('models four wheelchair bays and four helper seats on two raised right-side platforms', () => {
  const accessible = byBlock('WC');
  assert.deepEqual(aweRowLabels('wc'), ['L1']);
  assert.deepEqual(aweSeatNumbers('WC', 'L1'), [1, 2, 3, 4, 7, 8, 9, 10]);
  assert.equal(aweBlockTotal('WC'), 8);
  assert.equal(aweSeatExists('WC', 'L1', 5), false);
  assert.equal(aweSeatExists('WC', 'L1', 6), false);
  assert.deepEqual(aweSeatNumbers('WC', 'A'), []);
  assert.deepEqual(accessible.filter((p) => p.wheelchair).map((p) => p.seat), [2, 3, 8, 9]);
  assert.ok(accessible.every((p) => p.z < at(5, 'Z', 1).z && p.yaw === 0));
  assert.ok(accessible.every((p) => Math.abs(p.y - at(5, 'Z', 1).y - 0.275) < 1e-8));
  for (const platform of AWE_ACCESSIBLE_PLATFORMS) {
    const positions = accessible.filter((p) => inside(p, platform));
    assert.equal(positions.length, 4);
    assert.equal(positions.filter((p) => p.wheelchair).length, 2);
  }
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

test('builds searchable accessible markers, finite labels, and one pickable stage mesh without WebGL', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true, value: { createElement: () => ({ getContext: () => ({ fillText() {} }) }) },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'document', original);
    else delete globalThis.document;
  });
  const scene = new THREE.Scene();
  const model = awe.build({ scene });
  assert.equal(model.seats.count, 9668);
  assert.equal(model.seatIndex.size, 9668);
  assert.equal(model.labelGroup.children.length, 19);
  assert.equal(model.wpMeshes.length, 2);
  assert.ok(model.stage.isMesh);
  const matrix = new THREE.Matrix4();
  const scale = new THREE.Vector3();
  for (const p of byBlock('WC')) {
    const id = model.seatIndex.get(`WC-L1-${p.seat}`);
    model.seats.getMatrixAt(id, matrix);
    scale.setFromMatrixScale(matrix);
    assert.ok(p.wheelchair ? scale.y < 0.05 : scale.y === 1);
  }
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
