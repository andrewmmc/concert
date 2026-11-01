import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as sceneHelpers from '../src/scene.js';
import * as i18n from '../src/lib/i18n.js';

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
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }),
  };
}

// `phone` is false (desktop), true (portrait bottom sheet) or 'landscape'
// (touch landscape drawer, which matches only the compact-layout query).
function viewerFixture({ phone = false, showGroup, setRoofOpen, safeBottom = '' } = {}) {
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
  const placements = [
    { x: 10, y: 0, z: 100, yaw: 0, sec: 40, row: 1, seat: 1, color: '#ff0000' },
    { x: 11, y: 0, z: 100, yaw: 0, sec: 40, row: 1, seat: 2, color: '#00ff00' },
  ];
  const model = {
    ...sceneHelpers.createSeatInstances(placements, { boxes: [{ size: [0.5, 0.1, 0.3] }] }),
    placements, wpMeshes: [], roofGroup: new THREE.Group(), labelGroup: new THREE.Group(), showGroup, setRoofOpen,
    stage: new THREE.Mesh(new THREE.BoxGeometry(10, 1.2, 6)),
    describe: (seat) => ({ main: `Seat ${seat.seat}`, sub: 'Floor' }),
  };
  model.stage.position.y = 0.6;
  const venue = { id: 'hkc', build: () => model };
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
  runInNewContext(source + '\ninitializeViewer();', {
    ...sceneHelpers, ...i18n,
    createScene: () => engine,
    initializeLocale() {}, getActiveLocale: () => i18n.ENGLISH,
    getVenue: () => venue, resolveLayout: () => ({ id: 'center-stage' }), venues: [venue],
    document: { querySelector: query, activeElement: { blur() {} } },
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
    query, model, engine, window,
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
