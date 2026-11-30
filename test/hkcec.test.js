import assert from 'node:assert/strict';
import test from 'node:test';

import * as THREE from 'three';

import { describeSeat, getVenueText, TRADITIONAL_CHINESE } from '../src/lib/i18n.js';
import { getSeatPlan, getSeatStatus } from '../src/lib/seat-plan.js';
import { findLinkedSeat, parseSeatParams, seatFromPlacement, seatLinkPath } from '../src/lib/seat-link.js';
import { assessSeat, compileSightlines } from '../src/lib/sightlines.js';
import {
  HKCEC_BSTAGE,
  HKCEC_FOH,
  HKCEC_HALL,
  HKCEC_RUNWAY,
  HKCEC_SEAT_COLORS,
  HKCEC_SECTIONS,
  HKCEC_STAGE,
  hkcecPlacements,
  hkcecRowLabels,
  hkcecSeatNumbers,
  hkcecSectionTotal,
  hkcecTotals,
} from '../src/venues/hkcec-seat-data.js';
import {
  hkcec,
  hkcecCeilingY,
  hkcecCrowdPlan,
  hkcecShowRig,
  hkcecSightlines,
  hkcecStandBoxes,
} from '../src/venues/hkcec.js';
import { getVenue, resolveLayout, venues } from '../src/venues/index.js';

const SEATED_EYE = 1.28;
const placements = hkcecPlacements();
const find = (sec, row, seat) => placements.find((p) => p.sec === sec && p.row === row && p.seat === seat);
const ids = (kind) => HKCEC_SECTIONS.filter((section) => section.kind === kind).map((section) => section.id);

test('registers HKCEC Hall 5BC with one end-stage layout and an estimated seat plan', () => {
  assert.equal(getVenue('hkcec'), hkcec);
  assert.ok(venues.indexOf(hkcec) < venues.findIndex((venue) => venue.region?.name === 'Macau'));
  assert.deepEqual(hkcec.layouts.map((layout) => layout.id), ['end-stage']);
  assert.equal(resolveLayout(hkcec, 'missing').id, 'end-stage');
  assert.equal(hkcec.region, undefined, 'a Hong Kong venue');
  assert.equal(hkcec.showEffects, true);
  assert.equal(typeof hkcec.sightlines, 'function');

  const plan = getSeatPlan(hkcec, hkcec.layouts[0]);
  assert.equal(plan.status, 'estimated');
  assert.match(plan.note, /Jer Lau \(2023\)/);
  assert.match(plan.note, /Nogizaka46 \(2024\)/);
  assert.match(plan.noteZh, /估算/);
  assert.equal(getSeatStatus(plan, find('S105', 'A', 1)), 'estimated');
  assert.equal(getSeatStatus(plan, find('S12', 'A', 1)), 'estimated');
});

test('lists the ticketing-map sections: floor S2–S49 round the runway and FOH, stands S101–S209', () => {
  assert.deepEqual(ids('floor'), [
    'S2', 'S3', 'S4', 'S6', 'S7', 'S8',
    'S11', 'S12', 'S13', 'S14', 'S16', 'S17', 'S18', 'S19',
    'S21', 'S22', 'S23', 'S24', 'S26', 'S27', 'S28', 'S29',
    'S31', 'S32', 'S33', 'S34', 'S35', 'S36', 'S37', 'S38', 'S39',
    'S41', 'S42', 'S43', 'S44', 'S46', 'S47', 'S48', 'S49',
  ]);
  assert.deepEqual(ids('stand'), [
    ...Array.from({ length: 9 }, (_, i) => `S${101 + i}`),
    ...Array.from({ length: 9 }, (_, i) => `S${201 + i}`),
  ]);
  for (const missing of ['S5', 'S15', 'S25', 'S45']) assert.ok(!placements.some((p) => p.sec === missing), missing);
});

test('numbers floor rows A–K and stand rows A–N without row I', () => {
  assert.deepEqual(hkcecRowLabels('S12'), ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K']);
  assert.deepEqual(hkcecRowLabels('S2'), ['E', 'F', 'G', 'H', 'J', 'K']);
  assert.deepEqual(hkcecRowLabels('S105'), ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M', 'N']);
  assert.ok(!placements.some((p) => p.row === 'I'));
  assert.deepEqual(hkcecRowLabels('105'), hkcecRowLabels('S105'), 'plain section numbers resolve too');
  assert.throws(() => hkcecRowLabels('S5'), RangeError);
  assert.throws(() => hkcecSeatNumbers('S12', 'I'), RangeError);
});

test('counts seats per section at the block boundaries', () => {
  assert.deepEqual(hkcecRowLabels('S2').map((row) => hkcecSeatNumbers('S2', row).length), [4, 6, 8, 10, 12, 12]);
  assert.deepEqual(hkcecRowLabels('S3').map((row) => hkcecSeatNumbers('S3', row).length), [8, 10, 12, 14, 14, 14, 14, 14, 14, 14]);
  assert.equal(hkcecSectionTotal('S11'), 80);
  assert.equal(hkcecSectionTotal('S12'), 120);
  assert.equal(hkcecSectionTotal('S24'), 70);
  assert.equal(hkcecSectionTotal('S35'), 140);
  assert.equal(hkcecSectionTotal('S101'), 117);
  assert.equal(hkcecSectionTotal('S105'), 195);
  assert.deepEqual(hkcecSeatNumbers('S209', 'N'), Array.from({ length: 9 }, (_, i) => i + 1));
  assert.ok(find('S105', 'N', 15) && !find('S105', 'N', 16));
});

test('keeps the aggregate totals under the published 3,200 retractable seats and 8,000 maximum', () => {
  const totals = hkcecTotals();
  assert.deepEqual(totals, { floor: 4480, stands: 3198, seats: 7678, publishedStands: 3200, publishedMaximum: 8000 });
  assert.ok(totals.stands <= totals.publishedStands);
  assert.ok(totals.seats <= totals.publishedMaximum);
  assert.equal(placements.length, totals.seats);
  assert.equal(HKCEC_SECTIONS.reduce((sum, section) => sum + hkcecSectionTotal(section.id), 0), totals.seats);
  assert.equal(new Set(placements.map((p) => `${p.sec}-${p.row}-${p.seat}`)).size, placements.length);
  assert.match(hkcec.layouts[0].dims, /7,678 modelled seats/);
});

test('places every seat inside the hall, clear of its neighbours, the stages and the FOH desk', () => {
  const grid = new Map();
  for (const p of placements) {
    assert.ok(p.x > HKCEC_HALL.west + 2 && p.x < HKCEC_HALL.east - 2, `${p.sec}-${p.row}-${p.seat} x`);
    assert.ok(p.z > HKCEC_STAGE.z + HKCEC_STAGE.d / 2 && p.z < HKCEC_HALL.back - 4, `${p.sec}-${p.row}-${p.seat} z`);
    assert.ok(p.y + SEATED_EYE < hkcecCeilingY(p.x) - 1, 'seated eyes stay under the ceiling');
    const key = `${Math.floor(p.x)},${Math.floor(p.z)}`;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      for (const q of grid.get(`${Math.floor(p.x) + dx},${Math.floor(p.z) + dz}`) ?? []) {
        assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 0.49, `${p.sec}-${p.row}-${p.seat} overlaps ${q.sec}-${q.row}-${q.seat}`);
      }
    }
    grid.set(key, [...(grid.get(key) ?? []), p]);
  }
  const clear = (box, margin) => placements.every((p) =>
    Math.abs(p.x - box.x) > box.w / 2 + margin || Math.abs(p.z - box.z) > box.d / 2 + margin);
  assert.ok(clear(HKCEC_BSTAGE, 1.5), 'B-stage');
  assert.ok(clear({ x: HKCEC_RUNWAY.x, z: (HKCEC_RUNWAY.z0 + HKCEC_RUNWAY.z1) / 2, w: HKCEC_RUNWAY.w, d: HKCEC_RUNWAY.z1 - HKCEC_RUNWAY.z0 }, 1.5), 'runway');
  assert.ok(clear(HKCEC_FOH, 0.3), 'FOH');
});

test('orders the floor block rows from the stage and stacks S201–S209 above S101–S109', () => {
  const meanZ = (sec) => {
    const seats = placements.filter((p) => p.sec === sec);
    return seats.reduce((sum, p) => sum + p.z, 0) / seats.length;
  };
  for (const column of [2, 3, 4]) {
    const chain = [column, 10 + column, 20 + column, 30 + column, 40 + column, 100 + column, 200 + column].map((n) => meanZ(`S${n}`));
    assert.ok(chain.every((z, i) => i === 0 || z > chain[i - 1]), `column ${column}`);
  }
  assert.ok(find('S12', 'A', 1).x > find('S18', 'A', 1).x, 'sections run from the audience right');
  assert.ok(find('S101', 'A', 1).x > find('S109', 'A', 1).x);

  const floor = placements.filter((p) => p.tier === 'Hall floor');
  assert.ok(floor.every((p) => p.y === 0));
  assert.ok(find('S105', 'N', 1).y > find('S105', 'A', 1).y);
  assert.ok(find('S205', 'A', 1).y > find('S105', 'N', 1).y);
  assert.ok(find('S205', 'A', 1).z > find('S105', 'N', 1).z + 2, 'a cross-aisle landing between the stands');
  assert.equal(find('S105', 'A', 1).color, HKCEC_SEAT_COLORS.lower);
  assert.equal(find('S205', 'A', 1).color, HKCEC_SEAT_COLORS.upper);
  assert.equal(find('S12', 'A', 1).color, HKCEC_SEAT_COLORS.floorFront);
  assert.equal(find('S42', 'A', 1).color, HKCEC_SEAT_COLORS.floorRear);
});

test('fans the outer floor columns in towards the stage', () => {
  const yaw = (sec) => find(sec, 'A', 1).yaw - Math.PI;
  assert.equal(yaw('S14'), 0);
  assert.ok(yaw('S11') > yaw('S12') && yaw('S12') > 0, 'audience-right columns turn left');
  assert.ok(yaw('S19') < yaw('S18') && yaw('S18') < 0, 'audience-left columns turn right');
});

test('seats every stand row on its deck, with the guard rails under the seated eye line', () => {
  const { decks, rails } = hkcecStandBoxes();
  for (const p of placements.filter((seat) => seat.tier !== 'Hall floor')) {
    const deck = decks.find((box) => Math.abs(p.z - box.z) < box.d / 2 && Math.abs(p.x - box.x) < box.w / 2);
    assert.ok(deck, `${p.sec}-${p.row}-${p.seat} stands on a deck`);
    assert.ok(Math.abs(deck.h - p.y) < 1e-9);
  }
  const top = Math.max(...rails.map((rail) => rail.y + rail.h / 2));
  assert.ok(top < hkcecCeilingY(HKCEC_HALL.east));
  const landingRail = Math.min(...rails.map((rail) => rail.z));
  const upperRowA = find('S205', 'A', 1);
  assert.ok(landingRail < upperRowA.z);
  assert.ok(Math.max(...rails.filter((rail) => rail.z === landingRail).map((rail) => rail.y + rail.h / 2)) < upperRowA.y + SEATED_EYE);
});

test('hangs the show rig under the ceiling and keeps typical seats clear', () => {
  const rig = hkcecShowRig();
  assert.equal(rig.trusses.length, 4);
  assert.ok(rig.fixtures.length >= 30);
  for (const f of rig.fixtures) {
    assert.ok(f.y > 7 && f.y < HKCEC_HALL.ceiling, `fixture height ${f.y}`);
    assert.ok(f.dirZ > 0, 'fixtures face the audience');
  }
  for (const screen of rig.screens) assert.ok(screen.y + screen.h / 2 < HKCEC_HALL.ceiling);

  const compiled = compileSightlines(hkcecSightlines());
  for (const seat of [find('S14', 'A', 7), find('S35', 'E', 7), find('S105', 'G', 8), find('S205', 'N', 8)]) {
    assert.equal(assessSeat(seat, compiled).level, 'clear', `${seat.sec}-${seat.row}-${seat.seat}`);
  }
  const counts = { clear: 0, partial: 0, restricted: 0 };
  for (const seat of placements) counts[assessSeat(seat, compiled).level]++;
  assert.ok(counts.clear / placements.length > 0.8, JSON.stringify(counts));
});

test('puts the performer at the front of the main stage', () => {
  const { performer, seatY, scale } = hkcecCrowdPlan();
  assert.equal(scale, 1);
  assert.ok(seatY > 0.2 && seatY < 0.3);
  assert.ok(Math.abs(performer.y - HKCEC_STAGE.top) < 0.05);
  assert.ok(performer.z < HKCEC_STAGE.z + HKCEC_STAGE.d / 2 && performer.z > HKCEC_STAGE.z);
});

test('describes seats in English and Traditional Chinese', () => {
  const seat = find('S105', 'G', 8);
  const zh = describeSeat(TRADITIONAL_CHINESE, hkcec, seat, { main: '', sub: '' });
  assert.equal(zh.main, 'S105 區 · G 行 · 8 號座位');
  assert.equal(zh.sub, '下層伸縮看台');
  assert.equal(describeSeat(TRADITIONAL_CHINESE, hkcec, find('S12', 'A', 1), null).sub, '展覽廳場地座位');
  const text = getVenueText(TRADITIONAL_CHINESE, hkcec, hkcec.layouts[0]);
  assert.equal(text.name, '香港會議展覽中心');
  assert.equal(text.layoutName, '5BC 展覽廳 · 正面舞台');
  assert.match(text.dims, /7,678 個座位/);
  assert.equal(text.sides.length, hkcec.sides.length);
});

// 2D canvas stand-in: every drawing call is a no-op and gradients accept stops.
const canvasContext = () => new Proxy({}, {
  get: (target, key) => (key in target ? target[key]
    : String(key).startsWith('create') ? () => ({ addColorStop() {} }) : () => {}),
});

test('builds with a show group, fading roof, labels and shareable seat links without WebGL', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true, value: { createElement: () => ({ getContext: () => canvasContext() }) },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'document', original);
    else delete globalThis.document;
  });
  const model = hkcec.build({ scene: new THREE.Group() }, { layout: 'end-stage' });
  assert.ok(model.showGroup.isGroup && model.showGroup.children.length > 0);
  assert.equal(model.roofGroup.children.length, 3);
  assert.equal(model.labelGroup.children.length, HKCEC_SECTIONS.length);
  assert.ok(model.stage.isMesh);
  assert.match(model.stage.userData.label, /Stage/);
  assert.equal(model.placements.length, model.seats.count);
  assert.equal(model.describe(find('S205', 'N', 9)).main, 'Section S205 · Row N · Seat 9');

  const index = model.placements.findIndex((p) => p.sec === 'S105' && p.row === 'G' && p.seat === 8);
  const path = seatLinkPath('hkcec', 'end-stage', seatFromPlacement(model.placements[index]));
  assert.equal(path, '/viewer/hkcec/end-stage/?section=S105&row=G&seat=8');
  assert.equal(findLinkedSeat(model.seatIndex, parseSeatParams(path.split('?')[1])), index);
  assert.equal(findLinkedSeat(model.seatIndex, parseSeatParams('section=105&row=g&seat=8')), index);
  assert.equal(findLinkedSeat(model.seatIndex, parseSeatParams('section=s5&row=A&seat=1')), -1);
});
