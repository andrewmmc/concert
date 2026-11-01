import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';

import {
  QES_FLOOR_CHAIR,
  QES_HALL,
  QES_SEAT_MOSAIC,
  QES_STAND_SECTIONS,
  QES_STAND_ROWS,
  expandRows,
  layoutSeatTotal,
  parseSeatSpec,
  qes,
  qesLayout,
  qesPlacements,
  qesSectionSigns,
  qesShowRig,
  qesStandRows,
  qesTerraceBoxes,
  standRowSeatCount,
  tierOf,
} from '../src/venues/qes.js';
import { TRADITIONAL_CHINESE, getVenueText } from '../src/lib/i18n.js';
import { getVenue, resolveLayout } from '../src/venues/index.js';

const SEATED_EYE = 1.28;
// 2D canvas stand-in: every drawing call is a no-op and gradients accept stops.
const canvasContext = () => new Proxy({}, {
  get: (target, key) => (key in target ? target[key]
    : String(key).startsWith('create') ? () => ({ addColorStop() {} }) : () => {}),
});
const contains = (box, p) => Math.abs(p.x - box.x) <= box.w / 2 + 1e-9 && Math.abs(p.z - box.z) <= box.d / 2 + 1e-9;

test('QES is registered as a venue with five official layouts', () => {
  assert.equal(getVenue('qes'), qes);
  assert.deepEqual(
    qes.layouts.map((layout) => layout.id),
    ['end-stage', '3-side-end-stage', 'central-stage', 'boxing-ring', 'central-court'],
  );
  assert.equal(resolveLayout(qes, 'central-stage').id, 'central-stage');
  assert.equal(resolveLayout(qes, 'unknown').id, 'end-stage');
});

test('stand sections match the fixed section totals printed on the QES plans', () => {
  assert.deepEqual(
    QES_STAND_SECTIONS.map(({ id, total }) => [id, total]),
    [[1, 413], [2, 345], [3, 337], [4, 396], [5, 389], [6, 325], [7, 274], [8, 413]],
  );
  assert.equal(QES_STAND_SECTIONS.reduce((sum, section) => sum + section.total, 0), 2892);
});

test('each stand section reconciles: drawn seats + wheelchair platform = total', () => {
  for (const section of QES_STAND_SECTIONS) {
    const drawn = Object.values(QES_STAND_ROWS[section.id])
      .reduce((sum, spec) => sum + standRowSeatCount(spec), 0);
    const platform = section.platform ? 10 : 0;
    assert.equal(drawn + platform, section.total, `section ${section.id}`);
  }
});

test('parseSeatSpec splits physical blocks and number skips', () => {
  assert.deepEqual(
    parseSeatSpec('30-32,34-35 | 48-50'),
    [[30, 31, 32, 34, 35], [48, 49, 50]],
  );
  assert.deepEqual(parseSeatSpec('1 | 4-6'), [[1], [4, 5, 6]]);
});

test('expandRows expands letter ranges and comma groups', () => {
  assert.deepEqual(expandRows('G-L'), ['G', 'H', 'I', 'J', 'K', 'L']);
  assert.deepEqual(expandRows('P,Q'), ['P', 'Q']);
  assert.deepEqual(expandRows('F'), ['F']);
});

test('per-row seat counts match the plan', () => {
  assert.equal(standRowSeatCount(QES_STAND_ROWS[3].M), 36);
  assert.equal(standRowSeatCount(QES_STAND_ROWS[8].U), 8);
  assert.equal(standRowSeatCount(QES_STAND_ROWS[1].F), 17);
});

test('tier assignment follows the three-level structure', () => {
  assert.equal(tierOf(2, 'C'), '3/F');
  assert.equal(tierOf(2, 'J'), '4/F');
  assert.equal(tierOf(3, 'P'), '5/F');
  assert.equal(tierOf(1, 'F'), '4/F');
  assert.equal(tierOf(1, 'T'), '5/F');
});

test('layout helper falls back to the default QES end-stage plan', () => {
  assert.equal(qesLayout('central-court').id, 'central-court');
  assert.equal(qesLayout('missing').id, 'end-stage');
});

test('QES layout totals include the correct arena-floor sections', () => {
  assert.equal(layoutSeatTotal('central-court'), 2892);
  assert.equal(layoutSeatTotal('boxing-ring'), 3354);
  assert.equal(layoutSeatTotal('central-stage'), 3526);
  assert.equal(layoutSeatTotal('3-side-end-stage'), 2711);
  assert.equal(layoutSeatTotal('end-stage'), 3502);
});

test('3-side end stage closes the west-stand sections behind the stage', () => {
  assert.deepEqual(qesLayout('3-side-end-stage').closedStands, [4, 5]);
  const stand = QES_STAND_SECTIONS.reduce((sum, s) => sum + s.total, 0);
  assert.equal(layoutSeatTotal('3-side-end-stage'), stand - 396 - 389 + 302 + 302);
});

test('wheelchair platforms per layout match the plan legends', () => {
  const counts = Object.fromEntries(qes.layouts.map((l) => [l.id, qesLayout(l.id).platforms.length]));
  assert.deepEqual(counts, {
    'end-stage': 4,
    '3-side-end-stage': 2,
    'central-stage': 4,
    'boxing-ring': 4,
    'central-court': 4,
  });
});

test('QES layouts do not expose misc source PDFs as public links', () => {
  assert.equal(qes.planUrl, undefined);
  for (const layout of qes.layouts) assert.equal(layout.planUrl, undefined);
});

test('seats the stands in the red/amber/green/blue mosaic and the floor in red chairs', () => {
  const palette = QES_SEAT_MOSAIC.map(({ color }) => color);
  for (const layout of qes.layouts) {
    for (const p of qesPlacements(layout.id)) {
      if (p.stand) assert.ok(palette.includes(p.color), `${p.sec}-${p.row}-${p.seat}`);
      else assert.equal(p.color, QES_FLOOR_CHAIR);
    }
  }
  const stand = qesPlacements('central-court');
  for (const color of palette) {
    const share = stand.filter((p) => p.color === color).length / stand.length;
    assert.ok(share > 0.18 && share < 0.32, `${color} share ${share}`);
  }
  // The mosaic is keyed on the seat identity, so it never shifts between layouts.
  const a = qesPlacements('end-stage').find((p) => p.sec === 6 && p.row === 'J' && p.seat === 55);
  const b = qesPlacements('central-stage').find((p) => p.sec === 6 && p.row === 'J' && p.seat === 55);
  assert.equal(a.color, b.color);
  assert.deepEqual(qes.sides.map(({ color }) => color), [...palette, QES_FLOOR_CHAIR]);
  assert.equal(qes.showEffects, true);
  const zh = getVenueText(TRADITIONAL_CHINESE, qes, resolveLayout(qes, 'end-stage'));
  assert.equal(zh.sides.length, qes.sides.length);
  assert.ok(zh.roofLabel);
});

test('keeps the modelled seat totals while restyling the placements', () => {
  for (const layout of qes.layouts) {
    const def = qesLayout(layout.id);
    const platforms = def.platforms.length * 10;
    const floorZones = Object.values(def.floor).reduce((sum, n) => sum + n, 0);
    const placements = qesPlacements(layout.id);
    assert.equal(placements.filter((p) => !p.stand).length, floorZones, layout.id);
    assert.equal(placements.filter((p) => p.stand).length + platforms + floorZones, layoutSeatTotal(layout.id), layout.id);
  }
});

test('sits every stand seat on a tread or aisle step at its own row height', () => {
  const placements = qesPlacements('end-stage');
  const t = qesTerraceBoxes(placements);
  const steps = [...t.treads, ...t.stairs];
  for (const p of placements.filter((seat) => seat.stand)) {
    assert.ok(steps.some((box) => contains(box, p) && Math.abs(box.y + box.h / 2 - p.y) < 1e-9),
      `${p.sec}-${p.row}-${p.seat} rests on a tread`);
  }
});

test('builds finite terrace boxes inside the hall, with aisle stairs across the printed aisles', () => {
  const placements = qesPlacements('end-stage');
  const t = qesTerraceBoxes(placements);
  for (const box of Object.values(t).flat()) {
    assert.ok([box.x, box.y, box.z, box.w, box.h, box.d].every(Number.isFinite));
    assert.ok(box.w > 0 && box.h > 0 && box.d > 0);
    assert.ok(box.x - box.w / 2 > QES_HALL.west - 1e-6 && box.x + box.w / 2 < QES_HALL.east + 1e-6);
    assert.ok(box.z - box.d / 2 > QES_HALL.north - 1e-6 && box.z + box.d / 2 < QES_HALL.south + 1e-6);
  }
  // Section 1 row M has five printed blocks, so four gaps of aisle or fill.
  const rows = qesStandRows(placements);
  const eastM = rows.find((row) => row.stand === 'east' && row.row === 'M');
  assert.ok(eastM.pieces.filter((piece) => piece.kind === 'aisle').length >= 4);
  assert.ok(t.stairs.length > 100);
  // Every row of a stand is further out and higher than the row before it.
  for (const stand of ['north', 'south', 'east', 'west']) {
    const list = rows.filter((row) => row.stand === stand);
    for (let i = 1; i < list.length; i++) {
      assert.ok(list[i].r > list[i - 1].r && list[i].y > list[i - 1].y, `${stand} ${list[i].row}`);
    }
  }
});

test('fronts each tier with a walkway and rails below the first row eye line', () => {
  const placements = qesPlacements('end-stage');
  const t = qesTerraceBoxes(placements);
  assert.ok(t.fronts.length > 0 && t.parapets.length > 0 && t.walkways.length > 0);
  const firstRowY = Math.min(...placements.filter((p) => p.stand).map((p) => p.y));
  // Arena-facing navy fronts stay below the lowest seated eye line.
  for (const front of t.fronts.filter((box) => box.y + box.h / 2 < 3)) {
    assert.ok(front.y + front.h / 2 < firstRowY + SEATED_EYE);
  }
  for (const rail of t.rails) {
    const top = rail.y + rail.h / 2;
    // Seats of the tier this rail fronts (lower tiers sit well below it).
    const behind = placements.filter((p) => p.stand && p.y > top - 1
      && Math.abs(p.x - rail.x) < rail.w / 2 + 2.2 && Math.abs(p.z - rail.z) < rail.d / 2 + 2.2);
    assert.ok(behind.length > 0);
    for (const p of behind) assert.ok(top < p.y + SEATED_EYE, 'handrails stay under the seated eye line');
  }
});

test('encloses every seat inside the walls, under the lighting bridges and ceiling', () => {
  for (const layout of qes.layouts) {
    for (const p of qesPlacements(layout.id)) {
      assert.ok(p.x > QES_HALL.west && p.x < QES_HALL.east, `${layout.id} ${p.sec}-${p.row}-${p.seat} x`);
      assert.ok(p.z > QES_HALL.north && p.z < QES_HALL.south, `${layout.id} ${p.sec}-${p.row}-${p.seat} z`);
      assert.ok(p.y + SEATED_EYE < QES_HALL.bridgeY);
      if (!p.stand) {
        const f = QES_HALL.floor;
        assert.ok(p.x > f.west && p.x < f.east && p.z > f.north && p.z < f.south, 'floor chairs stand on the arena floor');
      }
    }
  }
  assert.ok(QES_HALL.deckY > QES_HALL.bridgeY);
});

test('hangs a section number on the back wall above each open section, facing the arena', () => {
  const placements = qesPlacements('3-side-end-stage');
  const signs = qesSectionSigns(placements);
  assert.deepEqual(signs.map(({ id }) => id).sort(), [1, 2, 3, 6, 7, 8]);
  for (const sign of signs) {
    const wall = Math.min(
      Math.abs(sign.z - QES_HALL.north), Math.abs(sign.z - QES_HALL.south),
      Math.abs(sign.x - QES_HALL.west), Math.abs(sign.x - QES_HALL.east),
    );
    assert.ok(wall < 0.1, `section ${sign.id} sign sits on a wall`);
    const top = Math.max(...placements.filter((p) => p.sec === sign.id).map((p) => p.y));
    assert.ok(sign.y > top + 1 && sign.y < QES_HALL.deckY);
    const nx = Math.sin(sign.rotY), nz = Math.cos(sign.rotY);
    assert.ok(nx * -sign.x + nz * -sign.z > 0, `section ${sign.id} sign faces inward`);
  }
});

test('hangs the show rig under the lighting bridges, aimed at the audience', () => {
  for (const layout of qes.layouts) {
    const { trusses, fixtures } = qesShowRig(layout.id);
    assert.ok(trusses.length >= 4 && fixtures.length >= 16, layout.id);
    for (const f of fixtures) {
      assert.ok(f.y > 10 && f.y < QES_HALL.bridgeY, `${layout.id} fixture height ${f.y}`);
      assert.ok(Math.abs(Math.hypot(f.dirX, f.dirZ) - 1) < 1e-9);
      if (qesLayout(layout.id).stage === 'west') assert.ok(f.dirX > 0, 'end-stage fixtures face down the arena');
      else assert.ok(f.x * f.dirX + f.z * f.dirZ > 0, 'centre fixtures face outward');
    }
  }
});

test('builds every layout with a show group, ceiling and pickable stage without WebGL', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true, value: { createElement: () => ({ getContext: () => canvasContext() }) },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'document', original);
    else delete globalThis.document;
  });
  for (const layout of qes.layouts) {
    const scene = new THREE.Group();
    const model = qes.build({ scene }, { layout: layout.id });
    const def = qesLayout(layout.id);
    assert.ok(model.showGroup.isGroup && model.showGroup.children.length > 0, layout.id);
    assert.ok(model.roofGroup.children.length >= 4);
    assert.equal(model.labelGroup.children.length, 4);
    assert.equal(model.wpMeshes.length, def.platforms.length);
    assert.ok(model.stage.isMesh);
    assert.ok(model.seatIndex.has('1-F-29'));
    assert.equal(model.placements.length, model.seats.count);
    for (const slab of model.wpMeshes) assert.ok(slab.position.y > 3, 'platforms sit on the row F tread');
  }
});
