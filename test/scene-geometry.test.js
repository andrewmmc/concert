import assert from 'node:assert/strict';
import test from 'node:test';

import * as THREE from 'three';

import {
  addFrameHook,
  applyAtmosphere,
  balustradeBoxes,
  ceilingFade,
  createBoxInstances,
  createLightBeam,
  createMovingHeads,
  createScreen,
  createScreenCube,
  createTrusses,
  createTubeInstances,
  driveShow,
  fillProfileGaps,
  hangTruss,
  hashUnit,
  mosaicColor,
  pickLightsticks,
  DEFAULT_LIGHTSTICK_THEME,
  getLightstickTheme,
  LIGHTSTICK_THEMES,
  lightstickColor,
  lightstickPainter,
  normalizeLightstickTheme,
  setLightstickTheme,
  stageWashColors,
  profileStripGeo,
  radialBins,
  terraceRings,
  createSeatInstances,
  fitCameraPosition,
  getSeatSurroundingsView,
  getSeatView,
  makeRingR,
  ringStripGeo,
} from '../src/scene.js';

const closeTo = (actual, expected, tolerance = 1e-6) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≉ ${expected}`);
};

test('makeRingR produces a circle when the exponent is two', () => {
  const radius = makeRingR(2);

  for (const theta of [0, Math.PI / 6, Math.PI / 4, Math.PI / 2, Math.PI]) {
    closeTo(radius(theta, 12), 12);
  }
});

test('makeRingR preserves axes and superellipse symmetry', () => {
  const radius = makeRingR(3.2);

  closeTo(radius(0, 20), 20);
  closeTo(radius(Math.PI / 2, 20), 20);
  closeTo(radius(Math.PI / 4, 20), radius(-Math.PI / 4, 20));
  closeTo(radius(Math.PI / 4, 20), radius(3 * Math.PI / 4, 20));
  assert.ok(radius(Math.PI / 4, 20) > 20);
});

test('ringStripGeo creates the expected vertices and triangles', () => {
  const geometry = ringStripGeo(makeRingR(2), [
    { S: 10, y: 1 },
    { S: 12, y: 3 },
  ], 4);

  assert.equal(geometry.getAttribute('position').count, 10);
  assert.equal(geometry.getAttribute('normal').count, 10);
  assert.equal(geometry.index.count, 24);
  assert.deepEqual(Array.from(geometry.index.array.slice(0, 6)), [0, 5, 1, 5, 6, 1]);

  const positions = geometry.getAttribute('position');
  closeTo(positions.getX(0), 10);
  closeTo(positions.getY(0), 1);
  closeTo(positions.getZ(0), 0);
  closeTo(positions.getX(5), 12);
  closeTo(positions.getY(5), 3);

  geometry.dispose();
});

test('ringStripGeo respects a partial angular span', () => {
  const geometry = ringStripGeo(
    makeRingR(2),
    [{ S: 5, y: 0 }, { S: 6, y: 1 }],
    2,
    0,
    Math.PI / 2,
  );
  const positions = geometry.getAttribute('position');

  closeTo(positions.getX(0), 5);
  closeTo(positions.getZ(0), 0);
  closeTo(positions.getX(2), 0);
  closeTo(positions.getZ(2), 5);
  assert.equal(geometry.index.count, 12);

  geometry.dispose();
});

test('createSeatInstances builds the seat index and shaded base colours', () => {
  const placements = [
    { x: 0, y: 1, z: 0, yaw: 0, sec: 1, row: 'A', seat: 1, color: '#ff0000', widthScale: 1, alt: 0 },
    { x: 1, y: 1, z: 0, yaw: 0, sec: 1, row: 'A', seat: 2, color: '#00ff00', widthScale: 1, alt: 1 },
  ];
  const { seats, baseColors, seatIndex } = createSeatInstances(placements, {
    boxes: [{ size: [0.5, 0.1, 0.3], pos: [0, 0.2, 0.03] }],
    shade: (p) => (p.seat === 1 ? 0.8 : 0.5),
    altShade: 0.05,
  });

  assert.equal(seats.count, 2);
  assert.equal(seatIndex.get('1-A-1'), 0);
  assert.equal(seatIndex.get('1-A-2'), 1);
  assert.equal(seatIndex.get('1-A-3'), undefined);
  // base color = placement color × (shade + alt × altShade)
  const [r1, g1, b1] = baseColors.slice(0, 3);
  closeTo(r1, 0.8); closeTo(g1, 0); closeTo(b1, 0);
  const [, g2] = baseColors.slice(3, 6);
  closeTo(g2, 0.55);

  seats.geometry.dispose();
});

test('createSeatInstances falls back to numeric-row alternation', () => {
  const { baseColors } = createSeatInstances(
    [{ x: 0, y: 0, z: 0, yaw: 0, sec: 2, row: 5, seat: 3, color: '#ffffff' }],
    { boxes: [{ size: [0.5, 0.1, 0.3] }], shade: () => 1, altShade: 0.1 },
  );
  // row 5 is odd → alt 1 → white × (1 + 0.1)
  const [r, g, b] = baseColors.slice(0, 3);
  closeTo(r, 1.1); closeTo(g, 1.1); closeTo(b, 1.1);
});

test('getSeatView places the camera at seated eye height facing the stage', () => {
  const stage = new THREE.Mesh(new THREE.BoxGeometry(10, 1.2, 6));
  stage.position.set(0, 0.6, 0);
  const placement = { x: 10, y: 2, z: 20 };

  const { target, cameraPosition } = getSeatView(placement, stage);

  closeTo(target.x, 0);
  closeTo(target.y, 1.2);
  closeTo(target.z, 0);
  closeTo(cameraPosition.y, 3.28);
  closeTo(Math.hypot(cameraPosition.x - placement.x, cameraPosition.z - placement.z), 0.14);

  const stageDirection = new THREE.Vector2(target.x - placement.x, target.z - placement.z).normalize();
  const cameraOffset = new THREE.Vector2(
    cameraPosition.x - placement.x,
    cameraPosition.z - placement.z,
  ).normalize();
  closeTo(cameraOffset.dot(stageDirection), 1);

  stage.geometry.dispose();
});

test('getSeatSurroundingsView restores the elevated seat-area overview', () => {
  const placement = { x: 10, y: 2, z: 20, yaw: 0 };

  const { target, cameraPosition } = getSeatSurroundingsView(placement);

  closeTo(target.x, placement.x);
  closeTo(target.y, 2.5);
  closeTo(target.z, placement.z);
  closeTo(cameraPosition.x, 4.5);
  closeTo(cameraPosition.y, 17);
  closeTo(cameraPosition.z, 9);
});

test('getSeatView rejects incomplete inputs', () => {
  assert.throws(() => getSeatView(null, new THREE.Group()), TypeError);
  assert.throws(() => getSeatView({ x: 0, y: 0, z: 0 }, null), TypeError);
  assert.throws(() => getSeatView({ x: 0, y: 0, z: 0 }, new THREE.Group()), TypeError);
  assert.throws(() => getSeatView({ x: 0, y: NaN, z: 0 }, new THREE.Mesh()), TypeError);
  assert.throws(() => getSeatSurroundingsView({ x: 0, y: NaN, z: 0 }), TypeError);
});

test('fitCameraPosition keeps landscape framing and pulls back on narrow canvases', () => {
  const target = [0, 4, 0];
  const position = [76, 58, 76];

  assert.deepEqual(fitCameraPosition(target, position, 1.6), position);
  fitCameraPosition(target, position, 0.8).forEach((value, axis) => closeTo(value, [114, 85, 114][axis]));
  assert.deepEqual(fitCameraPosition(target, position, 0.3), [152, 112, 152]);
});

test('ringStripGeo maps u round the ring and v across the rings', () => {
  const geometry = ringStripGeo(makeRingR(2), [{ S: 10, y: 0 }, { S: 10, y: 2 }], 4, 0, Math.PI * 2, 8);
  const uv = geometry.getAttribute('uv');

  assert.equal(uv.count, 10);
  assert.deepEqual([uv.getX(0), uv.getY(0)], [0, 0]);
  assert.deepEqual([uv.getX(4), uv.getY(4)], [8, 0]);
  assert.deepEqual([uv.getX(9), uv.getY(9)], [8, 1]);
});

test('ceilingFade is solid below the roof and clear well above it', () => {
  assert.equal(ceilingFade(10, 24, 32), 1);
  assert.equal(ceilingFade(24, 24, 32), 1);
  assert.equal(ceilingFade(28, 24, 32), 0.5);
  assert.equal(ceilingFade(32, 24, 32), 0);
  assert.equal(ceilingFade(80, 24, 32), 0);
});

test('createBoxInstances sizes, places and turns each box', () => {
  const mesh = createBoxInstances([
    { x: 1, y: 2, z: 3, w: 4, h: 5, d: 6 },
    { x: -1, y: 0, z: 0, yaw: Math.PI / 2, w: 2, h: 1, d: 1 },
  ], new THREE.MeshBasicMaterial());
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();

  assert.equal(mesh.count, 2);
  mesh.getMatrixAt(0, matrix);
  matrix.decompose(position, quaternion, scale);
  assert.deepEqual(position.toArray(), [1, 2, 3]);
  assert.deepEqual(scale.toArray().map((v) => Math.round(v * 1e6) / 1e6), [4, 5, 6]);

  mesh.getMatrixAt(1, matrix);
  const corner = new THREE.Vector3(0.5, 0, 0).applyMatrix4(matrix);
  closeTo(corner.x, -1);
  closeTo(corner.z, -1);
});

test('balustradeBoxes builds open picket rails along the turned run', () => {
  const run = { x: 2, z: -1, yaw: Math.PI / 2, w: 0.9, y: 1, h: 0.6 };
  const [top, bottom, ...pickets] = balustradeBoxes(run, { spacing: 0.1 });
  closeTo(top.y + top.h / 2, 1.6);
  assert.equal(top.w, 0.9);
  assert.ok(bottom.y < top.y && bottom.y - bottom.h / 2 > 1);
  assert.equal(pickets.length, 9);
  for (const picket of pickets) {
    // A yaw of 90 degrees turns the run's x axis onto world -z.
    closeTo(picket.x, 2);
    assert.ok(Math.abs(picket.z + 1) < 0.45);
    closeTo(picket.y - picket.h / 2, 1);
    assert.ok(picket.w < 0.05 && picket.d < 0.05);
  }
  const zs = pickets.map((p) => p.z).sort((a, b) => a - b);
  closeTo(zs[1] - zs[0], 0.1);
  assert.equal(balustradeBoxes({ ...run, w: 0.01 }).length, 3);
});

test('createTubeInstances runs each tube between its end points', () => {
  const mesh = createTubeInstances([
    { a: [0, 0, 0], b: [0, 2, 0], r: 0.5 },
    { a: [1, 1, 1], b: [4, 5, 1], r: 0.2 },
  ], new THREE.MeshBasicMaterial());
  const matrix = new THREE.Matrix4();

  assert.equal(mesh.count, 2);
  for (const [index, a, b, r] of [[0, [0, 0, 0], [0, 2, 0], 0.5], [1, [1, 1, 1], [4, 5, 1], 0.2]]) {
    mesh.getMatrixAt(index, matrix);
    const start = new THREE.Vector3(0, -0.5, 0).applyMatrix4(matrix);
    const end = new THREE.Vector3(0, 0.5, 0).applyMatrix4(matrix);
    start.toArray().forEach((value, axis) => closeTo(value, a[axis]));
    end.toArray().forEach((value, axis) => closeTo(value, b[axis]));
    const rim = new THREE.Vector3(1, 0, 0).applyMatrix4(matrix).sub(new THREE.Vector3(0, 0, 0).applyMatrix4(matrix));
    closeTo(rim.length(), r);
  }
});

test('pickLightsticks picks a repeatable fraction of the audience', () => {
  const placements = Array.from({ length: 4000 }, (_, i) => ({ i }));
  const first = pickLightsticks(placements, 0.3, 42);
  assert.deepEqual(pickLightsticks(placements, 0.3, 42), first);
  assert.notDeepEqual(pickLightsticks(placements, 0.3, 43), first);
  assert.ok(Math.abs(first.length / placements.length - 0.3) < 0.03);
  assert.ok(first.every((index, k) => index >= 0 && index < 4000 && (k === 0 || index > first[k - 1])));
  assert.deepEqual(pickLightsticks(placements, 0, 42), []);
});

test('createLightBeam points an open additive cone down from its apex', () => {
  const beam = createLightBeam(0xff00ff, 20, 2);
  beam.geometry.computeBoundingBox();
  const { min, max } = beam.geometry.boundingBox;
  closeTo(max.y, 0);
  closeTo(min.y, -20);
  closeTo(max.x, 2, 1e-3);
  assert.equal(beam.material.blending, THREE.AdditiveBlending);
  assert.equal(beam.material.depthWrite, false);
});

test('addFrameHook runs its callback with the rendering camera', () => {
  const scene = new THREE.Group();
  const camera = new THREE.PerspectiveCamera();
  const seen = [];
  const hook = addFrameHook(scene, (c) => seen.push(c));
  assert.equal(hook.parent, scene);
  assert.equal(hook.frustumCulled, false);
  assert.equal(hook.material.colorWrite, false);
  hook.onBeforeRender(null, scene, camera);
  assert.deepEqual(seen, [camera]);
});

test('hashUnit is a stable value in [0, 1)', () => {
  assert.equal(hashUnit('216-A-381'), hashUnit('216-A-381'));
  assert.notEqual(hashUnit('216-A-381'), hashUnit('216-A-382'));
  for (let i = 0; i < 1000; i++) {
    const value = hashUnit(`seat-${i}`);
    assert.ok(value >= 0 && value < 1);
  }
});

test('mosaicColor repeats per seat and follows the palette weights', () => {
  const palette = [{ color: '#aa0000', weight: 0.6 }, { color: '#0000aa', weight: 0.3 }, { color: '#00aa00', weight: 0.1 }];
  assert.equal(mosaicColor(palette, '1-A-1'), mosaicColor(palette, '1-A-1'));
  const counts = new Map();
  for (let i = 0; i < 20000; i++) {
    const color = mosaicColor(palette, `${i % 40}-${Math.floor(i / 40)}`);
    counts.set(color, (counts.get(color) || 0) + 1);
  }
  for (const { color, weight } of palette) {
    assert.ok(Math.abs(counts.get(color) / 20000 - weight) < 0.02, `${color} share`);
  }
});

test('hangTruss spaces aimed fixtures along the truss and leaves closed-loop ends to the next side', () => {
  const rig = { trusses: [], fixtures: [] };
  hangTruss(rig, 0, 0, 10, 0, 12, 2.5, () => [0, 3]);
  assert.deepEqual(rig.trusses, [{ x0: 0, z0: 0, x1: 10, z1: 0, y: 12 }]);
  assert.deepEqual(rig.fixtures.map((f) => f.x), [0, 2.5, 5, 7.5, 10]);
  for (const f of rig.fixtures) {
    assert.equal(f.y, 12);
    assert.equal(f.z, 0);
    closeTo(f.dirZ, 1);
  }
  hangTruss(rig, 10, 0, 10, 10, 12, 5, () => [1, 0], true);
  assert.equal(rig.fixtures.length, 5 + 2);
  assert.deepEqual(rig.fixtures.slice(5).map((f) => f.z), [0, 5]);
});

test('show helpers build trusses, sweeping heads and LED screens', () => {
  const fixtures = [{ x: 0, y: 10, z: 0, dirX: 1, dirZ: 0, phase: 0 }, { x: 2, y: 10, z: 0, dirX: 1, dirZ: 0, phase: 0.9 }];
  const trusses = createTrusses([{ x0: 0, z0: 0, x1: 2, z1: 0, y: 10 }], 20);
  assert.equal(trusses.children.length, 2);
  const heads = createMovingHeads(fixtures, { colors: [0xff0000, 0x00ff00] });
  assert.equal(heads.group.children.length, 6);
  const beam = heads.group.children[1];
  heads.tick(0);
  assert.equal(beam.material.color.getHex(), 0xff0000);
  heads.tick(4);
  assert.equal(beam.material.color.getHex(), 0x00ff00);
  assert.ok(beam.rotation.z > 0, 'a beam aimed along +X tilts towards +X');
  const screen = createScreen(4, 2, new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial());
  assert.equal(screen.children.length, 2);
  assert.ok(screen.children[0].position.z < 0, 'the backing sits behind the face');
});

test('createScreenCube faces four screens outward round a hollow square', () => {
  const cube = createScreenCube(6, 3, new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial());
  assert.equal(cube.children.length, 4);
  cube.updateMatrixWorld(true);
  for (const screen of cube.children) {
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(screen.quaternion);
    assert.ok(Math.abs(screen.position.length() - 3) < 1e-9, 'each face sits half a width from the centre');
    assert.ok(normal.dot(screen.position) > 2.99, 'each face looks away from the centre');
  }
});

test('driveShow ticks only while the show is visible and reports it to the house lights', () => {
  const scene = new THREE.Group();
  const showGroup = new THREE.Group();
  const ticks = [];
  const house = [];
  const hook = driveShow(scene, showGroup, [(t) => ticks.push(t)], (on) => house.push(on));
  hook.onBeforeRender(null, scene, new THREE.PerspectiveCamera());
  showGroup.visible = false;
  hook.onBeforeRender(null, scene, new THREE.PerspectiveCamera());
  assert.equal(ticks.length, 1);
  assert.deepEqual(house, [true, false]);
});

test('radialBins summarises point radii per angular sector', () => {
  const points = [
    { x: 10, z: 0.1 }, { x: 12, z: 0.1 },
    { x: -0.1, z: 5 },
  ];
  const { mean, min, max } = radialBins(points, 4);
  closeTo(mean[0], (Math.hypot(10, 0.1) + Math.hypot(12, 0.1)) / 2);
  closeTo(min[0], Math.hypot(10, 0.1));
  closeTo(max[0], Math.hypot(12, 0.1));
  closeTo(mean[1], Math.hypot(-0.1, 5));
  assert.ok(Number.isNaN(mean[2]) && Number.isNaN(mean[3]));
});

test('fillProfileGaps bridges short gaps and leaves long ones open', () => {
  assert.deepEqual(fillProfileGaps([1, NaN, 3, 4, 5, 6], 2), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(fillProfileGaps([6, NaN, NaN, 3, 3, 3], 2), [6, 5, 4, 3, 3, 3]);
  const open = fillProfileGaps([1, NaN, NaN, NaN, 5, 5], 2);
  assert.ok(open.slice(1, 4).every(Number.isNaN));
  // Gaps wrap round the ring.
  assert.deepEqual(fillProfileGaps([NaN, 2, 2, 2, 2, 4], 1), [3, 2, 2, 2, 2, 4]);
});

test('terraceRings steps treads midway between rows and drops to the base', () => {
  const rows = [{ y: 1, r: [10, 10] }, { y: 1.5, r: [11, 11] }, { y: 2, r: [12, NaN] }];
  const rings = terraceRings(rows, 0);
  assert.equal(rings.length, rows.length * 2 + 2);
  assert.deepEqual(rings.map((ring) => ring.y), [0, 1, 1, 1.5, 1.5, 2, 2, 0]);
  assert.deepEqual(rings[0].r, [9.5, 9.5]);
  assert.deepEqual(rings[2].r, [10.5, 10.5]);
  assert.deepEqual(rings[3].r, [10.5, 10.5]);
  // Sector 1 has no third row: its last tread extends half a row back.
  assert.equal(rings[4].r[1], 11.5);
  assert.ok(Number.isNaN(rings[5].r[1]));
  assert.equal(rings[7].r[0], 12.5);
});

test('profileStripGeo lofts per-sector rings and skips sectors without a radius', () => {
  const full = profileStripGeo([{ r: [10, 10, 10, 10], y: 0 }, { r: [10, 10, 10, 10], y: 2 }]);
  assert.equal(full.getAttribute('position').count, 10);
  assert.equal(full.index.count, 4 * 6);
  const positions = full.getAttribute('position');
  closeTo(positions.getX(1), 0);
  closeTo(positions.getZ(1), 10);
  closeTo(positions.getY(5), 2);
  const holed = profileStripGeo([{ r: [10, NaN, 10, 10], y: 0 }, { r: [10, 10, 10, 10], y: 2 }]);
  assert.equal(holed.index.count, 2 * 6);
});

test('normalizeLightstickTheme accepts presets and #rrggbb, else the venue mix', () => {
  assert.equal(DEFAULT_LIGHTSTICK_THEME, 'mixed');
  for (const { id } of LIGHTSTICK_THEMES) assert.equal(normalizeLightstickTheme(id), id);
  assert.equal(normalizeLightstickTheme(' PINK '), 'pink');
  assert.equal(normalizeLightstickTheme('#FFAA00'), '#ffaa00');
  for (const bad of [null, undefined, '', 'teal', '#fff', '#ggg000', 'rgb(1,2,3)']) {
    assert.equal(normalizeLightstickTheme(bad), 'mixed');
  }
});

test('lightstickColor keeps venue colours for the mix and recolours every stick otherwise', () => {
  const venue = [0x111111, 0x222222, 0x333333];
  assert.equal(lightstickColor(0, venue, 'mixed'), 0xfff6e6, 'every fifth stick is a phone torch');
  assert.equal(lightstickColor(1, venue, 'mixed'), 0x222222);
  assert.equal(lightstickColor(3, venue, 'mixed'), 0x111111);
  for (let k = 0; k < 10; k++) {
    assert.equal(lightstickColor(k, venue, 'pink'), 0xff4fa3);
    assert.equal(lightstickColor(k, venue, '#12ab34'), 0x12ab34);
  }
  const rainbow = new Set(Array.from({ length: 200 }, (_, k) => lightstickColor(k, venue, 'rainbow')));
  assert.ok(rainbow.size >= 6, 'rainbow spreads across the hues');
  assert.equal(lightstickColor(7, venue, 'rainbow'), lightstickColor(7, venue, 'rainbow'));
});

test('stageWashColors tints the moving heads to the theme', () => {
  const venue = [0x111111, 0x222222];
  assert.equal(stageWashColors(venue, 'mixed'), venue);
  const [main, pale] = stageWashColors(venue, 'red');
  assert.equal(main, 0xff2b3a);
  assert.ok(pale !== main && (pale & 0xff) > (main & 0xff), 'the second cue is a paler tint');
  assert.ok(stageWashColors(venue, 'rainbow').length > 2);
});

test('setLightstickTheme recolours painted light-sticks and moving heads live', (t) => {
  t.after(() => setLightstickTheme(DEFAULT_LIGHTSTICK_THEME));
  setLightstickTheme('mixed');
  const venue = [0x00ff00];
  const attribute = new THREE.Float32BufferAttribute(new Float32Array(4 * 3), 3);
  const sync = lightstickPainter(attribute, venue);
  const heads = createMovingHeads([{ x: 0, y: 10, z: 0, dirX: 1, dirZ: 0, phase: 0 }], { colors: venue });
  const beam = heads.group.children[1];
  const rgb = (k) => new THREE.Color(attribute.getX(k), attribute.getY(k), attribute.getZ(k)).getHex();
  assert.equal(sync(), true);
  assert.equal(rgb(1), 0x00ff00);
  assert.equal(sync(), false, 'nothing to repaint until the theme changes');
  heads.tick(0);
  assert.equal(beam.material.color.getHex(), 0x00ff00);

  assert.equal(setLightstickTheme('blue'), 'blue');
  assert.equal(getLightstickTheme(), 'blue');
  assert.equal(sync(), true);
  for (let k = 0; k < 4; k++) assert.equal(rgb(k), 0x2f7bff);
  heads.tick(0);
  assert.equal(beam.material.color.getHex(), 0x2f7bff);

  setLightstickTheme('not-a-theme');
  assert.equal(getLightstickTheme(), 'mixed');
  sync();
  assert.equal(rgb(0), 0xfff6e6);
});

test('applies a sky, fog and light preset and toggles sun shadows', () => {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x000000, 1, 2);
  const clear = [];
  const environment = {
    scene,
    renderer: { setClearColor: (color) => clear.push(color) },
    hemisphere: new THREE.HemisphereLight(),
    sun: new THREE.DirectionalLight(),
    fill: new THREE.DirectionalLight(),
  };
  const background = new THREE.Color('#123456');
  applyAtmosphere(environment, {
    background,
    fog: { color: '#abcdef', range: [100, 300] },
    hemisphere: { sky: '#ffffff', ground: '#000000', intensity: 0.7 },
    sun: { color: '#ffeedd', intensity: 2, position: [-30, 40, 0], shadow: 60 },
    fill: { color: '#0000ff', intensity: 0.2 },
  });
  assert.equal(scene.background, background);
  assert.equal(scene.fog.color.getHexString(), 'abcdef');
  assert.deepEqual([scene.fog.near, scene.fog.far], [100, 300]);
  assert.deepEqual(clear, ['#abcdef']);
  assert.equal(environment.hemisphere.intensity, 0.7);
  assert.equal(environment.hemisphere.groundColor.getHexString(), '000000');
  assert.equal(environment.sun.castShadow, true);
  assert.deepEqual(environment.sun.position.toArray(), [-30, 40, 0]);
  const { camera } = environment.sun.shadow;
  assert.deepEqual([camera.left, camera.right, camera.top, camera.bottom], [-60, 60, 60, -60]);
  assert.ok(camera.far > environment.sun.position.length());
  assert.equal(environment.fill.intensity, 0.2);

  applyAtmosphere(environment, { sun: { color: '#ffffff', intensity: 0.3, position: [0, 50, 0] } });
  assert.equal(environment.sun.castShadow, false);
  assert.equal(scene.background, background, 'omitted fields are left alone');
});
