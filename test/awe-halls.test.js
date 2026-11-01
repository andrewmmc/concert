import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';

import {
  AWE_HALLS_SEAT_COLORS,
  AWE_HALL_5600_SECTIONS,
  AWE_HALL_LAYOUTS,
  AWE_HALL_SECTIONS,
  aweHalls,
  aweHallsFoh,
  aweHallsPlacements,
  aweHallsRiserBoxes,
  aweHallsShell,
  aweHallsShowRig,
  aweHallsRowLabels,
  aweHallsSeatExists,
  aweHallsSeatNumbers,
  aweHallsSeatTotal,
  aweHallsSectionTotal,
} from '../src/venues/awe-halls.js';
import { getVenue, resolveLayout } from '../src/venues/index.js';

test('AWE VIVA is registered with TH8400 and TH5600 routes', () => {
  assert.equal(getVenue('awe-halls'), aweHalls);
  assert.equal(resolveLayout(aweHalls, 'th8400').id, 'th8400');
  assert.equal(resolveLayout(aweHalls, 'th5600').id, 'th5600');
  assert.equal(resolveLayout(aweHalls, 'unknown').id, 'th8400');
  assert.equal(resolveLayout(aweHalls, 'th8400').label, 'Halls 6, 8 & 10');
  assert.equal(resolveLayout(aweHalls, 'th5600').label, 'Halls 8 & 10');
});

test('models every hall and block printed on AWE-VIVA-H8-TH8400', () => {
  assert.deepEqual(
    AWE_HALL_SECTIONS.map(({ id, hall, block }) => [id, hall, block]),
    [['8A', 8, 'A'], ['8B', 8, 'B'], ['8C', 8, 'C'], ['10C', 10, 'C'], ['10D', 10, 'D']],
  );
});

test('numbers the drawing rows from the stage within each hall block', () => {
  assert.equal(aweHallsRowLabels('8A').length, 29);
  assert.equal(aweHallsRowLabels('8B').length, 20);
  assert.equal(aweHallsRowLabels('8C').length, 35);
  assert.equal(aweHallsRowLabels('10C').length, 18);
  assert.equal(aweHallsRowLabels('10D').length, 14);
  assert.deepEqual(aweHallsRowLabels('8A').slice(0, 3), ['1', '2', '3']);
  assert.equal(aweHallsRowLabels('missing').length, 0);
});

test('preserves the tapered front of Hall 8 Block A', () => {
  assert.equal(aweHallsSeatNumbers('8A', 1).length, 28);
  assert.equal(aweHallsSeatNumbers('8A', 2).length, 52);
  assert.equal(aweHallsSeatNumbers('8A', 6).length, 60);
  assert.equal(aweHallsSeatNumbers('8A', 7).length, 64);
  assert.equal(aweHallsSeatNumbers('8A', 10).length, 76);
  assert.equal(aweHallsSeatExists('8A', 1, 28), true);
  assert.equal(aweHallsSeatExists('8A', 1, 29), false);
});

test('keeps the central production gaps drawn in Blocks B and C', () => {
  assert.equal(aweHallsSeatNumbers('8B', 1).length, 48);
  assert.equal(aweHallsSeatNumbers('8C', 1).length, 60);
  assert.equal(aweHallsSeatNumbers('8C', 2).length, 88);
  assert.equal(aweHallsSeatNumbers('10C', 1).length, 56);
  assert.equal(aweHallsSeatNumbers('10C', 4).length, 68);
});

test('matches every block total and all 8,364 individual seats in the PDF', () => {
  assert.deepEqual(
    Object.fromEntries(AWE_HALL_SECTIONS.map((section) =>
      [section.id, aweHallsSectionTotal(section.id)])),
    { '8A': 2008, '8B': 960, '8C': 3032, '10C': 1188, '10D': 1176 },
  );
  assert.equal(aweHallsSeatTotal(), 8364);
  assert.equal(aweHallsPlacements().length, 8364);
});

test('orders blocks from the Hall 6 stage through Hall 10', () => {
  const placements = aweHallsPlacements();
  const meanZ = (section) => {
    const seats = placements.filter((placement) => placement.sec === section);
    return seats.reduce((total, seat) => total + seat.z, 0) / seats.length;
  };
  assert.ok(meanZ('8A') < meanZ('8B'));
  assert.ok(meanZ('8B') < meanZ('8C'));
  assert.ok(meanZ('8C') < meanZ('10C'));
  assert.ok(meanZ('10C') < meanZ('10D'));
});

test('raises Hall 10 on the seat riser while Hall 8 remains flat', () => {
  const placements = aweHallsPlacements();
  const at = (section, row) =>
    placements.find((placement) => placement.sec === section && placement.row === row);
  assert.equal(at('8A', 1).y, at('8A', 29).y);
  assert.ok(at('10C', 18).y > at('10C', 1).y);
  assert.ok(at('10D', 1).y > at('10C', 18).y);
  assert.ok(at('10D', 14).y > at('10D', 1).y);
});

test('does not expose the source PDF as a public link', () => {
  assert.equal(aweHalls.planUrl, undefined);
  for (const layout of aweHalls.layouts) assert.equal(layout.planUrl, undefined);
});

test('TH5600 models Hall 8 Blocks A-B and Hall 10 Blocks C-D', () => {
  assert.equal(AWE_HALL_LAYOUTS.th5600.sections, AWE_HALL_5600_SECTIONS);
  assert.deepEqual(
    AWE_HALL_5600_SECTIONS.map(({ id, hall, block }) => [id, hall, block]),
    [['8A', 8, 'A'], ['8B', 8, 'B'], ['10C', 10, 'C'], ['10D', 10, 'D']],
  );
  assert.equal(AWE_HALL_LAYOUTS.th5600.stageHall, 8);
});

test('TH5600 uses the exact PDF row domains', () => {
  assert.equal(aweHallsRowLabels('8A', 'th5600').length, 29);
  assert.equal(aweHallsRowLabels('8B', 'th5600').length, 17);
  assert.equal(aweHallsRowLabels('10C', 'th5600').length, 18);
  assert.equal(aweHallsRowLabels('10D', 'th5600').length, 14);
  assert.deepEqual(aweHallsRowLabels('8A', 'th5600').slice(-3), ['27', '28', '29']);
  assert.deepEqual(aweHallsRowLabels('8C', 'th5600'), []);
});

test('TH5600 preserves the tapered stage end of Hall 8 Block A', () => {
  const seats = (row) => aweHallsSeatNumbers('8A', row, 'th5600').length;
  assert.equal(seats(1), 28);
  assert.equal(seats(2), 52);
  assert.equal(seats(4), 60);
  assert.equal(seats(5), 62);
  assert.equal(seats(7), 64);
  assert.equal(seats(10), 76);
  assert.equal(seats(14), 84);
  assert.equal(seats(15), 88);
  assert.equal(aweHallsSeatExists('8A', 1, 28, 'th5600'), true);
  assert.equal(aweHallsSeatExists('8A', 1, 29, 'th5600'), false);
});

test('TH5600 preserves the central gaps and Hall 10 riser widths', () => {
  assert.equal(aweHallsSeatNumbers('8B', 1, 'th5600').length, 60);
  assert.equal(aweHallsSeatNumbers('10C', 1, 'th5600').length, 56);
  assert.equal(aweHallsSeatNumbers('10C', 4, 'th5600').length, 68);
  assert.equal(aweHallsSeatNumbers('10C', 18, 'th5600').length, 68);
  assert.equal(aweHallsSeatNumbers('10C', 19, 'th5600').length, 0);
  assert.equal(aweHallsSeatNumbers('10D', 1, 'th5600').length, 84);
  assert.equal(aweHallsSeatNumbers('10D', 14, 'th5600').length, 84);
});

test('TH5600 matches all 5,600 individually drawn seats', () => {
  assert.deepEqual(
    Object.fromEntries(AWE_HALL_5600_SECTIONS.map((section) =>
      [section.id, aweHallsSectionTotal(section.id, 'th5600')])),
    { '8A': 2216, '8B': 1020, '10C': 1188, '10D': 1176 },
  );
  assert.equal(aweHallsSeatTotal('th5600'), 5600);
  assert.equal(aweHallsPlacements('th5600').length, 5600);
});

test('TH5600 runs from its Hall 8 stage toward the Hall 10 riser', () => {
  const placements = aweHallsPlacements('th5600');
  const meanZ = (section) => {
    const seats = placements.filter((placement) => placement.sec === section);
    return seats.reduce((total, seat) => total + seat.z, 0) / seats.length;
  };
  assert.ok(meanZ('8A') < meanZ('8B'));
  assert.ok(meanZ('8B') < meanZ('10C'));
  assert.ok(meanZ('10C') < meanZ('10D'));

  const first = (section) => placements.find((placement) => placement.sec === section);
  const last = (section) => placements.findLast((placement) => placement.sec === section);
  assert.equal(first('8A').y, last('8A').y);
  assert.ok(last('10C').y > first('10C').y);
  assert.ok(first('10D').y > last('10C').y);
});

test('both layouts draw the same Hall 10 riser blocks', () => {
  for (const block of ['10C', '10D']) {
    const rows = (layout) => aweHallsRowLabels(block, layout)
      .map((row) => aweHallsSeatNumbers(block, row, layout).length);
    assert.deepEqual(rows('th5600'), rows('th8400'), block);
  }
  assert.deepEqual(
    aweHallsRowLabels('10C').map((row) => aweHallsSeatNumbers('10C', row).length),
    [...Array(3).fill(56), ...Array(15).fill(68)],
  );
  assert.deepEqual(
    aweHallsRowLabels('10D').map((row) => aweHallsSeatNumbers('10D', row).length),
    Array(14).fill(84),
  );
});

test('seats Hall 10 rows on their printed riser platforms', () => {
  const inches = (layout) => {
    const placements = aweHallsPlacements(layout);
    const platform = (section, row) =>
      placements.find((placement) => placement.sec === section && placement.row === row).platform;
    return [
      ...aweHallsRowLabels('10C', layout).map((row) => platform('10C', Number(row))),
      ...aweHallsRowLabels('10D', layout).map((row) => platform('10D', Number(row))),
    ];
  };
  const expected = [
    8, 8, 8, 16, 16, 16, 16, 24, 24, 24, 24, 32, 32, 32, 40, 40, 40, 40,
    48, 48, 56, 56, 72, 72, 80, 80, 88, 88, 96, 96, 104, 104,
  ];
  assert.deepEqual(inches('th8400'), expected);
  assert.deepEqual(inches('th5600'), expected);

  const placements = aweHallsPlacements();
  const first = (section, row) =>
    placements.find((placement) => placement.sec === section && placement.row === row);
  assert.ok(Math.abs(first('10D', 14).y - first('8A', 1).y - 104 * 0.0254) < 1e-9);
  assert.ok(placements.filter((placement) => placement.hall === 8).every((placement) => placement.platform === 0));
});

test('places seats on the drawn half-metre seat grid and aisles', () => {
  for (const layout of ['th8400', 'th5600']) {
    const row = aweHallsPlacements(layout)
      .filter((placement) => placement.sec === '8A' && placement.row === 29)
      .sort((a, b) => a.seat - b.seat);
    const gaps = row.slice(1).map((seat, index) => seat.x - row[index].x);
    assert.ok(gaps.every((gap) => gap > 0), layout);
    assert.ok(Math.abs(Math.min(...gaps) - 0.5) < 1e-9, layout);
    assert.ok(Math.max(...gaps) > 1.5, layout);
  }
});

test('keeps the stage and seats at the same drawn scale in both layouts', () => {
  for (const layout of ['th8400', 'th5600']) {
    const definition = AWE_HALL_LAYOUTS[layout];
    const [x0, , x1] = definition.stage;
    const stageWidth = (x1 - x0) * 0.5 / definition.seatPitch;
    assert.ok(Math.abs(stageWidth - 16.8) < 0.2, layout);
  }
});

// 2D canvas stand-in: every drawing call is a no-op and gradients accept stops.
const canvasContext = () => new Proxy({}, {
  get: (target, key) => (key in target ? target[key]
    : String(key).startsWith('create') ? () => ({ addColorStop() {} }) : () => {}),
});
const SEATED_EYE = 1.28;
const LAYOUTS = ['th8400', 'th5600'];

test('seats Hall 8 in red-cushioned chairs and the Hall 10 riser in charcoal seats', () => {
  for (const layout of LAYOUTS) {
    for (const p of aweHallsPlacements(layout)) {
      assert.equal(p.color, p.hall === 8 ? AWE_HALLS_SEAT_COLORS.floor : AWE_HALLS_SEAT_COLORS.riser);
    }
  }
  assert.deepEqual(aweHalls.sides, [
    { name: 'Hall 8 floor', color: AWE_HALLS_SEAT_COLORS.floor },
    { name: 'Hall 10 riser', color: AWE_HALLS_SEAT_COLORS.riser },
  ]);
  assert.equal(aweHalls.showEffects, true);
});

test('encloses every seat inside the hall walls, under the 10 m roof trusses', () => {
  for (const layout of LAYOUTS) {
    const shell = aweHallsShell(layout);
    const { stage } = AWE_HALL_LAYOUTS[layout];
    for (const p of aweHallsPlacements(layout)) {
      assert.ok(p.x > shell.west + 1 && p.x < shell.east - 1, `${layout} ${p.sec}-${p.row}-${p.seat} x`);
      assert.ok(p.z > shell.partition && p.z < shell.back, `${layout} ${p.sec}-${p.row}-${p.seat} z`);
      assert.ok(p.y + SEATED_EYE < shell.chordY);
    }
    // The stage sits in the partition opening, backed by the draped stage end.
    const scale = 0.5 / AWE_HALL_LAYOUTS[layout].seatPitch;
    assert.ok((stage[2] - stage[0]) * scale / 2 < shell.openingHalf);
    assert.ok(shell.stageEnd < (AWE_HALL_LAYOUTS[layout].center[1] - stage[3]) * scale);
    assert.ok(shell.deckY > shell.topChordY && shell.topChordY > shell.chordY);
    assert.ok(shell.east - shell.west > 60 && shell.east - shell.west < 70, 'joined halls are about 65 m wide');
  }
});

test('sits every Hall 10 seat on a riser deck at its printed platform height', () => {
  for (const layout of LAYOUTS) {
    const { decks, nosings, rails } = aweHallsRiserBoxes(layout);
    assert.equal(decks.length, AWE_HALL_LAYOUTS[layout].riser.edges.length - 1);
    assert.equal(nosings.length, decks.length);
    const risers = aweHallsPlacements(layout).filter((p) => p.hall === 10);
    for (const p of risers) {
      const deck = decks.find((box) => Math.abs(p.x - box.x) <= box.w / 2 && Math.abs(p.z - box.z) <= box.d / 2);
      assert.ok(deck, `${p.sec}-${p.row}-${p.seat} stands on the riser`);
      assert.ok(Math.abs(deck.h - p.platform * 0.0254) < 1e-9);
    }
    for (const rail of rails) {
      const top = rail.y + rail.h / 2;
      for (const p of risers.filter((s) => Math.abs(s.x - rail.x) < 1 && Math.abs(s.z - rail.z) < rail.d / 2 + 0.5)) {
        assert.ok(top < p.y + SEATED_EYE, 'riser rails stay under the seated eye line');
      }
    }
  }
});

test('puts the FOH mix riser in the Block B gap, clear of every seat', () => {
  for (const layout of LAYOUTS) {
    const foh = aweHallsFoh(layout);
    assert.ok(foh.w > 4 && foh.d > 4);
    const blockB = aweHallsPlacements(layout).filter((p) => p.sec === '8B');
    const zs = blockB.map((p) => p.z);
    assert.ok(foh.z > Math.min(...zs) && foh.z < Math.max(...zs));
    for (const p of aweHallsPlacements(layout)) {
      const inside = Math.abs(p.x - foh.x) < foh.w / 2 + 0.3 && Math.abs(p.z - foh.z) < foh.d / 2 + 0.3;
      assert.equal(inside, false, `${layout} ${p.sec}-${p.row}-${p.seat}`);
    }
  }
});

test('hangs the show rig under the roof trusses, aimed at the audience', () => {
  for (const layout of LAYOUTS) {
    const shell = aweHallsShell(layout);
    const { trusses, fixtures } = aweHallsShowRig(layout);
    assert.equal(trusses.length, 4);
    assert.ok(fixtures.length >= 30);
    for (const f of fixtures) {
      assert.ok(f.y > 7 && f.y < shell.chordY, `fixture height ${f.y}`);
      assert.ok(Math.abs(Math.hypot(f.dirX, f.dirZ) - 1) < 1e-9);
      if (f.z < shell.partition + 1) {
        assert.ok(f.dirZ > 0, 'stage fixtures face down the hall');
        assert.ok(Math.abs(f.x) < shell.openingHalf, 'stage trusses fit the partition opening');
      } else {
        assert.ok(f.dirZ < 0, 'delay fixtures sweep back towards the stage');
      }
    }
  }
});

test('builds both layouts with a show group, roof and pickable stage without WebGL', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true, value: { createElement: () => ({ getContext: () => canvasContext() }) },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'document', original);
    else delete globalThis.document;
  });
  for (const layout of LAYOUTS) {
    const model = aweHalls.build({ scene: new THREE.Group() }, { layout });
    assert.ok(model.showGroup.isGroup && model.showGroup.children.length > 0);
    assert.ok(model.roofGroup.children.length >= 5);
    assert.equal(model.labelGroup.children.length, AWE_HALL_LAYOUTS[layout].sections.length);
    assert.ok(model.stage.isMesh);
    assert.equal(model.placements.length, model.seats.count);
    assert.ok(model.seatIndex.has('10D-1-1'));
  }
});
