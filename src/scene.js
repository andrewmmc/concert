// Shared 3D scene engine — builds an interactive seating bowl from a venue
// data module. Venue modules live in ./venues/*.js and export `build(ctx, opts)`,
// adding their geometry to `ctx.scene` (a THREE.Group) and returning the model
// references the app needs for picking, search and the display toggles.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const HOVER = new THREE.Color('#ffe14d');
export const PIN   = new THREE.Color('#22d3ee');

const SEATED_EYE_HEIGHT = 1.28;
const SEATED_FORWARD_OFFSET = 0.14;

function validateSeatPlacement(placement) {
  if (!placement || ![placement.x, placement.y, placement.z].every(Number.isFinite)) {
    throw new TypeError('A valid seat placement is required.');
  }
}

function seatViewBounds(placement, stage) {
  validateSeatPlacement(placement);
  if (!stage?.isObject3D) {
    throw new TypeError('A stage Object3D is required.');
  }

  const stageBounds = new THREE.Box3().setFromObject(stage);
  if (stageBounds.isEmpty()) {
    throw new TypeError('The stage Object3D must contain geometry.');
  }
  return stageBounds;
}

export function getSeatView(placement, stage) {
  const stageBounds = seatViewBounds(placement, stage);
  const target = stageBounds.getCenter(new THREE.Vector3());
  target.y = stageBounds.max.y;

  const cameraPosition = new THREE.Vector3(
    placement.x,
    placement.y + SEATED_EYE_HEIGHT,
    placement.z,
  );
  const towardStage = target.clone().sub(cameraPosition);
  towardStage.y = 0;
  if (towardStage.lengthSq() > 0) {
    cameraPosition.addScaledVector(towardStage.normalize(), SEATED_FORWARD_OFFSET);
  }

  return { target, cameraPosition };
}

export function getSeatSurroundingsView(placement) {
  validateSeatPlacement(placement);
  const target = new THREE.Vector3(placement.x, placement.y + 0.5, placement.z);
  const cameraPosition = new THREE.Vector3(
    placement.x * 0.45,
    placement.y + 15,
    placement.z * 0.45,
  );

  return { target, cameraPosition };
}

/* superellipse ring radius at angle θ for "square size" S */
export function makeRingR(P) {
  return (theta, S) => {
    const c = Math.abs(Math.cos(theta)), s = Math.abs(Math.sin(theta));
    return S / Math.pow(Math.pow(c, P) + Math.pow(s, P), 1 / P);
  };
}

/* lofted ring strip from a list of {S, y} rings; u runs round the ring
   (repeated `uRepeat` times) and v across the rings */
export function ringStripGeo(ringR, rings, segs = 200, th0 = 0, th1 = Math.PI * 2, uRepeat = 1) {
  const pos = [], uv = [], idx = [];
  const span = th1 - th0;
  rings.forEach((r, k) => {
    for (let i = 0; i <= segs; i++) {
      const t = th0 + (i / segs) * span, rad = ringR(t, r.S);
      pos.push(rad * Math.cos(t), r.y, rad * Math.sin(t));
      uv.push((i / segs) * uRepeat, rings.length > 1 ? k / (rings.length - 1) : 0);
    }
  });
  for (let k = 0; k < rings.length - 1; k++)
    for (let i = 0; i < segs; i++) {
      const a = k * (segs + 1) + i, b = a + segs + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Opacity of an interior ceiling for a camera at height `cameraY`: solid
// below `solidBelow`, fading out so overhead views see into the bowl.
export function ceilingFade(cameraY, solidBelow, clearAbove) {
  return Math.min(1, Math.max(0, (clearAbove - cameraY) / (clearAbove - solidBelow)));
}

// Calls `callback(camera)` once per rendered frame while `scene` is drawn,
// via an invisible, never-culled mesh.
export function addFrameHook(scene, callback) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Array(9).fill(0), 3));
  const hook = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }));
  hook.frustumCulled = false;
  hook.onBeforeRender = (_renderer, _scene, camera) => callback(camera);
  scene.add(hook);
  return hook;
}

// Deterministic subset (about `fraction`) of placement indices, e.g. the
// seats holding up a light-stick or phone torch during a show.
export function pickLightsticks(placements, fraction, seed = 1) {
  let state = seed >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const picked = [];
  placements.forEach((_, index) => { if (random() < fraction) picked.push(index); });
  return picked;
}

// Open cone of additive light with its apex at the origin, pointing down -Y.
export function createLightBeam(color, length, radius, opacity = 0.14) {
  const geometry = new THREE.ConeGeometry(radius, length, 20, 1, true);
  geometry.translate(0, -length / 2, 0);
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  }));
}

// Stable value in [0, 1) for a string key (FNV-1a).
export function hashUnit(key) {
  let h = 0x811c9dc5;
  const text = String(key);
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

// Colour picked by weight from [{ color, weight }] for a stable key, for seat
// bowls fitted in a random multi-colour mosaic.
export function mosaicColor(palette, key) {
  const total = palette.reduce((sum, entry) => sum + entry.weight, 0);
  let pick = hashUnit(key) * total;
  for (const entry of palette) {
    pick -= entry.weight;
    if (pick < 0) return entry.color;
  }
  return palette[palette.length - 1].color;
}

// Adds a straight truss from (x0, z0) to (x1, z1) at height y to `rig`
// ({ trusses, fixtures }), hanging a moving head every ~`spacing` along it.
// `aim(x, z)` gives each fixture's horizontal aim; a side of a closed loop
// leaves its end fixture to the next side.
export function hangTruss(rig, x0, z0, x1, z1, y, spacing, aim, closed = false) {
  rig.trusses.push({ x0, z0, x1, z1, y });
  const length = Math.hypot(x1 - x0, z1 - z0);
  const count = Math.max(2, Math.round(length / spacing) + 1);
  for (let i = 0; i < count - (closed ? 1 : 0); i++) {
    const f = i / (count - 1);
    const x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f;
    const [dx, dz] = aim(x, z);
    const n = Math.hypot(dx, dz) || 1;
    rig.fixtures.push({ x, y, z, dirX: dx / n, dirZ: dz / n, phase: rig.fixtures.length * 0.9 });
  }
  return rig;
}

// Silver box trusses for `trusses` with hoist chains up to `topY`.
export function createTrusses(trusses, topY) {
  const group = new THREE.Group();
  group.add(createBoxInstances(trusses.map(({ x0, z0, x1, z1, y }) => ({
    x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, yaw: Math.atan2(x1 - x0, z1 - z0),
    w: 0.5, h: 0.5, d: Math.hypot(x1 - x0, z1 - z0) + 0.5,
  })), new THREE.MeshStandardMaterial({ color: 0x9aa1ab, roughness: 0.45, metalness: 0.7 })));
  const chains = [];
  for (const { x0, z0, x1, z1, y } of trusses) {
    for (const [cx, cz] of [[x0, z0], [x1, z1]]) chains.push(new THREE.Vector3(cx, y, cz), new THREE.Vector3(cx, topY, cz));
  }
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(chains),
    new THREE.LineBasicMaterial({ color: 0x6b717b })));
  return group;
}

// Moving-head fixtures with additive beams that sweep and change colour on
// each cue; returns { group, tick(seconds) }.
export function createMovingHeads(fixtures, { colors, length = 22, radius = 2.1, cueSeconds = 4 }) {
  const group = new THREE.Group();
  const headGeo = new THREE.BoxGeometry(0.45, 0.5, 0.45);
  const headMat = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.6 });
  const lensGeo = new THREE.SphereGeometry(0.16, 10, 8);
  const beams = fixtures.map((f, i) => {
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.set(f.x, f.y - 0.5, f.z);
    const beam = createLightBeam(colors[i % colors.length], length, radius);
    beam.position.set(f.x, f.y - 0.75, f.z);
    const lens = new THREE.Mesh(lensGeo, new THREE.MeshBasicMaterial({ color: beam.material.color }));
    lens.position.copy(beam.position);
    group.add(head, beam, lens);
    return { f, i, beam, lens };
  });
  const tick = (t) => {
    const cue = Math.floor(t / cueSeconds);
    for (const { f, i, beam, lens } of beams) {
      const tilt = 0.55 + 0.3 * Math.sin(t * 0.8 + f.phase);
      const pan = 0.35 * Math.sin(t * 0.55 + f.phase * 1.7);
      const ax = f.dirX * Math.cos(pan) - f.dirZ * Math.sin(pan);
      const az = f.dirX * Math.sin(pan) + f.dirZ * Math.cos(pan);
      beam.rotation.set(-az * tilt, 0, ax * tilt);
      beam.material.color.setHex(colors[(i + cue) % colors.length]);
      lens.material.color.copy(beam.material.color);
    }
  };
  return { group, tick };
}

// Glowing light-sticks and phone torches held up above a deterministic share
// of the seats; returns { points, tick(seconds) }.
export function createLightsticks(placements, { fraction, seed, colors, lift = 1.05, size = 0.22 }) {
  const picked = pickLightsticks(placements, fraction, seed);
  const positions = new Float32Array(picked.length * 3);
  const tints = new Float32Array(picked.length * 3);
  const tint = new THREE.Color();
  picked.forEach((index, k) => {
    const p = placements[index];
    positions.set([p.x, p.y + lift, p.z], k * 3);
    tint.setHex(k % 5 === 0 ? 0xfff6e6 : colors[k % colors.length]);
    tints.set([tint.r, tint.g, tint.b], k * 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
  const glow = document.createElement('canvas'); glow.width = glow.height = 64;
  const g = glow.getContext('2d');
  const halo = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  halo.addColorStop(0, 'rgba(255,255,255,1)'); halo.addColorStop(0.25, 'rgba(255,255,255,0.85)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = halo; g.fillRect(0, 0, 64, 64);
  const material = new THREE.PointsMaterial({
    size, map: new THREE.CanvasTexture(glow), vertexColors: true, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  return { points, tick: (t) => { material.opacity = 0.7 + 0.25 * Math.sin(t * 3.3); } };
}

// LED screen of w × h facing +Z on a dark backing box.
export function createScreen(w, h, faceMaterial, backMaterial) {
  const screen = new THREE.Group();
  const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, h + 0.3, 0.3), backMaterial);
  back.position.z = -0.16;
  screen.add(back, new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMaterial));
  return screen;
}

// Four w × h LED screens facing outward round a hollow square, centred on
// the origin, as hung over a centre stage.
export function createScreenCube(w, h, faceMaterial, backMaterial) {
  const cube = new THREE.Group();
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2;
    const screen = createScreen(w, h, faceMaterial, backMaterial);
    screen.position.set(Math.sin(a) * w / 2, 0, Math.cos(a) * w / 2);
    screen.rotation.y = a;
    cube.add(screen);
  }
  return cube;
}

// While `showGroup` is visible, runs every tick(seconds) each frame;
// `setHouse(showOn)` runs every frame so house lights can dim for the show.
export function driveShow(scene, showGroup, ticks, setHouse = () => {}) {
  return addFrameHook(scene, () => {
    setHouse(showGroup.visible);
    if (!showGroup.visible) return;
    const t = performance.now() / 1000;
    for (const tick of ticks) tick(t);
  });
}

// Mean, minimum and maximum horizontal radius of `points` in each of `bins`
// equal angular sectors round the origin (NaN where a sector is empty).
export function radialBins(points, bins) {
  const sum = new Float64Array(bins), count = new Uint32Array(bins);
  const min = new Float64Array(bins).fill(Infinity), max = new Float64Array(bins).fill(-Infinity);
  for (const p of points) {
    const theta = Math.atan2(p.z, p.x);
    const b = Math.min(bins - 1, Math.floor(((theta + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * bins));
    const r = Math.hypot(p.x, p.z);
    sum[b] += r; count[b]++;
    if (r < min[b]) min[b] = r;
    if (r > max[b]) max[b] = r;
  }
  const out = (values) => Array.from(values, (v, b) => (count[b] ? v : NaN));
  return { mean: out(Array.from(sum, (s, b) => s / (count[b] || 1))), min: out(min), max: out(max) };
}

// Fills runs of at most `maxGap` NaN sectors in a circular profile by linear
// interpolation between their neighbours.
export function fillProfileGaps(profile, maxGap = 2) {
  const n = profile.length, out = profile.slice();
  for (let b = 0; b < n; b++) {
    if (Number.isFinite(out[b])) continue;
    let back = 1, ahead = 1;
    while (back <= maxGap && !Number.isFinite(profile[(b - back + n) % n])) back++;
    while (ahead <= maxGap && !Number.isFinite(profile[(b + ahead) % n])) ahead++;
    if (back > maxGap || ahead > maxGap || back + ahead - 1 > maxGap) continue;
    const a = profile[(b - back + n) % n], c = profile[(b + ahead) % n];
    out[b] = a + (c - a) * back / (back + ahead);
  }
  return out;
}

// Lofted strip through rings of per-sector radii ({ r: number[], y }) round
// the origin; sectors where a ring has no radius leave a hole.  Sector b is
// drawn across its full width, so rings close round the bowl.
export function profileStripGeo(rings) {
  const bins = rings[0].r.length;
  const pos = [], uv = [], idx = [];
  rings.forEach((ring, k) => {
    for (let b = 0; b <= bins; b++) {
      const theta = (b / bins) * Math.PI * 2;
      const r = ring.r[b % bins];
      const ok = Number.isFinite(r);
      const radius = ok ? r : 0;
      pos.push(radius * Math.cos(theta), ring.y, radius * Math.sin(theta));
      uv.push(b / bins, rings.length > 1 ? k / (rings.length - 1) : 0);
    }
  });
  for (let k = 0; k < rings.length - 1; k++) {
    for (let b = 0; b < bins; b++) {
      const r = [rings[k].r[b], rings[k].r[(b + 1) % bins], rings[k + 1].r[b], rings[k + 1].r[(b + 1) % bins]];
      if (!r.every(Number.isFinite)) continue;
      const a = k * (bins + 1) + b, c = a + bins + 1;
      idx.push(a, c, a + 1, c, c + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Stepped terrace rings under seat rows: `rows` lists { y, r: number[] } from
// front to back, with r the per-sector radius of that row (NaN where it has
// no seats).  Each tread runs midway to its neighbours, risers climb between
// treads and the front and back drop to `baseY`.
export function terraceRings(rows, baseY) {
  const bins = rows[0].r.length;
  const edge = (k, side) => Array.from({ length: bins }, (_, b) => {
    const r = rows[k].r[b];
    if (!Number.isFinite(r)) return NaN;
    const neighbour = rows[k + side]?.r[b];
    if (Number.isFinite(neighbour)) return (r + neighbour) / 2;
    const other = rows[k - side]?.r[b];
    return Number.isFinite(other) ? r + (r - other) / 2 : r + side * 0.25;
  });
  const rings = [];
  rows.forEach((row, k) => {
    const front = edge(k, -1), back = edge(k, 1);
    if (k === 0) rings.push({ r: front, y: baseY });
    rings.push({ r: front, y: row.y }, { r: back, y: row.y });
  });
  rings.push({ r: edge(rows.length - 1, 1), y: baseY });
  return rings;
}

// Canvas texture drawn by `draw(context, width, height)`.
export function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Repeating speckled polished-concrete texture for exhibition-hall floors.
export function concreteTexture(base = '#2b2d31') {
  const tex = canvasTexture(512, 512, (x, w, h) => {
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const t = hashUnit(`c${i}`);
      x.fillStyle = `rgba(${t > 0.5 ? '255,255,255' : '0,0,0'},${0.025 + t * 0.03})`;
      x.fillRect(hashUnit(`x${i}`) * w, hashUnit(`y${i}`) * h, 3 + t * 9, 3 + t * 9);
    }
    x.fillStyle = 'rgba(0,0,0,0.35)';
    x.fillRect(0, 0, w, 2); x.fillRect(0, 0, 2, h);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// Instanced boxes from { x, y, z, yaw, w, h, d } entries centred on x/y/z.
export function createBoxInstances(boxes, material) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, boxes.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const V = new THREE.Vector3(), scale = new THREE.Vector3();
  boxes.forEach((b, i) => {
    E.set(0, b.yaw ?? 0, 0); Q.setFromEuler(E);
    M.compose(V.set(b.x, b.y, b.z), Q, scale.set(b.w, b.h, b.d));
    mesh.setMatrixAt(i, M);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

// Box entries for a straight picket balustrade centred on (x, z) and running
// `w` along the yaw-turned x axis, from base `y` up to `y + h`: a top rail, a
// low bottom rail and vertical pickets about `spacing` apart.
export function balustradeBoxes({ x, z, yaw = 0, w, y, h }, { rail = 0.045, picket = 0.016, spacing = 0.09, kick = 0.07 } = {}) {
  const ux = Math.cos(yaw), uz = -Math.sin(yaw);
  const boxes = [
    { x, z, yaw, y: y + h - rail / 2, w, h: rail, d: rail },
    { x, z, yaw, y: y + kick, w, h: rail * 0.6, d: rail * 0.6 },
  ];
  const count = Math.max(1, Math.round(w / spacing));
  for (let i = 0; i < count; i++) {
    const s = ((i + 0.5) / count - 0.5) * w;
    boxes.push({ x: x + ux * s, z: z + uz * s, yaw, y: y + (h - rail) / 2, w: picket, h: h - rail, d: picket });
  }
  return boxes;
}

// Instanced round tubes from { a: [x, y, z], b: [x, y, z], r } entries, e.g.
// the chords and braces of a steel truss.
export function createTubeInstances(tubes, material, radialSegments = 8) {
  const geometry = new THREE.CylinderGeometry(1, 1, 1, radialSegments, 1);
  const mesh = new THREE.InstancedMesh(geometry, material, tubes.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion();
  const A = new THREE.Vector3(), B = new THREE.Vector3(), dir = new THREE.Vector3();
  const scale = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  tubes.forEach((tube, i) => {
    A.fromArray(tube.a); B.fromArray(tube.b);
    dir.subVectors(B, A);
    const length = dir.length();
    Q.setFromUnitVectors(up, length ? dir.divideScalar(length) : up);
    M.compose(A.add(B).multiplyScalar(0.5), Q, scale.set(tube.r, length, tube.r));
    mesh.setMatrixAt(i, M);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

// Default venue framings are tuned for landscape canvases. On narrower
// canvases, pull the camera back along its view direction so the same
// horizontal extent stays in frame.
export function fitCameraPosition(target, position, aspect, { referenceAspect = 1.2, maxScale = 2 } = {}) {
  const scale = Math.min(maxScale, Math.max(1, referenceAspect / aspect));
  return position.map((value, axis) => target[axis] + (value - target[axis]) * scale);
}

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x05070c);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x05070c, 220, 460);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 800);
  camera.position.set(76, 58, 76);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.minDistance = 1.5;
  controls.maxDistance = 300;
  controls.autoRotateSpeed = 0.7;
  controls.target.set(0, 4, 0);

  scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x1a1410, 1.0));
  const sun = new THREE.DirectionalLight(0xffffff, 1.35);
  sun.position.set(60, 95, 35);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x88aaff, 0.35);
  fill.position.set(-50, 40, -60);
  scene.add(fill);

  const clock = new THREE.Clock();
  let fly = null;
  let animationFrame = 0;
  let running = false;

  function flyTo(target, camPos) {
    fly = { t: 0, fromT: controls.target.clone(), toT: target, fromC: camera.position.clone(), toC: camPos };
  }

  function animate() {
    if (running) return;
    running = true;
    clock.start();

    function frame() {
      if (!running) return;
      animationFrame = requestAnimationFrame(frame);
      const dt = clock.getDelta();
      if (fly) {
        fly.t = Math.min(1, fly.t + dt / 1.1);
        const k = fly.t < 0.5 ? 2 * fly.t * fly.t : 1 - Math.pow(-2 * fly.t + 2, 2) / 2;
        controls.target.lerpVectors(fly.fromT, fly.toT, k);
        camera.position.lerpVectors(fly.fromC, fly.toC, k);
        if (fly.t >= 1) fly = null;
      }
      controls.update();
      renderer.render(scene, camera);
    }

    frame();
  }

  function onResize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }
  onResize();
  addEventListener('resize', onResize);
  const resizeObserver = typeof ResizeObserver === 'undefined'
    ? null
    : new ResizeObserver(onResize);
  resizeObserver?.observe(canvas);

  return {
    THREE,
    renderer,
    scene,
    camera,
    controls,
    animate,
    flyTo,
    isFlying: () => !!fly,
    resize: onResize,
    destroy() {
      running = false;
      cancelAnimationFrame(animationFrame);
      resizeObserver?.disconnect();
      removeEventListener('resize', onResize);
      controls.dispose();
      renderer.dispose();
    },
  };
}

// Instanced seat mesh from placement data. Each placement supplies
// { x, y, z, yaw, sec, row, seat, color, widthScale?, alt? }; returns the mesh,
// its per-instance base colours, and the `sec-row-seat` → instance map used by
// the seat search. `boxes` lists the merged seat-shape boxes ({ size, pos,
// rotX? }), `shade` the
// venue's per-placement colour multiplier, `altShade` the row-alternation step.
export function createSeatInstances(placements, { boxes, shade = () => 1, altShade = 0.035, roughness = 0.76, metalness = 0.04 } = {}) {
  const geoms = boxes.map((b) => {
    const g = new THREE.BoxGeometry(b.size[0], b.size[1], b.size[2]);
    if (b.rotX) g.rotateX(b.rotX);
    if (b.pos) g.translate(b.pos[0], b.pos[1], b.pos[2]);
    return g;
  });
  const seats = new THREE.InstancedMesh(
    mergeGeometries(geoms),
    new THREE.MeshStandardMaterial({ roughness, metalness }),
    placements.length,
  );
  const baseColors = new Float32Array(placements.length * 3);
  const seatIndex = new Map();
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const V = new THREE.Vector3(), scale = new THREE.Vector3();
  placements.forEach((p, i) => {
    E.set(0, p.yaw, 0); Q.setFromEuler(E); V.set(p.x, p.y, p.z);
    scale.set(p.widthScale ?? 1, 1, 1);
    M.compose(V, Q, scale); seats.setMatrixAt(i, M);
    const c = new THREE.Color(p.color);
    const alt = p.alt ?? (typeof p.row === 'number' ? p.row % 2 : 0);
    c.multiplyScalar(shade(p) + alt * altShade);
    seats.setColorAt(i, c);
    baseColors.set([c.r, c.g, c.b], i * 3);
    seatIndex.set(`${p.sec}-${p.row}-${p.seat}`, i);
  });
  seats.instanceMatrix.needsUpdate = true;
  if (seats.instanceColor) seats.instanceColor.needsUpdate = true;
  return { seats, baseColors, seatIndex };
}

// Flat dark ground disc under the model.
export function addGround(scene, radius, color = 0x070b11, y = -0.04) {
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 64),
    new THREE.MeshStandardMaterial({ color, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = y;
  scene.add(ground);
}

// Rectangle outline on the floor, e.g. arena floor or seating-block bounds.
export function addOutline(scene, x, z, w, d, color = 0x58309b, y = 0.04) {
  const points = [
    new THREE.Vector3(x - w / 2, y, z - d / 2),
    new THREE.Vector3(x + w / 2, y, z - d / 2),
    new THREE.Vector3(x + w / 2, y, z + d / 2),
    new THREE.Vector3(x - w / 2, y, z + d / 2),
  ];
  scene.add(new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color }),
  ));
}

// Canvas texture for in-scene labels; opts tune the canvas size, fonts and baselines.
export function labelTexture(text, sub, color, { width = 512, height = 256, font = '900 86px system-ui', subFont = '600 32px system-ui', subColor = '#d7deee', textY = 112, subY = 174 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext('2d');
  context.textAlign = 'center';
  context.fillStyle = color;
  context.font = font;
  context.fillText(text, width / 2, textY);
  context.fillStyle = subColor;
  context.font = subFont;
  context.fillText(sub, width / 2, subY);
  return new THREE.CanvasTexture(canvas);
}
