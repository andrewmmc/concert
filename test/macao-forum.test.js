import assert from 'node:assert/strict';
import test from 'node:test';

import * as THREE from 'three';

import { ENGLISH, TRADITIONAL_CHINESE, describeSeat, getVenueText } from '../src/lib/i18n.js';
import { findLinkedSeat, parseSeatParams, seatFromPlacement, seatLinkPath } from '../src/lib/seat-link.js';
import { getSeatPlan, getSeatStatus, getVenueSeatPlan } from '../src/lib/seat-plan.js';
import { assessSeat, compileSightlines } from '../src/lib/sightlines.js';
import { getVenue, resolveLayout } from '../src/venues/index.js';
import {
  MACAO_FORUM_CAPACITY, MACAO_FORUM_FIXED_SEATS, MACAO_FORUM_PERFORMANCE_AREA, MACAO_FORUM_SOURCES,
  MACAO_FORUM_STANDING_CAPACITY, floorRowLetter,
} from '../src/venues/macao-forum-data.js';
import {
  MACAO_FORUM_COLORS, MACAO_FORUM_FRONT, MACAO_FORUM_HALL, MACAO_FORUM_LAYOUTS, MACAO_FORUM_PATH_LENGTH,
  MACAO_FORUM_SEAT_PLAN, MACAO_FORUM_SECTIONS, frontDistance, frontPoint, macaoForum, macaoForumCrowdPlan,
  macaoForumOpenSections, macaoForumPlacements, macaoForumSeatNumbers, macaoForumShowRig, macaoForumSightlines,
  macaoForumTotals,
} from '../src/venues/macao-forum.js';

const END = macaoForumPlacements('end-stage');
const find = (placements, sec, row, seat) => placements.find((p) => p.sec === sec && p.row === row && p.seat === seat);
const rowsIn = (placements, sec) => [...new Set(placements.filter((p) => p.sec === sec).map((p) => p.row))];
const seatsIn = (placements, sec, row) => placements.filter((p) => p.sec === sec && p.row === row).map((p) => p.seat);
const range = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i);

test('registered as a Macau venue with one end-stage layout and no official plan link', () => {
  const venue = getVenue('macao-forum');
  assert.equal(venue, macaoForum);
  assert.equal(venue.name, 'Macao Forum');
  assert.equal(venue.zh, '澳門綜藝館');
  assert.deepEqual(venue.region, { name: 'Macau', zh: '澳門', country: 'MO' });
  assert.deepEqual(venue.layouts.map((l) => l.id), ['end-stage']);
  assert.equal(venue.defaultLayout, 'end-stage');
  assert.equal(venue.showEffects, true);
  assert.equal(typeof venue.sightlines, 'function');
  assert.equal(venue.planUrl, undefined);
  assert.ok(venue.layouts.every((layout) => !layout.planUrl));
  assert.ok(MACAO_FORUM_SOURCES.every((source) => /^https:\/\//.test(source.url)));
});

test('the front-row outline is a closed rounded rectangle holding the official performance area', () => {
  const { a, b, r } = MACAO_FORUM_FRONT;
  assert.ok(Math.abs(MACAO_FORUM_PATH_LENGTH - (4 * (a - r) + 4 * (b - r) + 2 * Math.PI * r)) < 1e-9);
  for (let u = 0; u < MACAO_FORUM_PATH_LENGTH; u += 0.37) {
    const p = frontPoint(u);
    assert.ok(Math.abs(frontDistance(p.x, p.z)) < 1e-9, `u = ${u}`);
    assert.ok(Math.abs(Math.hypot(p.nx, p.nz) - 1) < 1e-9);
  }
  const start = frontPoint(0), end = frontPoint(MACAO_FORUM_PATH_LENGTH);
  assert.ok(Math.hypot(start.x - end.x, start.z - end.z) < 1e-9);
  const { w, d } = MACAO_FORUM_PERFORMANCE_AREA;
  for (const [x, z] of [[d / 2, w / 2], [-d / 2, -w / 2]]) assert.ok(frontDistance(x, z) < 0, 'performance area inside');
  assert.ok(MACAO_FORUM_HALL.trussY >= MACAO_FORUM_PERFORMANCE_AREA.clearHeight);
});

test('twenty stand sections of twelve rows match the published fixed seats', () => {
  assert.deepEqual(MACAO_FORUM_SECTIONS.map((s) => s.id), range(101, 120));
  assert.deepEqual(MACAO_FORUM_SECTIONS.filter((s) => s.corner).map((s) => s.id), [101, 107, 111, 117]);
  const totals = macaoForumTotals('end-stage');
  assert.ok(Math.abs(totals.bowl - MACAO_FORUM_FIXED_SEATS) / MACAO_FORUM_FIXED_SEATS < 0.03, `${totals.bowl} bowl seats`);
  for (const sec of macaoForumOpenSections('end-stage')) assert.deepEqual(rowsIn(END, sec), range(1, 12), String(sec));
  const heights = rowsIn(END, 104).map((row) => find(END, 104, row, 1).y);
  assert.ok(heights.every((y, i) => i === 0 || y > heights[i - 1]));
  assert.ok(macaoForumSeatNumbers(107, 12).length > 2 * macaoForumSeatNumbers(107, 1).length, 'corner wedges widen');
  assert.deepEqual(macaoForumSeatNumbers(104, 13), []);
  assert.deepEqual(macaoForumSeatNumbers(121, 1), []);
});

test('the end stage drapes the south end and the corners beside the stage', () => {
  assert.deepEqual(macaoForumOpenSections('end-stage'), range(102, 116));
  const sections = new Set(END.filter((p) => p.stand === 'stand').map((p) => p.sec));
  for (const closed of [101, 117, 118, 119, 120]) assert.ok(!sections.has(closed), String(closed));
  assert.ok(END.every((p) => !p.restricted), 'no seat claims an official restricted-view mark');
});

test('seats are numbered clockwise and mirrored sections match', () => {
  const ends = (sec, row) => [find(END, sec, row, 1), find(END, sec, row, seatsIn(END, sec, row).length)];
  { const [a, b] = ends(103, 6); assert.ok(a.z > b.z, 'west side: seat 1 at the stage end'); }
  { const [a, b] = ends(109, 6); assert.ok(a.x < b.x, 'north end: seat 1 on the west'); }
  { const [a, b] = ends(113, 6); assert.ok(a.z < b.z, 'east side: seat 1 at the far end'); }
  for (const [west, east] of [[102, 116], [103, 115], [104, 114], [105, 113], [106, 112], [107, 111], [108, 110]]) {
    for (const row of range(1, 12)) {
      assert.equal(seatsIn(END, west, row).length, seatsIn(END, east, row).length, `${west}/${east} row ${row}`);
    }
    const n = seatsIn(END, east, 1).length;
    const a = find(END, west, 1, 1), b = find(END, east, 1, n);
    assert.ok(Math.abs(a.x + b.x) < 1e-6 && Math.abs(a.z - b.z) < 1e-6, `${west} seat 1 mirrors ${east}'s last seat`);
  }
});

test('seats face the floor and never overlap', () => {
  const keys = new Set();
  for (const p of END) {
    const key = `${p.sec}-${p.row}-${p.seat}`;
    assert.ok(!keys.has(key), key);
    keys.add(key);
    if (p.stand === 'floor') assert.equal(p.yaw, 0, `${key} faces the stage`);
    else assert.ok(Math.sin(p.yaw) * -p.x + Math.cos(p.yaw) * -p.z > 0, `${key} faces into the hall`);
  }
  const grid = new Map();
  const cell = (x, z) => `${Math.floor(x)},${Math.floor(z)}`;
  for (const p of END) (grid.get(cell(p.x, p.z)) ?? grid.set(cell(p.x, p.z), []).get(cell(p.x, p.z))).push(p);
  for (const p of END) {
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      for (const q of grid.get(cell(p.x + dx, p.z + dz)) ?? []) {
        if (q === p || Math.abs(q.y - p.y) > 0.3) continue;
        assert.ok(Math.hypot(p.x - q.x, p.z - q.z) >= 0.49, `${p.sec}-${p.row}-${p.seat} and ${q.sec}-${q.row}-${q.seat}`);
      }
    }
  }
});

test('green front rows and corners, yellow behind', () => {
  assert.equal(find(END, 104, 1, 1).color, MACAO_FORUM_COLORS.green);
  assert.equal(find(END, 104, 3, 1).color, MACAO_FORUM_COLORS.green);
  assert.equal(find(END, 104, 4, 1).color, MACAO_FORUM_COLORS.yellow);
  assert.equal(find(END, 107, 12, 1).color, MACAO_FORUM_COLORS.green);
  assert.ok(END.filter((p) => p.stand === 'floor').every((p) => p.color === MACAO_FORUM_COLORS.floor));
});

test('floor blocks stay on the floor, clear of the stage and mixing desk, and letter rows from the stage', () => {
  const [layout] = MACAO_FORUM_LAYOUTS;
  const floor = END.filter((p) => p.stand === 'floor');
  assert.deepEqual([...new Set(floor.map((p) => p.sec))], ['F1', 'F2', 'F3', 'F4', 'F5', 'F6']);
  for (const p of floor) {
    assert.ok(frontDistance(p.x, p.z) < -0.85, `${p.sec}-${p.row}-${p.seat} off the bowl front`);
    for (const box of [layout.stage, layout.mixDesk]) {
      assert.ok(Math.abs(p.x - box.x) > box.w / 2 + 0.75 || Math.abs(p.z - box.z) > box.d / 2 + 0.75, `${p.sec}-${p.row}-${p.seat}`);
    }
  }
  assert.deepEqual(rowsIn(END, 'F2'), ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M']);
  assert.ok(find(END, 'F2', 'A', 1).z > find(END, 'F2', 'B', 1).z, 'row A nearest the stage');
  assert.ok(find(END, 'F2', 'M', 1).z > find(END, 'F5', 'A', 1).z, 'front blocks before the rear blocks');
  const xs = seatsIn(END, 'F1', 'A').map((seat) => find(END, 'F1', 'A', seat).x);
  assert.ok(xs.every((x, i) => i === 0 || x > xs[i - 1]), 'seat 1 on the west');
  assert.deepEqual([0, 7, 8, 12, 23, 24].map(floorRowLetter), ['A', 'H', 'J', 'N', 'Z', 'AA']);
});

test('modelled totals sit between the official seats and the standing capacity', () => {
  const totals = macaoForumTotals('end-stage');
  assert.equal(totals.seats, END.length);
  assert.equal(totals.seats, totals.stand + totals.floor);
  assert.equal(totals.published, MACAO_FORUM_CAPACITY);
  assert.ok(totals.seats > 0.9 * MACAO_FORUM_CAPACITY && totals.seats < MACAO_FORUM_STANDING_CAPACITY, String(totals.seats));
  assert.equal(totals.floor, 6 * 12 * 16);
  assert.ok(END.every((p) => !p.accessible));
  assert.match(macaoForum.layouts[0].dims, new RegExp(`^${totals.seats.toLocaleString('en-US')} modelled seats · stands 102–116`));
});

test('sight lines: clear from the centre and the floor, screen edges near the stage', () => {
  const compiled = compileSightlines(macaoForumSightlines('end-stage'));
  for (const [sec, row, seat] of [[109, 6, 7], [104, 1, 1], ['F2', 'A', 8], ['F5', 'M', 8]]) {
    assert.equal(assessSeat(find(END, sec, row, seat), compiled).level, 'clear', `${sec}-${row}-${seat}`);
  }
  const side = assessSeat(find(END, 102, 9, 13), compiled);
  assert.equal(side.level, 'partial');
  assert.deepEqual(side.causes, ['screen']);
  assert.ok(END.every((p) => assessSeat(p, compiled).level !== 'restricted'));
  const rig = macaoForumShowRig('end-stage');
  assert.equal(rig.screens.length, 3);
  assert.equal(rig.speakers.length, 2);
  assert.ok(rig.trusses.length >= 4 && rig.fixtures.length > 0);
  assert.ok(macaoForumSightlines().obstructions.some((box) => box.kind === 'mixDesk'));
});

test('the seat plan is honestly estimated, with bilingual notes', () => {
  assert.equal(macaoForum.seatPlan, MACAO_FORUM_SEAT_PLAN);
  assert.equal(getVenueSeatPlan(macaoForum).status, 'estimated');
  const plan = getSeatPlan(macaoForum, resolveLayout(macaoForum, 'end-stage'));
  assert.equal(plan.status, 'estimated');
  assert.equal(getSeatStatus(plan, find(END, 109, 1, 1)), 'estimated');
  assert.match(MACAO_FORUM_SEAT_PLAN.note, /no public concert seat map/);
  assert.match(MACAO_FORUM_SEAT_PLAN.note, /4,055/);
  assert.match(MACAO_FORUM_SEAT_PLAN.noteZh, /估算/);
  assert.match(MACAO_FORUM_SEAT_PLAN.noteZh, /4,055/);
});

test('English and Traditional Chinese labels', () => {
  assert.equal(getVenueText(ENGLISH, macaoForum).name, 'Macao Forum');
  assert.equal(getVenueText(TRADITIONAL_CHINESE, macaoForum).name, '澳門綜藝館');
  assert.equal(getVenueText(TRADITIONAL_CHINESE, macaoForum, macaoForum.layouts[0]).layoutName, '正面舞台');
  assert.equal(getVenueText(TRADITIONAL_CHINESE, macaoForum).sides.length, macaoForum.sides.length);
  assert.ok(getVenueText(TRADITIONAL_CHINESE, macaoForum).roofLabel);
  const dims = getVenueText(TRADITIONAL_CHINESE, macaoForum, macaoForum.layouts[0]).dims;
  assert.ok(dims.includes(`${macaoForumTotals('end-stage').seats.toLocaleString('en-US')} 個座位`), dims);
  assert.deepEqual(describeSeat(TRADITIONAL_CHINESE, macaoForum, find(END, 109, 5, 1), null),
    { main: '109 區 · 5 行 · 1 號座位', sub: '固定座位 — 看台' });
  assert.equal(describeSeat(TRADITIONAL_CHINESE, macaoForum, find(END, 'F1', 'A', 1), null).sub, '場地座位');
});

const canvasContext = () => new Proxy({}, {
  get: (target, key) => (key in target ? target[key]
    : String(key).startsWith('create') ? () => ({ addColorStop() {} }) : () => {}),
});

test('builds with shareable seat links, show rig and a singer on the stage', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true, value: { createElement: () => ({ getContext: () => canvasContext() }) },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'document', original);
    else delete globalThis.document;
  });
  const model = macaoForum.build({ scene: new THREE.Group() }, { layout: 'end-stage' });
  assert.equal(model.placements.length, macaoForumTotals('end-stage').seats);
  assert.equal(model.seatIndex.get('109-5-1'), model.placements.findIndex((p) => p.sec === 109 && p.row === 5 && p.seat === 1));
  for (const placement of [find(model.placements, 109, 5, 1), find(model.placements, 'F3', 'C', 12)]) {
    const path = seatLinkPath('macao-forum', 'end-stage', seatFromPlacement(placement));
    assert.equal(findLinkedSeat(model.seatIndex, parseSeatParams(path.slice(path.indexOf('?')))), model.placements.indexOf(placement), path);
  }
  assert.equal(seatLinkPath('macao-forum', 'end-stage', { section: 'f3', row: 'c', seat: 12 }), '/viewer/macao-forum/end-stage/?section=F3&row=C&seat=12');
  assert.deepEqual(model.describe(find(model.placements, 109, 5, 1)), {
    main: 'Sec 109 · Row 5 · Seat 1', sub: 'Fixed seats — Stand, Macao Forum',
  });
  assert.deepEqual(model.describe(find(model.placements, 'F2', 'B', 3)), {
    main: 'Block F2 · Row B · Seat 3', sub: 'Arena Floor, Macao Forum',
  });
  assert.deepEqual(model.wpMeshes, []);
  assert.ok(model.showGroup.children.length > 0 && model.roofGroup && model.labelGroup);
  assert.match(model.stage.userData.label, /正面舞台/);
  const deck = new THREE.Box3().setFromObject(model.stage);
  const { performer } = macaoForumCrowdPlan('end-stage');
  assert.deepEqual(model.crowd, macaoForumCrowdPlan('end-stage'));
  assert.ok(deck.containsPoint(new THREE.Vector3(performer.x, deck.max.y, performer.z)), 'singer on the stage');
});
