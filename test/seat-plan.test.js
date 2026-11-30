import assert from 'node:assert/strict';
import test from 'node:test';

import { ENGLISH, TRADITIONAL_CHINESE, translate } from '../src/lib/i18n.js';
import {
  getSeatPlan,
  getSeatStatus,
  getVenueSeatPlan,
  seatPlanBadgeKeys,
  seatStatusKey,
} from '../src/lib/seat-plan.js';
import { awePlacements } from '../src/venues/awe.js';
import { getVenue, resolveLayout } from '../src/venues/index.js';

test('treats a missing seatPlan as estimated', () => {
  assert.deepEqual(getSeatPlan({}), { status: 'estimated' });
  assert.equal(getSeatPlan({ seatPlan: { status: 'verified' } }).status, 'verified');
});

test('a layout seatPlan replaces the venue value wholesale', () => {
  const venue = {
    seatPlan: { status: 'partial', note: 'venue', sections: { 9: 'estimated' } },
    layouts: [{ id: 'court', seatPlan: { status: 'verified', note: 'layout' } }],
  };
  const layout = resolveLayout(venue, 'court');

  assert.deepEqual(getSeatPlan(venue, layout), { status: 'verified', note: 'layout' });
  assert.equal(getSeatPlan(venue, { id: 'other' }).status, 'partial');
});

test('picker cards collapse mixed layout statuses to partial', () => {
  const venue = {
    seatPlan: { status: 'partial', note: 'venue note', noteZh: '場館說明' },
    layouts: [
      { id: 'end-stage' },
      { id: 'court', seatPlan: { status: 'verified', note: 'layout only' } },
      { id: 'soon', comingSoon: true, seatPlan: { status: 'estimated' } },
    ],
  };

  assert.deepEqual(getVenueSeatPlan(venue), {
    status: 'partial',
    note: 'venue note',
    noteZh: '場館說明',
  });
  assert.equal(getVenueSeatPlan({
    layouts: [
      { id: 'a', seatPlan: { status: 'estimated' } },
      { id: 'b', seatPlan: { status: 'estimated' } },
    ],
  }).status, 'estimated');
});

test('unlisted sections of a partial plan count as verified', () => {
  const plan = { status: 'partial', sections: { 9: 'estimated', 10: 'estimated' } };

  assert.equal(getSeatStatus(plan, { sec: 9 }), 'estimated');
  assert.equal(getSeatStatus(plan, { sec: '10' }), 'estimated');
  assert.equal(getSeatStatus(plan, { sec: 1 }), 'verified');
  assert.equal(getSeatStatus({ status: 'estimated' }, { sec: 1 }), 'estimated');
  assert.equal(getSeatStatus({ status: 'verified' }, { sec: 1 }), 'verified');
});

test('section keys match seat-search ids case-insensitively', () => {
  const plan = { status: 'partial', sections: { '8a': 'estimated' } };

  assert.equal(getSeatStatus(plan, { sec: '8A' }), 'estimated');
  assert.equal(getSeatStatus(plan, { sec: '8a' }), 'estimated');
  assert.equal(getSeatStatus(plan, { sec: '8B' }), 'verified');
});

test('a placement estimated flag always warns', () => {
  const plan = { status: 'partial' };

  assert.equal(getSeatStatus(plan, { sec: 9, estimated: true }), 'estimated');
  assert.equal(getSeatStatus(plan, { sec: 9 }), 'verified');
});

test('Hong Kong venues publish the audited seatPlan statuses', () => {
  const expected = {
    hkc: 'verified',
    kta: 'verified',
    kts: 'verified',
    awe: 'partial',
    'awe-halls': 'estimated',
    hkcec: 'estimated',
    hks: 'estimated',
    qes: 'partial',
  };

  for (const [id, status] of Object.entries(expected)) {
    const venue = getVenue(id);
    assert.equal(venue.seatPlan.status, status, id);
    assert.equal(getSeatPlan(venue).status, status, id);
  }

  const qes = getVenue('qes');
  assert.equal(qes.seatPlan.sections[9], 'estimated');
  assert.equal(qes.seatPlan.sections[10], 'estimated');
  assert.equal(getSeatPlan(qes, resolveLayout(qes, 'central-court')).status, 'verified');
  assert.equal(getSeatPlan(qes, resolveLayout(qes, 'end-stage')).status, 'partial');
  assert.equal(getVenueSeatPlan(qes).status, 'partial');
});

test('AWE Block 9 rows A-H are estimated while later Block 9 rows are not', () => {
  const plan = getVenue('awe').seatPlan;
  const placements = awePlacements();
  const rowA = placements.find((seat) => seat.sec === 9 && seat.row === 'A');
  const rowJ = placements.find((seat) => seat.sec === 9 && seat.row === 'J');
  const block1 = placements.find((seat) => seat.sec === 1);

  assert.equal(rowA.estimated, true);
  assert.equal(rowJ.estimated, false);
  assert.equal(getSeatStatus(plan, rowA), 'estimated');
  assert.equal(getSeatStatus(plan, rowJ), 'verified');
  assert.equal(getSeatStatus(plan, block1), 'verified');
});

test('Galaxy Arena and Cotai Arena stay estimated after their own seatPlan notes', () => {
  const galaxy = getVenue('galaxy-arena');
  const cotai = getVenue('cotai-arena');
  assert.equal(galaxy.seatPlan.status, 'estimated');
  assert.match(galaxy.seatPlan.note, /fan-built seat model/);
  assert.equal(getSeatPlan(galaxy, resolveLayout(galaxy, 'end-stage')).status, 'estimated');
  assert.equal(cotai.seatPlan.status, 'estimated');
  assert.equal(getVenueSeatPlan(cotai).status, 'estimated');
  assert.equal(getVenueSeatPlan({ id: 'unknown' }).status, 'estimated');
});

test('Studio City Event Center is estimated: seats per row are not published', () => {
  const venue = getVenue('studio-city');
  assert.equal(getVenueSeatPlan(venue).status, 'estimated');
  assert.equal(getSeatPlan(venue, resolveLayout(venue, 'runway')).status, 'estimated');
  assert.match(venue.seatPlan.note, /Seats per row are estimated/);
});

test('Macao Forum is estimated: no public concert map numbers its sections', () => {
  const venue = getVenue('macao-forum');
  assert.equal(getVenueSeatPlan(venue).status, 'estimated');
  assert.equal(getSeatPlan(venue, resolveLayout(venue, 'end-stage')).status, 'estimated');
  assert.match(venue.seatPlan.note, /^Estimated:/);
  assert.match(venue.seatPlan.noteZh, /^估算：/);
});

test('badges and seat warnings use the bilingual copy', () => {
  assert.deepEqual(seatPlanBadgeKeys('verified'), null);
  assert.equal(seatPlanBadgeKeys('estimated').label, 'seatPlanEstimated');
  assert.equal(seatPlanBadgeKeys('partial').label, 'seatPlanPartial');
  assert.equal(seatStatusKey('verified'), null);
  assert.equal(seatStatusKey('estimated'), 'seatEstimated');
  assert.equal(seatStatusKey('partial'), 'seatPartlyEstimated');
  assert.equal(translate(ENGLISH, 'seatPlanEstimated'), 'Estimated seating plan');
  assert.equal(translate(TRADITIONAL_CHINESE, 'seatPlanEstimated'), '座位圖為估算');
  assert.equal(translate(ENGLISH, 'seatPlanPartial'), 'Partly estimated seating plan');
  assert.equal(translate(TRADITIONAL_CHINESE, 'seatPlanPartial'), '部分座位圖為估算');
});
