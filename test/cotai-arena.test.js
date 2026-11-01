import assert from 'node:assert/strict';
import test from 'node:test';

import { ENGLISH, TRADITIONAL_CHINESE, getVenueText } from '../src/lib/i18n.js';
import { assessSeat, compileSightlines } from '../src/lib/sightlines.js';
import {
  COTAI_PUBLISHED_CAPACITY, COTAI_LOWER_SECTIONS, COTAI_SECTION_SOURCES, COTAI_UPPER_SECTIONS, COTAI_VIP_BOXES,
  cotaiBowlPlanTotal, cotaiSectionConfidence,
} from '../src/venues/cotai-arena-data.js';
import {
  COTAI_ROW_COUNTS, COTAI_SEAT_PLAN, cotaiArena, cotaiPlacements, cotaiSeatTotals, cotaiSightlines, cotaiStage, splitSeats,
} from '../src/venues/cotai-arena.js';
import { getVenue } from '../src/venues/index.js';

const END = cotaiPlacements('end-stage');
const CENTRE = cotaiPlacements('centre-stage');
const find = (placements, sec, row, seat) => placements.find((p) => p.sec === sec && p.row === row && p.seat === seat);
const rowsIn = (placements, sec) => [...new Set(placements.filter((p) => p.sec === sec).map((p) => p.row))];
const seatsIn = (placements, sec, row) => placements.filter((p) => p.sec === sec && p.row === row).map((p) => p.seat);

test('registered as a Macau venue with both concert layouts', () => {
  const venue = getVenue('cotai-arena');
  assert.equal(venue, cotaiArena);
  assert.deepEqual(venue.region, { name: 'Macau', zh: '澳門', country: 'MO' });
  assert.deepEqual(venue.layouts.map((l) => l.id), ['end-stage', 'centre-stage']);
  assert.equal(venue.showEffects, true);
  assert.equal(typeof venue.sightlines, 'function');
});

test('the floor plan sections sum to the printed bowl total', () => {
  // Printed on the official Level 1 plan: 11,289 seats; T119 carries no
  // number and is modelled as 44 (mirroring T121).
  assert.deepEqual(cotaiBowlPlanTotal(), { lower: 6293, vip: 158, upper: 4882, total: 11333 });
  assert.equal(COTAI_LOWER_SECTIONS.length, 26);
  assert.equal(COTAI_UPPER_SECTIONS.length, 32);
  assert.equal(COTAI_VIP_BOXES.length, 15);
});

test('every telescopic, fixed and upper block keeps its published seat count', () => {
  for (const s of COTAI_LOWER_SECTIONS) {
    const rows = COTAI_ROW_COUNTS.get(s.id);
    const sum = (block) => rows.filter((r) => r.block === block).reduce((n, r) => n + r.n, 0);
    if (s.tel) assert.equal(sum(`T${s.id}`), s.tel[2], `T${s.id}`);
    assert.equal(sum(String(s.id)), s.fixed[2], String(s.id));
  }
  for (const s of COTAI_UPPER_SECTIONS) {
    assert.equal(CENTRE.filter((p) => p.sec === s.id).length, s.total, String(s.id));
  }
  for (const box of COTAI_VIP_BOXES) {
    assert.equal(END.filter((p) => p.sec === box.id).length, box.seats, box.id);
  }
  // With every telescopic row out, open lower sections seat their full totals.
  for (const s of COTAI_LOWER_SECTIONS.filter((x) => ![104, 105, 106, 107, 108, 109, 110].includes(x.id))) {
    const seats = END.filter((p) => p.sec === s.id && !p.accessible).length;
    assert.equal(seats, (s.tel?.[2] ?? 0) + s.fixed[2], String(s.id));
  }
});

test('modelled totals stay within the published 14,000 capacity', () => {
  assert.deepEqual(cotaiSeatTotals('end-stage'), {
    lower: 4665, vip: 158, upper: 4882, floor: 1980, wheelchair: 16, seats: 11685,
  });
  assert.deepEqual(cotaiSeatTotals('centre-stage'), {
    lower: 5517, vip: 158, upper: 4882, floor: 1480, wheelchair: 16, seats: 12037,
  });
  for (const id of ['end-stage', 'centre-stage']) {
    const { seats, wheelchair } = cotaiSeatTotals(id);
    assert.ok(seats + wheelchair <= COTAI_PUBLISHED_CAPACITY, id);
  }
});

test('row letters stop at the ends printed on the Cotai Ticketing maps', () => {
  assert.deepEqual(rowsIn(END, 112), 'ABCDEFGHIJKLMNOPQRS'.split(''));
  assert.deepEqual(rowsIn(END, 125).at(-1), 'S');
  assert.deepEqual(rowsIn(END, 120), 'ABCDEFGHIJKLMNOPQR'.split(''));
  assert.deepEqual(rowsIn(CENTRE, 107), 'DEFGHIJKLMNOPQRST'.split(''));
  assert.deepEqual(rowsIn(CENTRE, 219), 'ABCDEFGHIJK'.split(''));
  assert.deepEqual(rowsIn(CENTRE, 221), 'ABCDEFGHIJKLM'.split(''));
  assert.deepEqual(rowsIn(CENTRE, 224), 'ABCDEFGHIJ'.split(''));
  // Fan seat-view posts.
  for (const [sec, row, seat] of [[120, 'P', 13], [112, 'D', 11], [116, 'R', 13], [125, 'J', 7], [125, 'L', 2], [125, 'O', 16], [217, 'E', 6], [224, 'G', 5], [227, 'C', 1]]) {
    assert.ok(find(END, sec, row, seat), `${sec}-${row}-${seat}`);
  }
});

test('seat numbers run 1..n in every row with no gaps', () => {
  for (const placements of [END, CENTRE]) {
    const rows = new Map();
    for (const p of placements) {
      const key = `${p.sec}|${p.row}`;
      rows.set(key, [...(rows.get(key) || []), p.seat]);
    }
    for (const [key, seats] of rows) {
      assert.deepEqual(seats, Array.from({ length: seats.length }, (_, i) => i + 1), key);
    }
    assert.equal(new Set(placements.map((p) => `${p.sec}-${p.row}-${p.seat}`)).size, placements.length);
  }
  const last = seatsIn(END, 115, 'L').length;
  assert.ok(find(END, 115, 'L', last));
  assert.equal(find(END, 115, 'L', last + 1), undefined);
  assert.equal(find(END, 115, 'L', 0), undefined);
});

test('end stage closes 104–110 behind the stage and greys out 203 and 214', () => {
  for (const sec of [104, 105, 106, 107, 108, 109, 110]) {
    assert.equal(END.filter((p) => p.sec === sec).length, 0, String(sec));
    assert.ok(CENTRE.some((p) => p.sec === sec), String(sec));
  }
  const restricted = [...new Set(END.filter((p) => p.restricted).map((p) => p.sec))].sort();
  assert.deepEqual(restricted, [203, 214]);
  assert.ok(!CENTRE.some((p) => p.restricted));
  const compiled = compileSightlines(cotaiSightlines('end-stage'));
  const seat = find(END, 203, 'C', 3);
  assert.deepEqual([assessSeat(seat, compiled).level, assessSeat(seat, compiled).causes[0]], ['restricted', 'plan']);
});

test('centre stage retracts telescopic rows A–C and keeps fixed rows', () => {
  for (const sec of [112, 101, 120, 107]) {
    assert.ok(!CENTRE.some((p) => p.sec === sec && ['A', 'B', 'C'].includes(p.row)), String(sec));
    assert.ok(CENTRE.some((p) => p.sec === sec && p.row === 'D'), String(sec));
  }
  assert.ok(find(END, 112, 'A', 1));
  // Retracting rows never renumbers the rest.
  assert.deepEqual(seatsIn(CENTRE, 112, 'D'), seatsIn(END, 112, 'D'));
  assert.equal(CENTRE.filter((p) => p.block === 'T122').length, 0);
});

test('row Y wheelchair spaces sit behind 103, 111, 116 and 124 in both layouts', () => {
  for (const placements of [END, CENTRE]) {
    const spaces = placements.filter((p) => p.accessible);
    assert.equal(spaces.length, 16);
    assert.deepEqual([...new Set(spaces.map((p) => p.sec))].sort(), [103, 111, 116, 124]);
    for (const p of spaces) {
      assert.equal(p.row, 'Y');
      assert.equal(p.zone, 'Wheelchair position');
      const back = Math.max(...placements.filter((q) => q.sec === p.sec && !q.accessible).map((q) => q.depth));
      assert.ok(p.depth > back, `${p.sec}-Y-${p.seat} behind the last row`);
    }
  }
  assert.equal(find(END, 103, 'Y', 4).accessible, true);
  assert.equal(find(END, 103, 'Y', 5), undefined);
});

test('concert floor blocks fill their rows and stay clear of the stage', () => {
  const count = (placements, sec) => placements.filter((p) => p.sec === sec).length;
  assert.equal(count(END, 'VIP'), 28 * 44);
  assert.equal(count(END, 'AR'), 17 * 44);
  assert.equal(count(CENTRE, 'FN'), 19 * 40);
  assert.equal(count(CENTRE, 'FS'), 18 * 40);
  assert.deepEqual(rowsIn(END, 'AR'), ['CC', 'DD', 'EE', 'FF', 'GG', 'HH', 'II', 'JJ', 'KK', 'LL', 'MM', 'NN', 'OO', 'PP', 'QQ', 'RR', 'SS']);
  for (const [id, placements] of [['end-stage', END], ['centre-stage', CENTRE]]) {
    const stage = cotaiStage(id);
    for (const p of placements.filter((q) => q.stand === 'floor')) {
      assert.ok(Math.abs(p.x - stage.x) > stage.w / 2 + 1 || Math.abs(p.z - stage.z) > stage.d / 2 + 1, `${p.sec}-${p.row}-${p.seat}`);
      assert.ok(Math.abs(p.x) < 13 && Math.abs(p.z) < 30.5, 'inside the published 26 m × 61 m floor');
    }
  }
});

test('seats in neighbouring sections never overlap', () => {
  for (const placements of [END, CENTRE]) {
    const grid = new Map();
    const cell = (x, z) => `${Math.floor(x / 0.5)},${Math.floor(z / 0.5)}`;
    for (const p of placements) grid.set(cell(p.x, p.z), [...(grid.get(cell(p.x, p.z)) || []), p]);
    for (const p of placements) {
      for (let a = -1; a <= 1; a++) {
        for (let b = -1; b <= 1; b++) {
          for (const q of grid.get(`${Math.floor(p.x / 0.5) + a},${Math.floor(p.z / 0.5) + b}`) || []) {
            if (q === p || (q.sec === p.sec && q.row === p.row)) continue;
            const apart = Math.hypot(p.x - q.x, p.z - q.z) >= 0.36 || Math.abs(p.y - q.y) >= 0.3;
            assert.ok(apart, `${p.sec}-${p.row}-${p.seat} / ${q.sec}-${q.row}-${q.seat}`);
          }
        }
      }
    }
  }
});

test('splits seats in proportion to row length within the minimum pitch', () => {
  assert.deepEqual(splitSeats(10, [1, 1, 2]), [3, 2, 5]);
  assert.deepEqual(splitSeats(21, [1, 9], 0.46), [2, 19]);
  assert.equal(splitSeats(242, [10, 11, 12, 13]).reduce((a, b) => a + b, 0), 242);
});

test('show set-ups face the audience and clear the stage-side lower seats', () => {
  const end = compileSightlines(cotaiSightlines('end-stage'));
  assert.equal(assessSeat(find(END, 112, 'D', 11), end).level, 'clear');
  assert.equal(assessSeat(find(END, 'VIP', 'A', 22), end).level, 'clear');
  const centre = compileSightlines(cotaiSightlines('centre-stage'));
  assert.equal(cotaiSightlines('centre-stage').screens.length, 4);
  assert.equal(assessSeat(find(CENTRE, 'FN', 'S', 20), centre).level, 'clear');
});

test('English and Traditional Chinese labels', () => {
  const venue = getVenue('cotai-arena');
  assert.equal(getVenueText(ENGLISH, venue).name, 'Cotai Arena');
  assert.equal(getVenueText(TRADITIONAL_CHINESE, venue).name, '威尼斯人綜藝館');
  assert.equal(getVenueText(TRADITIONAL_CHINESE, venue, venue.layouts[0]).layoutName, '正面舞台');
  assert.equal(getVenueText(TRADITIONAL_CHINESE, venue, venue.layouts[1]).layoutName, '四面台');
  assert.equal(getVenueText(TRADITIONAL_CHINESE, venue).sides.length, venue.sides.length);
});

const rowCount = (sec, row) => COTAI_ROW_COUNTS.get(sec).find((r) => r.row === row)?.n;
const blockRows = (sec, block) => COTAI_ROW_COUNTS.get(sec).filter((r) => r.block === block);

test('rows printed on the NBA China Games 2026 map keep their seat ranges', () => {
  // 107 row A is numbered 1→17; T107's 187 seats are 11 such rows (A–K).
  assert.equal(rowCount(107, 'A'), 17);
  assert.deepEqual(blockRows(107, 'T107').map((r) => r.n), Array(11).fill(17));
  assert.deepEqual(blockRows(107, 'T107').map((r) => r.row), 'ABCDEFGHIJK'.split(''));
  // 120 row B is numbered 22←1; T120's 242 seats are 11 rows of 22.
  assert.equal(rowCount(120, 'B'), 22);
  assert.deepEqual(blockRows(120, 'T120').map((r) => r.n), Array(11).fill(22));
});

test('side blocks drawn as 1–16 rectangles seat 16 to a telescopic row', () => {
  for (const sec of [112, 113, 114, 115]) {
    assert.deepEqual(blockRows(sec, `T${sec}`).map((r) => r.n), Array(12).fill(16), String(sec));
    assert.deepEqual(blockRows(sec, `T${sec}`).map((r) => r.row), 'ABCDEFGHIJKL'.split(''), String(sec));
  }
  for (const sec of [125, 102]) {
    assert.deepEqual(blockRows(sec, `T${sec}`).map((r) => r.n), Array(9).fill(16), String(sec));
    // 162 fixed seats over rows J–S cannot all be 16: two rows carry 17.
    assert.deepEqual(blockRows(sec, String(sec)).map((r) => r.n).sort(), [...Array(8).fill(16), 17, 17], String(sec));
  }
});

test('seat 1 sits at the end the ticketing maps number from', () => {
  const ends = (sec, row) => [find(END, sec, row, 1), find(END, sec, row, seatsIn(END, sec, row).length)];
  // East side (101/102/125/126): seat 1 toward the 120 end (−z).
  for (const sec of [125, 102]) { const [a, b] = ends(sec, 'M'); assert.ok(a.z < b.z, String(sec)); }
  // West side (112–115): seat 1 toward the 107 end (+z).
  for (const sec of [112, 115]) { const [a, b] = ends(sec, 'M'); assert.ok(a.z > b.z, String(sec)); }
  // 120 row B runs 22←1 seen from the 107 end: seat 1 on the west (−x).
  { const [a, b] = ends(120, 'B'); assert.ok(a.x < b.x); }
  // 107 row A runs 1→17 seen from the floor: seat 1 on the east (+x).
  const [a, b] = [find(CENTRE, 107, 'D', 1), find(CENTRE, 107, 'D', 17)];
  assert.ok(a.x > b.x);
});

test('row letters match every section a ticketing map labels', () => {
  const expect = {
    103: ['A', 'S'], 111: ['A', 'S'], 114: ['A', 'S'], 116: ['A', 'S'], 124: ['A', 'S'],
    203: ['A', 'K'], 214: ['A', 'K'], 216: ['A', 'K'], 219: ['A', 'K'], 230: ['A', 'K'], 201: ['A', 'K'],
    206: ['A', 'M'], 211: ['A', 'M'], 221: ['A', 'M'], 228: ['A', 'M'], 209: ['A', 'J'], 224: ['A', 'J'],
  };
  for (const [sec, [first, last]] of Object.entries(expect)) {
    const rows = COTAI_ROW_COUNTS.get(Number(sec)).map((r) => r.row);
    assert.deepEqual([rows[0], rows.at(-1)], [first, last], sec);
  }
  for (const sec of [103, 111, 116, 124]) assert.ok(find(END, sec, 'Y', 1), `${sec} row Y`);
});

test('every section records its sources and the seat plan follows them', () => {
  const keys = new Set(['PLAN', 'NBA', 'ROS', 'GH', 'BM', 'WM', 'SS', 'PK', 'CL', 'PC', 'SM']);
  for (const [sec, src] of Object.entries(COTAI_SECTION_SOURCES)) {
    for (const key of [...(src.rows ?? []), ...(src.seats ?? [])]) assert.ok(keys.has(key), `${sec} ${key}`);
  }
  assert.equal(cotaiArena.seatPlan, COTAI_SEAT_PLAN);
  assert.equal(COTAI_SEAT_PLAN.status, 'estimated');
  assert.ok(COTAI_SEAT_PLAN.note && COTAI_SEAT_PLAN.noteZh);
  const searchable = new Set([...END, ...CENTRE].map((p) => String(p.sec)));
  assert.deepEqual(Object.keys(COTAI_SEAT_PLAN.sections).sort(), [...searchable].sort());
  const partial = Object.entries(COTAI_SEAT_PLAN.sections).filter(([, v]) => v === 'partial').map(([k]) => k);
  assert.deepEqual(partial.sort(), ['101', '102', '107', '112', '115', '120', '125', '126']);
  assert.equal(cotaiSectionConfidence(217), 'fan');
  assert.equal(cotaiSectionConfidence(104), 'estimated');
});
