import assert from 'node:assert/strict';
import test from 'node:test';

import * as THREE from 'three';

import { ENGLISH, TRADITIONAL_CHINESE, describeSeat, getVenueText } from '../src/lib/i18n.js';
import { getSeatPlan, getSeatStatus, getVenueSeatPlan } from '../src/lib/seat-plan.js';
import { assessSeat, compileSightlines } from '../src/lib/sightlines.js';
import { getVenue, resolveLayout } from '../src/venues/index.js';
import {
  STUDIO_CITY_CAPACITY, STUDIO_CITY_CLUB_SEATS, STUDIO_CITY_FAN_SEATS, STUDIO_CITY_OFFICIAL_PLANS, STUDIO_CITY_SIDE_SECTIONS,
  floorRowLetter, studioCitySectionSource,
} from '../src/venues/studio-city-data.js';
import {
  STUDIO_CITY_FRONT, STUDIO_CITY_LAYOUTS, STUDIO_CITY_SEAT_PLAN, frontDistance, studioCity, studioCityCrowdPlan,
  studioCityOpenRows, studioCityOpenSections, studioCityPlacements, studioCitySeatNumbers, studioCitySightlines, studioCityTotals,
} from '../src/venues/studio-city.js';

const END = studioCityPlacements('end-stage');
const RUNWAY = studioCityPlacements('runway');
const find = (placements, sec, row, seat) => placements.find((p) => p.sec === sec && p.row === row && p.seat === seat);
const rowsIn = (placements, sec) => [...new Set(placements.filter((p) => p.sec === sec).map((p) => p.row))];
const seatsIn = (placements, sec, row) => placements.filter((p) => p.sec === sec && p.row === row).map((p) => p.seat);
const range = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i);

test('registered as a Macau venue with the end-stage and runway layouts', () => {
  const venue = getVenue('studio-city');
  assert.equal(venue, studioCity);
  assert.equal(venue.name, 'Studio City Event Center');
  assert.deepEqual(venue.region, { name: 'Macau', zh: '澳門', country: 'MO' });
  assert.deepEqual(venue.layouts.map((l) => l.id), ['end-stage', 'runway']);
  assert.equal(venue.defaultLayout, 'end-stage');
  assert.equal(venue.showEffects, true);
  assert.equal(typeof venue.sightlines, 'function');
  for (const layout of venue.layouts) assert.match(layout.planUrl, /^https:\/\//);
});

test('each layout opens exactly the sections its official maps sell', () => {
  for (const layout of STUDIO_CITY_LAYOUTS) {
    for (const planId of layout.plans) {
      const plan = STUDIO_CITY_OFFICIAL_PLANS.find((p) => p.id === planId);
      assert.equal(plan.layout, layout.id);
      assert.deepEqual(studioCityOpenSections(layout.id), [...plan.sections].sort((a, b) => a - b), planId);
      assert.deepEqual(layout.restricted, plan.restricted, planId);
    }
  }
});

test('row ranges follow the maps: 1–6 telescopic, back rows to 16, 17 or 18', () => {
  const expect = {
    102: [1, 17], 103: [1, 17], 104: [1, 17], 111: [1, 17], 112: [1, 17], 113: [1, 17],
    106: [1, 6], 107: [1, 6], 108: [1, 6], 109: [1, 6],
    205: [7, 18], 210: [7, 18], 206: [7, 16], 207: [7, 16], 208: [7, 16], 209: [7, 16],
    306: [1, 5], 307: [1, 5], 308: [1, 5], 309: [1, 5],
  };
  for (const [sec, [first, last]] of Object.entries(expect)) {
    assert.deepEqual(rowsIn(END, Number(sec)), range(first, last), sec);
  }
  for (const p of END.filter((x) => x.stand === 'front' || x.stand === 'back')) {
    assert.equal(p.zone === 'Telescopic seats', p.row <= 6 && !p.restricted, `${p.sec}-${p.row}`);
  }
});

test('the runway layout retracts the side front rows only', () => {
  for (const sec of STUDIO_CITY_SIDE_SECTIONS) {
    assert.deepEqual(rowsIn(RUNWAY, sec), range(7, 17), String(sec));
    assert.deepEqual(studioCityOpenRows('runway', sec), range(7, 17));
  }
  for (const sec of [106, 107, 108, 109]) assert.deepEqual(rowsIn(RUNWAY, sec), range(1, 6), String(sec));
  const back = (placements) => placements.filter((p) => p.stand === 'back' || p.stand === 'club').length;
  assert.equal(back(RUNWAY), back(END));
});

test('102 and 113 are sold as restricted view and flagged by the sight lines', () => {
  for (const placements of [END, RUNWAY]) {
    const restricted = [...new Set(placements.filter((p) => p.restricted).map((p) => p.sec))];
    assert.deepEqual(restricted, [102, 113]);
  }
  const compiled = compileSightlines(studioCitySightlines('end-stage'));
  const view = assessSeat(find(END, 102, 1, 1), compiled);
  assert.equal(view.level, 'restricted');
  assert.equal(view.causes[0], 'plan');
  assert.equal(assessSeat(find(END, 207, 10, 8), compiled).level, 'clear');
  assert.equal(assessSeat(find(END, 'FA', 'C', 10), compiled).level, 'clear');
  const runway = compileSightlines(studioCitySightlines('runway'));
  assert.equal(assessSeat(find(RUNWAY, 'FB', 'P', 9), runway).level, 'clear');
});

test('fan-guide seats exist, and the 242 Club Seats fill rows 1–5 of 306–309', () => {
  for (const placements of [END, RUNWAY]) {
    for (const [sec, row, seat] of STUDIO_CITY_FAN_SEATS) assert.ok(find(placements, sec, row, seat), `${sec}-${row}-${seat}`);
    assert.equal(placements.filter((p) => p.tier === 'Club Seats').length, STUDIO_CITY_CLUB_SEATS);
  }
  for (const sec of [307, 308]) {
    for (const row of range(1, 5)) assert.deepEqual(studioCitySeatNumbers(sec, row), range(1, 16), `${sec}-${row}`);
  }
  assert.deepEqual(range(7, 16).map((row) => studioCitySeatNumbers(207, row).length), [16, 16, 16, 16, 16, 16, 16, 16, 17, 17]);
  assert.equal(studioCitySectionSource(307), 'fan-guide');
  assert.equal(studioCitySectionSource(104), 'official-plan');
});

test('seats are numbered clockwise and mirrored sections match', () => {
  // West side: seat 1 at the stage end; far end: seat 1 on the west.
  const ends = (sec, row) => [find(END, sec, row, 1), find(END, sec, row, seatsIn(END, sec, row).length)];
  { const [a, b] = ends(103, 10); assert.ok(a.z > b.z); }
  { const [a, b] = ends(207, 10); assert.ok(a.x < b.x); }
  { const [a, b] = ends(112, 10); assert.ok(a.z < b.z); }
  for (const [west, east] of [[102, 113], [103, 112], [104, 111], [205, 210], [206, 209], [106, 109], [107, 108]]) {
    for (const row of rowsIn(END, west)) {
      assert.equal(seatsIn(END, west, row).length, seatsIn(END, east, row).length, `${west}/${east} row ${row}`);
    }
    const a = find(END, west, rowsIn(END, west)[0], 1);
    const b = find(END, east, rowsIn(END, east)[0], seatsIn(END, east, rowsIn(END, east)[0]).length);
    assert.ok(Math.abs(a.x + b.x) < 1e-6 && Math.abs(a.z - b.z) < 1e-6, `${west} seat 1 mirrors ${east}'s last seat`);
  }
});

test('seats face the floor, rise row by row and never overlap', () => {
  for (const placements of [END, RUNWAY]) {
    const keys = new Set();
    for (const p of placements) {
      const key = `${p.sec}-${p.row}-${p.seat}`;
      assert.ok(!keys.has(key), key);
      keys.add(key);
      if (p.stand === 'floor') assert.equal(p.yaw, 0, `${key} faces the stage`);
      else assert.ok(Math.sin(p.yaw) * -p.x + Math.cos(p.yaw) * -p.z > 0, `${key} faces into the hall`);
    }
    const grid = new Map();
    const cell = (x, z) => `${Math.floor(x)},${Math.floor(z)}`;
    for (const p of placements) (grid.get(cell(p.x, p.z)) ?? grid.set(cell(p.x, p.z), []).get(cell(p.x, p.z))).push(p);
    for (const p of placements) {
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        for (const q of grid.get(cell(p.x + dx, p.z + dz)) ?? []) {
          if (q === p || Math.abs(q.y - p.y) > 0.3) continue;
          assert.ok(Math.hypot(p.x - q.x, p.z - q.z) >= 0.49, `${p.sec}-${p.row}-${p.seat} and ${q.sec}-${q.row}-${q.seat}`);
        }
      }
    }
  }
  const heights = rowsIn(END, 104).map((row) => find(END, 104, row, 1).y);
  assert.ok(heights.every((y, i) => i === 0 || y > heights[i - 1]));
});

test('floor blocks stay on the floor, clear of the stage, and letter rows from the stage', () => {
  for (const layout of STUDIO_CITY_LAYOUTS) {
    const floor = studioCityPlacements(layout.id).filter((p) => p.stand === 'floor');
    for (const p of floor) {
      assert.ok(frontDistance(p.x, p.z) < -0.85, `${p.sec}-${p.row}-${p.seat} off the bowl front`);
      for (const deck of [layout.stage, ...layout.runway]) {
        assert.ok(Math.abs(p.x - deck.x) > deck.w / 2 + 0.75 || Math.abs(p.z - deck.z) > deck.d / 2 + 0.75, `${p.sec}-${p.row}-${p.seat}`);
      }
    }
    const a = floor.find((p) => p.sec === 'FA' && p.row === 'A');
    const b = floor.find((p) => p.sec === 'FA' && p.row === 'B');
    assert.ok(a.z > b.z, `${layout.id} row A nearest the stage`);
  }
  assert.deepEqual([0, 12, 25, 26, 27, 31].map(floorRowLetter), ['A', 'M', 'Z', 'AA', 'BB', 'FF']);
  // CNBLUE map: side columns A–AA, centre column from M, BB–FF in front of 107 / 108.
  assert.deepEqual([rowsIn(RUNWAY, 'FA')[0], rowsIn(RUNWAY, 'FA').at(-1)], ['A', 'AA']);
  assert.equal(rowsIn(RUNWAY, 'FB')[0], 'M');
  assert.deepEqual(rowsIn(RUNWAY, 'FD'), ['BB', 'CC', 'DD', 'EE', 'FF']);
  const fa = seatsIn(END, 'FA', 'A').map((seat) => find(END, 'FA', 'A', seat).x);
  assert.ok(fa.every((x, i) => i === 0 || x > fa[i - 1]), 'seat 1 on the west');
});

test('modelled totals stay within the published 5,000 and add no wheelchair positions', () => {
  for (const layout of STUDIO_CITY_LAYOUTS) {
    const totals = studioCityTotals(layout.id);
    assert.equal(totals.club, STUDIO_CITY_CLUB_SEATS);
    assert.equal(totals.seats, totals.bowl + totals.club + totals.floor);
    assert.ok(totals.seats <= STUDIO_CITY_CAPACITY && totals.seats > 3500, `${layout.id} ${totals.seats}`);
    assert.ok(studioCityPlacements(layout.id).every((p) => !p.accessible));
  }
  assert.ok(studioCityTotals('runway').front < studioCityTotals('end-stage').front);
  assert.match(studioCity.layouts[0].dims, new RegExp(`^${studioCityTotals('end-stage').seats.toLocaleString('en-US')} modelled seats`));
});

test('the seat plan is honestly estimated, with bilingual notes', () => {
  assert.equal(studioCity.seatPlan, STUDIO_CITY_SEAT_PLAN);
  assert.equal(getVenueSeatPlan(studioCity).status, 'estimated');
  const plan = getSeatPlan(studioCity, resolveLayout(studioCity, 'runway'));
  assert.equal(plan.status, 'estimated');
  assert.equal(getSeatStatus(plan, find(END, 307, 1, 1)), 'estimated');
  assert.match(STUDIO_CITY_SEAT_PLAN.note, /official 2026 Studio City seat maps/);
  assert.match(STUDIO_CITY_SEAT_PLAN.note, /Seats per row are estimated/);
  assert.match(STUDIO_CITY_SEAT_PLAN.noteZh, /估算/);
});

test('English and Traditional Chinese labels', () => {
  assert.equal(getVenueText(ENGLISH, studioCity).name, 'Studio City Event Center');
  assert.equal(getVenueText(TRADITIONAL_CHINESE, studioCity).name, '新濠影滙綜藝館');
  assert.equal(getVenueText(TRADITIONAL_CHINESE, studioCity, studioCity.layouts[0]).layoutName, '正面舞台');
  assert.equal(getVenueText(TRADITIONAL_CHINESE, studioCity, studioCity.layouts[1]).layoutName, '正面舞台連伸展台');
  assert.equal(getVenueText(TRADITIONAL_CHINESE, studioCity).sides.length, studioCity.sides.length);
  const dims = getVenueText(TRADITIONAL_CHINESE, studioCity, studioCity.layouts[0]).dims;
  assert.ok(dims.includes(`${studioCityTotals('end-stage').seats.toLocaleString('en-US')} 個座位`), dims);
  assert.deepEqual(describeSeat(TRADITIONAL_CHINESE, studioCity, find(END, 307, 5, 1), null),
    { main: '307 區 · 5 行 · 1 號座位', sub: '貴賓席' });
  assert.deepEqual(describeSeat(TRADITIONAL_CHINESE, studioCity, find(END, 102, 3, 2), null).sub, '視線受阻區 — 下層看台');
  assert.deepEqual(describeSeat(TRADITIONAL_CHINESE, studioCity, find(END, 'FA', 'A', 1), null).sub, '場地座位');
});

const canvasContext = () => new Proxy({}, {
  get: (target, key) => (key in target ? target[key]
    : String(key).startsWith('create') ? () => ({ addColorStop() {} }) : () => {}),
});

test('builds each layout with seat links, show rig and a singer on the stage', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true, value: { createElement: () => ({ getContext: () => canvasContext() }) },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'document', original);
    else delete globalThis.document;
  });
  for (const layout of studioCity.layouts) {
    const model = studioCity.build({ scene: new THREE.Group() }, { layout: layout.id });
    assert.equal(model.placements.length, studioCityTotals(layout.id).seats);
    assert.equal(model.seatIndex.get('207-15-17'), model.placements.findIndex((p) => p.sec === 207 && p.row === 15 && p.seat === 17));
    assert.ok(model.seatIndex.has('FA-A-1'));
    assert.deepEqual(model.describe(find(model.placements, 307, 1, 16)), {
      main: 'Sec 307 · Row 1 · Seat 16', sub: 'Club Seats, Studio City Event Center',
    });
    assert.equal(model.describe(find(model.placements, 'FA', 'B', 3)).main, 'Block FA · Row B · Seat 3');
    assert.deepEqual(model.wpMeshes, []);
    assert.ok(model.showGroup.children.length > 0 && model.roofGroup && model.labelGroup);
    assert.match(model.stage.userData.label, /舞台/);
    const deck = new THREE.Box3().setFromObject(model.stage);
    const { performer } = studioCityCrowdPlan(layout.id);
    assert.deepEqual(model.crowd, studioCityCrowdPlan(layout.id));
    assert.ok(deck.containsPoint(new THREE.Vector3(performer.x, deck.max.y, performer.z)), `${layout.id} singer on the stage`);
  }
});

test('the bowl front outline is open towards the stage', () => {
  assert.ok(frontDistance(0, 0) < -STUDIO_CITY_FRONT.a + 0.01);
  assert.ok(Math.abs(frontDistance(STUDIO_CITY_FRONT.a, 5)) < 1e-9);
  assert.ok(Math.abs(frontDistance(0, -STUDIO_CITY_FRONT.far)) < 1e-9);
});
