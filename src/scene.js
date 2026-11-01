// Shared 3D scene engine — builds an interactive seating bowl from a venue
// data module. Venue modules live in ./venues/*.js and export `build(ctx, opts)`,
// adding their geometry to `ctx.scene` (a THREE.Group) and returning the model
// references the app needs for picking, search and the display toggles.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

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

// Light-stick colour theme shared by every venue's show effects. `mixed`
// keeps each venue's own colours; a theme may also be a custom '#rrggbb'.
export const LIGHTSTICK_THEMES = Object.freeze([
  { id: 'mixed' },
  { id: 'pink', color: 0xff4fa3 },
  { id: 'blue', color: 0x2f7bff },
  { id: 'purple', color: 0x9b4dff },
  { id: 'green', color: 0x22e06b },
  { id: 'red', color: 0xff2b3a },
  { id: 'white', color: 0xf4f6ff },
  { id: 'rainbow' },
]);
export const DEFAULT_LIGHTSTICK_THEME = 'mixed';
const RAINBOW = [0xff2b3a, 0xff8a1f, 0xffe14d, 0x22e06b, 0x2f7bff, 0x9b4dff, 0xff4fa3];
const PHONE_TORCH = 0xfff6e6;
let lightstickTheme = DEFAULT_LIGHTSTICK_THEME;
let lightstickVersion = 0;

export function normalizeLightstickTheme(value) {
  const text = String(value ?? '').trim().toLowerCase();
  if (LIGHTSTICK_THEMES.some((theme) => theme.id === text)) return text;
  return /^#[0-9a-f]{6}$/.test(text) ? text : DEFAULT_LIGHTSTICK_THEME;
}

// Single colour of a theme, or undefined for the multi-colour themes.
function themeColor(theme) {
  if (theme.startsWith('#')) return parseInt(theme.slice(1), 16);
  return LIGHTSTICK_THEMES.find((entry) => entry.id === theme)?.color;
}

export function getLightstickTheme() {
  return lightstickTheme;
}

// Bumped on every theme change, so painters know to recolour.
export function lightstickThemeVersion() {
  return lightstickVersion;
}

export function setLightstickTheme(value) {
  const next = normalizeLightstickTheme(value);
  if (next !== lightstickTheme) {
    lightstickTheme = next;
    lightstickVersion++;
  }
  return lightstickTheme;
}

// Hex colour of the k-th light-stick; `defaults` are the venue's own colours
// for the mixed theme, where every fifth stick is a phone torch.
export function lightstickColor(k, defaults, theme = lightstickTheme) {
  if (theme === 'rainbow') return RAINBOW[Math.floor(hashUnit(`stick${k}`) * RAINBOW.length)];
  const single = themeColor(theme);
  if (single !== undefined) return single;
  return k % 5 === 0 ? PHONE_TORCH : defaults[k % defaults.length];
}

// Moving-head cue colours under a theme: the venue's own, the rainbow, or the
// theme colour alternating with a paler tint of it.
export function stageWashColors(defaults, theme = lightstickTheme) {
  if (theme === 'rainbow') return RAINBOW;
  const single = themeColor(theme);
  if (single === undefined) return defaults;
  return [single, new THREE.Color(single).lerp(new THREE.Color(0xffffff), 0.45).getHex()];
}

// Returns sync(), which writes lightstickColor(k, defaults) into RGB entry k
// of `attribute` (a BufferAttribute or InstancedMesh.instanceColor) whenever
// the theme has changed since its last call; call it from a frame tick.
export function lightstickPainter(attribute, defaults) {
  let painted = -1;
  const color = new THREE.Color();
  return () => {
    if (painted === lightstickVersion) return false;
    for (let k = 0; k < attribute.count; k++) {
      color.setHex(lightstickColor(k, defaults));
      attribute.setXYZ(k, color.r, color.g, color.b);
    }
    attribute.needsUpdate = true;
    painted = lightstickVersion;
    return true;
  };
}

// Moving-head fixtures with additive beams that sweep and change colour on
// each cue, tinted by the light-stick theme; returns { group, tick(seconds) }.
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
  let palette = colors;
  let paletteVersion = -1;
  const tick = (t) => {
    const cue = Math.floor(t / cueSeconds);
    if (paletteVersion !== lightstickVersion) {
      palette = stageWashColors(colors);
      paletteVersion = lightstickVersion;
    }
    for (const { f, i, beam, lens } of beams) {
      const tilt = 0.55 + 0.3 * Math.sin(t * 0.8 + f.phase);
      const pan = 0.35 * Math.sin(t * 0.55 + f.phase * 1.7);
      const ax = f.dirX * Math.cos(pan) - f.dirZ * Math.sin(pan);
      const az = f.dirX * Math.sin(pan) + f.dirZ * Math.cos(pan);
      beam.rotation.set(-az * tilt, 0, ax * tilt);
      beam.material.color.setHex(palette[(i + cue) % palette.length]);
      lens.material.color.copy(beam.material.color);
    }
  };
  return { group, tick };
}

// Glowing light-sticks and phone torches held up above a deterministic share
// of the seats, coloured by the light-stick theme; returns { points, tick(seconds) }.
export function createLightsticks(placements, { fraction, seed, colors, lift = 1.05, size = 0.22 }) {
  const picked = pickLightsticks(placements, fraction, seed);
  const positions = new Float32Array(picked.length * 3);
  picked.forEach((index, k) => {
    const p = placements[index];
    positions.set([p.x, p.y + lift, p.z], k * 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(picked.length * 3), 3));
  const repaint = lightstickPainter(geometry.getAttribute('color'), colors);
  repaint();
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
  return { points, tick: (t) => { repaint(); material.opacity = 0.7 + 0.25 * Math.sin(t * 3.3); } };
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

// Vertical sky gradient for `scene.background`, from `top` down to `horizon`.
export function skyTexture(top, horizon) {
  return canvasTexture(4, 256, (x, w, h) => {
    const grad = x.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, top);
    grad.addColorStop(0.75, horizon);
    grad.addColorStop(1, horizon);
    x.fillStyle = grad; x.fillRect(0, 0, w, h);
  });
}

// Applies a sky, fog and light preset to the `environment` returned by
// createScene. `sun.shadow` (half-width of the shadowed area round the
// origin) turns on sun shadows; omit it to switch them off.
export function applyAtmosphere(environment, { background, fog, hemisphere, sun, fill }) {
  const { scene, renderer } = environment;
  if (background !== undefined) scene.background = background;
  if (fog) {
    scene.fog.color.set(fog.color);
    [scene.fog.near, scene.fog.far] = fog.range;
    renderer?.setClearColor(fog.color);
  }
  if (hemisphere) {
    environment.hemisphere.color.set(hemisphere.sky);
    environment.hemisphere.groundColor.set(hemisphere.ground);
    environment.hemisphere.intensity = hemisphere.intensity;
  }
  if (sun) {
    const light = environment.sun;
    light.color.set(sun.color);
    light.intensity = sun.intensity;
    light.position.fromArray(sun.position);
    light.castShadow = Boolean(sun.shadow);
    if (sun.shadow) {
      const camera = light.shadow.camera;
      camera.left = camera.bottom = -sun.shadow;
      camera.right = camera.top = sun.shadow;
      camera.near = 1;
      camera.far = light.position.length() + sun.shadow * 2;
      camera.updateProjectionMatrix();
      light.shadow.mapSize.set(2048, 2048);
      light.shadow.bias = -0.0004;
      light.shadow.normalBias = 0.04;
    }
  }
  if (fill) {
    environment.fill.color.set(fill.color);
    environment.fill.intensity = fill.intensity;
  }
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

  // Shadows stay off until a venue's atmosphere sets `sun.castShadow`.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const hemisphere = new THREE.HemisphereLight(0xbfd4ff, 0x1a1410, 1.0);
  scene.add(hemisphere);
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
    environment: { scene, renderer, hemisphere, sun, fill },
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

/* ---------------------------------------------------------------------------
   Concert crowd and performer.  Figures are modelled in metres facing +Z and
   scaled by a venue's `crowd.scale` (scene units per metre).
   ------------------------------------------------------------------------- */

const CROWD_SHIRTS = [
  0x15171c, 0x1d2129, 0x272b33, 0x101114, 0xe8e4dc, 0x394766,
  0x5e2330, 0x2d4a39, 0x4b3f5e, 0x878c96, 0xb8384b, 0xd9b44a,
];
export const CROWD_LIGHTSTICK_COLORS = [0xff4fc8, 0x38d9ff, 0xffc247, 0xfff4e0];
const LIGHTSTICK_SHARE = 0.28;
const TONE = { clothes: 0, skin: 1, hair: 2, legs: 3, glow: 4 };

// `top` is the head-top height above the figure origin: the seat pan for a
// seated figure, the floor for a standing one.
export const CROWD_POSES = {
  seated: { top: 0.99, pivot: 0, bounce: 0, shoulder: [0.2, 0.68, -0.07] },
  standing: { top: 1.73, pivot: 0.45, bounce: 0.05, shoulder: [0.21, 1.4, 0] },
};

// Placement indices given a seated figure: about `occupancy` of the seats,
// never a wheelchair / companion position, a seat flagged as blocked or one
// the venue's `exclude(placement)` rules out.
export function crowdSeatIndices(placements, { occupancy = 0.94, seed = 1, exclude = () => false } = {}) {
  const picked = [];
  placements.forEach((p, i) => {
    if (p.accessible || p.blocked || exclude(p)) return;
    if (hashUnit(`${seed}|${p.sec}-${p.row}-${p.seat}`) < occupancy) picked.push(i);
  });
  return picked;
}

// Jittered standing spots about `spacing` apart filling floor rectangles
// ({ x0, x1, z0, z1, y }), each facing `focus` ({ x, z }) give or take.
export function standingSpots(zones, { spacing, focus, density = 0.9, seed = 1 }) {
  const spots = [];
  zones.forEach((zone, k) => {
    const nx = Math.max(1, Math.floor((zone.x1 - zone.x0) / spacing));
    const nz = Math.max(1, Math.floor((zone.z1 - zone.z0) / spacing));
    const sx = (zone.x1 - zone.x0) / nx, sz = (zone.z1 - zone.z0) / nz;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const key = `${seed}|${k}|${i}|${j}`;
        if (hashUnit(`o${key}`) >= density) continue;
        const x = zone.x0 + (i + 0.5 + (hashUnit(`x${key}`) - 0.5) * 0.6) * sx;
        const z = zone.z0 + (j + 0.5 + (hashUnit(`z${key}`) - 0.5) * 0.6) * sz;
        const yaw = Math.atan2(focus.x - x, focus.z - z) + (hashUnit(`r${key}`) - 0.5) * 0.6;
        spots.push({ x, y: zone.y ?? 0, z, yaw });
      }
    }
  });
  return spots;
}

// Indices of `figures` ({ x, z, top }) blocking the sight line from `eye` to
// `target`: within `radius` of it on plan, between the two, and with the
// head top above the line.
export function sightlineBlockers(figures, eye, target, radius) {
  const dx = target.x - eye.x, dz = target.z - eye.z;
  const length2 = dx * dx + dz * dz || 1;
  const blockers = [];
  figures.forEach((f, i) => {
    const t = ((f.x - eye.x) * dx + (f.z - eye.z) * dz) / length2;
    if (t <= 0 || t >= 1) return;
    const ox = eye.x + dx * t - f.x, oz = eye.z + dz * t - f.z;
    if (ox * ox + oz * oz > radius * radius) return;
    if (f.top > eye.y + (target.y - eye.y) * t) blockers.push(i);
  });
  return blockers;
}

function figurePart(geometry, tone, [x, y, z]) {
  geometry.deleteAttribute('uv');
  geometry.translate(x, y, z);
  const count = geometry.attributes.position.count;
  geometry.setAttribute('aTone', new THREE.Float32BufferAttribute(new Float32Array(count).fill(tone), 1));
  return geometry;
}

const BOX_FACES = ['+x', '-x', '+y', '-y', '+z', '-z'];

// Box without the faces listed in `hidden` (e.g. '-y' for one resting on
// something), keeping only the vertices its remaining faces use.
function figureBox(w, h, d, tone, at, hidden = []) {
  const box = new THREE.BoxGeometry(w, h, d);
  const index = [];
  BOX_FACES.forEach((face, k) => {
    if (!hidden.includes(face)) index.push(...box.index.array.slice(k * 6, k * 6 + 6));
  });
  box.setIndex(index);
  box.clearGroups();
  return figurePart(mergeVertices(box.toNonIndexed()), tone, at);
}

// Block head (no underside) with hair over the crown, the back and the top
// of the sides.
function figureHead(radius, at) {
  const head = figureBox(radius * 1.7, radius * 2.1, radius * 1.85, TONE.skin, [0, 0, 0], ['-y']);
  const p = head.attributes.position, n = head.attributes.normal, tone = head.attributes.aTone;
  for (let i = 0; i < p.count; i++) {
    if (n.getZ(i) < -0.5 || n.getY(i) > 0.5 || (p.getY(i) > 0 && n.getZ(i) < 0.5)) tone.setX(i, TONE.hair);
  }
  head.translate(...at);
  return head;
}

function figureGeometry(name) {
  const parts = name === 'seated'
    ? [
      figureBox(0.36, 0.14, 0.44, TONE.legs, [0, 0.07, 0.12], ['-y', '-z']),
      figureBox(0.4, 0.58, 0.24, TONE.clothes, [0, 0.43, -0.07], ['-y']),
      figureHead(0.12, [0, 0.86, -0.05]),
    ]
    : [
      figureBox(0.34, 0.84, 0.2, TONE.legs, [0, 0.42, 0], ['-y', '+y']),
      figureBox(0.42, 0.6, 0.25, TONE.clothes, [0, 1.14, 0], ['-y']),
      figureHead(0.125, [0, 1.6, 0.01]),
    ];
  return mergeGeometries(parts);
}

// A right arm raised from the shoulder holding a glowing light-stick.
function raisedArmGeometry([x, y, z]) {
  return mergeGeometries([
    figureBox(0.085, 0.52, 0.085, TONE.skin, [x, y + 0.26, z], ['-y']),
    figureBox(0.045, 0.24, 0.045, TONE.glow, [x, y + 0.62, z], ['-y']),
  ]);
}

const glsl = (n) => n.toFixed(4);

// Lambert material whose vertex shader paints skin, hair and trousers by the
// `aTone` attribute and, while `uSway` is up, sways each figure (and waves
// its raised arm about `shoulder`) on a per-instance phase.
function crowdMaterial(uniforms, { pivot, bounce, shoulder = null }) {
  const material = new THREE.MeshLambertMaterial();
  const wave = shoulder ? `{
      vec2 pivot = vec2(${glsl(shoulder[0])}, ${glsl(shoulder[1])});
      float a = -0.3 - 0.25 * sin(uTime * 2.6 + crowdPhase);
      transformed.xy = pivot + mat2(cos(a), sin(a), -sin(a), cos(a)) * (transformed.xy - pivot);
    }` : '';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uSway = uniforms.uSway;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aTone;
uniform float uTime;
uniform float uSway;
varying float vGlow;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
float crowdSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
float crowdPhase = crowdSeed * 6.2832;
${wave}
transformed.x += sin(uTime * 1.8 + crowdPhase) * uSway * 0.12 * max(0.0, transformed.y - ${glsl(pivot)});
transformed.y += uSway * ${glsl(bounce)} * max(0.0, sin(uTime * 4.2 + crowdPhase));
vGlow = step(3.5, aTone);
if (aTone > 0.5 && aTone < 1.5) vColor.rgb = mix(vec3(0.78, 0.5, 0.33), vec3(0.3, 0.16, 0.09), crowdSeed);
else if (aTone > 1.5 && aTone < 2.5) vColor.rgb = vec3(0.012, 0.01, 0.009);
else if (aTone > 2.5 && aTone < 3.5) vColor.rgb = vec3(0.025, 0.027, 0.035);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow * vColor.rgb * 1.5;');
  };
  material.customProgramCacheKey = () => `crowd|${pivot}|${bounce}|${shoulder}`;
  return material;
}

// Cylinder of radius `r` from point a to point b, painted `color`.
function limb(a, b, r, color, segments = 6) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const dir = B.clone().sub(A);
  const geometry = new THREE.CylinderGeometry(r, r, dir.length(), segments);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  geometry.translate(...A.add(B).multiplyScalar(0.5).toArray());
  return painted(geometry, color);
}

function painted(geometry, color) {
  geometry.deleteAttribute('uv');
  const c = new THREE.Color(color);
  const count = geometry.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([c.r, c.g, c.b], i * 3);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry.index ? geometry.toNonIndexed() : geometry;
}

const at = (geometry, x, y, z) => geometry.translate(x, y, z);

// Low-poly singer standing on the stage at { x, y, z } facing `yaw`, holding
// a microphone; `turn` slowly turns them round a centre stage.  Returns
// { group, tick(seconds, showOn) }.
export function createPerformer({ x, y, z, yaw = 0, scale = 1, turn = false }) {
  const SKIN = 0xd9a07a, HAIR = 0x15100d, JACKET = 0xd6b25c, TROUSERS = 0x1a1d2b, BOOTS = 0x0b0b0d;
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.25 });
  const root = new THREE.Group();
  root.name = 'performer';
  root.position.set(x, y, z);
  root.scale.setScalar(scale);
  const turner = new THREE.Group();
  turner.rotation.y = yaw;
  const figure = new THREE.Group();
  const shoulderL = [-0.22, 1.42, 0], elbowL = [-0.26, 1.16, 0.12], handL = [-0.07, 1.47, 0.2];
  const body = new THREE.Mesh(mergeGeometries([
    ...[-1, 1].flatMap((s) => [
      limb([s * 0.09, 0.1, 0], [s * 0.1, 0.88, 0], 0.07, TROUSERS),
      painted(at(new THREE.BoxGeometry(0.13, 0.1, 0.24), s * 0.09, 0.05, 0.04), BOOTS),
    ]),
    painted(at(new THREE.CylinderGeometry(0.2, 0.15, 0.62, 8), 0, 1.16, 0), JACKET),
    limb([0, 1.44, 0], [0, 1.52, 0.01], 0.05, SKIN),
    painted(at(new THREE.IcosahedronGeometry(0.115, 1), 0, 1.6, 0.01), SKIN),
    painted(at(new THREE.IcosahedronGeometry(0.122, 1).scale(1, 0.9, 1), 0, 1.64, -0.015), HAIR),
    limb(shoulderL, elbowL, 0.045, JACKET),
    limb(elbowL, handL, 0.04, SKIN),
    limb(handL, [-0.03, 1.55, 0.2], 0.018, BOOTS),
    painted(at(new THREE.IcosahedronGeometry(0.03, 1), -0.03, 1.56, 0.2), 0xc9ccd2),
  ]), material);
  const armPivot = new THREE.Group();
  armPivot.position.set(0.22, 1.42, 0);
  armPivot.add(new THREE.Mesh(mergeGeometries([
    limb([0, 0, 0], [0, -0.3, 0], 0.045, JACKET),
    limb([0, -0.3, 0], [0, -0.56, 0.02], 0.04, SKIN),
  ]), material));
  figure.add(body, armPivot);
  turner.add(figure);

  const spotMat = new THREE.MeshBasicMaterial({
    color: 0xfff1d0, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const spot = new THREE.Mesh(new THREE.CircleGeometry(0.9, 24), spotMat);
  spot.rotation.x = -Math.PI / 2;
  spot.position.y = 0.015;
  const beam = createLightBeam(0xfff1d6, 9, 1.0, 0.07);
  beam.position.y = 9;
  root.add(spot, beam, turner);

  const tick = (t, show = false) => {
    figure.position.y = 0.02 * Math.abs(Math.sin(t * 2.2));
    figure.rotation.z = 0.035 * Math.sin(t * 1.1);
    armPivot.rotation.z = 0.5 + 0.45 * (0.5 + 0.5 * Math.sin(t * 0.9));
    armPivot.rotation.x = -0.4 * Math.sin(t * 0.6);
    turner.rotation.y = yaw + (turn ? t * 0.22 : 0.25 * Math.sin(t * 0.35));
    beam.visible = show;
    spotMat.opacity = show ? 0.45 : 0.22;
  };
  tick(0);
  return { group: root, tick };
}

// Stylised audience on the seats and standing floors of a built venue model
// plus a singer on its stage.  `model.crowd` carries the venue data:
// { scale, seatY, occupancy, seed, standing: { zones, spacing, focus },
//   performer: { x, y, z, yaw, turn, deck } } — `deck` ({ x0, x1, z0, z1, top })
// is drawn under the singer while the venue's show group is hidden.
export function createConcertCrowd({ placements, crowd: spec = {}, stage, showGroup }) {
  const scale = spec.scale ?? 1;
  const seatY = spec.seatY ?? 0.3 * scale;
  const group = new THREE.Group();
  group.name = 'concert-crowd';
  const uniforms = { uTime: { value: 0 }, uSway: { value: 0 } };

  const figures = [];
  const seatFigure = new Int32Array(placements.length).fill(-1);
  for (const i of crowdSeatIndices(placements, spec)) {
    const p = placements[i];
    seatFigure[i] = figures.length;
    figures.push({ x: p.x, y: p.y + seatY, z: p.z, yaw: p.yaw, pose: 'seated' });
  }
  const standing = spec.standing
    ? standingSpots(spec.standing.zones, { ...spec.standing, spacing: spec.standing.spacing ?? 0.7 * scale })
    : [];
  for (const s of standing) figures.push({ ...s, pose: 'standing' });
  figures.forEach((f, i) => {
    f.top = f.y + CROWD_POSES[f.pose].top * scale;
    f.shirt = new THREE.Color(CROWD_SHIRTS[Math.floor(hashUnit(`shirt${i}`) * CROWD_SHIRTS.length)]);
  });

  const slots = new Array(figures.length);
  const meshes = [], armMeshes = [];
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3();
  const S = new THREE.Vector3(scale, scale, scale), UP = new THREE.Vector3(0, 1, 0);
  for (const [name, pose] of Object.entries(CROWD_POSES)) {
    const members = [];
    figures.forEach((f, i) => { if (f.pose === name) members.push(i); });
    if (!members.length) continue;
    const raised = members.filter((i) => hashUnit(`arm${i}`) < LIGHTSTICK_SHARE);
    const body = new THREE.InstancedMesh(figureGeometry(name), crowdMaterial(uniforms, pose), members.length);
    const arms = new THREE.InstancedMesh(raisedArmGeometry(pose.shoulder), crowdMaterial(uniforms, pose), Math.max(1, raised.length));
    arms.count = raised.length;
    const place = (mesh, index, f) => {
      mesh.setMatrixAt(index, M.compose(V.set(f.x, f.y, f.z), Q.setFromAxisAngle(UP, f.yaw), S));
    };
    members.forEach((i, k) => {
      place(body, k, figures[i]);
      body.setColorAt(k, figures[i].shirt);
      slots[i] = { body, index: k };
    });
    const stick = new THREE.Color();
    raised.forEach((i, k) => {
      place(arms, k, figures[i]);
      arms.setColorAt(k, stick.setHex(CROWD_LIGHTSTICK_COLORS[k % CROWD_LIGHTSTICK_COLORS.length]));
      slots[i].arms = arms; slots[i].armIndex = k;
    });
    for (const mesh of [body, arms]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.userData.baseMatrices = mesh.instanceMatrix.array.slice();
      mesh.name = `crowd-${name}${mesh === arms ? '-arms' : ''}`;
    }
    arms.visible = false;
    meshes.push(body, arms);
    armMeshes.push(arms);
    group.add(body, arms);
  }

  const setMatrixVisible = (mesh, index, visible) => {
    const array = mesh.instanceMatrix.array, offset = index * 16;
    if (visible) array.set(mesh.userData.baseMatrices.subarray(offset, offset + 16), offset);
    else array.fill(0, offset, offset + 16);
    mesh.instanceMatrix.needsUpdate = true;
  };
  const setFigureVisible = (i, visible) => {
    const slot = slots[i];
    setMatrixVisible(slot.body, slot.index, visible);
    if (slot.arms) setMatrixVisible(slot.arms, slot.armIndex, visible);
  };

  let hidden = [];
  // Clears the chosen seat (placement `index`, or -1) of its figure and,
  // given a seat `view` ({ cameraPosition, target }), every figure blocking
  // its sight line to the stage.
  function setFocus(index = -1, view = null) {
    for (const i of hidden) setFigureVisible(i, true);
    hidden = [];
    if (index >= 0 && seatFigure[index] >= 0) hidden.push(seatFigure[index]);
    if (view) hidden.push(...sightlineBlockers(figures, view.cameraPosition, view.target, 0.32 * scale));
    for (const i of hidden) setFigureVisible(i, false);
    return hidden.slice();
  }

  // Tints the figure on placement `index` while its seat is highlighted.
  function highlight(index, color = null) {
    const i = index >= 0 ? seatFigure[index] : -1;
    if (i < 0) return;
    const { body, index: k } = slots[i];
    body.setColorAt(k, color ?? figures[i].shirt);
    body.instanceColor.needsUpdate = true;
  }

  let performerSpec = spec.performer;
  if (!performerSpec && stage) {
    const bounds = new THREE.Box3().setFromObject(stage);
    const centre = bounds.getCenter(new THREE.Vector3());
    performerSpec = { x: centre.x, y: bounds.max.y, z: centre.z };
  }
  const performer = performerSpec ? createPerformer({ scale, ...performerSpec }) : null;
  if (performer) group.add(performer.group);
  let deck = null;
  if (performerSpec?.deck) {
    const { x0, x1, z0, z1, top } = performerSpec.deck;
    deck = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, top, z1 - z0),
      new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.6 }));
    deck.position.set((x0 + x1) / 2, top / 2, (z0 + z1) / 2);
    group.add(deck);
  }

  // Light-stick colours live in each arm mesh's instanceColor and follow the
  // shared light-stick theme, repainted by `showTicks` while the show is on.
  const lightsticks = armMeshes.filter((arms) => arms.instanceColor).map((arms) => arms.instanceColor);
  const showTicks = [];
  for (const attr of lightsticks) { const sync = lightstickPainter(attr, CROWD_LIGHTSTICK_COLORS); sync(); showTicks.push(sync); }

  addFrameHook(group, () => {
    const t = performance.now() / 1000;
    const show = !!showGroup?.visible;
    uniforms.uTime.value = t;
    uniforms.uSway.value += ((show ? 1 : 0) - uniforms.uSway.value) * 0.06;
    for (const arms of armMeshes) arms.visible = show && arms.count > 0;
    performer?.tick(t, show);
    if (deck) deck.visible = !show;
    if (show) for (const tick of showTicks) tick(t);
  });

  return {
    group,
    figures,
    seatFigure,
    seatedCount: figures.length - standing.length,
    standingCount: standing.length,
    performer: performerSpec ?? null,
    meshes,
    lightsticks,
    showTicks,
    setFocus,
    highlight,
  };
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
  return ground;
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
