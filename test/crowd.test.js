import assert from 'node:assert/strict';
import test from 'node:test';

import * as THREE from 'three';

import {
  CROWD_LIGHTSTICK_COLORS,
  CROWD_POSES,
  createConcertCrowd,
  crowdSeatIndices,
  DEFAULT_LIGHTSTICK_THEME,
  lightstickColor,
  setLightstickTheme,
  getSeatView,
  sightlineBlockers,
  standingSpots,
} from '../src/scene.js';
import { END_STAGE_FLOOR_WZ } from '../src/venues/hkc.js';
import { KTS_SHOW_STAGE, KTS_STANDING_PENS } from '../src/venues/kts.js';
import { venues } from '../src/venues/index.js';

const canvasContext = () => new Proxy({}, {
  get: (target, key) => (key in target ? target[key]
    : String(key).startsWith('create') ? () => ({ addColorStop() {} }) : () => {}),
});

// Seated and standing figures per venue layout (about 94% of the seats that
// are not wheelchair / companion positions or under a wheelchair platform).
const EXPECTED = {
  'hkc/center-stage': [10777, 0],
  'hkc/end-stage': [10890, 0],
  'qes/end-stage': [3193, 0],
  'qes/3-side-end-stage': [2503, 0],
  'qes/central-stage': [3215, 0],
  'qes/boxing-ring': [3054, 0],
  'qes/central-court': [2618, 0],
  'kta/end-stage': [7574, 0],
  'kts/stadium': [44616, 5894],
  'hks/end-stage': [40810, 0],
  'hks/stadium': [37263, 0],
  'awe/end-stage': [9306, 0],
  'awe-halls/th8400': [7847, 0],
  'awe-halls/th5600': [5256, 0],
  'hkcec/end-stage': [7196, 0],
  'galaxy-arena/end-stage': [11364, 0],
  'galaxy-arena/center-stage': [12492, 0],
  'cotai-arena/end-stage': [10998, 0],
  'cotai-arena/centre-stage': [11321, 0],
  'studio-city/end-stage': [4065, 0],
  'studio-city/runway': [3596, 0],
  'macao-forum/end-stage': [3740, 0],
};

let built;
function builtModels() {
  if (built) return built;
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true, value: { createElement: () => ({ getContext: () => canvasContext() }) },
  });
  try {
    built = venues.flatMap((venue) => venue.layouts.map((layout) => {
      const model = venue.build({ scene: new THREE.Group() }, { layout: layout.id });
      return { key: `${venue.id}/${layout.id}`, model, crowd: createConcertCrowd(model) };
    }));
  } finally {
    if (original) Object.defineProperty(globalThis, 'document', original);
    else delete globalThis.document;
  }
  return built;
}

test('seats a deterministic share of the audience, never on wheelchair or blocked seats', () => {
  const placements = Array.from({ length: 2000 }, (_, i) => ({
    sec: 1 + (i % 4), row: Math.floor(i / 40), seat: i % 40,
    accessible: i % 50 === 0, blocked: i % 70 === 1,
  }));
  const picked = crowdSeatIndices(placements, { occupancy: 0.9, seed: 7 });
  assert.deepEqual(picked, crowdSeatIndices(placements, { occupancy: 0.9, seed: 7 }));
  assert.ok(picked.every((i) => !placements[i].accessible && !placements[i].blocked));
  const eligible = placements.filter((p) => !p.accessible && !p.blocked).length;
  assert.ok(Math.abs(picked.length / eligible - 0.9) < 0.03, `${picked.length} of ${eligible}`);
  assert.equal(crowdSeatIndices(placements, { occupancy: 1 }).length, eligible);
});

test('standing spots fill their zones and face the stage', () => {
  const zones = [{ x0: 0, x1: 10, z0: -5, z1: 5, y: 0.1 }, { x0: 12, x1: 14, z0: -1, z1: 1 }];
  const focus = { x: -20, z: 0 };
  const spots = standingSpots(zones, { spacing: 0.5, focus });
  assert.deepEqual(spots, standingSpots(zones, { spacing: 0.5, focus }));
  assert.ok(spots.length > 0.85 * 20 * 20 && spots.length < 0.95 * 20 * 20 + 16);
  for (const s of spots) {
    const zone = zones.find((z) => s.x >= z.x0 && s.x <= z.x1 && s.z >= z.z0 && s.z <= z.z1);
    assert.ok(zone, `spot ${s.x},${s.z} inside a zone`);
    assert.equal(s.y, zone.y ?? 0);
    const facing = Math.sin(s.yaw) * (focus.x - s.x) + Math.cos(s.yaw) * (focus.z - s.z);
    assert.ok(facing > 0, 'faces the stage');
  }
});

test('sight-line blockers are the heads between the eye and the stage', () => {
  const eye = { x: 0, y: 2, z: 10 }, target = { x: 0, y: 1, z: 0 };
  const figures = [
    { x: 0, z: 8, top: 2.1 }, // in front, above the line
    { x: 0, z: 8, top: 1.5 }, // in front, below the line
    { x: 1, z: 8, top: 3 }, // off to the side
    { x: 0, z: 11, top: 3 }, // behind the eye
    { x: 0.2, z: 2, top: 1.4 }, // near the stage, above the line
  ];
  assert.deepEqual(sightlineBlockers(figures, eye, target, 0.3), [0, 4]);
});

test('every venue layout gets its crowd, with exact figure counts', () => {
  const models = builtModels();
  assert.deepEqual(models.map((m) => m.key).sort(), Object.keys(EXPECTED).sort());
  for (const { key, model, crowd } of models) {
    const [seated, standing] = EXPECTED[key];
    assert.equal(crowd.seatedCount, seated, key);
    assert.equal(crowd.standingCount, standing, key);
    assert.equal(crowd.figures.length, seated + standing, key);
    const exclude = model.crowd.exclude ?? (() => false);
    const eligible = model.placements.filter((p) => !p.accessible && !p.blocked && !exclude(p)).length;
    assert.ok(seated / eligible > 0.92 && seated / eligible < 0.96, `${key} occupancy`);
    const instances = crowd.meshes.filter((m) => !m.name.endsWith('-arms')).reduce((n, m) => n + m.count, 0);
    assert.equal(instances, seated + standing, `${key} one instanced figure each`);
    assert.ok(crowd.meshes.length <= 4, `${key} draws the crowd in at most four instanced meshes`);
  }
});

test('no figure sits on a wheelchair position, platform or floor zone', () => {
  let wheelchairSeats = 0;
  for (const { key, model, crowd } of builtModels()) {
    model.placements.forEach((p, i) => {
      if (!p.accessible) return;
      wheelchairSeats++;
      assert.equal(crowd.seatFigure[i], -1, `${key} ${p.sec}-${p.row}-${p.seat}`);
    });
    const platforms = model.wpMeshes;
    if (key === 'hkc/end-stage') {
      for (const wz of END_STAGE_FLOOR_WZ) {
        const zone = new THREE.Mesh(new THREE.BoxGeometry(wz.w, 0.08, wz.d));
        zone.position.set(wz.x, 0.04, wz.z);
        platforms.push(zone);
      }
    }
    if (!platforms.length) continue;
    for (const mesh of platforms) mesh.updateMatrixWorld(true);
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    for (const f of crowd.figures) {
      ray.set(new THREE.Vector3(f.x, f.top + 2, f.z), down);
      const hit = ray.intersectObjects(platforms, false).find((h) => h.point.y > f.y - 1.2);
      assert.ok(!hit, `${key} figure at ${f.x.toFixed(2)},${f.y.toFixed(2)},${f.z.toFixed(2)} over a wheelchair area at y ${hit?.point.y.toFixed(2)}`);
    }
  }
  assert.ok(wheelchairSeats > 1000, 'KTA and KTS wheelchair positions are covered');
});

test('Kai Tak Stadium standing pens stay on the pitch, clear of the stage and the seats', () => {
  const { model, crowd } = builtModels().find((m) => m.key === 'kts/stadium');
  const pitch = new THREE.Box3().setFromObject(model.stage);
  const standing = crowd.figures.filter((f) => f.pose === 'standing');
  for (const f of standing) {
    assert.ok(f.x > pitch.min.x && f.x < pitch.max.x && f.z > pitch.min.z && f.z < pitch.max.z, 'on the pitch');
    assert.ok(f.x > KTS_SHOW_STAGE.x1 + 1, 'behind a front-of-stage pit');
  }
  for (const p of model.placements) {
    assert.ok(!KTS_STANDING_PENS.some((pen) => p.x > pen.x0 && p.x < pen.x1 && p.z > pen.z0 && p.z < pen.z1));
  }
});

test('the singer stands on each layout\'s stage, facing the audience', () => {
  for (const { key, model, crowd } of builtModels()) {
    const performer = crowd.performer;
    const deck = performer.deck;
    const bounds = deck
      ? new THREE.Box3(new THREE.Vector3(deck.x0, 0, deck.z0), new THREE.Vector3(deck.x1, deck.top, deck.z1))
      : new THREE.Box3().setFromObject(model.stage);
    assert.ok(bounds.containsPoint(new THREE.Vector3(performer.x, bounds.max.y, performer.z)), `${key} singer on the stage`);
    assert.ok(Math.abs(performer.y - bounds.max.y) < 0.15, `${key} singer stands on the deck`);
    const singer = crowd.group.getObjectByName('performer');
    assert.ok(singer, `${key} singer model`);
    singer.updateMatrixWorld(true);
    const height = new THREE.Box3().setFromObject(singer.children.at(-1)).getSize(new THREE.Vector3()).y;
    assert.ok(Math.abs(height / (model.crowd.scale ?? 1) - 1.7) < 0.15, `${key} singer is life-size`);
    if (performer.turn) continue;
    const centre = model.placements.reduce((sum, p) => sum.add(new THREE.Vector3(p.x, 0, p.z)), new THREE.Vector3())
      .divideScalar(model.placements.length);
    const facing = Math.sin(performer.yaw) * (centre.x - performer.x) + Math.cos(performer.yaw) * (centre.z - performer.z);
    assert.ok(facing > 0, `${key} singer faces the seats`);
  }
});

test('the chosen seat and its sight line to the stage stay clear of figures', () => {
  // A flat arena-floor seat, where the rows in front would hide the stage.
  const { model, crowd } = builtModels().find((m) => m.key === 'hkc/end-stage');
  const index = model.seatIndex.get('65-G-93');
  const figure = crowd.seatFigure[index];
  assert.ok(figure >= 0, 'the seat is occupied until chosen');
  const view = getSeatView(model.placements[index], model.stage);
  const seated = crowd.meshes.find((m) => m.name === 'crowd-seated');
  const matrix = new THREE.Matrix4();
  const hidden = crowd.setFocus(index, view);
  assert.ok(hidden.includes(figure));
  assert.ok(hidden.length > 1, 'figures in front of the seat are cleared');
  seated.getMatrixAt(figure, matrix);
  assert.equal(matrix.determinant(), 0);
  const visible = crowd.figures.filter((_, i) => !hidden.includes(i));
  assert.deepEqual(sightlineBlockers(visible, view.cameraPosition, view.target, 0.32 * (model.crowd.scale ?? 1)), []);
  const eye = view.cameraPosition;
  for (const f of visible) {
    assert.ok(Math.hypot(f.x - eye.x, f.z - eye.z) > 0.3 || f.top < eye.y - 0.2, 'no figure at the camera');
  }

  assert.deepEqual(crowd.setFocus(index), [figure], 'seat-area view only clears the seat itself');
  crowd.setFocus(-1);
  seated.getMatrixAt(figure, matrix);
  assert.ok(Math.abs(matrix.determinant() - 1) < 1e-6, 'restored when the seat is cleared');
});

test('crowd light-sticks keep per-instance colours and show-time ticks for themes', () => {
  const { model, crowd } = builtModels().find((m) => m.key === 'kts/stadium');
  assert.equal(crowd.lightsticks.length, 2, 'seated and standing light-stick arms');
  const colour = new THREE.Color();
  for (const attribute of crowd.lightsticks) {
    assert.ok(attribute.count > 0);
    for (const k of [0, 1, 2, 3, 7]) {
      colour.fromBufferAttribute(attribute, k);
      assert.equal(colour.getHex(), lightstickColor(k, CROWD_LIGHTSTICK_COLORS));
    }
  }
  const hook = crowd.group.children.find((child) => child.onBeforeRender && child.frustumCulled === false);
  const calls = [];
  crowd.showTicks.push((t) => calls.push(t));
  model.showGroup.visible = false;
  hook.onBeforeRender(null, null, null);
  assert.equal(calls.length, 0);
  model.showGroup.visible = true;
  hook.onBeforeRender(null, null, null);
  assert.equal(calls.length, 1);
  assert.ok(crowd.meshes.filter((m) => m.name.endsWith('-arms')).every((m) => m.visible), 'arms raised for the show');
  crowd.showTicks.pop();
});

test('crowd light-sticks follow the shared light-stick theme live', (t) => {
  t.after(() => setLightstickTheme(DEFAULT_LIGHTSTICK_THEME));
  const { model, crowd } = builtModels().find((m) => m.key === 'hkc/center-stage');
  const hook = crowd.group.children.find((child) => child.onBeforeRender && child.frustumCulled === false);
  const colour = new THREE.Color();
  const sticks = (attribute) => Array.from({ length: attribute.count }, (_, k) => colour.fromBufferAttribute(attribute, k).getHex());
  model.showGroup.visible = true;

  setLightstickTheme('green');
  hook.onBeforeRender(null, null, null);
  for (const attribute of crowd.lightsticks) {
    assert.ok(sticks(attribute).every((hex) => hex === 0x22e06b));
  }

  setLightstickTheme('#12ab34');
  model.showGroup.visible = false;
  hook.onBeforeRender(null, null, null);
  assert.ok(sticks(crowd.lightsticks[0]).every((hex) => hex === 0x22e06b), 'no repaint while the show is off');
  model.showGroup.visible = true;
  hook.onBeforeRender(null, null, null);
  assert.ok(sticks(crowd.lightsticks[0]).every((hex) => hex === 0x12ab34));

  setLightstickTheme(DEFAULT_LIGHTSTICK_THEME);
  hook.onBeforeRender(null, null, null);
  assert.deepEqual(sticks(crowd.lightsticks[0]).slice(0, 6), [0, 1, 2, 3, 4, 5].map((k) => lightstickColor(k, CROWD_LIGHTSTICK_COLORS)));
});

test('figures are scaled to a seated or standing human height', () => {
  assert.ok(CROWD_POSES.seated.top > 0.9 && CROWD_POSES.seated.top < 1.05);
  assert.ok(CROWD_POSES.standing.top > 1.6 && CROWD_POSES.standing.top < 1.85);
  for (const { key, crowd } of builtModels()) {
    for (const mesh of crowd.meshes.filter((m) => !m.name.endsWith('-arms'))) {
      mesh.geometry.computeBoundingBox();
      const pose = CROWD_POSES[mesh.name.replace('crowd-', '')];
      assert.ok(Math.abs(mesh.geometry.boundingBox.max.y - pose.top) < 0.01, `${key} ${mesh.name}`);
    }
  }
});
