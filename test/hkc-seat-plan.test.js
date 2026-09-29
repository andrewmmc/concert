import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ROW_LIMITS_BY_GATE,
  WHEELCHAIR_PLATFORMS,
  hkcStandPlacements,
  platformCenterAngle,
  radialAisleAngle,
  seatExistsOnPlan,
  standSeatPositionInBlock,
} from '../src/venues/hkc.js';

const DEG = Math.PI / 180;
const nextAisle = (aisle) => aisle === 79 ? 40 : aisle + 1;
const countSeats = (gate, rows, seats, layout) => {
  let total = 0;
  for (let row = rows[0]; row <= rows[1]; row++) {
    for (let seat = seats[0]; seat <= seats[1]; seat++) {
      total += Number(seatExistsOnPlan(gate, row, seat, layout));
    }
  }
  return total;
};
// A block holds the 80s of its lower aisle's gate and the 90s of its higher
// aisle's gate.
const blockTotal = (lowGate, highGate, rows, layout) =>
  countSeats(lowGate, rows, [81, 89], layout) + countSeats(highGate, rows, [90, 98], layout);

test('uses the PDF row limits for each gate', () => {
  assert.deepEqual(ROW_LIMITS_BY_GATE[0], [39, 36, 36, 36, 36, 36, 36, 36, 39, 39]);
  assert.deepEqual(ROW_LIMITS_BY_GATE[1], [39, 36, 36, 36, 36, 36, 36, 36, 39, 39]);
  assert.deepEqual(ROW_LIMITS_BY_GATE[2], [39, 36, 33, 34, 34, 34, 33, 36, 39, 39]);
  assert.deepEqual(ROW_LIMITS_BY_GATE[3], [39, 36, 36, 36, 36, 36, 36, 36, 39, 39]);
});

test('anchors the eleven wheelchair platforms at their plan blocks', () => {
  assert.deepEqual(
    WHEELCHAIR_PLATFORMS.map(({ id, aisle }) => [id, aisle]).sort((a, b) => a[0] - b[0]),
    [[1, 62], [2, 66], [3, 72], [4, 74], [5, 76], [6, 42], [7, 44], [8, 46], [9, 52], [10, 54], [11, 56]],
  );
});

test('rejects coordinates outside the official seat-number domain', () => {
  const invalidSeats = [
    [39, 1, 90], [80, 1, 90],
    [40, 0, 90], [40, 40, 90],
    [40, 1, 80], [40, 1, 99],
    [40.5, 1, 90], [40, 1.5, 90], [40, 1, 90.5],
  ];

  for (const coordinates of invalidSeats) {
    assert.equal(seatExistsOnPlan(...coordinates), false, coordinates.join('-'));
  }
});

test('matches every lower-tier block total printed on the centre-stage plan', () => {
  const expected = [
    [55, 195, 169, 195, 55],
    [55, 195, 169, 195, 55],
    [35, 179, 159, 179, 55],
    [55, 171, 169, 171, 55],
  ];
  for (let side = 0; side < 4; side++) {
    const base = 40 + side * 10;
    const totals = [2, 3, 4, 5, 6].map((offset) => blockTotal(base + offset, base + offset + 1, [1, 15]));
    assert.deepEqual(totals, expected[side], `side ${base}`);
    const nextBase = 40 + ((side + 1) % 4) * 10;
    assert.equal(blockTotal(base + 7, nextBase + 2, [1, 15]), 68, `corner after aisle ${base + 7}`);
  }
});

test('matches the rows 16-20 block totals on every side', () => {
  for (let base = 40; base <= 70; base += 10) {
    const totals = [1, 2, 3, 4, 5, 6, 7].map((offset) => blockTotal(base + offset, base + offset + 1, [16, 20]));
    assert.deepEqual(totals, [36, 28, 43, 24, 43, 28, 36], `side ${base}`);
  }
});

test('compact platform blocks seat rows 9-13 only', () => {
  // WP6 fills rows 14-15 of the block between aisles 42 and 43.
  assert.equal(seatExistsOnPlan(43, 8, 90), false);
  assert.equal(seatExistsOnPlan(42, 8, 89), false);
  assert.equal(seatExistsOnPlan(43, 9, 94), true);
  assert.equal(seatExistsOnPlan(43, 9, 95), false);
  assert.equal(seatExistsOnPlan(43, 11, 95), true);
  assert.equal(seatExistsOnPlan(42, 11, 84), false);
  assert.equal(seatExistsOnPlan(42, 12, 84), true);
  assert.equal(seatExistsOnPlan(42, 14, 89), false);
  assert.equal(seatExistsOnPlan(43, 14, 90), false);
});

test('central platform blocks keep rows 1-13 in front of the platform', () => {
  assert.equal(seatExistsOnPlan(45, 1, 96), true);
  assert.equal(seatExistsOnPlan(45, 1, 97), false);
  assert.equal(seatExistsOnPlan(44, 13, 84), true);
  assert.equal(seatExistsOnPlan(44, 14, 84), false);
  assert.equal(seatExistsOnPlan(45, 15, 90), false);
});

test('corner blocks pair the last straight gate with the next side', () => {
  // Between Red aisle 47 and Blue aisle 52: gate 47's 80s and gate 52's 90s.
  assert.equal(seatExistsOnPlan(47, 8, 89), false);
  assert.equal(seatExistsOnPlan(47, 9, 87), true);
  assert.equal(seatExistsOnPlan(47, 9, 86), false);
  assert.equal(seatExistsOnPlan(47, 15, 84), true);
  assert.equal(seatExistsOnPlan(52, 9, 92), true);
  assert.equal(seatExistsOnPlan(52, 9, 93), false);
  assert.equal(seatExistsOnPlan(52, 15, 96), true);
  // Corner gate 42 takes its 90s from the Yellow corner block.
  assert.equal(seatExistsOnPlan(42, 12, 94), true);
  // Gates 48-51 have no lower-tier seats.
  for (let gate = 48; gate <= 51; gate++) {
    assert.equal(countSeats(gate, [1, 15], [81, 98]), 0, `gate ${gate}`);
  }
});

test('follows the irregular Green lower blocks around the vomitory', () => {
  assert.equal(seatExistsOnPlan(65, 13, 86), true);
  assert.equal(seatExistsOnPlan(65, 13, 87), false);
  assert.equal(seatExistsOnPlan(65, 14, 89), false);
  assert.equal(seatExistsOnPlan(66, 14, 98), true);
  assert.equal(seatExistsOnPlan(64, 13, 92), false);
  assert.equal(seatExistsOnPlan(64, 13, 93), true);
  assert.equal(seatExistsOnPlan(63, 15, 81), true);
  assert.equal(countSeats(64, [11, 11], [81, 89]) + countSeats(65, [11, 11], [90, 98]), 0);
  assert.equal(seatExistsOnPlan(65, 12, 90), true);
  assert.equal(seatExistsOnPlan(65, 12, 91), false);
  assert.equal(seatExistsOnPlan(64, 12, 82), true);
  // WP1's small (35) block starts at row 11.
  assert.equal(seatExistsOnPlan(62, 10, 89), false);
  assert.equal(seatExistsOnPlan(62, 11, 85), true);
  assert.equal(seatExistsOnPlan(63, 11, 95), true);
});

test('narrows the Yellow straight blocks to ten seats in rows 1-8', () => {
  assert.equal(seatExistsOnPlan(76, 6, 93), true);
  assert.equal(seatExistsOnPlan(76, 6, 94), true);
  assert.equal(seatExistsOnPlan(76, 6, 95), false);
  assert.equal(seatExistsOnPlan(75, 6, 84), false);
  assert.equal(seatExistsOnPlan(75, 6, 85), true);
  assert.equal(seatExistsOnPlan(75, 9, 84), true);
});

test('applies the PDF seat-number ranges in rows 16-20', () => {
  assert.equal(seatExistsOnPlan(44, 16, 93), true);
  assert.equal(seatExistsOnPlan(44, 16, 94), false);
  assert.equal(seatExistsOnPlan(44, 18, 94), true);
  assert.equal(seatExistsOnPlan(45, 18, 90), false);
  assert.equal(seatExistsOnPlan(45, 19, 95), true);
  assert.equal(seatExistsOnPlan(42, 20, 81), true);
  assert.equal(seatExistsOnPlan(47, 20, 98), true);
  assert.equal(seatExistsOnPlan(47, 19, 97), false);
  assert.equal(seatExistsOnPlan(41, 16, 88), true);
  assert.equal(seatExistsOnPlan(41, 16, 87), false);
});

test('packs shortened 8X and 9X ranges together in their area halves', () => {
  const lowCount = 6;
  const highCount = 7;

  assert.equal(standSeatPositionInBlock(89, lowCount, highCount), 0.5 / (lowCount * 2));
  assert.equal(standSeatPositionInBlock(84, lowCount, highCount), 0.5 - 0.5 / (lowCount * 2));
  assert.equal(standSeatPositionInBlock(96, lowCount, highCount), 0.5 + 0.5 / (highCount * 2));
  assert.equal(standSeatPositionInBlock(90, lowCount, highCount), 1 - 0.5 / (highCount * 2));

  for (let seat = 84; seat <= 89; seat++) {
    assert.ok(
      standSeatPositionInBlock(seat, lowCount, highCount) < 0.5,
      `seat ${seat} remains in the lower area's half`,
    );
  }
  for (let seat = 90; seat <= 96; seat++) {
    assert.ok(
      standSeatPositionInBlock(seat, lowCount, highCount) > 0.5,
      `seat ${seat} remains in the higher area's half`,
    );
  }
});

test('shortens straight and corner blocks at their actual outer rows', () => {
  assert.equal(seatExistsOnPlan(65, 34, 90), true);
  assert.equal(seatExistsOnPlan(65, 35, 90), false);
  assert.equal(seatExistsOnPlan(44, 36, 89), true);
  assert.equal(seatExistsOnPlan(45, 36, 90), false);
  assert.equal(seatExistsOnPlan(44, 37, 89), false);
  assert.equal(seatExistsOnPlan(40, 39, 90), true);
  assert.equal(seatExistsOnPlan(40, 39, 98), false);
});

test('matches all forty upper-block totals printed in the PDF', () => {
  const expected = [
    [188, 154, 214, 224, 203, 224, 214, 154, 188, 205],
    [188, 154, 214, 224, 204, 224, 214, 154, 188, 205],
    [186, 152, 169, 182, 182, 182, 169, 152, 186, 199],
    [186, 154, 214, 224, 204, 224, 214, 154, 187, 205],
  ];

  for (let gate = 0; gate < expected.length; gate++) {
    for (let offset = 0; offset < expected[gate].length; offset++) {
      const aisle = 40 + gate * 10 + offset;
      assert.equal(blockTotal(aisle, nextAisle(aisle), [21, 39]), expected[gate][offset], `block after aisle ${aisle}`);
    }
  }
});

test('totals the centre-stage and end-stage stands by tier', () => {
  const byTier = (layout) => {
    const tiers = [0, 0, 0];
    for (let gate = 40; gate <= 79; gate++) {
      tiers[0] += countSeats(gate, [1, 15], [81, 98], layout);
      tiers[1] += countSeats(gate, [16, 20], [81, 98], layout);
      tiers[2] += countSeats(gate, [21, 39], [81, 98], layout);
    }
    return tiers;
  };
  assert.deepEqual(byTier('center-stage'), [2838, 952, 7662]);
  // The end stage withdraws the retractable rows 1-8 on all four sides.
  assert.deepEqual(byTier('end-stage'), [1638, 952, 7662]);
  assert.equal(countSeats(44, [1, 8], [81, 98], 'end-stage'), 0);
  assert.equal(seatExistsOnPlan(44, 9, 89, 'end-stage'), true);
});

test('places every stand seat exactly once', () => {
  for (const [layout, total] of [['center-stage', 11452], ['end-stage', 10252]]) {
    const placements = hkcStandPlacements(layout);
    assert.equal(placements.length, total);
    assert.equal(new Set(placements.map((p) => `${p.sec}-${p.row}-${p.seat}`)).size, total);
  }
});

test('orders lower-tier seats from 89 at the lower aisle to 90 at the higher', () => {
  const row = hkcStandPlacements()
    .filter((p) => p.row === 1 && (p.sec === 43 && p.seat <= 89 || p.sec === 44 && p.seat >= 90))
    .sort((a, b) => a.x - b.x);
  // On the Red side (-Z) aisle numbers increase towards +X.
  assert.deepEqual(row.map((p) => p.seat), [89, 88, 87, 86, 85, 84, 96, 95, 94, 93, 92, 91, 90]);
});

test('centres the aisles and platforms on each side axis', () => {
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≈ ${expected}`);
  close((radialAisleAngle(44) + radialAisleAngle(45)) / 2, 270 * DEG);
  close(radialAisleAngle(49) + 4.5 * DEG, 315 * DEG);
  close(platformCenterAngle(44), 270 * DEG);
  close(platformCenterAngle(74), 180 * DEG);
  close(platformCenterAngle(42) + platformCenterAngle(46), 540 * DEG);
});
