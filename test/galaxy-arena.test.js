import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { describeSeat, getVenueText, TRADITIONAL_CHINESE } from '../src/lib/i18n.js';
import { assessSeat, compileSightlines } from '../src/lib/sightlines.js';
import { crowdSeatIndices } from '../src/scene.js';
import {
  GALAXY_ARENA_AISLE,
  GALAXY_ARENA_CAPACITY,
  GALAXY_ARENA_LEVELS,
  GALAXY_ARENA_SECTIONS,
  GALAXY_ARENA_WHEELCHAIR_BAYS,
  bowlDistance,
  galaxyArena,
  galaxyArenaBowlSeatTotal,
  galaxyArenaCrowdPlan,
  galaxyArenaFloorSeats,
  galaxyArenaIsRestrictedView,
  galaxyArenaIsWheelchairSeat,
  galaxyArenaLayout,
  galaxyArenaOpenSections,
  galaxyArenaPlacements,
  galaxyArenaRowLabels,
  galaxyArenaSeatExists,
  galaxyArenaSeatNumbers,
  galaxyArenaShowRig,
  galaxyArenaSightlines,
  galaxyArenaTotals,
  polarAngle,
} from '../src/venues/galaxy-arena.js';
import { GALAXY_ARENA_FAN_SEATS, GALAXY_ARENA_OFFICIAL_PLANS, GALAXY_ARENA_SECTION_SOURCES } from '../src/venues/galaxy-arena-seat-data.js';
import { getVenue, resolveLayout } from '../src/venues/index.js';

const range = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i);
const ids = (from, to) => range(from, to);
const find = (placements, sec, row, seat) => placements.find((p) => p.sec === sec && p.row === row && p.seat === seat);

test('Galaxy Arena is registered as a Macau venue with end-stage and centre-stage routes', () => {
  assert.equal(getVenue('galaxy-arena'), galaxyArena);
  assert.equal(resolveLayout(galaxyArena, 'center-stage').id, 'center-stage');
  assert.equal(resolveLayout(galaxyArena, 'unknown').id, 'end-stage');
  assert.deepEqual(galaxyArena.region, { name: 'Macau', zh: '澳門', country: 'MO' });
  assert.equal(galaxyArena.showEffects, true);
  assert.equal(typeof galaxyArena.sightlines, 'function');
});

test('has the 51 bowl sections over three levels with the published row letters', () => {
  assert.deepEqual(GALAXY_ARENA_SECTIONS.map((s) => s.id), [...ids(101, 115), ...ids(201, 219), ...ids(301, 317)]);
  for (const section of GALAXY_ARENA_SECTIONS) {
    assert.equal(section.level, Math.floor(section.id / 100));
    const domain = GALAXY_ARENA_LEVELS[section.level].rows;
    for (const row of Object.keys(section.rows)) assert.ok(domain.includes(row), `${section.id} row ${row}`);
  }
  assert.deepEqual(GALAXY_ARENA_LEVELS[1].rows, 'EFGHJKLMNPQRSTUVW'.split(''));
  assert.deepEqual(GALAXY_ARENA_LEVELS[2].rows, 'ABCDEFGHJK'.split(''));
  assert.deepEqual(GALAXY_ARENA_LEVELS[3].rows, 'ABCDEFGHJKLM'.split(''));
  assert.deepEqual(galaxyArenaRowLabels(101).slice(0, 2), ['M', 'N']);
  assert.deepEqual(galaxyArenaRowLabels(106).at(-1), 'WC');
  assert.deepEqual(galaxyArenaRowLabels(999), []);
});

test('seat ranges match the rows seen in fan seat-view posts, with vomitory gaps', () => {
  assert.deepEqual(galaxyArenaSeatNumbers(112, 'W'), range(1, 23));
  assert.equal(galaxyArenaSeatExists(112, 'W', 13), true);
  assert.equal(galaxyArenaSeatExists(112, 'W', 24), false);
  assert.equal(galaxyArenaSeatExists(113, 'V', 5), true);
  assert.equal(galaxyArenaSeatExists(114, 'T', 19), true);
  assert.equal(galaxyArenaSeatExists(108, 'P', 1), true);
  assert.equal(galaxyArenaSeatExists(216, 'K', 6), true);
  assert.equal(galaxyArenaSeatExists(216, 'J', 6), false);
  assert.equal(galaxyArenaSeatExists(315, 'H', 14), true);
  // Level 1 starts at row E; rows I and O are never used.
  assert.equal(galaxyArenaSeatExists(108, 'D', 1), false);
  assert.equal(galaxyArenaSeatExists(108, 'I', 1), false);
  assert.equal(galaxyArenaSeatExists(108, 'R', 28), true);
  assert.equal(galaxyArenaSeatExists(108, 'S', 1), false);
  // Vomitory notches: 209 rows F–K lose seats 9–14, 309 row M keeps only 1–3 and 26–28.
  assert.deepEqual(galaxyArenaSeatNumbers(209, 'F'), [...range(1, 8), ...range(15, 22)]);
  assert.deepEqual(galaxyArenaSeatNumbers(309, 'M'), [1, 2, 3, 26, 27, 28]);
  assert.equal(galaxyArenaBowlSeatTotal(), 9893);
});

test('seat numbers rise anticlockwise and the front rows follow the fitted bowl outline', () => {
  const placements = galaxyArenaPlacements('center-stage');
  const [first, last] = [find(placements, 108, 'E', 1), find(placements, 108, 'E', 22)];
  assert.ok(first.x < 0 && last.x > 0, '108 runs west to east across the far end');
  assert.ok(Math.abs(first.z - 26.6) < 0.05 && Math.abs(last.z - 26.6) < 0.05);
  assert.ok(find(placements, 104, 'E', 1).z < find(placements, 104, 'E', 22).z, '104 runs towards the far end');
  assert.ok(find(placements, 112, 'E', 1).z > find(placements, 112, 'E', 22).z, '112 runs towards the stage end');
  for (const p of placements.filter((q) => typeof q.sec === 'number' && !q.accessible)) {
    const level = GALAXY_ARENA_LEVELS[p.level];
    assert.ok(Math.abs(bowlDistance(level.shape, p.x, p.z) - p.rowIndex * level.pitch) < 0.02, `${p.sec}-${p.row}-${p.seat}`);
  }
  // Level heights: Level 1 row E 1.63 m, Level 2 row A 10.8 m, Level 3 row M 25.94 m.
  assert.equal(find(placements, 108, 'E', 1).y, 1.63);
  assert.equal(find(placements, 210, 'A', 1).y, 10.8);
  assert.ok(Math.abs(find(placements, 309, 'M', 1).y - 25.32) < 1e-9);
});

test('no two seats overlap and neighbouring sections keep an aisle', () => {
  for (const layout of galaxyArena.layouts) {
    const placements = galaxyArenaPlacements(layout.id);
    const grid = new Map();
    const key = (x, z) => `${Math.floor(x / 2)},${Math.floor(z / 2)}`;
    placements.forEach((p, i) => { const k = key(p.x, p.z); grid.set(k, [...(grid.get(k) || []), i]); });
    let closest = Infinity;
    placements.forEach((a, i) => {
      for (let dx = -2; dx <= 2; dx += 2) {
        for (let dz = -2; dz <= 2; dz += 2) {
          for (const j of grid.get(key(a.x + dx, a.z + dz)) || []) {
            const b = placements[j];
            if (j <= i || Math.abs(a.y - b.y) > 0.25) continue;
            closest = Math.min(closest, Math.hypot(a.x - b.x, a.z - b.z));
          }
        }
      }
    });
    assert.ok(closest >= 0.45, `${layout.id} closest seats ${closest}`);
  }
  // 103 and 104 meet at a stand aisle at least GALAXY_ARENA_AISLE wide.
  const placements = galaxyArenaPlacements('end-stage');
  const gap = Math.hypot(find(placements, 103, 'E', 19).x - find(placements, 104, 'E', 1).x,
    find(placements, 103, 'E', 19).z - find(placements, 104, 'E', 1).z);
  assert.ok(gap >= GALAXY_ARENA_AISLE + GALAXY_ARENA_LEVELS[1].seatPitch - 0.05, `aisle ${gap}`);
});

test('wheelchair positions sit on Level 1 only, in the four bays of the official map', () => {
  assert.deepEqual(GALAXY_ARENA_WHEELCHAIR_BAYS.map((bay) => bay.sec), [103, 106, 110, 113]);
  for (const layout of galaxyArena.layouts) {
    const placements = galaxyArenaPlacements(layout.id);
    const accessible = placements.filter((p) => p.accessible);
    assert.equal(accessible.length, 16, layout.id);
    for (const p of accessible) {
      assert.equal(p.level, 1);
      assert.equal(p.row, 'WC');
      assert.equal(p.zone, 'Wheelchair position');
      assert.equal(p.restricted, false);
    }
    const crowd = new Set(crowdSeatIndices(placements, { seed: galaxyArenaCrowdPlan(layout.id).seed }));
    accessible.forEach((p) => assert.equal(crowd.has(placements.indexOf(p)), false, 'no seated figure in a wheelchair bay'));
  }
  assert.equal(galaxyArenaIsWheelchairSeat(103, 'WC', 4), true);
  assert.equal(galaxyArenaIsWheelchairSeat(103, 'WC', 5), false);
  assert.equal(galaxyArenaIsWheelchairSeat(106, 'WC', 4), true);
  assert.equal(galaxyArenaIsWheelchairSeat(106, 'WC', 5), false);
  assert.equal(galaxyArenaIsWheelchairSeat(104, 'WC', 1), false);
  assert.equal(galaxyArenaIsWheelchairSeat(103, 'V', 1), false);
});

test('end stage sells the sections of the official 2026 plans, with the stage-end sides as restricted view', () => {
  const open = galaxyArenaOpenSections('end-stage').map((s) => s.id);
  for (const closed of [101, 115, 201, 202, 218, 219, 301, 317]) assert.equal(open.includes(closed), false, `${closed} closed`);
  assert.equal(open.length, 43);
  assert.equal(galaxyArenaOpenSections('center-stage').length, 51);
  for (const id of [102, 114, 302, 316]) assert.equal(galaxyArenaIsRestrictedView('end-stage', id), true);
  assert.equal(galaxyArenaIsRestrictedView('end-stage', 202), false);
  assert.equal(galaxyArenaIsRestrictedView('end-stage', 103), false);
  assert.equal(galaxyArenaIsRestrictedView('center-stage', 102), false);
  const placements = galaxyArenaPlacements('end-stage');
  assert.equal(find(placements, 114, 'T', 19).zone, 'Restricted view');
  assert.equal(find(placements, 101, 'M', 1), undefined);
});

test('floor blocks number row 1 nearest the stage and seat 1 on the audience left, clear of walls, stage and FOH', () => {
  for (const layout of galaxyArena.layouts) {
    const def = galaxyArenaLayout(layout.id);
    for (const block of def.floor) {
      for (const seat of galaxyArenaFloorSeats(block, def)) {
        if (Math.abs(polarAngle(seat.x, seat.z)) < 156) assert.ok(bowlDistance(GALAXY_ARENA_LEVELS[1].shape, seat.x, seat.z) <= -0.7);
        assert.ok(seat.z > -42.07 && Math.abs(seat.x) < 19.85, `${block.id} inside the event floor`);
        assert.ok(!(Math.abs(seat.x - def.stage.x) < def.stage.w / 2 && Math.abs(seat.z - def.stage.z) < def.stage.d / 2), 'off the stage');
        assert.ok(!(Math.abs(seat.x - def.foh.x) < def.foh.w / 2 && Math.abs(seat.z - def.foh.z) < def.foh.d / 2), 'off the FOH riser');
      }
    }
  }
  const end = galaxyArenaPlacements('end-stage');
  assert.ok(find(end, 'B', 1, 1).z < find(end, 'B', 2, 1).z, 'row 1 nearest the end stage');
  assert.ok(find(end, 'B', 1, 1).x < find(end, 'B', 1, 24).x, 'seat 1 on the left facing the stage');
  assert.equal(find(end, 'B', 1, 25), undefined);
  const centre = galaxyArenaPlacements('center-stage');
  assert.ok(find(centre, 'E', 1, 1).z > find(centre, 'E', 2, 1).z, 'north block row 1 faces the centre stage');
  assert.ok(find(centre, 'E', 1, 1).x > find(centre, 'E', 1, 24).x, 'seat 1 on the left facing south');
  assert.ok(find(centre, 'G', 1, 1).z < find(centre, 'G', 1, 2).z, 'west block seat 1 at the north end');
});

test('modelled totals against the published Galaxy Macau capacities', () => {
  assert.deepEqual(GALAXY_ARENA_CAPACITY, { boxing: 16000, 'center-stage': 15000, 'end-stage': 12500, sports: 12600 });
  const end = galaxyArenaTotals('end-stage');
  assert.deepEqual(end, { seats: 12113, bowl: 9203, floor: 2910, wheelchair: 16, published: 12500 });
  assert.ok(Math.abs(end.seats + end.wheelchair - end.published) / end.published < 0.04, 'end stage within 4%');
  // Centre stage stays short of 15,000: retractable Level 1 rows A–D and any
  // denser promoter floor grid are not documented, so they are not modelled.
  const centre = galaxyArenaTotals('center-stage');
  assert.deepEqual(centre, { seats: 13327, bowl: 9893, floor: 3434, wheelchair: 16, published: 15000 });
  assert.ok(centre.seats / centre.published > 0.85 && centre.seats < centre.published);
  assert.equal(galaxyArena.layouts[0].dims, '12,113 modelled seats · 16 wheelchair positions · published 12,500');
});

test('show rig and sight lines: screens, PA hangs and the FOH desk for each layout', () => {
  const end = galaxyArenaShowRig('end-stage');
  assert.equal(end.screens.length, 3);
  assert.equal(end.speakers.length, 2);
  const centre = galaxyArenaShowRig('center-stage');
  assert.equal(centre.screens.length, 4);
  assert.equal(centre.speakers.length, 4);
  for (const layout of galaxyArena.layouts) {
    const model = galaxyArenaSightlines(layout.id);
    assert.ok(model.obstructions.some((box) => box.kind === 'mixDesk'));
    assert.ok(model.obstructions.some((box) => box.kind === 'speaker'));
  }

  const placements = galaxyArenaPlacements('end-stage');
  const compiled = compileSightlines(galaxyArenaSightlines('end-stage'));
  // The fan photo from 114 row T: "about half the main screen is hidden".
  const sideOn = assessSeat(find(placements, 114, 'T', 19), compiled);
  assert.equal(sideOn.level, 'restricted');
  assert.deepEqual(sideOn.causes, ['plan', 'screen']);
  assert.equal(assessSeat(find(placements, 108, 'P', 1), compiled).level, 'clear');
  assert.equal(assessSeat(find(placements, 210, 'C', 19), compiled).level, 'clear');
  const tally = (layoutId) => {
    const p = galaxyArenaPlacements(layoutId);
    const c = compileSightlines(galaxyArenaSightlines(layoutId));
    const counts = { clear: 0, partial: 0, restricted: 0 };
    for (const seat of p) counts[assessSeat(seat, c).level]++;
    return counts;
  };
  assert.deepEqual(tally('end-stage'), { clear: 11041, partial: 10, restricted: 1078 });
  assert.deepEqual(tally('center-stage'), { clear: 11949, partial: 1382, restricted: 12 });
});

test('crowd plan puts the singer at the end-stage front or turning on the centre stage', () => {
  const end = galaxyArenaCrowdPlan('end-stage');
  const stage = galaxyArenaLayout('end-stage').stage;
  assert.equal(end.performer.z, stage.z + stage.d / 2 - 1.6);
  assert.equal(end.performer.yaw, 0);
  assert.equal(galaxyArenaCrowdPlan('center-stage').performer.turn, true);
});

test('labels in English and Traditional Chinese', () => {
  const zh = getVenueText(TRADITIONAL_CHINESE, galaxyArena, galaxyArena.layouts[1]);
  assert.equal(zh.name, '銀河綜藝館');
  assert.equal(zh.layoutName, '中央舞台');
  assert.match(zh.dims, /13,327 個座位$/);
  assert.equal(getVenueText(TRADITIONAL_CHINESE, galaxyArena, galaxyArena.layouts[0]).layoutName, '正面舞台');
  const placements = galaxyArenaPlacements('end-stage');
  const wheelchair = find(placements, 106, 'WC', 1);
  assert.deepEqual(describeSeat(TRADITIONAL_CHINESE, galaxyArena, wheelchair, null), {
    main: '106 區 · WC 行 · 1 號座位', sub: '輪椅席位 — 一層看台',
  });
  assert.equal(describeSeat(TRADITIONAL_CHINESE, galaxyArena, find(placements, 302, 'A', 1), null).sub, '視線受阻區 — 三層看台');
  assert.equal(describeSeat(TRADITIONAL_CHINESE, galaxyArena, find(placements, 'B', 1, 1), null).sub, '場地座位');
});

test('the venue picker card shows the Macau region tag', async () => {
  const page = await readFile(new URL('../src/pages/index.astro', import.meta.url), 'utf8');
  assert.match(page, /'region' in venue \? venue\.region : null/);
  assert.match(page, /data-en=\{region\.name\} data-zh-hk=\{region\.zh\}/);
});

test('every seat named in a fan seat-view post exists, in 20 cross-checked sections', () => {
  for (const [sec, row, seat] of GALAXY_ARENA_FAN_SEATS) {
    if (seat === null) assert.ok(galaxyArenaRowLabels(sec).includes(row), `${sec} row ${row}`);
    else assert.equal(galaxyArenaSeatExists(sec, row, seat), true, `${sec}-${row}-${seat}`);
  }
  assert.deepEqual([...new Set(GALAXY_ARENA_FAN_SEATS.map(([sec]) => sec))],
    [107, 108, 111, 112, 113, 114, 203, 204, 205, 208, 210, 213, 214, 215, 216, 217, 305, 310, 313, 315]);
  // Pinned rows around the fan-posted seats.
  assert.deepEqual(galaxyArenaSeatNumbers(112, 'J'), range(1, 23));
  assert.deepEqual(galaxyArenaSeatNumbers(113, 'Q'), range(1, 28));
  assert.deepEqual(galaxyArenaSeatNumbers(203, 'F'), range(1, 25));
  assert.deepEqual(galaxyArenaSeatNumbers(213, 'K'), range(1, 18));
  assert.deepEqual(galaxyArenaSeatNumbers(215, 'D'), range(1, 16));
  assert.deepEqual(galaxyArenaSeatNumbers(305, 'E'), [...range(1, 6), ...range(15, 20)]);
  assert.deepEqual(galaxyArenaSeatNumbers(310, 'F'), [...range(1, 9), ...range(18, 26)]);
  assert.deepEqual(galaxyArenaSeatNumbers(313, 'J'), range(1, 20));
  assert.deepEqual(galaxyArenaSeatNumbers(315, 'H'), range(1, 16));
  // No plan or post shows Level 1 rows A–D.
  for (const id of range(101, 115)) assert.equal(galaxyArenaRowLabels(id).some((row) => 'ABCD'.includes(row)), false, `${id}`);
});

test('end-stage sections, restricted views and wheelchair bays follow the official seat maps', () => {
  const [baekhyun, wubai, leSserafim] = GALAXY_ARENA_OFFICIAL_PLANS;
  const open = galaxyArenaOpenSections('end-stage').map((s) => s.id);
  assert.deepEqual(open, wubai.sections);
  assert.deepEqual(open, leSserafim.sections);
  assert.ok(baekhyun.sections.every((id) => open.includes(id)));
  assert.deepEqual(galaxyArenaLayout('end-stage').restricted, wubai.restricted);
  assert.deepEqual(GALAXY_ARENA_WHEELCHAIR_BAYS.map((bay) => bay.sec), wubai.wheelchair);
  // Bays sit at the outer corners: beside 104/112 for 103/113, beside 105/111 for 106/110.
  const placements = galaxyArenaPlacements('end-stage');
  const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  assert.ok(near(find(placements, 106, 'WC', 1), find(placements, 105, 'R', 1)) < near(find(placements, 106, 'WC', 1), find(placements, 107, 'Q', 18)));
  assert.ok(near(find(placements, 110, 'WC', 4), find(placements, 111, 'W', 17)) < near(find(placements, 110, 'WC', 4), find(placements, 109, 'Q', 1)));
});

test('seatPlan marks the whole venue as estimated with English and Chinese notes', () => {
  assert.equal(galaxyArena.seatPlan.status, 'estimated');
  assert.match(galaxyArena.seatPlan.note, /fan-built seat model/);
  assert.match(galaxyArena.seatPlan.noteZh, /估算/);
  assert.equal(galaxyArena.seatPlan.sections, undefined);
  assert.equal(GALAXY_ARENA_SECTION_SOURCES['112'], 'fan-posts');
  assert.equal(GALAXY_ARENA_SECTION_SOURCES['103'], 'official-plan');
  assert.equal(GALAXY_ARENA_SECTION_SOURCES['101'], 'estimated');
});
