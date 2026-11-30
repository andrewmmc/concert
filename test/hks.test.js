import assert from 'node:assert/strict';
import test from 'node:test';

import * as THREE from 'three';

import { ENGLISH, TRADITIONAL_CHINESE, describeSeat, describeStage, getVenueText } from '../src/lib/i18n.js';
import { getSeatPlan, getSeatStatus, getVenueSeatPlan } from '../src/lib/seat-plan.js';
import { assessSeat, compileSightlines } from '../src/lib/sightlines.js';
import { getVenue, resolveLayout } from '../src/venues/index.js';
import {
  HKS_BOWL_FRONT, HKS_CLOSED_FOR_END_STAGE, HKS_FLOOR_BLOCKS, HKS_LCSD_CAPACITY, HKS_METRE, HKS_PITCH_AREA, HKS_ROOF, HKS_SEAT_PLAN,
  HKS_SECTION_IDS, HKS_STAGE, hks, hksAtmosphere, hksCrowdPlan, hksLevel, hksLevelTotals, hksPlacements, hksRoofHeight,
  hksRowHeight, hksRows, hksSightlines, hksStand, hksTotals,
} from '../src/venues/hks.js';

const END = hksPlacements('end-stage');
const STADIUM = hksPlacements('stadium');
const find = (placements, sec, row, seat) => placements.find((p) => p.sec === sec && p.row === row && p.seat === seat);
const range = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i);

test('registered as a Hong Kong venue with end-stage and stadium layouts', () => {
  const venue = getVenue('hks');
  assert.equal(venue, hks);
  assert.equal(venue.name, 'Hong Kong Stadium');
  assert.equal(venue.zh, '香港大球場');
  assert.equal(venue.region, undefined);
  assert.deepEqual(venue.layouts.map((l) => l.id), ['end-stage', 'stadium']);
  assert.equal(venue.defaultLayout, 'end-stage');
  assert.equal(venue.showEffects, true);
  assert.equal(venue.dayNight, true);
  assert.equal(typeof venue.sightlines, 'function');
  for (const layout of venue.layouts) assert.match(layout.planUrl, /^https:\/\/www\.lcsd\.gov\.hk\//);
});

test('every LCSD section is present on the right level and stand', () => {
  const expected = [
    ...range(101, 139), ...range(201, 216), ...range(220, 226), ...range(228, 232), ...range(301, 315), ...range(320, 334),
  ];
  assert.deepEqual(HKS_SECTION_IDS, expected);
  assert.deepEqual([101, 120, 216, 232, 301, 334].map(hksLevel), ['main', 'main', 'suite', 'suite', 'upper', 'upper']);
  assert.deepEqual([101, 102, 112, 113, 120, 121, 132, 133, 139].map(hksStand),
    ['North Stand', 'East Stand', 'East Stand', 'South Stand', 'South Stand', 'West Stand', 'West Stand', 'North Stand', 'North Stand']);
  assert.deepEqual([201, 216, 220, 301, 315, 320, 334].map(hksStand),
    ['East Stand', 'East Stand', 'West Stand', 'East Stand', 'East Stand', 'West Stand', 'West Stand']);
  // Stands sit on the right side of the pitch: +x north, +z east.
  const centre = (sec) => {
    const seats = STADIUM.filter((p) => p.sec === sec);
    return { x: seats.reduce((s, p) => s + p.x, 0) / seats.length, z: seats.reduce((s, p) => s + p.z, 0) / seats.length };
  };
  assert.ok(centre(107).z > 0 && centre(127).z < 0 && centre(117).x < 0 && centre(136).x > 0);
  assert.ok(centre(308).z > centre(208).z && centre(208).z > centre(107).z);
  assert.ok(centre(327).z < centre(226).z && centre(226).z < centre(127).z);
});

test('traced seats reconcile with the LCSD capacity by level', () => {
  const totals = hksLevelTotals();
  assert.equal(totals.total, STADIUM.length);
  assert.equal(totals.total, 39635);
  const lcsd = HKS_LCSD_CAPACITY.main + HKS_LCSD_CAPACITY.suite + HKS_LCSD_CAPACITY.upper;
  assert.equal(lcsd, 39916);
  assert.ok(Math.abs(totals.total - lcsd) / lcsd < 0.01, `${totals.total} vs ${lcsd}`);
  for (const level of ['main', 'suite', 'upper']) {
    const share = Math.abs(totals[level] - HKS_LCSD_CAPACITY[level]) / HKS_LCSD_CAPACITY[level];
    assert.ok(share < 0.08, `${level} ${totals[level]} vs ${HKS_LCSD_CAPACITY[level]}`);
  }
});

test('row counts follow the plan: deep South Stand, 20-odd main rows, ~38 upper rows', () => {
  for (const sec of [115, 116, 117, 118]) assert.ok(hksRows(sec).length >= 40, String(sec));
  for (const sec of [105, 108, 124, 130]) assert.ok(hksRows(sec).length >= 15 && hksRows(sec).length <= 21, String(sec));
  for (const sec of [307, 308, 327, 328]) assert.ok(hksRows(sec).length >= 36, String(sec));
  for (const sec of [207, 225]) assert.ok(hksRows(sec).length >= 6 && hksRows(sec).length <= 12, String(sec));
  for (const sec of HKS_SECTION_IDS) assert.equal(hksRows(sec)[0], 1, `${sec} starts at row 1`);
});

test('rows rise from the front, and the upper tier sits above the suites above the main stand', () => {
  const heights = hksRows(117).map((row) => hksRowHeight(117, row));
  assert.ok(heights.every((y, i) => i === 0 || y > heights[i - 1]));
  const mainTop = Math.max(...STADIUM.filter((p) => p.sec === 107).map((p) => p.y));
  const suiteLow = Math.min(...STADIUM.filter((p) => p.sec === 207).map((p) => p.y));
  const suiteTop = Math.max(...STADIUM.filter((p) => p.sec === 207).map((p) => p.y));
  const upperLow = Math.min(...STADIUM.filter((p) => p.sec === 307).map((p) => p.y));
  assert.ok(mainTop < suiteLow && suiteTop < upperLow);
});

test('seats are unique, face the pitch and stay off it', () => {
  for (const placements of [END, STADIUM]) {
    const keys = new Set();
    for (const p of placements) {
      const key = `${p.sec}-${p.row}-${p.seat}`;
      assert.ok(!keys.has(key), key);
      keys.add(key);
      if (p.floor) continue;
      const x = p.x / HKS_METRE, z = p.z / HKS_METRE;
      const fx = Math.min(Math.max(x, HKS_BOWL_FRONT.south), HKS_BOWL_FRONT.north);
      const fz = Math.min(Math.max(z, HKS_BOWL_FRONT.west), HKS_BOWL_FRONT.east);
      assert.ok(Math.sin(p.yaw) * (fx - x) + Math.cos(p.yaw) * (fz - z) >= 0, `${key} faces the pitch`);
      assert.ok(Math.abs(x) > HKS_PITCH_AREA.length / 2 - 0.5 || Math.abs(z) > HKS_PITCH_AREA.width / 2 - 0.5, `${key} is off the pitch area`);
    }
  }
});

test('the end stage closes the North Stand and adds fifteen pitch blocks', () => {
  const closed = new Set(HKS_CLOSED_FOR_END_STAGE);
  assert.ok(END.every((p) => !closed.has(p.sec)));
  assert.ok(HKS_CLOSED_FOR_END_STAGE.every((sec) => STADIUM.some((p) => p.sec === sec)));
  assert.ok(END.some((p) => p.sec === 133) && END.some((p) => p.sec === 101));
  assert.deepEqual(HKS_FLOOR_BLOCKS.map((b) => b.id), ['A1', 'A2', 'A3', 'A4', 'A5', 'B1', 'B2', 'B3', 'B4', 'B5', 'C1', 'C2', 'C3', 'C4', 'C5']);
  const totals = hksTotals('end-stage');
  assert.equal(totals.floor, 15 * 18 * 22);
  assert.equal(totals.seats, totals.fixed + totals.floor);
  assert.equal(hksTotals('stadium').floor, 0);
  const floor = END.filter((p) => p.floor);
  const half = { x: 65, z: 37 };
  for (const p of floor) {
    const x = p.x / HKS_METRE, z = p.z / HKS_METRE;
    assert.ok(Math.abs(x) < half.x && Math.abs(z) < half.z, `${p.sec}-${p.row}-${p.seat} on the pitch`);
    assert.ok(x < HKS_STAGE.x0 - 5, `${p.sec}-${p.row}-${p.seat} clear of the stage`);
    assert.equal(p.yaw, Math.PI / 2, 'faces the north stage');
  }
  assert.ok(find(END, 'A3', 1, 1).x > find(END, 'A3', 2, 1).x, 'row 1 nearest the stage');
  assert.ok(find(END, 'A3', 1, 1).z > find(END, 'A3', 1, 22).z, 'seat 1 at the east end');
  assert.ok(find(END, 'A1', 1, 1).z < find(END, 'A5', 1, 1).z, 'block 1 on the west');
  assert.match(hks.layouts[0].dims, new RegExp(`^${totals.seats.toLocaleString('en-US')} modelled seats`));
  assert.match(hks.layouts[1].dims, /^39,635 drawn seats/);
});

test('the fabric roofs cover the upper tiers, not the pitch', () => {
  assert.equal(hksRoofHeight(0, 0), null);
  assert.equal(hksRoofHeight(0, -40), null);
  for (const sec of [307, 327]) {
    const back = STADIUM.filter((p) => p.sec === sec).reduce((a, p) => (p.y > a.y ? p : a));
    const roof = hksRoofHeight(back.x / HKS_METRE, back.z / HKS_METRE);
    assert.ok(roof !== null && roof * HKS_METRE > back.y + 1, `${sec} back row under the roof`);
  }
  assert.ok(HKS_ROOF.arch.rise > HKS_ROOF.front.y);
});

test('sight lines: centre seats clear, the stage-side corner restricted by the PA and screens', () => {
  const compiled = compileSightlines(hksSightlines('end-stage'));
  assert.equal(assessSeat(find(END, 117, 20, 10), compiled).level, 'clear');
  assert.equal(assessSeat(find(END, 'B3', 9, 11), compiled).level, 'clear');
  const near = END.filter((p) => p.sec === 101 || p.sec === 133)
    .map((p) => assessSeat(p, compiled).level);
  assert.ok(near.some((level) => level !== 'clear'), 'some corner seats beside the stage lose part of the view');
  const stadium = compileSightlines(hksSightlines('stadium'));
  assert.equal(assessSeat(find(STADIUM, 136, 5, 5), stadium).level, 'clear');
});

test('night by default, floodlights dim for the show', () => {
  assert.equal(hksAtmosphere('night').floodlights, 1);
  assert.ok(hksAtmosphere('night', { show: true }).floodlights < 0.5);
  assert.equal(hksAtmosphere('day').floodlights, 0);
  assert.equal(hksAtmosphere('dusk').time, 'day');
});

test('the seat plan is honestly estimated, with bilingual notes', () => {
  assert.equal(hks.seatPlan, HKS_SEAT_PLAN);
  assert.equal(getVenueSeatPlan(hks).status, 'estimated');
  for (const layout of hks.layouts) assert.equal(getSeatPlan(hks, resolveLayout(hks, layout.id)).status, 'estimated');
  assert.equal(getSeatStatus(getSeatPlan(hks), find(END, 307, 1, 1)), 'estimated');
  assert.match(HKS_SEAT_PLAN.note, /LCSD/);
  assert.match(HKS_SEAT_PLAN.note, /Row and seat numbers are estimated/);
  assert.match(HKS_SEAT_PLAN.note, /39,916/);
  assert.match(HKS_SEAT_PLAN.noteZh, /估算/);
  assert.match(HKS_SEAT_PLAN.noteZh, /康文署/);
});

test('English and Traditional Chinese labels', () => {
  assert.equal(getVenueText(ENGLISH, hks).name, 'Hong Kong Stadium');
  assert.equal(getVenueText(TRADITIONAL_CHINESE, hks).name, '香港大球場');
  assert.equal(getVenueText(TRADITIONAL_CHINESE, hks, hks.layouts[0]).layoutName, '正面舞台');
  assert.equal(getVenueText(TRADITIONAL_CHINESE, hks, hks.layouts[1]).layoutName, '大球場');
  assert.equal(getVenueText(TRADITIONAL_CHINESE, hks).sides.length, hks.sides.length);
  const dims = getVenueText(TRADITIONAL_CHINESE, hks, hks.layouts[0]).dims;
  assert.ok(dims.includes(`${hksTotals('end-stage').seats.toLocaleString('en-US')} 個座位`), dims);
  assert.equal(describeStage(TRADITIONAL_CHINESE, hks, hks.layouts[0], 'Stage'), '正面舞台');
  assert.deepEqual(describeSeat(TRADITIONAL_CHINESE, hks, find(END, 307, 5, 1), null),
    { main: '307 區 · 5 行 · 1 號座位', sub: '東看台 — 上層看台' });
  assert.equal(describeSeat(TRADITIONAL_CHINESE, hks, find(END, 127, 3, 2), null).sub, '西看台 — 主層');
  assert.equal(describeSeat(TRADITIONAL_CHINESE, hks, find(END, 226, 2, 2), null).sub, '西看台 — 廂房層');
  assert.equal(describeSeat(TRADITIONAL_CHINESE, hks, find(END, 'A1', 1, 1), null).sub, '草地座位');
});

const canvasContext = () => new Proxy({}, {
  get: (target, key) => (key in target ? target[key]
    : String(key).startsWith('create') ? () => ({ addColorStop() {} }) : () => {}),
});

test('builds each layout with seat links, show rig, day/night and a singer on the stage', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true, value: { createElement: () => ({ getContext: () => canvasContext() }) },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'document', original);
    else delete globalThis.document;
  });
  for (const layout of hks.layouts) {
    const model = hks.build({ scene: new THREE.Group() }, { layout: layout.id });
    assert.equal(model.placements.length, hksTotals(layout.id).seats);
    assert.equal(model.seatIndex.get('107-10-5'), model.placements.findIndex((p) => p.sec === 107 && p.row === 10 && p.seat === 5));
    assert.deepEqual(model.describe(find(model.placements, 327, 12, 3)), {
      main: 'Sec 327 · Row 12 · Seat 3', sub: 'West Stand — Upper Level, Hong Kong Stadium',
    });
    assert.deepEqual(model.wpMeshes, []);
    assert.equal(typeof model.setTimeOfDay, 'function');
    model.setTimeOfDay('day');
    model.setTimeOfDay('night');
    assert.ok(model.showGroup.children.length > 0 && model.roofGroup && model.labelGroup);
    assert.deepEqual(model.crowd, hksCrowdPlan(layout.id));
    if (layout.id === 'end-stage') {
      assert.ok(model.seatIndex.has('A1-1-1'));
      assert.equal(model.describe(find(model.placements, 'C5', 18, 22)).main, 'Block C5 · Row 18 · Seat 22');
      assert.match(model.stage.userData.label, /舞台/);
      const deck = new THREE.Box3().setFromObject(model.stage);
      const { performer } = model.crowd;
      assert.ok(deck.containsPoint(new THREE.Vector3(performer.x, deck.max.y, performer.z)), 'singer on the stage');
    } else {
      assert.ok(!model.seatIndex.has('A1-1-1'));
      assert.match(model.stage.userData.label, /球場/);
    }
  }
});
