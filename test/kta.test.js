import assert from 'node:assert/strict';
import test from 'node:test';

import {
  KTA_BOWL_SECTIONS,
  KTA_FLOOR_BLOCKS,
  KTA_HALL,
  KTA_OMITTED_ROWS,
  KTA_RUNWAY,
  KTA_SEAT_MOSAIC,
  KTA_STAGE,
  kta,
  ktaIsRestrictedView,
  ktaShowRig,
  ktaStandRows,
  ktaBowlPlacement,
  ktaIsWheelchairSeat,
  ktaPlacements,
  ktaRowLabels,
  ktaSeatExists,
  ktaSeatNumbers,
  ktaSeatTotal,
} from '../src/venues/kta.js';
import { getVenue, resolveLayout } from '../src/venues/index.js';

const closeTo = (actual, expected, tolerance = 1e-9) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≉ ${expected}`);
};
const range = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i);
const section = (id) => KTA_BOWL_SECTIONS.find((candidate) => candidate.id === id);
const placement = (placements, sec, row, seat) =>
  placements.find((p) => p.sec === sec && p.row === row && p.seat === seat);

test('KTA is registered at the end-stage route', () => {
  assert.equal(getVenue('kta'), kta);
  assert.equal(resolveLayout(kta, 'end-stage').id, 'end-stage');
  assert.equal(resolveLayout(kta, 'unknown').id, 'end-stage');
});

test('matches the bowl and floor blocks shown by the reference plans', () => {
  assert.deepEqual(
    KTA_BOWL_SECTIONS.map((candidate) => candidate.id),
    [102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 207, 208],
  );
  assert.deepEqual(KTA_FLOOR_BLOCKS.map((block) => block.id), ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J']);
  for (const id of [102, 103, 104, 105, 106]) assert.equal(section(id).stand, 'north');
  for (const id of [109, 110, 111, 112, 113]) assert.equal(section(id).stand, 'south');
});

test('omits rows I, O, U and W from every single-letter row domain', () => {
  assert.deepEqual(KTA_OMITTED_ROWS, ['I', 'O', 'U', 'W']);
  for (const candidate of [...KTA_BOWL_SECTIONS, ...KTA_FLOOR_BLOCKS]) {
    for (const omitted of KTA_OMITTED_ROWS) {
      assert.equal(ktaRowLabels(candidate.id).includes(omitted), false, `${candidate.id} omits row ${omitted}`);
    }
  }
  assert.deepEqual(ktaRowLabels(102).slice(-4), ['S', 'T', 'V', 'X']);
  assert.deepEqual(ktaRowLabels('A'), ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J']);
  assert.deepEqual(ktaRowLabels(207), ['AA', 'BB', 'CC', 'DD', 'EE', 'FF', 'GG', 'HH']);
});

test('uses the global bowl seat-number bands printed around the arena', () => {
  assert.deepEqual(ktaSeatNumbers(102, 'A'), [...range(31, 44), ...range(47, 60)]);
  assert.deepEqual(ktaSeatNumbers(106, 'X'), [...range(151, 164), ...range(167, 179)]);
  assert.deepEqual(ktaSeatNumbers(113, 'X'), [...range(415, 428), ...range(431, 444)]);
  assert.equal(ktaSeatExists(113, 'W', 444), false);
  const aisleGaps = [
    [102, 45, 46], [103, 75, 76], [104, 105, 106], [105, 135, 136], [106, 165, 166],
    [109, 309, 310], [110, 339, 340], [111, 369, 370], [112, 399, 400], [113, 429, 430],
  ];
  for (const [id, first, last] of aisleGaps) {
    for (const row of ktaRowLabels(id)) {
      assert.equal(ktaSeatExists(id, row, first), false, `${id}-${row}-${first}`);
      assert.equal(ktaSeatExists(id, row, last), false, `${id}-${row}-${last}`);
    }
  }
});

test('drops the three aisle seats beside each vomitory in rows L-Q', () => {
  assert.deepEqual(ktaSeatNumbers(105, 'K'), [...range(121, 134), ...range(137, 150)]);
  for (const row of ['L', 'M', 'N', 'P', 'Q']) {
    assert.deepEqual(ktaSeatNumbers(105, row), [...range(121, 131), ...range(140, 150)], `105 ${row}`);
    assert.deepEqual(ktaSeatNumbers(110, row), [...range(325, 335), ...range(344, 354)], `110 ${row}`);
  }
  assert.deepEqual(ktaSeatNumbers(105, 'R'), [...range(121, 134), ...range(137, 150)]);
});

test('marks the row-R wheelchair bays beside each vomitory', () => {
  for (const seat of [131, 132, 133, 134, 137, 138, 139, 140]) assert.equal(ktaIsWheelchairSeat(105, 'R', seat), true);
  assert.equal(ktaIsWheelchairSeat(105, 'R', 130), false);
  assert.equal(ktaIsWheelchairSeat(105, 'S', 134), false);
  assert.equal(ktaIsWheelchairSeat(106, 'R', 162), true);
  assert.equal(ktaIsWheelchairSeat(106, 'S', 163), true);
  assert.equal(ktaIsWheelchairSeat(109, 'R', 312), true);
  const placements = ktaPlacements();
  assert.equal(placement(placements, 105, 'R', 134).accessible, true);
  assert.equal(placement(placements, 105, 'R', 130).accessible, false);
});

test('steps the corner blocks 106 and 109 exactly as printed', () => {
  assert.equal(ktaRowLabels(106)[0], 'B');
  assert.deepEqual(ktaSeatNumbers(106, 'B'), [151, 152]);
  assert.deepEqual(ktaSeatNumbers(106, 'E'), range(151, 157));
  assert.deepEqual(ktaSeatNumbers(106, 'K'), range(151, 164));
  assert.deepEqual(ktaSeatNumbers(106, 'L'), [...range(151, 161), ...range(170, 179)]);
  assert.deepEqual(ktaSeatNumbers(106, 'R'), [...range(151, 164), ...range(167, 179)]);
  assert.deepEqual(ktaSeatNumbers(109, 'B'), [323, 324]);
  assert.deepEqual(ktaSeatNumbers(109, 'H'), range(313, 324));
  assert.deepEqual(ktaSeatNumbers(109, 'Q'), [...range(296, 305), ...range(314, 324)]);
  assert.deepEqual(ktaSeatNumbers(109, 'X'), [...range(296, 308), ...range(311, 324)]);
  assert.equal(ktaSeatExists(106, 'A', 151), false);
  assert.equal(ktaSeatExists(109, 'K', 296), false);
});

test('chamfers Blocks 107 and 108 through row E', () => {
  assert.deepEqual(ktaSeatNumbers(107, 'A'), range(203, 221));
  assert.deepEqual(ktaSeatNumbers(107, 'C'), range(199, 221));
  assert.deepEqual(ktaSeatNumbers(107, 'E'), range(196, 221));
  assert.deepEqual(ktaSeatNumbers(107, 'F'), range(195, 221));
  assert.deepEqual(ktaSeatNumbers(108, 'A'), [...range(224, 250), ...range(253, 271)]);
  assert.deepEqual(ktaSeatNumbers(108, 'D'), [...range(224, 250), ...range(253, 276)]);
  assert.deepEqual(ktaSeatNumbers(108, 'M'), [...range(224, 250), ...range(253, 279)]);
  assert.equal(ktaSeatExists(108, 'A', 251), false);
  assert.equal(ktaSeatExists(107, 'M', 222), false);
});

test('keeps the disjoint upper-west bands and their printed row boundaries', () => {
  assert.equal(ktaSeatExists(207, 'AA', 180), false);
  assert.equal(ktaSeatExists(207, 'BB', 180), true);
  assert.equal(ktaSeatExists(207, 'BB', 193), false);
  assert.deepEqual(ktaSeatNumbers(207, 'AA'), range(196, 220));
  assert.deepEqual(ktaSeatNumbers(207, 'HH'), [...range(180, 192), ...range(195, 221)]);

  assert.equal(ktaSeatExists(208, 'EE', 224), false);
  assert.deepEqual(ktaSeatNumbers(208, 'AA'), range(253, 277));
  assert.deepEqual(ktaSeatNumbers(208, 'HH'), [...range(224, 249), ...range(252, 273)]);
  assert.deepEqual(ktaSeatNumbers(208, 'EE'), [...range(252, 278), ...range(281, 291)]);
  assert.deepEqual(ktaSeatNumbers(208, 'GG'), [...range(224, 249), ...range(252, 278), ...range(281, 284)]);
  assert.equal(ktaSeatExists(208, 'HH', 281), false);
});

test('uses floor rows and seat numbers from the concert plan', () => {
  const seats26 = [...range(1, 12), ...range(15, 26)];
  for (const block of ['A', 'B', 'D', 'F', 'H', 'J']) assert.deepEqual(ktaSeatNumbers(block, 'A'), seats26);
  for (const block of ['C', 'E', 'G']) assert.deepEqual(ktaSeatNumbers(block, 'A'), range(1, 12));
  for (const block of ['A', 'B', 'C', 'G', 'H', 'J']) assert.equal(ktaRowLabels(block).at(-1), 'J');
  for (const block of ['D', 'E', 'F']) assert.equal(ktaRowLabels(block).at(-1), 'K');
  assert.equal(ktaSeatExists('D', 'K', 26), true);
  assert.equal(ktaSeatExists('A', 'K', 1), false);
  assert.equal(ktaSeatExists('A', 'A', 13), false);
});

test('orients floor seats and rows as printed', () => {
  const placements = ktaPlacements();
  const at = (block, row, seat) => placement(placements, block, row, seat);
  // Seat 1 is at the stage end of A-C and G-J, row A beside the runway.
  assert.ok(at('A', 'A', 1).x > at('A', 'A', 26).x);
  assert.ok(at('A', 'A', 1).z < at('A', 'J', 1).z);
  assert.ok(at('H', 'A', 1).z > at('H', 'J', 1).z);
  // D, E and F number seat 1 at the 102-106 end, with row A nearest the stage.
  for (const block of ['D', 'E', 'F']) {
    const last = block === 'E' ? 12 : 26;
    assert.ok(at(block, 'A', 1).z > at(block, 'A', last).z, `Block ${block} seat order`);
    assert.ok(at(block, 'A', 1).x > at(block, 'K', 1).x, `Block ${block} row order`);
  }
  assert.ok(at('D', 'A', 1).z > at('E', 'A', 1).z);
  assert.ok(at('E', 'A', 1).z > at('F', 'A', 1).z);
});

test('places bowl seats on one numbered line per stand', () => {
  const north = (row, seat) => ktaBowlPlacement(section(seat > 150 ? 106 : 105), row, seat);
  assert.ok(north('A', 150).x > north('X', 151).x);
  assert.ok(Math.abs(north('K', 151).z - north('K', 150).z) < 1e-9, 'row K lines up across 105/106');
  assert.ok(north('X', 150).z > north('A', 150).z, 'rows run away from the floor');
  assert.ok(ktaBowlPlacement(section(109), 'X', 296).z < ktaBowlPlacement(section(109), 'A', 324).z);
  const low = ktaBowlPlacement(section(107), 'A', 203);
  const high = ktaBowlPlacement(section(108), 'A', 271);
  assert.ok(low.z > high.z, 'west numbering runs from the 106 side toward the 109 side');
  for (const [lowerId, upperId, seat] of [[107, 207, 210], [108, 208, 260]]) {
    const lowerBack = ktaBowlPlacement(section(lowerId), 'M', seat);
    const upperFront = ktaBowlPlacement(section(upperId), 'AA', seat);
    assert.ok(upperFront.y > lowerBack.y, `${upperId} is higher than ${lowerId}`);
    assert.ok(upperFront.x < lowerBack.x, `${upperId} is set back behind ${lowerId}`);
  }
});

test('builds one unique placement per modelled seat', () => {
  const placements = ktaPlacements();
  const keys = new Set(placements.map((p) => `${p.sec}-${p.row}-${p.seat}`));
  assert.equal(keys.size, placements.length);
  assert.equal(placements.length, ktaSeatTotal());
  const bowl = KTA_BOWL_SECTIONS.reduce((total, candidate) =>
    total + ktaRowLabels(candidate.id).reduce((sum, row) => sum + ktaSeatNumbers(candidate.id, row).length, 0), 0);
  assert.equal(bowl, 6457);
  assert.equal(ktaSeatTotal() - bowl, 1680);
  assert.equal(placements.filter((p) => p.accessible).length, 8 * 8 + 5 + 2);
});

test('does not expose misc reference images as public links', () => {
  assert.equal(kta.planUrl, undefined);
  for (const layout of kta.layouts) assert.equal(layout.planUrl, undefined);
});

test('paints the bowl in the emerald, charcoal and silver seat mosaic', () => {
  const placements = ktaPlacements();
  const mosaic = new Set(KTA_SEAT_MOSAIC.map((entry) => entry.color));
  const bowl = placements.filter((p) => p.tier !== 'Arena Floor' && !p.accessible);
  assert.ok(bowl.every((p) => mosaic.has(p.color)));
  for (const { color, weight } of KTA_SEAT_MOSAIC) {
    const share = bowl.filter((p) => p.color === color).length / bowl.length;
    assert.ok(Math.abs(share - weight) < 0.03, `${color} share ${share}`);
  }
  const floorColors = new Set(placements.filter((p) => p.tier === 'Arena Floor').map((p) => p.color));
  assert.equal(floorColors.size, 1);
  assert.equal(mosaic.has([...floorColors][0]), false);
  const accessible = placements.filter((p) => p.accessible);
  assert.ok(accessible.every((p) => !mosaic.has(p.color)));
  assert.deepEqual(kta.sides.map((side) => side.color).slice(0, 3), KTA_SEAT_MOSAIC.map((entry) => entry.color));
});

test('keeps the restricted-view seats of 102 and 113 as a seat zone', () => {
  assert.equal(ktaIsRestrictedView(102, 31), true);
  assert.equal(ktaIsRestrictedView(102, 44), true);
  assert.equal(ktaIsRestrictedView(102, 47), false);
  assert.equal(ktaIsRestrictedView(113, 444), true);
  assert.equal(ktaIsRestrictedView(105, 121), false);
  const placements = ktaPlacements();
  const seat = placement(placements, 113, 'A', 431);
  assert.equal(seat.restricted, true);
  assert.equal(seat.zone, 'Restricted view');
});

test('encloses every seat and the stage inside the Grand Hall walls, under the roof trusses', () => {
  const placements = ktaPlacements();
  for (const p of placements) {
    assert.ok(p.x > KTA_HALL.west && p.x < KTA_HALL.east, `${p.sec}-${p.row}-${p.seat} x`);
    assert.ok(p.z > KTA_HALL.south && p.z < KTA_HALL.north, `${p.sec}-${p.row}-${p.seat} z`);
    assert.ok(p.y + 1.3 < KTA_HALL.scoreboard.y - KTA_HALL.scoreboard.h / 2);
  }
  assert.ok(KTA_STAGE.x + KTA_STAGE.w / 2 < KTA_HALL.east);
  assert.ok(KTA_RUNWAY.x + KTA_RUNWAY.w / 2 <= KTA_STAGE.x - KTA_STAGE.w / 2 + 1e-9);
  assert.ok(KTA_HALL.deckY > KTA_HALL.trussY);
  const upperTop = Math.max(...placements.filter((p) => p.stand === 'west-upper').map((p) => p.y));
  const upperFront = Math.min(...placements.filter((p) => p.stand === 'west-upper').map((p) => p.y));
  assert.ok(upperFront > KTA_HALL.westConcourseY && upperTop < 10);
});

test('lays a concrete tread under every stand row with aisle stairs only between seats', () => {
  const placements = ktaPlacements();
  const rows = ktaStandRows(placements);
  const byKey = new Map(rows.map((row) => [`${row.stand}|${row.row}`, row]));
  for (const p of placements) {
    if (!p.stand) continue;
    const row = byKey.get(`${p.stand}|${p.row}`);
    const along = row.alongX ? p.x : p.z;
    assert.ok(along > row.from && along < row.to, `${p.sec}-${p.row}-${p.seat} on its tread`);
    assert.ok(row.aisles.every(([a, b]) => along < a || along > b), `${p.sec}-${p.row}-${p.seat} clear of the stairs`);
    assert.equal(row.y, p.y);
  }
  // Two-seat aisles on the north stand, e.g. 45-46 and 75-76 in row A.
  assert.ok(byKey.get('north|A').aisles.length >= 4);
  assert.ok(rows.filter((row) => row.stand === 'west-upper').every((row) => row.base === KTA_HALL.westConcourseY));
  assert.ok(rows.filter((row) => row.stand !== 'west-upper').every((row) => row.base === 0));
});

test('hangs the show rig over the stage and runway, aimed back at the audience', () => {
  const { trusses, fixtures } = ktaShowRig();
  assert.equal(trusses.length, 5);
  assert.ok(fixtures.length >= 30);
  const stageX0 = KTA_STAGE.x - KTA_STAGE.w / 2;
  for (const f of fixtures) {
    assert.ok(f.y > 9 && f.y < KTA_HALL.trussY, `fixture height ${f.y}`);
    closeTo(Math.hypot(f.dirX, f.dirZ), 1);
    if (f.x >= stageX0 + 0.5) assert.ok(f.dirX < 0, 'stage fixtures face the floor');
    else assert.ok(Math.abs(f.dirZ) === 1, 'runway fixtures face the side stands');
  }
  assert.equal(kta.showEffects, true);
});
