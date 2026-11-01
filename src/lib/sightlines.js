// Deterministic obstructed-view checks.  Each venue describes a layout's
// show (effects-on) set-up as a sightline model:
//   · stage: { x, z, w, d, top } — performance deck, w along x and d along z
//   · screens: [{ x, y, z, w, h, yaw }] — LED faces as built by createScreen
//     (facing +Z before the yaw), used both as targets and as obstructions
//   · obstructions: [{ kind, x, y, z, w, h, d, yaw? }] — boxes centred on x/y/z
//   · ceilings: [{ kind, height(x, z) }] — surfaces (null where open) that block
//     anything above them
// Rays run from a seated eye to sample points on the stage and the screens;
// a seat's warning is based on how many of them pass through an obstruction.

// Matches the seated camera height used by getSeatView in scene.js.
export const EYE_HEIGHT = 1.28;
// Sample height above the deck: a standing performer's chest.
export const PERFORMER_HEIGHT = 1.2;
export const STAGE_SAMPLES = { across: 4, deep: 3 };
// Share of the stage samples hidden before a seat counts as partial, then
// as restricted; share of the best visible screen hidden for a partial view.
export const THRESHOLDS = { stagePartial: 1 / 6, stageRestricted: 1 / 2, screenPartial: 0.4 };
export const OBSTRUCTION_KINDS = ['plan', 'speaker', 'truss', 'screen', 'mixDesk', 'roof'];

const SCREEN_DEPTH = 0.3;
const CEILING_SAMPLES = 12;
const EPSILON = 1e-6;

// Box for an LED screen's dark backing panel (see createScreen in scene.js).
export function screenBox(screen) {
  const yaw = screen.yaw ?? 0;
  const back = SCREEN_DEPTH / 2 + 0.01;
  return {
    kind: 'screen',
    x: screen.x - Math.sin(yaw) * back,
    y: screen.y,
    z: screen.z - Math.cos(yaw) * back,
    w: screen.w + 0.3,
    h: screen.h + 0.3,
    d: SCREEN_DEPTH,
    yaw,
  };
}

// Boxes for lighting trusses from a show rig ({ trusses, fixtures }): the
// 0.5 m box truss and the moving heads hung under it.
export function rigBoxes(rig) {
  const boxes = rig.trusses.map(({ x0, z0, x1, z1, y }) => ({
    kind: 'truss', x: (x0 + x1) / 2, y, z: (z0 + z1) / 2,
    w: 0.5, h: 0.5, d: Math.hypot(x1 - x0, z1 - z0) + 0.5, yaw: Math.atan2(x1 - x0, z1 - z0),
  }));
  for (const f of rig.fixtures) boxes.push({ kind: 'truss', x: f.x, y: f.y - 0.5, z: f.z, w: 0.45, h: 0.5, d: 0.45 });
  return boxes;
}

function compileBox(box, screenIndex = -1) {
  const yaw = box.yaw ?? 0;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const hx = box.w / 2, hy = box.h / 2, hz = box.d / 2;
  const ex = Math.abs(c) * hx + Math.abs(s) * hz, ez = Math.abs(s) * hx + Math.abs(c) * hz;
  return {
    kind: box.kind, screenIndex, x: box.x, y: box.y, z: box.z, c, s, hx, hy, hz,
    min: [box.x - ex, box.y - hy, box.z - ez], max: [box.x + ex, box.y + hy, box.z + ez],
  };
}

function screenPoints(screen) {
  const yaw = screen.yaw ?? 0;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const offsets = [[0, 0], [-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]];
  return offsets.map(([u, v]) => [screen.x + c * u * screen.w, screen.y + v * screen.h, screen.z - s * u * screen.w]);
}

// Performer sample points spread over the stage deck, inset from its edges.
export function stagePoints(stage, { across, deep } = STAGE_SAMPLES) {
  const points = [];
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < deep; j++) {
      points.push([
        stage.x + ((i + 0.5) / across - 0.5) * stage.w * 0.85,
        stage.top + PERFORMER_HEIGHT,
        stage.z + ((j + 0.5) / deep - 0.5) * stage.d * 0.85,
      ]);
    }
  }
  return points;
}

// Bilinear lookup of an expensive height function `fn(x, z)` (null where
// open) sampled every `step` over a rectangle, built on first use.  Cells
// with an open corner read as open.
export function heightGrid(fn, { x0, x1, z0, z1, step }) {
  const nx = Math.ceil((x1 - x0) / step) + 1, nz = Math.ceil((z1 - z0) / step) + 1;
  let grid = null;
  return (x, z) => {
    const u = (x - x0) / step, v = (z - z0) / step;
    if (u < 0 || v < 0 || u >= nx - 1 || v >= nz - 1) return null;
    if (!grid) {
      grid = new Float64Array(nx * nz);
      for (let j = 0; j < nz; j++) {
        for (let i = 0; i < nx; i++) grid[j * nx + i] = fn(x0 + i * step, z0 + j * step) ?? NaN;
      }
    }
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
    const k = j * nx + i;
    const h = (grid[k] * (1 - fu) + grid[k + 1] * fu) * (1 - fv) + (grid[k + nx] * (1 - fu) + grid[k + nx + 1] * fu) * fv;
    return Number.isNaN(h) ? null : h;
  };
}

// Precomputes sample points and box frames; reuse the result for every seat.
export function compileSightlines(model) {
  const screens = model.screens.map((screen) => ({
    ...screen,
    nx: Math.sin(screen.yaw ?? 0),
    nz: Math.cos(screen.yaw ?? 0),
    points: screenPoints(screen),
  }));
  return {
    stagePoints: stagePoints(model.stage),
    screens,
    boxes: [
      ...model.obstructions.map((box) => compileBox(box)),
      ...model.screens.map((screen, index) => compileBox(screenBox(screen), index)),
    ],
    ceilings: model.ceilings ?? [],
  };
}

function hitsBox(a, b, box) {
  for (let k = 0; k < 3; k++) {
    if (Math.max(a[k], b[k]) < box.min[k] || Math.min(a[k], b[k]) > box.max[k]) return false;
  }
  const ax = a[0] - box.x, az = a[2] - box.z, bx = b[0] - box.x, bz = b[2] - box.z;
  const span = { t0: EPSILON, t1: 1 - EPSILON };
  return clipSlab(span, box.c * ax - box.s * az, box.c * bx - box.s * bz, box.hx) &&
    clipSlab(span, a[1] - box.y, b[1] - box.y, box.hy) &&
    clipSlab(span, box.s * ax + box.c * az, box.s * bx + box.c * bz, box.hz);
}

// Narrows span.t0..t1 to where p0 → p1 lies within ±half; false once empty.
function clipSlab(span, p0, p1, half) {
  const d = p1 - p0;
  if (Math.abs(d) < 1e-12) return Math.abs(p0) <= half;
  let near = (-half - p0) / d, far = (half - p0) / d;
  if (near > far) [near, far] = [far, near];
  if (near > span.t0) span.t0 = near;
  if (far < span.t1) span.t1 = far;
  return span.t0 <= span.t1;
}

function hitsCeiling(a, b, ceiling) {
  for (let i = 1; i < CEILING_SAMPLES; i++) {
    const t = i / CEILING_SAMPLES;
    const y = a[1] + (b[1] - a[1]) * t;
    const h = ceiling.height(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t);
    if (h !== null && y > h) return true;
  }
  return false;
}

// Kinds blocking the sight line from `eye` to `target` (empty when clear).
function blockers(eye, target, compiled, ownScreen = -1) {
  const kinds = new Set();
  for (const box of compiled.boxes) {
    if (box.screenIndex >= 0 && box.screenIndex === ownScreen) continue;
    if (!kinds.has(box.kind) && hitsBox(eye, target, box)) kinds.add(box.kind);
  }
  for (const ceiling of compiled.ceilings) {
    if (!kinds.has(ceiling.kind) && hitsCeiling(eye, target, ceiling)) kinds.add(ceiling.kind);
  }
  return kinds;
}

function tally(eye, targets, compiled, ownScreen) {
  const counts = new Map();
  let blocked = 0;
  for (const target of targets) {
    const kinds = blockers(eye, target, compiled, ownScreen);
    if (!kinds.size) continue;
    blocked++;
    for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }
  return { fraction: blocked / targets.length, counts };
}

// Sight-line assessment for a seat placement ({ x, y, z, restricted? }):
//   level   'clear' | 'partial' | 'restricted'
//   stage   share of stage samples hidden
//   screen  share hidden on the best screen facing the seat (1 when no
//           screen faces it, null when the layout has no screens)
//   causes  obstruction kinds behind the warning, most frequent first
export function assessSeat(placement, compiled) {
  const eye = [placement.x, placement.y + EYE_HEIGHT, placement.z];
  const stage = tally(eye, compiled.stagePoints, compiled, -1);

  let screen = null;
  compiled.screens.forEach((s, index) => {
    if ((eye[0] - s.x) * s.nx + (eye[2] - s.z) * s.nz <= 0) return;
    const result = tally(eye, s.points, compiled, index);
    if (!screen || result.fraction < screen.fraction) screen = result;
  });
  // Every screen faces away: the seat sees only their backs.
  if (!screen && compiled.screens.length) screen = { fraction: 1, counts: new Map([['screen', 1]]) };

  const stageWarn = stage.fraction >= THRESHOLDS.stagePartial - EPSILON;
  const screenWarn = !!screen && screen.fraction >= THRESHOLDS.screenPartial - EPSILON;
  const level = placement.restricted || stage.fraction >= THRESHOLDS.stageRestricted - EPSILON
    ? 'restricted'
    : stageWarn || screenWarn ? 'partial' : 'clear';

  // Seats the official plan marks as restricted view lead with that note.
  const counts = new Map(placement.restricted ? [['plan', Infinity]] : []);
  for (const [use, source] of [[stageWarn, stage], [screenWarn, screen]]) {
    if (!use) continue;
    for (const [kind, n] of source.counts) counts.set(kind, (counts.get(kind) ?? 0) + n);
  }
  const causes = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a) ||
    OBSTRUCTION_KINDS.indexOf(a) - OBSTRUCTION_KINDS.indexOf(b));

  return { level, stage: stage.fraction, screen: screen?.fraction ?? null, causes };
}

// Lazily assesses seats by placement index and caches the results.
export function createSightlineCache(placements, model) {
  const compiled = model ? compileSightlines(model) : null;
  const results = new Map();
  return {
    get(index) {
      if (!compiled || !placements[index]) return null;
      if (!results.has(index)) results.set(index, assessSeat(placements[index], compiled));
      return results.get(index);
    },
  };
}
