import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

import * as THREE from 'three';
import {
  findLinkedSeat,
  parseSeatParams,
  seatFromPlacement,
  seatLinkPath,
  serializeSeatParams,
} from '../src/lib/seat-link.js';
import { getVenue, venues } from '../src/venues/index.js';

const liveLayouts = (venue) => venue.layouts.filter((layout) => !layout.comingSoon);

// 2D canvas stand-in so venue textures build without a browser.
const canvasContext = () => new Proxy({}, {
  get: (target, key) => (key in target ? target[key]
    : String(key).startsWith('create') ? () => ({ addColorStop() {} }) : () => {}),
});

const models = new Map();
function buildModel(venue, layout) {
  const key = `${venue.id}/${layout.id}`;
  if (models.has(key)) return models.get(key);
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true, value: { createElement: () => ({ getContext: () => canvasContext() }) },
  });
  try {
    models.set(key, venue.build({ scene: new THREE.Group() }, { layout: layout.id }));
  } finally {
    if (original) Object.defineProperty(globalThis, 'document', original);
    else delete globalThis.document;
  }
  return models.get(key);
}

test('parses a seat link and normalises values like the seat search', () => {
  assert.deepEqual(parseSeatParams('?section=40&row=21&seat=87'), {
    section: '40', row: '21', seat: '87', complete: true,
  });
  assert.deepEqual(parseSeatParams('section=%20e%20&row=a&seat=1'), {
    section: 'E', row: 'A', seat: '1', complete: true,
  });
});

test('ignores query strings without seat parameters', () => {
  assert.equal(parseSeatParams(''), null);
  assert.equal(parseSeatParams('?utm_source=chat'), null);
});

test('flags partial, empty and oversized seat links as incomplete', () => {
  assert.equal(parseSeatParams('?section=40&row=21').complete, false);
  assert.equal(parseSeatParams('?section=40&row=&seat=87').complete, false);
  assert.equal(parseSeatParams(`?section=40&row=21&seat=${'9'.repeat(9)}`).complete, false);
  assert.equal(findLinkedSeat(new Map([['40-21-', 0]]), parseSeatParams('?section=40&row=21')), -1);
  assert.equal(findLinkedSeat(new Map(), null), -1);
});

test('serialises seats in section, row, seat order and keeps unrelated parameters', () => {
  const seat = { section: 'e', row: 'a', seat: 1 };
  assert.equal(serializeSeatParams('', seat), '?section=E&row=A&seat=1');
  assert.equal(serializeSeatParams('?lang=x&seat=9', seat), '?lang=x&section=E&row=A&seat=1');
  assert.equal(serializeSeatParams('?section=40&row=21&seat=87', null), '');
  assert.equal(serializeSeatParams('?section=40&row=21&seat=87&ref=a', null), '?ref=a');
  assert.equal(serializeSeatParams('?section=A%20B&row=1&seat=2', null), '');
  assert.equal(seatLinkPath('hkc', 'center-stage', { section: 40, row: 21, seat: 87 }),
    '/viewer/hkc/center-stage/?section=40&row=21&seat=87');
  assert.equal(seatLinkPath('hkc', 'center-stage', null), '/viewer/hkc/center-stage/');
});

test('the documented example opens section 40, row 21, seat 87 at the Coliseum', () => {
  const venue = getVenue('hkc');
  const model = buildModel(venue, venue.layouts.find((layout) => layout.id === 'center-stage'));
  const index = findLinkedSeat(model.seatIndex, parseSeatParams('?section=40&row=21&seat=87'));
  assert.ok(index >= 0);
  assert.deepEqual(seatFromPlacement(model.placements[index]), { section: 40, row: 21, seat: 87 });
});

for (const venue of venues) {
  for (const layout of liveLayouts(venue)) {
    test(`every ${venue.id}/${layout.id} seat round-trips through a seat link`, () => {
      const { placements, seatIndex } = buildModel(venue, layout);
      assert.ok(placements.length > 0);
      placements.forEach((placement, index) => {
        const path = seatLinkPath(venue.id, layout.id, seatFromPlacement(placement));
        const search = path.slice(path.indexOf('?'));
        const found = findLinkedSeat(seatIndex, parseSeatParams(search));
        assert.equal(found, index, `${path} should select seat ${index}`);
        assert.equal(findLinkedSeat(seatIndex, parseSeatParams(search.toLowerCase())), index);
      });
      assert.equal(findLinkedSeat(seatIndex, parseSeatParams('?section=ZZ&row=999&seat=9999')), -1);
    });
  }

  const layouts = liveLayouts(venue);
  if (layouts.length > 1) {
    test(`${venue.id} seats that exist only in one layout fall back in the others`, () => {
      let checked = 0;
      for (const from of layouts) {
        const source = buildModel(venue, from);
        for (const to of layouts) {
          if (to === from) continue;
          const target = buildModel(venue, to);
          const missing = source.placements.find((p) => !target.seatIndex.has(`${p.sec}-${p.row}-${p.seat}`));
          if (!missing) continue;
          const search = serializeSeatParams('', seatFromPlacement(missing));
          assert.equal(findLinkedSeat(target.seatIndex, parseSeatParams(search)), -1);
          checked += 1;
        }
      }
      if (venue.id === 'hkc') assert.ok(checked > 0, 'the Coliseum layouts differ on the floor');
    });
  }
}

test('legacy #/ redirects keep working and carry seat parameters through', async () => {
  const layoutSource = await readFile(new URL('../src/layouts/BaseLayout.astro', import.meta.url), 'utf8');
  const script = layoutSource.match(/<script is:inline define:vars=\{\{ viewerLayouts \}\}>([\s\S]*?)<\/script>/)[1];
  const viewerLayouts = Object.fromEntries(venues.map((venue) => [venue.id, {
    defaultLayout: venue.defaultLayout,
    layouts: liveLayouts(venue).map((layout) => layout.id),
  }]));
  const redirect = (hash, search = '') => {
    let target = null;
    runInNewContext(script, { viewerLayouts, location: { hash, search, replace: (url) => { target = url; } } });
    return target;
  };

  assert.equal(redirect('#/hkc/end-stage'), '/viewer/hkc/end-stage/');
  assert.equal(redirect('#hkc/unknown'), '/viewer/hkc/center-stage/');
  assert.equal(redirect('#/venue/kts'), '/viewer/kts/stadium/');
  assert.equal(redirect('#/hkc/center-stage', '?section=40&row=21&seat=87'),
    '/viewer/hkc/center-stage/?section=40&row=21&seat=87');
  assert.equal(redirect('#viewer-controls'), null);
  assert.equal(redirect(''), null);
});
