import assert from 'node:assert/strict';
import test from 'node:test';

import { describeSightline, ENGLISH, TRADITIONAL_CHINESE } from '../src/lib/i18n.js';
import {
  assessSeat,
  compileSightlines,
  createSightlineCache,
  EYE_HEIGHT,
  heightGrid,
  PERFORMER_HEIGHT,
  rigBoxes,
  screenBox,
} from '../src/lib/sightlines.js';
import { aweHallsFoh, aweHallsPlacements, aweHallsSightlines } from '../src/venues/awe-halls.js';
import { aweShowRig, awePlacements, aweSightlines } from '../src/venues/awe.js';
import { END_STAGE_FLOOR_BLOCKS, hkcShowRig, hkcSightlines, hkcStandPlacements } from '../src/venues/hkc.js';
import { venues } from '../src/venues/index.js';
import { ktaPlacements, ktaSightlines } from '../src/venues/kta.js';
import { ktsPlacements, ktsRoofHeight, ktsSightlines } from '../src/venues/kts.js';
import { QES_LAYOUTS, qesPlacements, qesSightlines } from '../src/venues/qes.js';

// A 12 × 6 stage at the origin, 1 m high, with nothing in the way.
const STAGE = { x: 0, z: 0, w: 12, d: 6, top: 1 };
const model = (extra = {}) => ({ stage: STAGE, screens: [], obstructions: [], ...extra });
// A seat 20 m down +Z whose eye sits level with the performer samples.
const SEAT = { x: 0, y: STAGE.top + PERFORMER_HEIGHT - EYE_HEIGHT, z: 20 };
const assess = (placement, m) => assessSeat(placement, compileSightlines(m));

const find = (placements, sec, row, seat) => {
  const placement = placements.find((p) => String(p.sec) === String(sec) && String(p.row) === String(row) && p.seat === seat);
  assert.ok(placement, `seat ${sec}-${row}-${seat} exists`);
  return placement;
};
const tally = (placements, sightlines) => {
  const compiled = compileSightlines(sightlines);
  const levels = { clear: 0, partial: 0, restricted: 0 };
  for (const p of placements) levels[assessSeat(p, compiled).level]++;
  return levels;
};

test('an unobstructed seat has a clear view', () => {
  assert.deepEqual(assess(SEAT, model()), { level: 'clear', stage: 0, screen: null, causes: [] });
});

test('a box only blocks the sight lines that pass through it', () => {
  // A 0.5 m wall at z = 10 just below the level sight lines clears them…
  const wall = (y, w) => ({ kind: 'speaker', x: 0, y, z: 10, w, h: 0.5, d: 0.5 });
  const eyeY = STAGE.top + PERFORMER_HEIGHT;
  assert.equal(assess(SEAT, model({ obstructions: [wall(eyeY - 0.26, 40)] })).level, 'clear');
  // …and blocks all of them once it reaches eye level.
  const blocked = assess(SEAT, model({ obstructions: [wall(eyeY, 40)] }));
  assert.deepEqual(blocked, { level: 'restricted', stage: 1, screen: null, causes: ['speaker'] });
});

test('stage thresholds: a twelfth hidden is clear, a sixth partial, a half restricted', () => {
  // Narrow posts on the sight lines to the first one, two or six samples.
  const compiled = compileSightlines(model());
  const eye = [SEAT.x, SEAT.y + EYE_HEIGHT, SEAT.z];
  const post = ([x, y, z]) => {
    const f = (10 - eye[2]) / (z - eye[2]);
    return { kind: 'truss', x: eye[0] + (x - eye[0]) * f, y: eye[1] + (y - eye[1]) * f, z: 10, w: 0.05, h: 0.05, d: 0.05 };
  };
  const posts = (n) => compiled.stagePoints.slice(0, n).map(post);
  assert.deepEqual(assess(SEAT, model({ obstructions: posts(1) })), { level: 'clear', stage: 1 / 12, screen: null, causes: [] });
  assert.equal(assess(SEAT, model({ obstructions: posts(2) })).level, 'partial');
  assert.equal(assess(SEAT, model({ obstructions: posts(5) })).level, 'partial');
  assert.deepEqual(assess(SEAT, model({ obstructions: posts(6) })).causes, ['truss']);
  assert.equal(assess(SEAT, model({ obstructions: posts(6) })).level, 'restricted');
});

test('rotated boxes are tested in their own frame', () => {
  // A long thin bar across the sight lines blocks them; turned 90° it runs
  // along them beside the seat and blocks nothing.
  const bar = (yaw) => ({ kind: 'truss', x: 8, y: 2.2, z: 10, w: 0.4, h: 4, d: 30, yaw });
  assert.equal(assess(SEAT, model({ obstructions: [bar(Math.PI / 2)] })).level, 'restricted');
  assert.equal(assess(SEAT, model({ obstructions: [bar(0)] })).level, 'clear');
});

test('screens are judged on the best one facing the seat and never hide themselves', () => {
  const screen = { x: 0, y: 6, z: -3, w: 8, h: 4, yaw: 0 };
  assert.equal(assess(SEAT, model({ screens: [screen] })).screen, 0);
  // From behind, no screen faces the seat.
  const behind = assess({ ...SEAT, z: -20, y: 4 }, model({ screens: [screen] }));
  assert.equal(behind.screen, 1);
  assert.deepEqual(behind.causes, ['screen']);
  // A truss across the sight lines to the screen's lower corners hides two
  // of its five samples.
  const truss = { kind: 'truss', x: 0, y: 3.8, z: 5, w: 8, h: 0.6, d: 0.5 };
  const crossed = assess(SEAT, model({ screens: [screen], obstructions: [truss] }));
  assert.deepEqual(crossed, { level: 'partial', stage: 0, screen: 0.4, causes: ['truss'] });
  // A second, clear screen keeps the view clear.
  const side = { x: 9, y: 6, z: -3, w: 4, h: 4, yaw: 0 };
  assert.equal(assess(SEAT, model({ screens: [screen, side], obstructions: [truss] })).level, 'clear');
});

test('screen backing boxes sit behind the face', () => {
  const box = screenBox({ x: 1, y: 5, z: 2, w: 4, h: 3, yaw: Math.PI / 2 });
  assert.ok(box.x < 1 && Math.abs(box.z - 2) < 1e-9);
  assert.deepEqual([box.w, box.h, box.d], [4.3, 3.3, 0.3]);
});

test('seats marked restricted on the official plan stay restricted', () => {
  assert.deepEqual(assess({ ...SEAT, restricted: true }, model()), { level: 'restricted', stage: 0, screen: null, causes: ['plan'] });
});

test('ceilings block sight lines that rise above them', () => {
  const screen = { x: 0, y: 9, z: -3, w: 8, h: 2, yaw: 0 };
  const canopy = (h) => ({ kind: 'roof', height: (_x, z) => (z > 5 && z < 15 ? h : null) });
  assert.equal(assess(SEAT, model({ screens: [screen], ceilings: [canopy(9)] })).level, 'clear');
  assert.deepEqual(assess(SEAT, model({ screens: [screen], ceilings: [canopy(4)] })).causes, ['roof']);
});

test('heightGrid interpolates lazily and reads openings as null', () => {
  let calls = 0;
  const fn = (x, z) => { calls++; return x > 8 ? null : x + 2 * z; };
  const grid = heightGrid(fn, { x0: 0, x1: 10, z0: 0, z1: 10, step: 2 });
  assert.equal(calls, 0);
  assert.equal(grid(3, 5), 13);
  assert.equal(calls, 36);
  assert.equal(grid(9, 1), null);
  assert.equal(grid(-1, 1), null);
  grid(1, 1);
  assert.equal(calls, 36);
});

test('rig boxes cover each truss and the fixtures hung under it', () => {
  const rig = hkcShowRig('end-stage');
  const boxes = rigBoxes(rig);
  assert.equal(boxes.length, rig.trusses.length + rig.fixtures.length);
  assert.ok(boxes.every((box) => box.kind === 'truss'));
  const [first] = boxes;
  assert.ok(Math.abs(first.d - (Math.abs(rig.trusses[0].x1 - rig.trusses[0].x0) + 0.5)) < 1e-9);
});

test('the sight-line cache assesses each seat once', () => {
  const placements = [SEAT];
  const cache = createSightlineCache(placements, model());
  assert.equal(cache.get(0), cache.get(0));
  assert.equal(cache.get(5), null);
  assert.equal(createSightlineCache(placements, undefined).get(0), null);
});

test('every venue describes its show set-up for each layout', () => {
  for (const venue of venues) {
    assert.equal(typeof venue.sightlines, 'function', venue.id);
    for (const layout of venue.layouts) {
      const sightlines = venue.sightlines(layout.id);
      assert.ok(sightlines.stage.w > 0 && sightlines.stage.d > 0, `${venue.id} ${layout.id} stage`);
      assert.ok(sightlines.screens.length > 0, `${venue.id} ${layout.id} screens`);
      assert.ok(sightlines.obstructions.some((box) => box.kind === 'speaker'), `${venue.id} ${layout.id} PA`);
    }
  }
});

test('Hong Kong Coliseum centre stage: trusses cross the screen cube for some lower seats', () => {
  const placements = hkcStandPlacements('center-stage');
  const compiled = compileSightlines(hkcSightlines('center-stage'));
  assert.equal(assessSeat(find(placements, 59, 31, 85), compiled).level, 'clear');
  assert.deepEqual(assessSeat(find(placements, 57, 12, 89), compiled), { level: 'partial', stage: 0, screen: 0.4, causes: ['truss'] });
  // Boundary: neighbouring seats with one and two of five cube samples hidden.
  assert.equal(assessSeat(find(placements, 44, 2, 85), compiled).level, 'clear');
  assert.equal(assessSeat(find(placements, 44, 2, 86), compiled).level, 'partial');
  assert.deepEqual(tally(placements, hkcSightlines('center-stage')), { clear: 10612, partial: 840, restricted: 0 });
});

test('Hong Kong Coliseum end stage: behind the backdrop is restricted, the floor is clear', () => {
  const placements = hkcStandPlacements('end-stage');
  const compiled = compileSightlines(hkcSightlines('end-stage'));
  assert.deepEqual(assessSeat(find(placements, 45, 29, 95), compiled).causes, ['screen']);
  assert.equal(assessSeat(find(placements, 45, 29, 95), compiled).level, 'restricted');
  assert.equal(assessSeat(find(placements, 65, 29, 90), compiled).level, 'clear');
  assert.deepEqual(assessSeat(find(placements, 73, 35, 90), compiled).causes, ['screen', 'speaker']);
  // Boundary along row 21 of gate 52: a twelfth of the stage hidden, then a sixth.
  assert.equal(assessSeat(find(placements, 52, 21, 91), compiled).level, 'clear');
  assert.equal(assessSeat(find(placements, 52, 21, 92), compiled).level, 'partial');
  const front = END_STAGE_FLOOR_BLOCKS[1];
  assert.equal(assessSeat({ x: front.x, y: 0, z: front.z }, compiled).level, 'clear');
  assert.deepEqual(tally(placements, hkcSightlines('end-stage')), { clear: 5037, partial: 2963, restricted: 2252 });
});

test('Kai Tak Arena: only the plan’s restricted-view seats are flagged', () => {
  const placements = ktaPlacements();
  const compiled = compileSightlines(ktaSightlines());
  for (const p of placements) {
    const view = assessSeat(p, compiled);
    assert.equal(view.level, p.restricted ? 'restricted' : 'clear', `${p.sec}-${p.row}-${p.seat}`);
    if (p.restricted) assert.equal(view.causes[0], 'plan');
  }
  assert.equal(placements.filter((p) => p.restricted).length, 530);
});

test('Kai Tak Stadium: stage-end stands are restricted, PA clips the side views, the roof stays clear', () => {
  const placements = ktsPlacements();
  const compiled = compileSightlines(ktsSightlines());
  assert.equal(assessSeat(find(placements, 238, 'CC', 485), compiled).level, 'restricted');
  assert.deepEqual(assessSeat(find(placements, 533, 'C', 255), compiled).causes, ['speaker']);
  assert.equal(assessSeat(find(placements, 505, 'H', 105), compiled).level, 'clear');
  assert.equal(assessSeat(find(placements, 201, 'J', 21), compiled).level, 'clear');
  assert.equal(assessSeat(find(placements, 201, 'J', 22), compiled).level, 'partial');
  // The highest seat looks under the shell to the far roof-hung board; a
  // canopy 8 m lower would cut it off.
  const top = placements.reduce((a, p) => (p.y > a.y ? p : a));
  assert.equal(assessSeat(top, compiled).causes.includes('roof'), false);
  const lowered = { ...ktsSightlines(), ceilings: [{ kind: 'roof', height: (x, z) => { const h = ktsRoofHeight(x, z); return h === null ? null : h - 8; } }] };
  assert.ok(assess(top, lowered).causes.includes('roof'));
  assert.deepEqual(tally(placements, ktsSightlines()), { clear: 33330, partial: 4651, restricted: 10502 });
});

test('AsiaWorld-Arena: every seat faces the stage clear of the PA', () => {
  assert.deepEqual(tally(awePlacements(), aweSightlines()), { clear: 9932, partial: 0, restricted: 0 });
  // An eye half a metre behind a PA hang, on the line from the stage centre
  // through it, loses part of the stage to it.
  const pa = aweShowRig().speakers[0];
  const { stage } = aweSightlines();
  const away = [pa.x - stage.x, pa.y - (stage.top + PERFORMER_HEIGHT), pa.z - stage.z];
  const k = (0.45 + 0.5) / Math.hypot(...away);
  const behind = { x: pa.x + away[0] * k, y: pa.y + away[1] * k - EYE_HEIGHT, z: pa.z + away[2] * k };
  const view = assess(behind, aweSightlines());
  assert.notEqual(view.level, 'clear');
  assert.equal(view.causes[0], 'speaker');
});

test('AsiaWorld-Expo halls: the mixing desk hides the stage only from close behind', () => {
  for (const layout of ['th8400', 'th5600']) {
    const placements = aweHallsPlacements(layout);
    assert.equal(tally(placements, aweHallsSightlines(layout)).clear, placements.length, layout);
  }
  // The nearest Block C seat behind the desk sees just over it.
  const compiled = compileSightlines(aweHallsSightlines('th8400'));
  assert.equal(assessSeat(find(aweHallsPlacements('th8400'), '8C', 2, 41), compiled).level, 'clear');
  const foh = aweHallsFoh('th8400');
  const close = assessSeat({ x: foh.x, y: 0.05, z: foh.z + foh.d / 2 + 1 }, compiled);
  assert.equal(close.level, 'restricted');
  assert.deepEqual(close.causes, ['mixDesk']);
});

test('Queen Elizabeth Stadium: PA hangs clip the 3-side end-stage corner seats', () => {
  const placements = qesPlacements('3-side-end-stage');
  const compiled = compileSightlines(qesSightlines('3-side-end-stage'));
  assert.equal(assessSeat(find(placements, 3, 'N', 7), compiled).level, 'clear');
  assert.deepEqual(assessSeat(find(placements, 3, 'N', 8), compiled).causes, ['speaker']);
  const totals = Object.fromEntries(QES_LAYOUTS.map((layout) => [layout.id, tally(qesPlacements(layout.id), qesSightlines(layout.id))]));
  assert.deepEqual(totals, {
    'end-stage': { clear: 2522, partial: 940, restricted: 0 },
    '3-side-end-stage': { clear: 2676, partial: 15, restricted: 0 },
    'central-stage': { clear: 3454, partial: 32, restricted: 0 },
    'boxing-ring': { clear: 3298, partial: 16, restricted: 0 },
    'central-court': { clear: 2852, partial: 0, restricted: 0 },
  });
});

test('badge text names the level, the main causes and the show basis in both languages', () => {
  const view = { level: 'partial', stage: 0.25, screen: 0, causes: ['speaker', 'truss', 'screen'] };
  assert.deepEqual(describeSightline(ENGLISH, view), {
    label: 'Partial view: speaker stack, lighting truss',
    detail: 'stage 25% hidden · Show set-up, effects on',
  });
  assert.deepEqual(describeSightline(TRADITIONAL_CHINESE, view), {
    label: '部分視線受阻：喇叭陣列、燈架',
    detail: '舞台 25% 被遮擋 · 按開啟燈光效果的演出佈置計算',
  });
  const clear = { level: 'clear', stage: 0, screen: 0, causes: [] };
  assert.deepEqual(describeSightline(ENGLISH, clear), { label: 'Clear view', detail: 'Show set-up, effects on' });
  assert.equal(describeSightline(ENGLISH, { level: 'restricted', stage: 0, screen: null, causes: ['plan'] }).label,
    'Restricted view: marked on official plan');
});
