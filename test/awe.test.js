import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';

import {
  AWE_FLOOR_BLOCKS,
  AWE_FLOOR_ROWS,
  AWE_STAGE,
  AWE_STAND_BLOCKS,
  AWE_STAND_ROWS,
  awe,
  aweBlockTotal,
  awePlacements,
  aweRowLabels,
  aweSeatExists,
  aweSeatNumbers,
  aweSeatTotal,
} from '../src/venues/awe.js';
import { AWE_PDF_ROWS, AWE_PDF_SEAT_TOTAL } from '../src/venues/awe-seat-data.js';
import { getVenue, resolveLayout } from '../src/venues/index.js';

const SIDE_18 = [...Array(12).fill(18), ...Array(5).fill(12), ...Array(7).fill(18)];
const SIDE_15_18 = [...Array(12).fill(18), ...Array(5).fill(15), ...Array(7).fill(18)];
const SIDE_24 = [...Array(12).fill(24), ...Array(5).fill(18), ...Array(7).fill(24)];
const SIDE_NOTCH = [...Array(6).fill(15), ...Array(6).fill(24), ...Array(5).fill(18), ...Array(7).fill(24)];
const CORNER_SIDE = [11, 11, 9, 10, 10, 11, 12, 12, 13, 13, 14, 15, 11, 12, 13, 13, 13, 20, 18, 19, 20, 20, 20, 21];

const EXPECTED_ROW_COUNTS = {
  1: SIDE_18,
  2: SIDE_15_18,
  3: SIDE_24,
  4: SIDE_NOTCH,
  5: SIDE_24,
  6: SIDE_24,
  7: CORNER_SIDE,
  8: [6, 7, 10, 11, 10, 13, 11, 18, 19, 27, 30, 31, 30, 31, 34, 33, 35, 44, 45, 46, 49, 51, 53, 54],
  9: [...Array(12).fill(35), ...Array(5).fill(24), ...Array(7).fill(36)],
  10: [7, 7, 9, 10, 10, 12, 11, 17, 18, 26, 29, 30, 30, 31, 34, 33, 35, 44, 45, 46, 49, 51, 53, 55],
  11: CORNER_SIDE,
  12: SIDE_24,
  13: SIDE_24,
  14: SIDE_NOTCH,
  15: SIDE_24,
  16: SIDE_15_18,
  17: SIDE_18,
  A: Array(20).fill(50),
  B: Array(20).fill(50),
  C: Array(20).fill(46),
  D: [46, 46, 46, 46, 46, 46, 46, 46, 42, 38, 28, 28],
};

const placements = awePlacements();
const byBlock = (id) => placements.filter((placement) => placement.sec === id);
const at = (id, row, seat) =>
  placements.find((placement) => placement.sec === id && placement.row === row && placement.seat === seat);
const mean = (seats, key) => seats.reduce((sum, seat) => sum + seat[key], 0) / seats.length;

test('AWE is registered at the end-stage route', () => {
  assert.equal(getVenue('awe'), awe);
  assert.equal(resolveLayout(awe, 'end-stage').id, 'end-stage');
  assert.equal(resolveLayout(awe, 'unknown').id, 'end-stage');
});

test('models every block printed on AWA-ES-16 Draft 02', () => {
  assert.deepEqual(
    AWE_STAND_BLOCKS.map((block) => block.id),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17],
  );
  assert.deepEqual(AWE_FLOOR_BLOCKS.map((block) => block.id), ['A', 'B', 'C', 'D']);
  assert.match(awe.dims, /12,186 PDF seats/);
});

test('uses ticket-style row letters without I or O', () => {
  assert.equal(AWE_STAND_ROWS.length, 24);
  assert.deepEqual(aweRowLabels(9), AWE_STAND_ROWS);
  assert.equal(AWE_STAND_ROWS[11], 'M');
  assert.equal(AWE_STAND_ROWS[12], 'N');
  assert.equal(AWE_STAND_ROWS.at(-1), 'Z');
  assert.ok(!AWE_STAND_ROWS.includes('I'));
  assert.ok(!AWE_STAND_ROWS.includes('O'));

  for (const block of ['A', 'B', 'C']) {
    assert.deepEqual(aweRowLabels(block), AWE_FLOOR_ROWS);
  }
  assert.deepEqual(aweRowLabels('D'), AWE_FLOOR_ROWS.slice(0, 12));
  assert.deepEqual(aweRowLabels('missing'), []);
});

test('locks every block row to the seat cells drawn on the PDF', () => {
  for (const [block, expected] of Object.entries(EXPECTED_ROW_COUNTS)) {
    const actual = aweRowLabels(block).map((row) => aweSeatNumbers(block, row).length);
    assert.deepEqual(actual, expected, `Block ${block}`);
    assert.deepEqual(AWE_PDF_ROWS[block].map((row) => row.length), expected, `PDF Block ${block}`);
  }
});

test('reproduces the mirrored block totals on both long sides', () => {
  for (const [left, right] of [[1, 17], [2, 16], [3, 15], [4, 14], [5, 13], [6, 12], [7, 11]]) {
    assert.equal(aweBlockTotal(left), aweBlockTotal(right), `Blocks ${left} and ${right}`);
  }
  assert.equal(aweBlockTotal(1), 402);
  assert.equal(aweBlockTotal(4), 492);
  assert.equal(aweBlockTotal(8), 698);
  assert.equal(aweBlockTotal(9), 792);
  assert.equal(aweBlockTotal(10), 692);
  assert.equal(aweBlockTotal('A') + aweBlockTotal('B') + aweBlockTotal('C') + aweBlockTotal('D'), 3424);
});

test('respects stair openings, the Block B notch and tapered floor rows', () => {
  assert.equal(aweSeatNumbers(1, 'M').length, 18);
  assert.equal(aweSeatNumbers(1, 'N').length, 12);
  assert.equal(aweSeatNumbers(1, 'S').length, 12);
  assert.equal(aweSeatNumbers(1, 'T').length, 18);
  assert.equal(aweSeatNumbers(4, 'F').length, 15);
  assert.equal(aweSeatNumbers(4, 'G').length, 24);
  assert.equal(aweSeatNumbers(9, 'M').length, 35);
  assert.equal(aweSeatNumbers(9, 'N').length, 24);
  assert.equal(aweSeatNumbers('D', 'J').length, 42);
  assert.equal(aweSeatNumbers('D', 'M').length, 28);
  assert.equal(aweSeatNumbers('D', 'N').length, 0);
});

test('validates exact seat boundaries', () => {
  assert.equal(aweSeatExists(1, 'A', 18), true);
  assert.equal(aweSeatExists(1, 'A', 19), false);
  assert.equal(aweSeatExists(4, 'A', 15), true);
  assert.equal(aweSeatExists(4, 'A', 16), false);
  assert.equal(aweSeatExists(8, 'Z', 54), true);
  assert.equal(aweSeatExists(8, 'Z', 55), false);
  assert.equal(aweSeatExists(10, 'Z', 55), true);
  assert.equal(aweSeatExists('A', 'V', 50), true);
  assert.equal(aweSeatExists('C', 'V', 47), false);
  assert.equal(aweSeatExists('D', 'M', 28), true);
  assert.equal(aweSeatExists('D', 'N', 1), false);
});

test('places one seat per drawn cell', () => {
  const positions = new Set(placements.map(({ x, z }) => `${x.toFixed(3)},${z.toFixed(3)}`));
  const keys = new Set(placements.map(({ sec, row, seat }) => `${sec}-${row}-${seat}`));
  assert.equal(AWE_PDF_SEAT_TOTAL, 12186);
  assert.equal(aweSeatTotal(), AWE_PDF_SEAT_TOTAL);
  assert.equal(placements.length, AWE_PDF_SEAT_TOTAL);
  assert.equal(positions.size, AWE_PDF_SEAT_TOTAL);
  assert.equal(keys.size, AWE_PDF_SEAT_TOTAL);
});

test('keeps each block on its printed side of the arena', () => {
  for (const id of [1, 2, 3, 4, 5, 6, 7]) assert.ok(byBlock(id).every((seat) => seat.z < 0));
  for (const id of [11, 12, 13, 14, 15, 16, 17]) assert.ok(byBlock(id).every((seat) => seat.z > 0));
  assert.ok(byBlock(8).every((seat) => seat.x < 0 && seat.z < 0));
  assert.ok(byBlock(9).every((seat) => seat.x < 0));
  assert.ok(byBlock(10).every((seat) => seat.x < 0 && seat.z > 0));

  const meanX = (id) => mean(byBlock(id), 'x');
  for (let id = 1; id < 7; id++) assert.ok(meanX(id) > meanX(id + 1), `Block ${id}`);
  for (let id = 11; id < 17; id++) assert.ok(meanX(id) < meanX(id + 1), `Block ${id}`);
});

test('numbers seats from the end nearest the previous block', () => {
  assert.ok(at(1, 'A', 1).x > at(1, 'A', 18).x);
  assert.ok(at(7, 'Z', 1).x > at(7, 'Z', 21).x);
  assert.ok(at(9, 'A', 1).z < at(9, 'A', 35).z);
  assert.ok(at(11, 'Z', 1).x < at(11, 'Z', 21).x);
  assert.ok(at(17, 'A', 1).x < at(17, 'A', 18).x);

  const lastOf7 = at(7, 'Z', 21);
  const firstOf9 = at(9, 'Z', 1);
  const block8 = byBlock(8).filter((seat) => seat.row === 'Z');
  const first8 = block8.find((seat) => seat.seat === 1);
  const last8 = block8.find((seat) => seat.seat === block8.length);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  assert.ok(dist(first8, lastOf7) < dist(last8, lastOf7));
  assert.ok(dist(last8, firstOf9) < dist(first8, firstOf9));

  const lastOf9 = at(9, 'Z', 36);
  const block10 = byBlock(10).filter((seat) => seat.row === 'Z');
  assert.ok(dist(block10.find((seat) => seat.seat === 1), lastOf9) <
    dist(block10.find((seat) => seat.seat === 55), lastOf9));
});

test('numbers rows outward from the arena through both tiers', () => {
  assert.ok(Math.abs(at(1, 'A', 1).z) < Math.abs(at(1, 'M', 1).z));
  assert.ok(Math.abs(at(1, 'M', 1).z) < Math.abs(at(1, 'N', 1).z));
  assert.ok(Math.abs(at(1, 'N', 1).z) < Math.abs(at(1, 'Z', 1).z));
  assert.ok(at(9, 'A', 1).x > at(9, 'Z', 1).x);
  assert.equal(at(1, 'M', 1).tier, 'Lower Tier');
  assert.equal(at(1, 'N', 1).tier, 'Upper Tier');
  assert.equal(at('A', 'A', 1).tier, 'Arena Floor');
});

test('keeps the nonuniform PDF aisle gaps instead of filling them', () => {
  const row = byBlock(3).filter((seat) => seat.row === 'A').sort((a, b) => a.seat - b.seat);
  const gaps = row.slice(1).map((seat, index) => Math.abs(seat.x - row[index].x));
  assert.ok(Math.max(...gaps) > Math.min(...gaps) * 3);
});

test('places floor Blocks A-D in stage-to-rear order', () => {
  const meanX = (id) => mean(byBlock(id), 'x');
  assert.ok(meanX('A') > meanX('B'));
  assert.ok(meanX('B') > meanX('C'));
  assert.ok(meanX('C') > meanX('D'));
  for (const block of ['A', 'B', 'C', 'D']) {
    assert.ok(byBlock(block).every((seat) => seat.yaw === Math.PI / 2));
  }
});

test('places floor rows and seat numbers toward the printed stage', () => {
  assert.ok(at('A', 'A', 1).x > at('A', 'V', 1).x);
  assert.ok(at('A', 'A', 1).z < at('A', 'A', 50).z);
  assert.ok(at('A', 'A', 1).x < AWE_STAGE.x - AWE_STAGE.depth / 2);
});

test('uses the plan-aligned default view', () => {
  const center = (id) => new THREE.Vector3(mean(byBlock(id), 'x'), 0, mean(byBlock(id), 'z'));
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 800);
  camera.position.set(...awe.defaultCamera.position);
  camera.lookAt(new THREE.Vector3(...awe.defaultCamera.target));
  camera.updateMatrixWorld();

  const block1 = center(1).project(camera);
  const block2 = center(2).project(camera);
  const block16 = center(16).project(camera);
  const block17 = center(17).project(camera);
  const stage = new THREE.Vector3(AWE_STAGE.x, 0, AWE_STAGE.z).project(camera);

  assert.ok(block1.x > block2.x);
  assert.ok(block17.x > block16.x);
  assert.ok(block1.y > block17.y);
  assert.ok(stage.x > block1.x);
  for (const point of [center(9), center(1), center(17)]) {
    const projected = point.project(camera);
    assert.ok(Math.abs(projected.x) < 1 && Math.abs(projected.y) < 1);
  }
});

test('stand seats face inward and rise through both PDF tiers', () => {
  assert.equal(at(1, 'A', 1).yaw, 0);
  assert.equal(at(9, 'A', 1).yaw, Math.PI / 2);
  assert.equal(at(17, 'A', 1).yaw, Math.PI);
  assert.equal(at(8, 'A', 1).yaw, Math.PI / 4);
  assert.equal(at(8, 'Z', 54).yaw, Math.PI / 2);
  assert.equal(at(10, 'Z', 1).yaw, Math.PI / 2);
  assert.equal(at(10, 'A', 7).yaw, Math.PI * 0.75);
  assert.ok(at(4, 'M', 1).y > at(4, 'A', 1).y);
  assert.ok(at(4, 'N', 1).y > at(4, 'M', 1).y);
  assert.ok(at(4, 'Z', 1).y > at(4, 'N', 1).y);
});

test('uses one seating colour for the venue plan', () => {
  assert.deepEqual(awe.sides, [{ color: '#ff999a', name: 'Seating' }]);
  assert.ok(placements.every((placement) => placement.color === '#ff999a'));
});
