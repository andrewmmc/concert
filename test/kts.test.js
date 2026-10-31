import assert from 'node:assert/strict';
import test from 'node:test';

import {
  KTS_ACCESSIBLE_ROW,
  KTS_GATE_TABLES,
  KTS_GATES,
  KTS_PDF_TOTALS,
  KTS_ROW_LABELS,
  KTS_SEAT_MOSAIC,
  KTS_SECTION_IDS,
  KTS_SHELL,
  KTS_SHOW_STAGE,
  kts,
  ktsBowlProfile,
  ktsShowRig,
  ktsTerraceRows,
  ktsAccessibleTotal,
  ktsPlacements,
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
import { getVenue, resolveLayout } from '../src/venues/index.js';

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
  const { a, b } = KTS_SHELL.opening;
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
    assert.ok(f.y < KTS_SHELL.opening.y);
  }
  assert.equal(kts.showEffects, true);
});

test('hangs the end videoboards under the retractable roof, clear of the sightlines behind them', () => {
  const { w, h, x, y } = KTS_SHELL.screen;
  assert.deepEqual([w, h].map((v) => Math.round(v * 2.33)), [28, 13]);
  assert.ok(x < KTS_SHELL.opening.a && y + h / 2 < KTS_SHELL.retractableY - 0.2);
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
