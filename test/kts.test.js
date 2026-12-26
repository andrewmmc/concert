import assert from 'node:assert/strict';
import test from 'node:test';

import * as THREE from 'three';

import {
  KTS_ACCESSIBLE_ROW,
  KTS_GATE_TABLES,
  KTS_DEFAULT_TIME,
  KTS_GATES,
  KTS_HARBOUR,
  KTS_PDF_TOTALS,
  KTS_ROOF,
  KTS_ROW_LABELS,
  KTS_SEAT_MOSAIC,
  KTS_SECTION_IDS,
  KTS_SHELL,
  KTS_SHOW_STAGE,
  KTS_TIMES_OF_DAY,
  kts,
  ktsAtmosphere,
  ktsBowlProfile,
  ktsShowRig,
  ktsTerraceRows,
  ktsAccessibleTotal,
  ktsMainTrussChords,
  ktsPlacements,
  ktsRoofHeight,
  ktsRoofOpacity,
  ktsRoofPanelPose,
  ktsRoofRing,
  ktsRowHeight,
  ktsRowLabels,
  ktsSeatCount,
  ktsSeatExists,
  ktsSeatNumbers,
  ktsSeatPosition,
  ktsSeatTotal,
  ktsSection,
  ktsSectionTotals,
} from '../src/venues/kts.js';
import { getVenue, resolveLayout, venues } from '../src/venues/index.js';

const range = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i);

test('KTS is registered at the stadium layout route', () => {
  assert.equal(getVenue('kts'), kts);
  assert.equal(resolveLayout(kts, 'stadium').id, 'stadium');
  assert.equal(resolveLayout(kts, 'unknown').id, 'stadium');
});

test('covers the section blocks drawn on the KTS plan', () => {
  assert.deepEqual(KTS_SECTION_IDS, [
    ...range(101, 110),
    ...range(201, 203),
    ...range(212, 240),
    ...range(501, 539),
  ]);
  for (const id of [204, 211, 540, 100, 241]) assert.equal(ktsSection(id), null, `section ${id}`);
  assert.equal(ktsSection('216').tier, 'Lower Level');
  assert.equal(ktsSection(105).tier, 'Inner Bowl');
  assert.equal(ktsSection(520).tier, 'Upper Level');
});

test('uses the row letters printed for each stand', () => {
  for (const omitted of ['I', 'O', 'U', 'II', 'OO', 'UU', 'WW', 'XX']) {
    assert.equal(KTS_ROW_LABELS.includes(omitted), false, omitted);
  }
  assert.deepEqual(ktsRowLabels(216), KTS_ROW_LABELS.slice(0, KTS_ROW_LABELS.indexOf('GG') + 1));
  assert.deepEqual(ktsRowLabels(236), KTS_ROW_LABELS);
  assert.deepEqual(ktsRowLabels(225).slice(-2), ['EE', 'FF']);
  assert.deepEqual(ktsRowLabels(104), ['D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M', 'N']);
  assert.deepEqual(ktsRowLabels(201).slice(0, 2), ['C', 'D']);

  const upperFull = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M',
    'AA', 'BB', 'CC', 'DD', 'EE', 'FF', 'GG', 'HH', 'JJ', 'KK', 'LL', 'MM', 'NN', 'PP', 'QQ'];
  assert.deepEqual(ktsRowLabels(506), upperFull);
  assert.deepEqual(ktsRowLabels(505), upperFull.filter((row) => !['K', 'L', 'M'].includes(row)));
  assert.deepEqual(ktsRowLabels(509), upperFull.slice(12));
  for (const id of KTS_SECTION_IDS) {
    assert.equal(ktsRowLabels(id).includes(KTS_ACCESSIBLE_ROW), false, `section ${id}`);
  }
});

test('keeps the seat numbers printed on the drawing', () => {
  assert.deepEqual(ktsSeatNumbers(216, 'A'), range(381, 407));
  assert.deepEqual(ktsSeatNumbers(216, 'GG'), range(381, 407));
  assert.deepEqual(ktsSeatNumbers(225, 'A'), range(93, 119));
  assert.deepEqual(ktsSeatNumbers(236, 'YY'), range(416, 439));
  assert.deepEqual(ktsSeatNumbers(201, 'FF'), range(1, 27));
  assert.deepEqual(ktsSeatNumbers(101, 'S'), range(78, 99));
  assert.deepEqual(ktsSeatNumbers(103, 'A'), [126]);
  assert.deepEqual(ktsSeatNumbers(519, 'A'), range(535, 562));
  assert.deepEqual(ktsSeatNumbers(519, 'QQ'), range(578, 605));
  // Printed gaps stay gaps: 505 row A skips 102-103, 509 row AA skips 264.
  assert.deepEqual(ktsSeatNumbers(505, 'A'), [...range(98, 101), ...range(104, 123)]);
  assert.deepEqual(ktsSeatNumbers(509, 'AA'), [...range(256, 263), ...range(265, 271)]);
});

test('validates section, row and seat boundaries', () => {
  assert.equal(ktsSeatExists(216, 'A', 381), true);
  assert.equal(ktsSeatExists(216, 'a', '407'), true);
  assert.equal(ktsSeatExists(216, 'A', 380), false);
  assert.equal(ktsSeatExists(216, 'A', 408), false);
  assert.equal(ktsSeatExists(216, 'HH', 381), false);
  assert.equal(ktsSeatExists(509, 'AA', 264), false);
  assert.equal(ktsSeatExists(509, 'A', 250), false);
  assert.equal(ktsSeatExists(540, 'A', 1), false);
  assert.equal(ktsSeatExists(204, 'A', 1), false);
  assert.equal(ktsSeatExists(216, 'A', 381.5), false);
  assert.equal(ktsSeatCount(216, 'Z'), 27);
  assert.equal(ktsSeatCount(999, 'A'), 0);
});

test('every section matches its printed gate table', () => {
  assert.deepEqual(Object.keys(KTS_GATE_TABLES).map(Number), KTS_SECTION_IDS);
  for (const id of KTS_SECTION_IDS) {
    const gate = KTS_GATE_TABLES[id];
    const totals = ktsSectionTotals(id);
    assert.equal(totals.bowl, gate.bowl, `section ${id} (${gate.gate}) bowl seats`);
    assert.equal(totals.accessible, gate.companion + gate.wheelchair, `section ${id} (${gate.gate}) WX positions`);
  }
  assert.equal(KTS_GATE_TABLES[216].gate, 'L2-17');
  assert.equal(KTS_GATE_TABLES[110].gate, 'L2-12');
  assert.equal(KTS_GATE_TABLES[539].gate, 'L5-39');
});

test('matches the aggregate PDF totals', () => {
  assert.deepEqual(KTS_PDF_TOTALS, { bowl: 47459, companion: 512, wheelchair: 512, fixed: 48483 });
  assert.equal(ktsSeatTotal(), KTS_PDF_TOTALS.bowl);
  assert.equal(ktsAccessibleTotal(), KTS_PDF_TOTALS.companion + KTS_PDF_TOTALS.wheelchair);
  const gates = Object.values(KTS_GATE_TABLES);
  assert.equal(gates.reduce((sum, gate) => sum + gate.bowl, 0), KTS_PDF_TOTALS.bowl);
  assert.equal(gates.reduce((sum, gate) => sum + gate.companion, 0), KTS_PDF_TOTALS.companion);
  assert.equal(gates.reduce((sum, gate) => sum + gate.wheelchair, 0), KTS_PDF_TOTALS.wheelchair);
});

test('places wheelchair and companion positions in row WX', () => {
  assert.equal(ktsSeatCount(216, KTS_ACCESSIBLE_ROW), 20);
  assert.equal(ktsSeatCount(508, KTS_ACCESSIBLE_ROW), 0);
  assert.equal(ktsSeatCount(518, KTS_ACCESSIBLE_ROW), 24);
  const wx = ktsSeatNumbers(216, KTS_ACCESSIBLE_ROW);
  for (const seat of wx) assert.ok(seat >= 381 && seat <= 407, `216 WX ${seat}`);
});

test('uses printed seat centres for positions', () => {
  assert.deepEqual(ktsSeatPosition(216, 'A', 381), { x: 771.1, y: 320.7 });
  assert.deepEqual(ktsSeatPosition(216, 'A', 407), { x: 771.1, y: 367.3 });
  assert.equal(ktsSeatPosition(216, 'A', 408), null);
  // Rows step away from the east touchline and seat numbers run north to south.
  assert.ok(ktsSeatPosition(216, 'B', 381).x > ktsSeatPosition(216, 'A', 381).x);
  assert.ok(ktsSeatPosition(216, 'A', 390).y > ktsSeatPosition(216, 'A', 381).y);
  assert.ok(ktsSeatPosition(509, 'QQ', 260).y < ktsSeatPosition(509, 'AA', 260).y);
});

test('raises rows through each tier', () => {
  assert.ok(ktsRowHeight(216, 'B') > ktsRowHeight(216, 'A'));
  assert.ok(ktsRowHeight(506, 'AA') > ktsRowHeight(506, 'M'));
  assert.ok(ktsRowHeight(506, 'A') > ktsRowHeight(236, 'YY'));
  assert.equal(ktsRowHeight(216, 'WX'), null);
});

test('builds one searchable placement per printed position', () => {
  const placements = ktsPlacements();
  assert.equal(placements.length, KTS_PDF_TOTALS.fixed);
  const keys = new Set(placements.map((p) => `${p.sec}-${p.row}-${p.seat}`));
  assert.equal(keys.size, placements.length);
  assert.ok(keys.has('216-A-381'));
  assert.ok(keys.has('236-YY-439'));
  assert.ok(keys.has('519-QQ-605'));
  assert.equal(keys.has('216-A-1'), false);
  for (const placement of placements) {
    assert.ok([placement.x, placement.y, placement.z, placement.yaw].every(Number.isFinite));
  }
  assert.equal(placements.filter((p) => p.accessible).length, 1024);
  assert.ok(placements.filter((p) => p.accessible).every((p) => p.row === KTS_ACCESSIBLE_ROW));
});

test('includes the upper gates called out by the plan', () => {
  assert.deepEqual(KTS_GATES, ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K']);
  assert.equal(kts.roofLabel, 'Retractable roof structure');
});

const canvasContext = () => new Proxy({}, {
  get: (target, key) => (key in target ? target[key]
    : String(key).startsWith('create') ? () => ({ addColorStop() {} }) : () => {}),
});

// Scene units per metre: the plan's ~0.28 m per point at PLAN_SCALE 0.12.
const METRE = 0.12 / 0.28;

function closeEnough(actual, expected, tolerance = 1e-6) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≉ ${expected}`);
}

test('sizes the roof opening and shell from the published stadium figures', () => {
  const opening = ktsRoofRing(1);
  assert.ok(Math.abs((2 * opening.a) / METRE - 141) < 0.5, 'opening runs 141 m north-south');
  assert.ok(Math.abs((2 * opening.b) / METRE - 87) < 0.5, 'opening spans 87 m east-west');
  assert.ok(Math.abs(KTS_ROOF.trussDepth / METRE - 20) < 1e-9);
  assert.ok(KTS_ROOF.crownY / METRE <= 60.8, 'crown stays under the 60.8 m structure height');

  assert.equal(ktsRoofHeight(0, 0), null, 'open over the pitch');
  assert.equal(ktsRoofHeight(opening.a - 0.5, 0), null);
  assert.equal(ktsRoofHeight(KTS_ROOF.base.a + 1, 0), null, 'nothing beyond the podium');
  let previous = Infinity;
  for (let x = opening.a + 0.5; x < KTS_ROOF.base.a; x += 2) {
    const height = ktsRoofHeight(x, 0);
    assert.ok(height <= previous + 1e-9, `shell falls toward the podium at x=${x}`);
    previous = height;
  }
});

test('keeps the shell and main trusses clear of every seat', () => {
  const eye = 1.28;
  for (const placement of ktsPlacements()) {
    const roof = ktsRoofHeight(placement.x, placement.z);
    assert.ok(roof !== null && roof - placement.y > 4, `${placement.sec}-${placement.row}-${placement.seat} under the shell`);
    if (Math.abs(Math.abs(placement.x) - KTS_ROOF.trussX) < 1.5) {
      const { bottom } = ktsMainTrussChords(placement.z);
      assert.ok(bottom - (placement.y + eye) > 0.5, `${placement.sec}-${placement.row}-${placement.seat} below the truss`);
    }
  }
  for (let z = -KTS_ROOF.trussHalfSpan; z <= KTS_ROOF.trussHalfSpan; z += 0.5) {
    const { top, bottom } = ktsMainTrussChords(z);
    const roof = ktsRoofHeight(KTS_ROOF.trussX, z) ?? KTS_ROOF.crownY;
    assert.ok(top < roof && bottom < top, `truss stays inside the shell at z=${z}`);
  }
  closeEnough(ktsMainTrussChords(0).top - ktsMainTrussChords(0).bottom, KTS_ROOF.trussDepth, 1e-2);
});

test('fades the roof only for close-in cameras outside the bowl', () => {
  assert.equal(ktsRoofOpacity(new THREE.Vector3(...kts.defaultCamera.position)), 1);
  assert.equal(ktsRoofOpacity({ x: 50, y: 16.9, z: -6.8 }), 1, 'seat view from the top of an end stand');
  assert.equal(ktsRoofOpacity({ x: 0, y: 10, z: 0 }), 1, 'inside the bowl under the opening');
  assert.ok(ktsRoofOpacity({ x: 30, y: 40, z: 34 }) < 0.3, 'zoomed in from above');
  assert.ok(ktsRoofOpacity({ x: 140, y: 60, z: 0 }) === 1);
});

test('slides the two roof panels between meeting over the pitch and parking over the stands', () => {
  const opening = ktsRoofRing(1);
  for (const side of [-1, 1]) {
    const closed = ktsRoofPanelPose(side, 0);
    const open = ktsRoofPanelPose(side, 1);
    assert.equal(Math.abs(closed.inner), 0);
    assert.ok(Math.abs(closed.outer) > opening.b, 'closed panel laps the fixed roof');
    assert.ok(Math.abs(open.inner) > opening.b, 'open panel clears the opening');
    assert.ok(Math.abs(open.outer) < KTS_ROOF.base.b);
    assert.equal(Math.abs(closed.tilt), 0);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const pose = ktsRoofPanelPose(side, t);
      for (const z of [pose.inner, pose.outer]) {
        const roof = ktsRoofHeight(0, z) ?? KTS_ROOF.crownY;
        assert.ok(pose.y > roof - 0.5, `panel rides above the shell at openness ${t}`);
      }
    }
  }
});

test('builds an open retractable roof over the pitch with an outward pearl shell', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true, value: { createElement: () => ({ getContext: () => canvasContext() }) },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'document', original);
    else delete globalThis.document;
  });
  const scene = new THREE.Scene();
  const { roofGroup, setRoofOpen } = kts.build({ scene });
  assert.equal(kts.retractableRoof, true);
  roofGroup.updateMatrixWorld(true);
  roofGroup.traverse((object) => {
    if (!object.geometry) return;
    object.geometry.computeBoundingBox();
    assert.ok(object.geometry.boundingBox.min.toArray().every(Number.isFinite));
    assert.ok(object.geometry.boundingBox.max.toArray().every(Number.isFinite));
  });

  const down = new THREE.Vector3(0, -1, 0);
  const hits = (x, z) => new THREE.Raycaster(new THREE.Vector3(x, 80, z), down).intersectObject(roofGroup, true);
  assert.equal(hits(0, 0).length, 0, 'panels are parked clear of the pitch');
  assert.ok(hits(0, 30).length > 0, 'parked panel over the east-west stands');
  assert.ok(hits(45, 0).length > 0, 'fixed roof over the end stands');

  const shell = roofGroup.getObjectByName('roof-shell');
  const position = shell.geometry.attributes.position;
  const normal = shell.geometry.attributes.normal;
  for (let i = 0; i < position.count; i += 97) {
    const outward = normal.getX(i) * position.getX(i) + normal.getZ(i) * position.getZ(i);
    assert.ok(outward > 0 || normal.getY(i) > 0.9, `shell vertex ${i} faces outward`);
  }

  setRoofOpen(false, { instant: true });
  roofGroup.updateMatrixWorld(true);
  assert.ok(hits(0, 0).length > 0, 'closed panels cover the pitch');
  assert.ok(hits(0, 12).length > 0 && hits(0, -12).length > 0);
  setRoofOpen(true);
  roofGroup.updateMatrixWorld(true);
  assert.ok(hits(0, 0).length > 0, 'opening animates rather than jumping');
  setRoofOpen(true, { instant: true });
  roofGroup.updateMatrixWorld(true);
  assert.equal(hits(0, 0).length, 0);

  shell.onBeforeRender(null, scene, { position: new THREE.Vector3(30, 40, 34) });
  assert.ok(shell.material.opacity < 0.3);
  assert.equal(shell.material.depthWrite, false);
  shell.onBeforeRender(null, scene, { position: new THREE.Vector3(...kts.defaultCamera.position) });
  assert.equal(shell.material.opacity, 1);
  assert.equal(shell.material.depthWrite, true);
});

test('does not expose the misc source drawing as a public URL', () => {
  assert.equal(kts.planUrl, undefined);
  for (const layout of kts.layouts) assert.equal(layout.planUrl, undefined);
});

const sectorOf = (p, bins) => Math.min(bins - 1, Math.floor(((Math.atan2(p.z, p.x) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * bins));

test('paints every tier in the five-colour seat mosaic', () => {
  const placements = ktsPlacements();
  const mosaic = new Set(KTS_SEAT_MOSAIC.map((entry) => entry.color));
  const bowl = placements.filter((p) => !p.accessible);
  assert.ok(bowl.every((p) => mosaic.has(p.color)));
  for (const tier of ['Inner Bowl', 'Lower Level', 'Upper Level']) {
    const colors = new Set(bowl.filter((p) => p.tier === tier).map((p) => p.color));
    assert.equal(colors.size, KTS_SEAT_MOSAIC.length, `${tier} uses the full mosaic`);
  }
  for (const { color, weight } of KTS_SEAT_MOSAIC) {
    const share = bowl.filter((p) => p.color === color).length / bowl.length;
    assert.ok(Math.abs(share - weight) < 0.01, `${color} share ${share}`);
  }
  assert.ok(placements.filter((p) => p.accessible).every((p) => !mosaic.has(p.color)));
});

test('lofts one stepped terrace per tier through its rows, front to back', () => {
  const placements = ktsPlacements();
  const groups = ktsTerraceRows(placements);
  assert.deepEqual(groups.map((group) => group.name), ['inner', 'lower', 'upper']);
  for (const group of groups) {
    assert.ok(group.rows.length > 5);
    for (let k = 1; k < group.rows.length; k++) assert.ok(group.rows[k].y > group.rows[k - 1].y);
    assert.ok(group.rows.every((row) => row.r.length === KTS_SHELL.bins));
  }
  const lower = groups[1];
  assert.equal(lower.rows[0].y, ktsRowHeight(216, 'A'));
  assert.equal(lower.rows.at(-1).y, ktsRowHeight(236, 'YY'));
  assert.equal(groups[2].base, KTS_SHELL.upperBaseY);
  assert.ok(groups[2].rows[0].y > KTS_SHELL.upperBaseY);
});

test('fits the suite ring, Level 5 and the roof round the seats', () => {
  const placements = ktsPlacements();
  const { bins } = KTS_SHELL;
  const profile = ktsBowlProfile(placements);
  for (const p of placements) {
    const b = sectorOf(p, bins);
    const r = Math.hypot(p.x, p.z);
    if (p.sec < 500) assert.ok(r < profile.lowerBack[b], `${p.sec}-${p.row}-${p.seat} inside the Level 2 back wall`);
    else {
      assert.ok(r > profile.upperFront[b] && r < profile.upperBack[b], `${p.sec}-${p.row}-${p.seat} within Level 5`);
      assert.ok(p.y < KTS_SHELL.roofEdgeY - 1);
    }
  }
  const lowerTop = Math.max(...placements.filter((p) => p.sec < 500).map((p) => p.y));
  const upperFront = Math.min(...placements.filter((p) => p.sec >= 500).map((p) => p.y));
  assert.ok(lowerTop < KTS_SHELL.suitesY[0] && KTS_SHELL.suitesY[1] < upperFront);
  // No Level 5 behind the south stand (-X), where the glass wall stands.
  assert.ok(Number.isNaN(profile.upperFront[bins / 2]));
  assert.ok(Number.isFinite(profile.upperFront[0]) && Number.isFinite(profile.upperFront[bins / 4]));
  // The retractable roof opening stays inside Level 5.
  const { a, b } = ktsRoofRing(1);
  assert.ok(a < profile.upperFront[0] && b < profile.upperFront[bins / 4] && b < profile.upperFront[(3 * bins) / 4]);
});

test('sets the show stage in the south stage pocket with its rig aimed up the pitch', () => {
  const { x0, x1, z0, z1 } = KTS_SHOW_STAGE;
  assert.ok(x0 < x1 && x1 < 0 && z0 < 0 && z1 > 0);
  const { trusses, fixtures } = ktsShowRig();
  assert.equal(trusses.length, 3);
  for (const f of fixtures) {
    assert.ok(f.dirX > 0);
    assert.ok(f.x >= x0 && f.x <= x1 && f.z > z0 && f.z < z1);
    assert.ok(f.y < KTS_SHELL.rigY && KTS_SHELL.rigY < KTS_ROOF.crownY);
  }
  assert.equal(kts.showEffects, true);
});

test('hangs the end videoboards under the main trusses, clear of the sightlines behind them', () => {
  const { w, h, x, y } = KTS_SHELL.screen;
  assert.deepEqual([w, h].map((v) => Math.round(v * 2.33)), [28, 13]);
  assert.ok(x < ktsRoofRing(1).a && x > KTS_ROOF.trussX - 2, 'hangs just inside the opening by the main truss');
  assert.ok(y - h / 2 > ktsMainTrussChords(0).bottom, 'clear of the bottom chord');
  assert.ok(y + h / 2 < KTS_ROOF.crownY, 'under the closed panels');
  const bottom = y - h / 2;
  const behind = ktsPlacements().filter((p) => p.sec >= 500 && Math.abs(p.x) > x && Math.abs(p.z) < w / 2);
  assert.ok(behind.length > 500);
  for (const p of behind) {
    // Seated eye to the centre spot, where the line passes the board.
    const f = x / Math.abs(p.x);
    const sightline = (p.y + 0.55) * f + 0.5 * (1 - f);
    assert.ok(sightline < bottom, `${p.sec}-${p.row}-${p.seat} sees under the board`);
  }
});

test('resolves day and night lighting with the show and roof state', () => {
  const { day, night } = KTS_TIMES_OF_DAY;
  const luminance = (hex) => new THREE.Color(hex).getHSL({}).l;
  assert.ok(luminance(night.sky[0]) < luminance(day.sky[0]) && luminance(night.fog.color) < luminance(day.fog.color));
  assert.ok(night.sun.intensity < day.sun.intensity / 3, 'moonlight is far weaker than sunlight');
  assert.ok(day.sun.position[0] < 0 && day.sun.position[1] > 0, 'the sun stands to the south, over the harbour');
  assert.equal(night.sun.shadow, undefined);
  assert.ok(day.sun.shadow > ktsRoofRing(0).a, 'shadows cover the whole shell');
  assert.equal(KTS_DEFAULT_TIME, 'night');

  const nightEvent = ktsAtmosphere('night', { show: false });
  assert.equal(nightEvent.floodlights, 1);
  assert.equal(nightEvent.facade, 'glow');
  assert.equal(nightEvent.concourse, 1);
  assert.equal(nightEvent.sunShadows, false);

  const nightShow = ktsAtmosphere('night', { show: true });
  assert.ok(nightShow.floodlights > 0 && nightShow.floodlights < 0.2, 'floodlights dim under the show rig');
  assert.equal(nightShow.facade, 'show');
  assert.ok(nightShow.house < nightEvent.house);

  const sunny = ktsAtmosphere('day', { show: false, openness: 1 });
  assert.equal(sunny.floodlights, 0);
  assert.equal(sunny.concourse, 0);
  assert.equal(sunny.sunShadows, true);
  assert.equal(sunny.hemisphere, day.hemisphere.intensity);

  const covered = ktsAtmosphere('day', { show: false, openness: 0 });
  assert.ok(covered.floodlights > 0, 'floodlights make up for a closed roof by day');
  assert.ok(covered.hemisphere < sunny.hemisphere);
  assert.ok(ktsAtmosphere('day', { openness: 0.5 }).floodlights < covered.floodlights);
  assert.equal(ktsAtmosphere('day', { show: true, openness: 0 }).floodlights, 0);
  assert.equal(ktsAtmosphere('day', { show: true }).facade, 'daylight');
  assert.equal(ktsAtmosphere('dusk').time, 'day');
});

test('places the harbour south of the glass wall, outside the podium', () => {
  assert.ok(KTS_HARBOUR.x1 < -ktsRoofRing(0).a);
  assert.ok(KTS_HARBOUR.x0 < KTS_HARBOUR.x1);
});

test('switches the sky, sun, floodlights and concourse between day and night', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true, value: { createElement: () => ({ getContext: () => canvasContext() }) },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'document', original);
    else delete globalThis.document;
  });
  const world = new THREE.Scene();
  world.fog = new THREE.Fog(0x000000, 1, 2);
  const environment = {
    scene: world,
    hemisphere: new THREE.HemisphereLight(),
    sun: new THREE.DirectionalLight(),
    fill: new THREE.DirectionalLight(),
  };
  const scene = new THREE.Scene();
  const { setTimeOfDay, setRoofOpen, showGroup, roofGroup, seats } = kts.build({ scene }, {});
  assert.equal(kts.dayNight, true);
  assert.equal(typeof setTimeOfDay, 'function');
  assert.ok(roofGroup.getObjectByName('roof-shell').castShadow);
  assert.ok(roofGroup.getObjectByName('roof-panel-east').castShadow);
  assert.ok(seats.receiveShadow);

  const lit = kts.build({ scene: new THREE.Scene(), environment }, {});
  const glow = (model) => model.roofGroup.parent.getObjectByName('concourse-glow');
  const halo = (model) => model.roofGroup.getObjectByName('floodlight-halos').material;
  assert.ok(world.background, 'the default night sky is applied on build');
  assert.equal(environment.sun.castShadow, false);
  assert.ok(glow(lit).visible);

  lit.showGroup.visible = false;
  lit.setTimeOfDay('night');
  assert.ok(halo(lit).opacity > 0.5, 'floodlights blaze for a night event');

  lit.setTimeOfDay('day');
  const { day } = KTS_TIMES_OF_DAY;
  assert.equal(environment.sun.castShadow, true);
  assert.equal(environment.sun.intensity, day.sun.intensity);
  assert.equal(world.fog.color.getHexString(), new THREE.Color(day.fog.color).getHexString());
  assert.equal(environment.sun.shadow.camera.right, day.sun.shadow);
  assert.equal(glow(lit).visible, false);
  assert.equal(halo(lit).opacity, 0);

  lit.setRoofOpen(false, { instant: true });
  lit.setTimeOfDay('day');
  assert.ok(halo(lit).opacity > 0, 'floodlights come on under a closed roof by day');
  assert.ok(environment.hemisphere.intensity < day.hemisphere.intensity);

  lit.setTimeOfDay('night');
  assert.equal(environment.sun.castShadow, false);
  assert.ok(environment.sun.intensity < day.sun.intensity);
  assert.equal(showGroup.visible, true);
  assert.equal(typeof setRoofOpen, 'function');
});

test('offers the day and night switch on the open-air stadiums only', () => {
  assert.deepEqual(venues.filter((venue) => venue.dayNight).map((venue) => venue.id), ['kts', 'hks']);
});
