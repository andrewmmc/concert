import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as sceneHelpers from '../src/scene.js';
import * as i18n from '../src/lib/i18n.js';
import * as seatLink from '../src/lib/seat-link.js';
import * as seatPlanLib from '../src/lib/seat-plan.js';
import * as sightlines from '../src/lib/sightlines.js';

// Evaluate the controller with its imports supplied by the fixture, so these
// event-driven tests exercise the real handlers without a browser or WebGL.
const source = (await readFile(new URL('../src/scripts/viewer.js', import.meta.url), 'utf8'))
  .replace(/^import [\s\S]*? from '[^']+';\n/gm, '')
  .replace(/^export /gm, '');

function element() {
  const events = new Map();
  const classes = new Set();
  return {
    dataset: {},
    style: {
      setProperty(name, value) { this[name] = value; },
      removeProperty(name) { delete this[name]; },
    },
    hidden: true, checked: false, value: '', offsetTop: 72, offsetHeight: 60,
    classList: {
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      contains: (name) => classes.has(name),
      toggle(name, enabled) {
        if (enabled) classes.add(name);
        else classes.delete(name);
      },
    },
    addEventListener(name, callback) {
      const handlers = events.get(name) || [];
      handlers.push(callback);
      events.set(name, handlers);
    },
    emit(name, event = {}) {
      for (const callback of events.get(name) || []) callback({ currentTarget: this, ...event });
    },
    setAttribute() {},
    querySelectorAll: () => [],
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }),
  };
}

// `phone` is false (desktop), true (portrait bottom sheet) or 'landscape'
// (touch landscape drawer, which matches only the compact-layout query).
function viewerFixture({ phone = false, showGroup, setRoofOpen, setTimeOfDay, safeBottom = '', search = '', navigator = {}, localStorage, sightlines: venueSightlines, seatPlan } = {}) {
  const elements = new Map();
  const query = (selector) => {
    if (!elements.has(selector)) elements.set(selector, element());
    return elements.get(selector);
  };
  const root = query('[data-viewer]');
  const tooltip = query('#tooltip');
  root.querySelector = tooltip.querySelector = query;
  const inputs = ['section', 'row', 'seat'].map((name) => query(`[data-search="${name}"]`));
  root.querySelectorAll = () => inputs;
  const radios = sceneHelpers.LIGHTSTICK_THEMES.map(({ id }) => Object.assign(element(), { name: 'lightstick-theme', value: id }));
  query('[data-lightsticks]').querySelectorAll = () => radios;
  query('[data-lightstick-custom]').parentElement = query('.swatch-custom');
  const placements = [
    { x: 10, y: 0, z: 100, yaw: 0, sec: 40, row: 1, seat: 1, color: '#ff0000' },
    { x: 11, y: 0, z: 100, yaw: 0, sec: 40, row: 1, seat: 2, color: '#00ff00' },
  ];
  const model = {
    ...sceneHelpers.createSeatInstances(placements, { boxes: [{ size: [0.5, 0.1, 0.3] }] }),
    placements, wpMeshes: [], roofGroup: new THREE.Group(), labelGroup: new THREE.Group(), showGroup, setRoofOpen, setTimeOfDay,
    stage: new THREE.Mesh(new THREE.BoxGeometry(10, 1.2, 6)),
    describe: (seat) => ({ main: `Seat ${seat.seat}`, sub: 'Floor' }),
  };
  model.stage.position.y = 0.6;
  const venue = { id: 'hkc', build: () => model, sightlines: venueSightlines, seatPlan };
  const camera = new THREE.PerspectiveCamera();
  const controls = new OrbitControls(camera);
  controls.maxPolarAngle = Math.PI * 0.495;
  const engine = {
    THREE: { ...THREE, Raycaster: class {
      setFromCamera() {}
      intersectObjects() { return engine.hits; }
    } },
    hits: [], camera, controls, scene: new THREE.Scene(),
    isFlying: () => false, animate() {}, resize() {}, destroy() {},
    flyTo(target, position) {
      controls.target.copy(target);
      camera.position.copy(position);
      controls.update();
    },
  };
  const frames = new Map();
  let nextFrame = 0;
  const window = element();
  const location = { origin: 'https://example.test', pathname: '/viewer/hkc/center-stage/', search, hash: '' };
  Object.defineProperty(location, 'href', { get: () => `${location.origin}${location.pathname}${location.search}${location.hash}` });
  const history = {
    state: null,
    calls: [],
    replaceState(state, title, url) {
      this.calls.push(url);
      const next = new URL(url, location.href);
      location.search = next.search;
      location.hash = next.hash;
    },
  };
  runInNewContext(source + '\ninitializeViewer();', {
    ...sceneHelpers, ...i18n, ...seatLink, ...seatPlanLib, ...sightlines, performance,
    createScene: () => engine,
    initializeLocale() {}, getActiveLocale: () => i18n.ENGLISH, localStorage,
    getVenue: () => venue, resolveLayout: () => ({ id: 'center-stage' }), venues: [venue],
    document: { querySelector: query, activeElement: { blur() {} }, title: 'Hong Kong Coliseum' },
    location, history, navigator, URL, setTimeout: () => 0, clearTimeout() {},
    matchMedia: (query) => ({
      matches: phone === 'landscape' ? query.includes('pointer: coarse') : phone,
    }),
    getComputedStyle: () => ({ getPropertyValue: (name) => (name === '--safe-bottom' ? safeBottom : '') }),
    innerWidth: 400, innerHeight: 400,
    addEventListener: window.addEventListener.bind(window),
    requestAnimationFrame(callback) { frames.set(++nextFrame, callback); return nextFrame; },
    cancelAnimationFrame: (id) => frames.delete(id),
  });
  return {
    query, model, engine, window, radios, location, history,
    frame() {
      const pending = [...frames.values()];
      frames.clear();
      pending.forEach((callback) => callback());
    },
    hover(index, x = 100) {
      engine.hits = [{ object: model.seats, instanceId: index }];
      query('#scene').emit('pointermove', { pointerType: 'mouse', clientX: x, clientY: 100 });
      this.frame();
    },
    search(index = 0) {
      inputs.forEach((input, axis) => { input.value = [40, 1, index + 1][axis].toString(); });
      query('[data-action="search"]').emit('click');
    },
    color(index) {
      const color = new THREE.Color();
      model.seats.getColorAt(index, color);
      return color;
    },
  };
}

function assertColor(actual, expected) {
  for (const channel of ['r', 'g', 'b']) {
    assert.ok(Math.abs(actual[channel] - expected[channel]) < 1e-6);
  }
}

test('hovering a pinned seat preserves its selection colour after leaving', () => {
  const viewer = viewerFixture();
  viewer.search();
  viewer.hover(0);
  assertColor(viewer.color(0), sceneHelpers.PIN);
  viewer.query('#scene').emit('pointerleave');
  assertColor(viewer.color(0), sceneHelpers.PIN);
  viewer.hover(1);
  assertColor(viewer.color(1), sceneHelpers.HOVER);
  assertColor(viewer.color(0), sceneHelpers.PIN);
});

test('the seat tooltip follows movement within the same seat', () => {
  const viewer = viewerFixture();
  viewer.hover(0, 100);
  viewer.hover(0, 105);
  assert.equal(viewer.query('#tooltip').style.left, '105px');
});

test('leaving the canvas cancels pending hover picking', () => {
  const viewer = viewerFixture();
  viewer.hover(0);
  viewer.query('#scene').emit('pointermove', { clientX: 101, clientY: 100 });
  viewer.query('#scene').emit('pointerleave');
  viewer.frame();
  assert.equal(viewer.query('#tooltip').hidden, true);
  assertColor(viewer.color(0), new THREE.Color().fromArray(viewer.model.baseColors));
});

test('changing locale outside the canvas does not resurrect a stale tooltip', () => {
  const viewer = viewerFixture();
  viewer.hover(0);
  viewer.query('#scene').emit('pointerleave');
  viewer.window.emit('concert:locale');
  viewer.frame();
  assert.equal(viewer.query('#tooltip').hidden, true);
});

test('changing locale on the canvas refreshes hover without losing the pin', () => {
  const viewer = viewerFixture();
  viewer.search();
  viewer.hover(0);
  viewer.window.emit('concert:locale');
  viewer.frame();
  assert.equal(viewer.query('#tooltip').hidden, false);
  assertColor(viewer.color(0), sceneHelpers.PIN);
  viewer.query('[data-action="clear"]').emit('click');
  assertColor(viewer.color(0), new THREE.Color().fromArray(viewer.model.baseColors));
  assert.equal(viewer.query('[data-seat-actions]').hidden, true);
});

for (const phone of [false, true]) {
  test(`stage view preserves seated eye height on ${phone ? 'phone' : 'desktop'}`, () => {
    const viewer = viewerFixture({ phone });
    viewer.search();
    const expected = sceneHelpers.getSeatView(viewer.model.placements[0], viewer.model.stage);
    assert.ok(viewer.engine.camera.position.distanceTo(expected.cameraPosition) < 1e-6);
    viewer.engine.controls.update();
    assert.ok(viewer.engine.camera.position.distanceTo(expected.cameraPosition) < 1e-6);
    if (phone) {
      const panel = viewer.query('#viewer-controls');
      const card = viewer.query('[data-seat-card]');
      assert.equal(panel.classList.contains('is-open'), false);
      assert.ok(parseFloat(viewer.query('[data-viewer]').style['--sheet-peek']) >= card.offsetTop + card.offsetHeight);
    }
    viewer.query('[data-action="surroundings-view"]').emit('click');
    assert.equal(viewer.engine.controls.maxPolarAngle, Math.PI * 0.495);
    viewer.query('[data-action="stage-view"]').emit('click');
    viewer.query('[data-action="reset"]').emit('click');
    assert.equal(viewer.engine.controls.maxPolarAngle, Math.PI * 0.495);
  });
}

test('the portrait sheet peek clears the home-indicator inset', () => {
  const viewer = viewerFixture({ phone: true, safeBottom: '34px' });
  viewer.search();
  const card = viewer.query('[data-seat-card]');
  assert.equal(viewer.query('[data-viewer]').style['--sheet-peek'], `${card.offsetTop + card.offsetHeight + 12 + 34}px`);
});

test('the landscape drawer closes on seat selection without bottom-sheet peeking or dragging', () => {
  const viewer = viewerFixture({ phone: 'landscape' });
  const panel = viewer.query('#viewer-controls');
  const toggle = viewer.query('[data-action="panel"]');
  toggle.setPointerCapture = () => assert.fail('the landscape drawer is not draggable');
  toggle.emit('pointerdown', { button: 0, pointerId: 1, clientY: 20 });
  toggle.emit('pointermove', { pointerId: 1, clientY: 200 });
  toggle.emit('click');
  assert.equal(panel.classList.contains('is-open'), true);
  assert.equal(panel.style.transform, '');
  viewer.search();
  assert.equal(panel.classList.contains('is-open'), false);
  assert.equal(viewer.query('[data-viewer]').style['--sheet-peek'], undefined);
});

test('the touch hint is dismissed after the first touch on the canvas', () => {
  const viewer = viewerFixture({ phone: true });
  const root = viewer.query('[data-viewer]');
  assert.equal(root.classList.contains('hint-dismissed'), false);
  viewer.query('#scene').emit('pointerdown', { pointerType: 'touch', clientX: 10, clientY: 10 });
  assert.equal(root.classList.contains('hint-dismissed'), true);
});

test('the show effects switch shows and hides the venue show group', () => {
  const showGroup = new THREE.Group();
  const viewer = viewerFixture({ showGroup });
  const input = viewer.query('[data-setting="show-effects"]');
  assert.equal(showGroup.visible, false);
  input.checked = true;
  input.emit('change');
  assert.equal(showGroup.visible, true);
  input.checked = false;
  input.emit('change');
  assert.equal(showGroup.visible, false);
});

test('the retractable roof switch opens and closes the venue roof', () => {
  const calls = [];
  const viewer = viewerFixture({ setRoofOpen: (open, options) => calls.push([open, options?.instant ?? false]) });
  const input = viewer.query('[data-setting="roof-open"]');
  assert.deepEqual(calls, [[false, true]], 'the built model starts in the switch state without animating');
  input.checked = true;
  input.emit('change');
  input.checked = false;
  input.emit('change');
  assert.deepEqual(calls.slice(1), [[true, false], [false, false]]);
});

test('venues without a retractable roof ignore the roof switch', () => {
  const viewer = viewerFixture();
  const input = viewer.query('[data-setting="roof-open"]');
  input.checked = true;
  assert.doesNotThrow(() => input.emit('change'));
});

test('the crowd switch is off by default and builds the crowd on first use', () => {
  const showGroup = new THREE.Group();
  const viewer = viewerFixture({ showGroup });
  const crowd = () => viewer.engine.scene.getObjectByName('concert-crowd');
  const input = viewer.query('[data-setting="crowd"]');
  assert.equal(input.checked, false);
  assert.equal(crowd(), undefined);
  input.checked = true;
  input.emit('change');
  assert.equal(crowd().visible, true);
  assert.ok(crowd().getObjectByName('performer'), 'singer on the stage');
  const seated = crowd().getObjectByName('crowd-seated');
  const matrix = new THREE.Matrix4();
  viewer.search(1);
  seated.getMatrixAt(1, matrix);
  assert.equal(matrix.determinant(), 0, 'the chosen seat is cleared of its figure');
  viewer.query('[data-action="clear"]').emit('click');
  seated.getMatrixAt(1, matrix);
  assert.notEqual(matrix.determinant(), 0);
  input.checked = false;
  input.emit('change');
  assert.equal(crowd().visible, false);
});

test('venues without show effects ignore the switch', () => {
  const viewer = viewerFixture();
  const input = viewer.query('[data-setting="show-effects"]');
  input.checked = true;
  assert.doesNotThrow(() => input.emit('change'));
});

const settle = () => new Promise((resolve) => setImmediate(resolve));

test('a seat link opens straight to that seat with it selected', () => {
  const viewer = viewerFixture({ search: '?section=40&row=1&seat=2' });
  assertColor(viewer.color(1), sceneHelpers.PIN);
  assert.equal(viewer.query('[data-seat-actions]').hidden, false);
  assert.equal(viewer.query('[data-search="seat"]').value, '2');
  const expected = sceneHelpers.getSeatView(viewer.model.placements[1], viewer.model.stage);
  assert.ok(viewer.engine.camera.position.distanceTo(expected.cameraPosition) < 1e-6);
  assert.deepEqual(viewer.history.calls, [], 'an already-canonical link is left alone');
});

test('selecting and clearing a seat keeps the URL in sync with replaceState', () => {
  const viewer = viewerFixture({ search: '?ref=chat' });
  viewer.search(0);
  assert.equal(viewer.location.search, '?ref=chat&section=40&row=1&seat=1');
  viewer.hover(1);
  viewer.query('#scene').emit('click', { clientX: 100, clientY: 100 });
  assert.equal(viewer.location.search, '?ref=chat&section=40&row=1&seat=2');
  viewer.query('[data-action="clear"]').emit('click');
  assert.equal(viewer.location.search, '?ref=chat');
  assert.equal(viewer.history.calls.length, 3);
});

for (const search of ['?section=40&row=9&seat=99', '?section=40&row=1', '?section=%3Cscript%3E&row=1&seat=1']) {
  test(`an invalid seat link (${search}) falls back to the overview`, () => {
    const viewer = viewerFixture({ search });
    assert.equal(viewer.query('[data-seat-actions]').hidden, true);
    assert.equal(viewer.query('[data-search-message]').textContent, i18n.translate(i18n.ENGLISH, 'linkedSeatNotFound'));
    assert.equal(viewer.query('[data-toast]').hidden, false, 'the notice is visible even with the phone sheet collapsed');
    assert.equal(viewer.location.search, '');
  });
}

test('sharing uses the Web Share API with the canonical seat link', async () => {
  const shared = [];
  const viewer = viewerFixture({
    search: '?section=40&row=1&seat=1&ref=x',
    navigator: { share: async (data) => { shared.push(data); } },
  });
  const button = viewer.query('[data-action="share"]');
  assert.notEqual(button.dataset.i18n, 'copySeatLink');
  button.emit('click');
  await settle();
  assert.equal(shared[0].url, 'https://example.test/viewer/hkc/center-stage/?section=40&row=1&seat=1');
  assert.equal(viewer.query('[data-toast]').textContent, i18n.translate(i18n.ENGLISH, 'seatLinkShared'));
  assert.equal(viewer.query('[data-toast]').hidden, false);
});

test('cancelling the share sheet shows no toast', async () => {
  const viewer = viewerFixture({
    search: '?section=40&row=1&seat=1',
    navigator: { share: async () => { throw Object.assign(new Error('cancelled'), { name: 'AbortError' }); } },
  });
  viewer.query('[data-action="share"]').emit('click');
  await settle();
  assert.equal(viewer.query('[data-toast]').hidden, true);
});

test('without Web Share the button copies the link to the clipboard', async () => {
  const copied = [];
  const viewer = viewerFixture({
    search: '?section=40&row=1&seat=2',
    navigator: { clipboard: { writeText: async (text) => { copied.push(text); } } },
  });
  const button = viewer.query('[data-action="share"]');
  assert.equal(button.dataset.i18n, 'copySeatLink');
  assert.equal(button.textContent, 'Copy link');
  button.emit('click');
  await settle();
  assert.deepEqual(copied, ['https://example.test/viewer/hkc/center-stage/?section=40&row=1&seat=2']);
  assert.equal(viewer.query('[data-toast]').textContent, 'Seat link copied');
});

test('a blocked clipboard points people to the address bar', async () => {
  const viewer = viewerFixture({ search: '?section=40&row=1&seat=2' });
  viewer.query('[data-action="share"]').emit('click');
  await settle();
  assert.equal(viewer.query('[data-toast]').textContent, i18n.translate(i18n.ENGLISH, 'seatLinkCopyFailed'));
  assert.equal(viewer.location.search, '?section=40&row=1&seat=2');
});

// A speaker box right in front of seat 0 hides the stage from it but not
// from seat 1 beside it.
const blockedSeatSightlines = () => ({
  stage: { x: 0, z: 0, w: 10, d: 6, top: 1.2 },
  screens: [],
  obstructions: [{ kind: 'speaker', x: 10, y: 2, z: 99, w: 0.8, h: 10, d: 0.4 }],
});

test('selecting a seat shows its obstructed-view badge', () => {
  const viewer = viewerFixture({ sightlines: blockedSeatSightlines });
  const badge = viewer.query('[data-view-badge]');
  viewer.search(0);
  assert.equal(badge.hidden, false);
  assert.equal(badge.dataset.level, 'restricted');
  assert.equal(viewer.query('[data-view-label]').textContent, 'Restricted view: speaker stack');
  assert.equal(viewer.query('[data-view-detail]').textContent, 'stage 100% hidden · Show set-up, effects on');
  viewer.search(1);
  assert.equal(badge.dataset.level, 'clear');
  viewer.query('[data-action="clear"]').emit('click');
  assert.equal(badge.hidden, true);
});

test('venues without a sight-line model show no badge', () => {
  const viewer = viewerFixture();
  viewer.search(0);
  assert.equal(viewer.query('[data-view-badge]').hidden, true);
});

test('selecting a seat warns when its section is estimated or partial', () => {
  const estimated = viewerFixture({ seatPlan: { status: 'estimated' } });
  estimated.search(0);
  assert.equal(estimated.query('[data-seat-plan-note]').hidden, false);
  assert.equal(estimated.query('[data-seat-plan-note]').dataset.status, 'estimated');
  assert.equal(estimated.query('[data-seat-plan-note]').textContent, i18n.translate(i18n.ENGLISH, 'seatEstimated'));
  estimated.query('[data-action="clear"]').emit('click');
  assert.equal(estimated.query('[data-seat-plan-note]').hidden, true);

  const partial = viewerFixture({
    seatPlan: { status: 'partial', sections: { 40: 'estimated' } },
  });
  partial.search(0);
  assert.equal(partial.query('[data-seat-plan-note]').dataset.status, 'estimated');

  const verified = viewerFixture({ seatPlan: { status: 'verified' } });
  verified.search(0);
  assert.equal(verified.query('[data-seat-plan-note]').hidden, true);
});

test('the obstructed-view switch tints affected seats and greys out clear ones', () => {
  const viewer = viewerFixture({ sightlines: blockedSeatSightlines });
  const input = viewer.query('[data-setting="obstructed"]');
  const base = (index) => new THREE.Color().fromArray(viewer.model.baseColors, index * 3);
  input.checked = true;
  input.emit('change');
  assertColor(viewer.color(0), new THREE.Color('#e0262f'));
  assertColor(viewer.color(1), base(1).lerp(new THREE.Color('#3b3f47'), 0.85));
  input.checked = false;
  input.emit('change');
  assertColor(viewer.color(0), base(0));
  assertColor(viewer.color(1), base(1));
});

function memoryStorage(entries = {}) {
  const data = new Map(Object.entries(entries));
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)) };
}

test('the light-stick colours appear only while show effects are on', () => {
  const viewer = viewerFixture({ showGroup: new THREE.Group() });
  const input = viewer.query('[data-setting="show-effects"]');
  const row = viewer.query('[data-lightsticks]');
  assert.equal(row.hidden, true);
  input.checked = true;
  input.emit('change');
  assert.equal(row.hidden, false);
  input.checked = false;
  input.emit('change');
  assert.equal(row.hidden, true);
});

test('picking a light-stick colour sets the shared theme and remembers it', (t) => {
  t.after(() => sceneHelpers.setLightstickTheme(sceneHelpers.DEFAULT_LIGHTSTICK_THEME));
  const localStorage = memoryStorage();
  const viewer = viewerFixture({ localStorage });
  const row = viewer.query('[data-lightsticks]');
  const pink = viewer.radios.find((radio) => radio.value === 'pink');
  row.emit('change', { target: pink });
  assert.equal(sceneHelpers.getLightstickTheme(), 'pink');
  assert.equal(localStorage.getItem('concert-lightsticks'), 'pink');
  assert.deepEqual(viewer.radios.filter((radio) => radio.checked).map((radio) => radio.value), ['pink']);

  const custom = viewer.query('[data-lightstick-custom]');
  custom.value = '#12AB34';
  row.emit('input', { target: custom });
  assert.equal(sceneHelpers.getLightstickTheme(), '#12ab34');
  assert.equal(localStorage.getItem('concert-lightsticks'), '#12ab34');
  assert.equal(viewer.radios.some((radio) => radio.checked), false);
  assert.equal(viewer.query('.swatch-custom').classList.contains('active'), true);
});

test('a remembered light-stick colour is restored on load', (t) => {
  t.after(() => sceneHelpers.setLightstickTheme(sceneHelpers.DEFAULT_LIGHTSTICK_THEME));
  const viewer = viewerFixture({ localStorage: memoryStorage({ 'concert-lightsticks': 'rainbow' }) });
  assert.equal(sceneHelpers.getLightstickTheme(), 'rainbow');
  assert.equal(viewer.radios.find((radio) => radio.checked)?.value, 'rainbow');
});

test('an unreadable or unknown saved light-stick colour falls back to the venue mix', (t) => {
  t.after(() => sceneHelpers.setLightstickTheme(sceneHelpers.DEFAULT_LIGHTSTICK_THEME));
  sceneHelpers.setLightstickTheme('red');
  viewerFixture({ localStorage: memoryStorage({ 'concert-lightsticks': 'chartreuse' }) });
  assert.equal(sceneHelpers.getLightstickTheme(), 'mixed');
  const blocked = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  assert.doesNotThrow(() => viewerFixture({ localStorage: blocked }));
});

test('the night switch sets the venue time of day', () => {
  const calls = [];
  const viewer = viewerFixture({ setTimeOfDay: (time) => calls.push(time) });
  const input = viewer.query('[data-setting="night"]');
  assert.deepEqual(calls, ['day'], 'the built model starts in the switch state');
  input.checked = true;
  input.emit('change');
  input.checked = false;
  input.emit('change');
  assert.deepEqual(calls.slice(1), ['night', 'day']);
});

test('venues without day and night views ignore the switch', () => {
  const viewer = viewerFixture();
  const input = viewer.query('[data-setting="night"]');
  input.checked = true;
  assert.doesNotThrow(() => input.emit('change'));
});
