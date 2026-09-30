import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { legacyRedirects } from '../src/lib/redirects.js';
import { isTap, sheetPeekHeight } from '../src/scripts/viewer.js';
import { defaultVenue, resolveLayout, venues } from '../src/venues/index.js';

test('the home page lands on the Hong Kong Coliseum viewer', async () => {
  const source = await readFile(new URL('../src/pages/index.astro', import.meta.url), 'utf8');

  assert.equal(defaultVenue.id, 'hkc');
  assert.equal(resolveLayout(defaultVenue).id, 'center-stage');
  assert.match(source, /const venue = defaultVenue;/);
  assert.match(source, /<Viewer venue=\{venue\} layout=\{layout\} \/>/);
});

test('retired portal pages redirect into the viewer', () => {
  const redirects = legacyRedirects(venues);

  for (const page of ['/guide', '/concerts', '/venues', '/terms', '/privacy']) {
    assert.equal(redirects[page], '/');
  }
  assert.equal(redirects['/venues/hkc'], '/viewer/hkc/center-stage/');
  assert.equal(redirects['/venues/kts'], '/viewer/kts/stadium/');
  assert.equal(Object.keys(redirects).length, 5 + venues.length);
});

test('treats small pointer movement as a tap and larger movement as a drag', () => {
  const start = { clientX: 100, clientY: 100 };

  assert.equal(isTap(start, { clientX: 104, clientY: 104 }), true);
  assert.equal(isTap(start, { clientX: 105, clientY: 105 }), false);
  assert.equal(isTap(null, { clientX: 400, clientY: 400 }), true);
});

test('the collapsed mobile sheet reveals the selected seat card', () => {
  assert.equal(sheetPeekHeight({ toggleHeight: 60, seatCardBottom: 190, hasSeat: false }), 60);
  assert.equal(sheetPeekHeight({ toggleHeight: 60, seatCardBottom: 190, hasSeat: true }), 202);
  assert.equal(sheetPeekHeight({ toggleHeight: 60, seatCardBottom: 20, hasSeat: true }), 60);
});

test('phone layouts keep form controls at 16px to avoid iOS focus zoom', async () => {
  const css = await readFile(new URL('../src/app.css', import.meta.url), 'utf8');
  const phone = css.slice(css.indexOf('@media (max-width: 560px)'));

  assert.match(phone, /\.picker, \.fields input \{ font-size: 16px; \}/);
  assert.match(phone, /transform: translateY\(calc\(100% - var\(--sheet-peek\)\)\);/);
  assert.match(css, /height: 100dvh;/);
});
