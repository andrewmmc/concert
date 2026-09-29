import assert from 'node:assert/strict';
import test from 'node:test';

import {
  END_STAGE_FLOOR_BLOCKS,
  END_STAGE_FLOOR_WZ,
  END_STAGE_STAGE,
  FLOOR_ROW_LETTERS,
  floorBlockSeatNumbers,
  hkc,
} from '../src/venues/hkc.js';

const blockExtent = (block) => ({
  x0: block.x - (block.seats - 1) * block.seatPitch / 2,
  x1: block.x + (block.seats - 1) * block.seatPitch / 2,
  z0: block.z,
  z1: block.z + (block.rows - 1) * block.rowPitch,
});

test('end-stage layout is registered and selectable', () => {
  const layout = hkc.layouts.find((l) => l.id === 'end-stage');
  assert.ok(layout);
  assert.equal(layout.zh, '三面台');
  assert.equal(layout.comingSoon, undefined);
});

test('floor blocks use Brown Gate aisles 62-67, descending towards Blue', () => {
  const gates = new Set();
  for (const block of END_STAGE_FLOOR_BLOCKS) {
    gates.add(block.gateHigh);
    gates.add(block.gateLow);
    assert.equal(block.gateHigh, block.gateLow + 1, 'each block straddles two aisles');
  }
  assert.deepEqual([...gates].sort((a, b) => a - b), [62, 63, 64, 65, 66, 67]);
  const middleBank = END_STAGE_FLOOR_BLOCKS.filter((b) => b.rowOffset === 7).sort((a, b) => a.x - b.x);
  assert.deepEqual(middleBank.map((b) => b.gateHigh), [67, 66, 65, 64, 63]);
});

test('floor banks match the plan: 3 blocks AA-AG, then 5 blocks A-J and K-S', () => {
  const byBank = (offset) => END_STAGE_FLOOR_BLOCKS.filter((b) => b.rowOffset === offset);
  assert.equal(byBank(0).length, 3);
  assert.equal(byBank(7).length, 5);
  assert.equal(byBank(17).length, 5);
  for (const block of byBank(0)) assert.equal(block.seats, 12, 'back bank blocks are 12 seats wide');
  for (const block of byBank(7).concat(byBank(17))) {
    const side = block.gateHigh === 67 || block.gateLow === 62;
    assert.equal(block.seats, side ? 10 : 12, 'outer blocks are 10 seats, centre blocks 12');
  }
});

test('the stage stands at the Red Gate end with the floor in front of it', () => {
  const stageFront = END_STAGE_STAGE.z + END_STAGE_STAGE.d / 2;
  assert.ok(END_STAGE_STAGE.z < 0, 'stage towards the Red Gate (-Z)');
  // With rows 1-8 withdrawn the floor reaches row 9 (ring 28.9 m); keep
  // every block inside that ring, clear of the stage.
  const inside = (x, z) => (Math.abs(x) / 28.4) ** 3.2 + (Math.abs(z) / 28.4) ** 3.2 < 1;
  for (const block of END_STAGE_FLOOR_BLOCKS) {
    const { x0, x1, z0, z1 } = blockExtent(block);
    assert.ok(z0 > stageFront, `block ${block.gateHigh}/${block.gateLow} clears the stage`);
    for (const x of [x0, x1]) for (const z of [z0, z1]) assert.ok(inside(x, z), `corner ${x},${z} on the floor`);
  }
});

test('floor row lettering follows the plan: AA-AG back bank, A-J and K-S banks', () => {
  assert.deepEqual(FLOOR_ROW_LETTERS.slice(0, 7), ['AA', 'AB', 'AC', 'AD', 'AE', 'AF', 'AG']);
  assert.deepEqual(FLOOR_ROW_LETTERS.slice(7), [...'ABCDEFGHIJKLMNOPQRS']);
  for (const block of END_STAGE_FLOOR_BLOCKS) {
    const first = FLOOR_ROW_LETTERS[block.rowOffset];
    const last = FLOOR_ROW_LETTERS[block.rowOffset + block.rows - 1];
    if (block.rowOffset === 0) {
      assert.equal(first, 'AA');
      assert.equal(last, 'AG');
    } else if (block.rowOffset === 7) {
      assert.equal(first, 'A');
      assert.equal(last, 'J');
    } else {
      assert.equal(first, 'K');
      assert.equal(last, 'S');
    }
  }
});

test('floor seat numbers run 90s then 80s from the Yellow side', () => {
  assert.deepEqual(floorBlockSeatNumbers(12), [90, 91, 92, 93, 94, 95, 84, 85, 86, 87, 88, 89]);
  assert.deepEqual(floorBlockSeatNumbers(10), [90, 91, 92, 93, 94, 85, 86, 87, 88, 89]);
});

test('column totals match the plan totals (312) and (190)', () => {
  const columnTotal = (seats, columns) => END_STAGE_FLOOR_BLOCKS
    .filter((b) => b.seats === seats)
    .reduce((sum, b) => sum + b.rows * b.seats, 0) / columns;
  assert.equal(columnTotal(12, 3), 312); // three 12-seat columns
  assert.equal(columnTotal(10, 2), 190); // two 10-seat side columns
});

test('floor seating totals 1316 seats', () => {
  const total = END_STAGE_FLOOR_BLOCKS.reduce((sum, b) => sum + b.rows * b.seats, 0);
  assert.equal(total, 1316);
});

test('two WZ zones flank the back bank without overlapping seats', () => {
  assert.equal(END_STAGE_FLOOR_WZ.length, 2);
  for (const zone of END_STAGE_FLOOR_WZ) {
    for (const block of END_STAGE_FLOOR_BLOCKS) {
      const { x0, x1, z0, z1 } = blockExtent(block);
      const overlapX = zone.x + zone.w / 2 > x0 && zone.x - zone.w / 2 < x1;
      const overlapZ = zone.z + zone.d / 2 > z0 && zone.z - zone.d / 2 < z1;
      assert.ok(!(overlapX && overlapZ), `zone at x ${zone.x} overlaps a seat block`);
    }
  }
});
