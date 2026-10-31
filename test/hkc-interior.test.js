import assert from 'node:assert/strict';
import test from 'node:test';

import {
  INTERIOR,
  VOMITORIES,
  hkc,
  hkcAisleSteps,
  seatExistsOnPlan,
} from '../src/venues/hkc.js';

const gateHasSeat = (aisle, row, layout, seats = [81, 98]) => {
  for (let seat = seats[0]; seat <= seats[1]; seat++) {
    if (seatExistsOnPlan(aisle, row, seat, layout)) return true;
  }
  return false;
};
const angleGap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

test('places twelve vomitories through rows 16-18 of the inner upper tier', () => {
  assert.equal(VOMITORIES.length, 12);
  for (const { low, high, rows } of VOMITORIES) {
    assert.deepEqual(rows, [16, 18]);
    for (let row = 16; row <= 18; row++) {
      assert.equal(gateHasSeat(low, row, 'center-stage', [81, 89]), false, `${low} row ${row}`);
      assert.equal(gateHasSeat(high, row, 'center-stage', [90, 98]), false, `${high} row ${row}`);
    }
    assert.ok(gateHasSeat(low, 19, 'center-stage', [81, 89]) || gateHasSeat(high, 19, 'center-stage', [90, 98]));
  }
});

test('lays aisle stairs only beside seats of the aisle gate', () => {
  for (const layout of ['center-stage', 'end-stage']) {
    const steps = hkcAisleSteps(layout);
    assert.ok(steps.length > 1000);
    for (const { aisle, row } of steps) assert.ok(gateHasSeat(aisle, row, layout), `${aisle}/${row}`);
    const keys = new Set(steps.map(({ aisle, row }) => `${aisle}-${row}`));
    assert.equal(keys.size, steps.length);
  }
  assert.ok(hkcAisleSteps('center-stage').some(({ row }) => row <= 8));
  assert.ok(hkcAisleSteps('end-stage').every(({ row }) => row >= 9));
});

test('stops the aisle half-steps at the last row of each tier', () => {
  for (const { row, halfStep } of hkcAisleSteps('center-stage')) {
    if ([13, 15, 20, 39].includes(row)) assert.equal(halfStep, 0);
    else assert.ok(halfStep > 0, `row ${row}`);
  }
});

test('hangs the 6.72 m × 3.84 m LED displays at the four corners', () => {
  assert.equal(INTERIOR.screen.w, 6.72);
  assert.equal(INTERIOR.screen.h, 3.84);
  assert.equal(INTERIOR.cornerAngles.length, 4);
  for (const angle of INTERIOR.cornerAngles) {
    const nearest = Math.min(...hkc.sides.map((side) => angleGap(angle, side.center)));
    assert.ok(Math.abs(nearest - Math.PI / 4) < 1e-9);
  }
});

test('keeps the space frame above the 23 m arena clearance', () => {
  assert.equal(INTERIOR.ceilingY, 23);
  assert.ok(INTERIOR.deckY > INTERIOR.ceilingY);
  assert.ok(INTERIOR.screen.y + INTERIOR.screen.h / 2 < INTERIOR.ceilingY + 0.5);
});
