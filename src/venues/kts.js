// Kai Tak Stadium (啟德主場館) — fixed stadium seating bowl built from the seat
// positions printed on misc/kts/stadium_seating_plan.pdf. Level 2 has the inset
// north blocks 101-110 and sections 201-203 and 212-240; Level 5 has 39 blocks
// numbered from 501 at the north-west end, each with lower rows A-M (A-J where a
// vomitory cuts through) and upper rows AA-QQ. Seat numbers run continuously
// around each stand exactly as printed, and WX marks wheelchair/companion places.
// The interior follows photos of the bowl: a crimson / navy / purple / magenta
// seat mosaic, the lit L3 suite ring with pink LED ribbons, the glass curtain
// wall over the south stand, two end videoboards and the retractable roof on
// white trusses.
import * as THREE from 'three';
import {
  addFrameHook, addGround, applyAtmosphere, canvasTexture, createBoxInstances, createLightsticks, createMovingHeads,
  createScreen, createSeatInstances, createTrusses, createTubeInstances, driveShow, fillProfileGaps, hangTruss,
  hashUnit, labelTexture, mosaicColor, profileStripGeo, radialBins, skyTexture, terraceRings,
} from '../scene.js';
import { heightGrid, rigBoxes } from '../lib/sightlines.js';
import {
  KTS_BOWL_FRONT,
  KTS_GATE_TABLES,
  KTS_PLAN_CENTER,
  KTS_SEAT_RUNS,
} from './kts-seat-data.js';

export { KTS_GATE_TABLES };

// Scene units per PDF point; the printed seat pitch (1.8 pt) becomes ~0.22 units.
const PLAN_SCALE = 0.12;

// Upper-gate labels use the large variant of the shared label texture.
const GATE_LABEL = { font: '900 112px system-ui', subFont: '600 34px system-ui', subColor: '#d3dcec', textY: 126 };
const SECTION_LABEL = { width: 256, height: 128, font: '900 76px system-ui', textY: 90, subY: 124 };

// Row letters printed on the plan, front to back. I, O and U are never used,
// and the double-letter rows skip WW and XX (WX is the accessible row code).
export const KTS_ROW_LABELS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M', 'N', 'P', 'Q',
  'R', 'S', 'T', 'V', 'W', 'X', 'Y', 'Z',
  'AA', 'BB', 'CC', 'DD', 'EE', 'FF', 'GG', 'HH', 'JJ', 'KK', 'LL', 'MM', 'NN',
  'PP', 'QQ', 'RR', 'SS', 'TT', 'VV', 'YY',
];
export const KTS_ACCESSIBLE_ROW = 'WX';

// Totals printed in the BOWL SEAT / COMPANION / WHEELCHAIR tables beside every
// L1/L2/L5 gate. Loge boxes, VS suites and media desks are not part of them.
export const KTS_PDF_TOTALS = {
  bowl: 47459,
  companion: 512,
  wheelchair: 512,
  fixed: 48483,
};

export const KTS_GATES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K'];

const ROW_INDEX = new Map(KTS_ROW_LABELS.map((row, index) => [row, index]));

const TIERS = {
  inner: { name: 'Inner Bowl', color: '#d92b9b', shade: 0.9 },
  lower: { name: 'Lower Level', color: '#a93694', shade: 0.82 },
  upper: { name: 'Upper Level', color: '#a88bc8', shade: 0.72 },
};
const ACCESSIBLE = { name: 'Wheelchair / companion position', color: '#31b85b' };

// Every tier is fitted with the same random mosaic of crimson, orange-red,
// navy, purple and magenta seats.
export const KTS_SEAT_MOSAIC = [
  { color: '#c4283a', weight: 0.3 },
  { color: '#e0553a', weight: 0.12 },
  { color: '#1f2f6e', weight: 0.25 },
  { color: '#5a3592', weight: 0.18 },
  { color: '#a8326e', weight: 0.15 },
];

function tierFor(id) {
  if (id >= 500) return TIERS.upper;
  if (id < 200) return TIERS.inner;
  return TIERS.lower;
}

export const KTS_SECTION_IDS = Object.keys(KTS_SEAT_RUNS).map(Number).sort((a, b) => a - b);

function runSeats(runs = []) {
  return runs.flatMap(([first, last]) => Array.from({ length: last - first + 1 }, (_, i) => first + i));
}

export const KTS_SECTIONS = KTS_SECTION_IDS.map((id) => {
  const tier = tierFor(id);
  const rows = Object.keys(KTS_SEAT_RUNS[id])
    .filter((row) => row !== KTS_ACCESSIBLE_ROW)
    .sort((a, b) => ROW_INDEX.get(a) - ROW_INDEX.get(b));
  return { id, tier: tier.name, color: tier.color, rows, gate: KTS_GATE_TABLES[id] };
});

const SECTION_BY_ID = new Map(KTS_SECTIONS.map((section) => [section.id, section]));

export function ktsSection(id) {
  return SECTION_BY_ID.get(Number(id)) || null;
}

export function ktsRowLabels(sectionId) {
  return ktsSection(sectionId)?.rows.slice() || [];
}

function sectionRuns(sectionId, row) {
  const section = ktsSection(sectionId);
  if (!section) return [];
  return KTS_SEAT_RUNS[section.id][String(row).toUpperCase()] || [];
}

export function ktsSeatNumbers(sectionId, row) {
  return runSeats(sectionRuns(sectionId, row)).sort((a, b) => a - b);
}

export function ktsSeatCount(sectionId, row) {
  return runSeats(sectionRuns(sectionId, row)).length;
}

export function ktsSeatExists(sectionId, row, seat) {
  const number = Number(seat);
  if (!Number.isInteger(number)) return false;
  return sectionRuns(sectionId, row).some(([first, last]) => number >= first && number <= last);
}

export function ktsSectionTotals(sectionId) {
  const section = ktsSection(sectionId);
  if (!section) return null;
  return {
    bowl: section.rows.reduce((sum, row) => sum + ktsSeatCount(section.id, row), 0),
    accessible: ktsSeatCount(section.id, KTS_ACCESSIBLE_ROW),
  };
}

export function ktsSeatTotal() {
  return KTS_SECTION_IDS.reduce((total, id) => total + ktsSectionTotals(id).bowl, 0);
}

export function ktsAccessibleTotal() {
  return KTS_SECTION_IDS.reduce((total, id) => total + ktsSectionTotals(id).accessible, 0);
}

// Printed seat centre on the PDF page for a section/row/seat, or null.
export function ktsSeatPosition(sectionId, row, seat) {
  const number = Number(seat);
  for (const [first, last, x0, y0, x1, y1] of sectionRuns(sectionId, row)) {
    if (number < first || number > last) continue;
    const t = last === first ? 0 : (number - first) / (last - first);
    return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t };
  }
  return null;
}

export function ktsScenePoint(x, y) {
  return {
    x: (x - KTS_PLAN_CENTER[0]) * PLAN_SCALE,
    z: (y - KTS_PLAN_CENTER[1]) * PLAN_SCALE,
  };
}

// Level 2 rakes from the field edge; Level 5 starts above the concourse and
// steps up again across the cross-aisle between rows M and AA.
export function ktsRowHeight(sectionId, row) {
  const index = ROW_INDEX.get(String(row).toUpperCase());
  if (index === undefined) return null;
  if (tierFor(Number(sectionId)) === TIERS.upper) {
    const upperIndex = index >= ROW_INDEX.get('AA') ? index - ROW_INDEX.get('AA') + 13 : index;
    return 9.6 + upperIndex * 0.21 + (upperIndex >= 13 ? 0.35 : 0);
  }
  return 0.8 + index * 0.17;
}

// Seats face the nearest point of the bowl front, which keeps straight stands
// square to the field and corner wedges turned toward the corner flag.
function facingYaw(x, y) {
  const fx = Math.min(Math.max(x, KTS_BOWL_FRONT.left), KTS_BOWL_FRONT.right);
  const fy = Math.min(Math.max(y, KTS_BOWL_FRONT.top), KTS_BOWL_FRONT.bottom);
  let dx = fx - x;
  let dy = fy - y;
  if (dx === 0 && dy === 0) {
    dx = KTS_PLAN_CENTER[0] - x;
    dy = KTS_PLAN_CENTER[1] - y;
  }
  return Math.atan2(dx, dy);
}

export function ktsPlacements() {
  const placements = [];
  for (const section of KTS_SECTIONS) {
    const tier = tierFor(section.id);
    const rows = [...section.rows, KTS_ACCESSIBLE_ROW];
    for (const row of rows) {
      const accessible = row === KTS_ACCESSIBLE_ROW;
      for (const [first, last, x0, y0, x1, y1, besideRow] of sectionRuns(section.id, row)) {
        const height = accessible
          ? ktsRowHeight(section.id, besideRow) + 0.08
          : ktsRowHeight(section.id, row);
        for (let seat = first; seat <= last; seat++) {
          const t = last === first ? 0 : (seat - first) / (last - first);
          const px = x0 + (x1 - x0) * t;
          const py = y0 + (y1 - y0) * t;
          placements.push({
            ...ktsScenePoint(px, py),
            y: height,
            yaw: facingYaw(px, py),
            sec: section.id,
            row,
            seat,
            tier: tier.name,
            zone: accessible ? ACCESSIBLE.name : `${tier.name} · ${section.id}`,
            color: accessible ? ACCESSIBLE.color : mosaicColor(KTS_SEAT_MOSAIC, `${section.id}-${row}-${seat}`),
            accessible,
            alt: accessible ? 0 : ROW_INDEX.get(row) % 2,
          });
        }
      }
    }
  }
  return placements;
}

// The facade and fixed roof are one pearl-like shell: it rises almost
// vertically from the podium and rolls over into a flat crown that stops at the
// 87 m × 141 m retractable opening over the pitch. `h` runs 0 (podium) → 1
// (opening edge) across the shell; plan x is the stadium's long north-south
// axis with the South Stand at -x, so the panels slide east-west along ±z.
const METRE = PLAN_SCALE / 0.28;
export const KTS_ROOF = {
  base: { a: 65, b: 49, power: 2.8, y: 4.5 },
  opening: { a: 70.5 * METRE, b: 43.5 * METRE, power: 8 },
  crownY: 60 * METRE,
  profile: 2.6,
  // The 20 m-deep east-west main trusses carry the panel rails and land on
  // concrete cores hidden behind the upper stands.
  trussX: 70.5 * METRE + 0.7,
  trussHalfSpan: 40.5,
  trussDepth: 20 * METRE,
};

const TRUSS_END_DEPTH = 1.6;

function mix(a, b, t) {
  return a + (b - a) * t;
}

export function ktsRoofRing(h) {
  const { base, opening, crownY, profile } = KTS_ROOF;
  return {
    a: mix(base.a, opening.a, h),
    b: mix(base.b, opening.b, h),
    power: mix(base.power, opening.power, h * h),
    y: base.y + (crownY - base.y) * Math.pow(1 - Math.pow(1 - h, profile), 1 / profile),
  };
}

function ringRadius(theta, { a, b, power }) {
  const c = Math.abs(Math.cos(theta)) / a;
  const s = Math.abs(Math.sin(theta)) / b;
  return Math.pow(Math.pow(c, power) + Math.pow(s, power), -1 / power);
}

// Bottom chord of the east-west main trusses at mid-span.
const TRUSS_BOTTOM_Y = KTS_ROOF.crownY - 0.7 - KTS_ROOF.trussDepth;

// Bowl interior: the L3 corporate-suite ring between Level 2 and Level 5,
// LED ribbon boards on both fascias and the back walls up to the concourse
// roof line under the shell.
export const KTS_SHELL = {
  bins: 240,
  suitesY: [8.15, 9.25],
  upperFasciaY: [9.25, 9.85],
  upperBaseY: 8.6,
  roofEdgeY: 17.6,
  // Hung from the main trusses just inside the ends of the opening, above
  // the bottom chord so the Level 5 rows behind each board see under it.
  screen: { w: 12, h: 5.4, x: KTS_ROOF.trussX - 1.2, y: TRUSS_BOTTOM_Y + 0.3 + 2.7 },
  // Show rigging hangs from the roof steelwork.
  rigY: KTS_ROOF.crownY - 0.7,
};

// Concert set in the stage pocket in front of the south stand (-X): stage,
// LED backdrop and three lighting trusses aimed up the pitch.
export const KTS_SHOW_STAGE = { x0: -30, x1: -21, z0: -13, z1: 13, top: 0.9 };

export function ktsShowRig() {
  const rig = { trusses: [], fixtures: [], screens: [], speakers: [] };
  const { x0, x1, z0, z1, top } = KTS_SHOW_STAGE;
  const half = (z1 - z0) / 2 - 1;
  for (const x of [x0 + 1.5, (x0 + x1) / 2, x1 - 1]) {
    hangTruss(rig, x, z0 + 1, x, z1 - 1, 11, 2.4, (_x, z) => [1, z / half * 0.6]);
  }
  const yaw = Math.PI / 2;
  rig.screens.push({ x: x0 + 0.4, y: top + 4.2, z: (z0 + z1) / 2, w: z1 - z0 - 4, h: 8, yaw });
  for (const side of [-1, 1]) {
    rig.screens.push({ x: x0 + 3, y: 6.5, z: side * (z1 + 2.8), w: 5, h: 7, yaw });
    rig.speakers.push({ x: x1 - 0.6, y: 9, z: side * (z1 + 0.8), w: 1, h: 5.2, d: 1 });
  }
  return rig;
}

// Concert crowd data (scene units ≈ 2.33 m): seated figures round the bowl
// except the row WX wheelchair / companion places, two standing pens on the
// pitch in front of the south-pocket stage with a cross-aisle between them,
// and the singer at the stage front.  The singer keeps a deck of their own
// while the show effects (and so the show stage) are switched off.
export const KTS_STANDING_PENS = [
  { x0: -19.6, x1: -7, z0: -12.5, z1: 12.5, y: 0.03 },
  { x0: -5.8, x1: 9, z0: -12.5, z1: 12.5, y: 0.03 },
];

export function ktsCrowdPlan() {
  const scale = PLAN_SCALE / 0.28;
  const { x0, x1, z0, z1, top } = KTS_SHOW_STAGE;
  return {
    scale, seatY: 0.125, seed: 2025,
    standing: { zones: KTS_STANDING_PENS, spacing: 0.75 * scale, focus: { x: (x0 + x1) / 2, z: 0 } },
    performer: { x: x1 - 1, y: top, z: 0, yaw: Math.PI / 2, deck: { ...KTS_SHOW_STAGE } },
  };
}

const ktsRoofGrid = heightGrid((x, z) => ktsRoofHeight(x, z), {
  x0: -KTS_ROOF.base.a, x1: KTS_ROOF.base.a, z0: -KTS_ROOF.base.b, z1: KTS_ROOF.base.b, step: 2,
});

// Sight-line model of the show set-up (see src/lib/sightlines.js): the show
// stage and screens, the two roof-hung boards (live screens during the
// show) and the fixed roof shell round the opening.
export function ktsSightlines() {
  const rig = ktsShowRig();
  const { x0, x1, z0, z1, top } = KTS_SHOW_STAGE;
  const board = KTS_SHELL.screen;
  return {
    stage: { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, top },
    screens: [
      ...rig.screens,
      ...[-1, 1].map((side) => ({ x: side * board.x, y: board.y, z: 0, w: board.w, h: board.h, yaw: -side * Math.PI / 2 })),
    ],
    obstructions: [...rigBoxes(rig), ...rig.speakers.map((box) => ({ kind: 'speaker', ...box }))],
    ceilings: [{ kind: 'roof', height: ktsRoofGrid }],
  };
}

const TERRACE_GROUPS = [
  { name: 'inner', has: (id) => id < 200, base: 0 },
  { name: 'lower', has: (id) => id >= 200 && id < 500, base: 0 },
  { name: 'upper', has: (id) => id >= 500, base: KTS_SHELL.upperBaseY },
];

// Per-sector seat-row radii for each tier, front to back: the stepped
// terraces are lofted through them.
export function ktsTerraceRows(placements, bins = KTS_SHELL.bins) {
  return TERRACE_GROUPS.map((group) => {
    const rows = new Map();
    for (const p of placements) {
      if (p.accessible || !group.has(p.sec)) continue;
      if (!rows.has(p.y)) rows.set(p.y, []);
      rows.get(p.y).push(p);
    }
    return {
      ...group,
      rows: [...rows.entries()].sort(([a], [b]) => a - b)
        .map(([y, seats]) => ({ y, r: fillProfileGaps(radialBins(seats, bins).mean, 3) })),
    };
  });
}

// Inner and outer bowl outlines per sector: the back of Level 2 and the
// front and back of Level 5 (NaN behind the south stand, which has no
// Level 5 and is closed by the glass curtain wall instead).
export function ktsBowlProfile(placements, bins = KTS_SHELL.bins) {
  const lower = radialBins(placements.filter((p) => p.sec < 500), bins);
  const upper = radialBins(placements.filter((p) => p.sec >= 500), bins);
  const lowerBack = fillProfileGaps(lower.max, 6).map((r) => r + 0.35);
  const upperFront = fillProfileGaps(upper.min, 3).map((r) => r - 0.35);
  const upperBack = fillProfileGaps(upper.max, 3).map((r) => r + 0.35);
  return { lowerBack, upperFront, upperBack };
}

function ribbonTexture(labels, background, repeat) {
  const tex = canvasTexture(512 * labels.length, 64, (x, w, h) => {
    x.textAlign = 'center'; x.textBaseline = 'middle';
    labels.forEach((label, i) => {
      x.fillStyle = background; x.fillRect(i * 512, 0, 512, h);
      x.fillStyle = '#ffffff'; x.font = '800 30px system-ui, "PingFang HK", "Noto Sans TC", sans-serif';
      x.fillText(label, i * 512 + 256, h / 2 + 2);
    });
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(repeat, 1);
  return tex;
}

function pitchTexture() {
  // 105 m × 68 m football pitch, 20 px per metre, with mown stripes.
  const s = 20;
  return canvasTexture(105 * s, 68 * s, (x, w, h) => {
    for (let i = 0; i < 14; i++) {
      x.fillStyle = i % 2 ? '#3f8a3c' : '#4a9744';
      x.fillRect((i * w) / 14, 0, w / 14 + 1, h);
    }
    x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 0.12 * s;
    const m = (v) => v * s;
    x.strokeRect(m(0.5), m(0.5), w - m(1), h - m(1));
    x.beginPath(); x.moveTo(w / 2, m(0.5)); x.lineTo(w / 2, h - m(0.5)); x.stroke();
    x.beginPath(); x.arc(w / 2, h / 2, m(9.15), 0, Math.PI * 2); x.stroke();
    for (const side of [0, 1]) {
      const edge = side ? w - m(0.5) : m(0.5), dir = side ? -1 : 1;
      x.strokeRect(Math.min(edge, edge + dir * m(16.5)), h / 2 - m(20.15), m(16.5), m(40.3));
      x.strokeRect(Math.min(edge, edge + dir * m(5.5)), h / 2 - m(9.15), m(5.5), m(18.3));
      x.beginPath(); x.arc(edge + dir * m(11), h / 2, m(9.15), side ? Math.PI - 0.93 : -0.93, side ? Math.PI + 0.93 : 0.93); x.stroke();
    }
  });
}

function addField(scene) {
  const front = ktsScenePoint(KTS_BOWL_FRONT.left, KTS_BOWL_FRONT.top);
  const back = ktsScenePoint(KTS_BOWL_FRONT.right, KTS_BOWL_FRONT.bottom);
  const infield = new THREE.Mesh(
    new THREE.PlaneGeometry(back.x - front.x, back.z - front.z),
    new THREE.MeshStandardMaterial({ color: 0x2f6b34, roughness: 0.95 }),
  );
  infield.rotation.x = -Math.PI / 2;
  infield.position.y = 0.01;
  infield.receiveShadow = true;
  scene.add(infield);

  // A 105 m × 68 m pitch at the plan's ~0.28 m per point.
  const width = 375 * PLAN_SCALE;
  const depth = 243 * PLAN_SCALE;
  const field = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshStandardMaterial({ map: pitchTexture(), roughness: 0.92 }),
  );
  field.rotation.x = -Math.PI / 2;
  field.position.y = 0.025;
  field.receiveShadow = true;
  field.userData.label = 'Playing Field 球場';
  scene.add(field);
  return field;
}

function ringExtent(x, z, ring) {
  return Math.pow(Math.abs(x) / ring.a, ring.power) + Math.pow(Math.abs(z) / ring.b, ring.power);
}

// Height of the shell's outer surface above plan point (x, z), or null outside
// the podium footprint or inside the roof opening.
export function ktsRoofHeight(x, z) {
  if (ringExtent(x, z, ktsRoofRing(0)) > 1 || ringExtent(x, z, ktsRoofRing(1)) < 1) return null;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (ringExtent(x, z, ktsRoofRing(mid)) < 1) lo = mid;
    else hi = mid;
  }
  return ktsRoofRing((lo + hi) / 2).y;
}

function roofFractionAt(y) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (ktsRoofRing(mid).y < y) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// Lofted shell between `hs` rings (or `hs(k, i)` for a ragged edge);
// `theta0`/`theta1` trim it to a patch and `push` lifts it off the main surface.
function shellGeometry(hs, { rows = hs.length - 1, segments = 320, theta0 = 0, theta1 = Math.PI * 2, push = 0, colors } = {}) {
  const hAt = typeof hs === 'function' ? hs : (k) => hs[k];
  const positions = [];
  const colorValues = [];
  const indices = [];
  const color = new THREE.Color();
  for (let k = 0; k <= rows; k++) {
    for (let i = 0; i <= segments; i++) {
      const h = hAt(k, i);
      const ring = ktsRoofRing(h);
      const theta = theta0 + (i / segments) * (theta1 - theta0);
      const radius = ringRadius(theta, ring) + push;
      positions.push(radius * Math.cos(theta), ring.y, radius * Math.sin(theta));
      if (colors) colorValues.push(...colors(h, theta, color).toArray());
    }
  }
  for (let k = 0; k < rows; k++) {
    for (let i = 0; i < segments; i++) {
      const a = k * (segments + 1) + i;
      const b = a + segments + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (colors) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colorValues, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// `count + 1` shell fractions evenly spaced along the long-axis profile curve.
function shellRings(count) {
  const samples = 512;
  const lengths = [0];
  let previous = ktsRoofRing(0);
  for (let i = 1; i <= samples; i++) {
    const ring = ktsRoofRing(i / samples);
    lengths.push(lengths[i - 1] + Math.hypot(ring.a - previous.a, ring.y - previous.y));
    previous = ring;
  }
  return Array.from({ length: count + 1 }, (_, k) => {
    const target = (lengths[samples] * k) / count;
    let j = 1;
    while (j < samples && lengths[j] < target) j++;
    const span = lengths[j] - lengths[j - 1];
    return (j - 1 + (span ? (target - lengths[j - 1]) / span : 0)) / samples;
  });
}

// Shell opacity for a camera position: solid from inside the bowl and from
// the overview distance, thinning as an outside camera closes in so the
// seats under the fixed roof stay readable.
export function ktsRoofOpacity({ x, y, z }) {
  const roof = ktsRoofHeight(x, z);
  const inOpening = roof === null && ringExtent(x, z, ktsRoofRing(1)) < 1;
  if ((roof !== null && y < roof) || (inOpening && y < KTS_ROOF.crownY)) return 1;
  const distance = Math.hypot(x, y, z);
  return mix(0.15, 1, Math.min(1, Math.max(0, (distance - 62) / 34)));
}

// Pearlescent cladding: deep violet-blue at the podium, lilac across the
// shoulder and silver-white on the crown, like the coated aluminium panels.
const PEARL = [new THREE.Color('#4744c4'), new THREE.Color('#9b8ee8'), new THREE.Color('#e8e6f4')];

function pearlColor(h, theta, target) {
  const t = Math.min(1, Math.pow(h, 0.6) * 1.15 + 0.05 * Math.sin(theta * 5));
  return t < 0.5
    ? target.copy(PEARL[0]).lerp(PEARL[1], t * 2)
    : target.copy(PEARL[1]).lerp(PEARL[2], (t - 0.5) * 2);
}

// Triangular panel lattice: alternate rows are offset half a panel so every
// row of the facade reads as a band of triangles.
function panelLattice(rows, columns) {
  const points = [];
  const hs = shellRings(rows);
  const vertex = (k, i) => {
    const ring = ktsRoofRing(hs[k]);
    const theta = ((i + (k % 2) / 2) / columns) * Math.PI * 2;
    const radius = ringRadius(theta, ring) + 0.06;
    return new THREE.Vector3(radius * Math.cos(theta), ring.y + 0.04, radius * Math.sin(theta));
  };
  for (let k = 0; k <= rows; k++) {
    for (let i = 0; i < columns; i++) {
      points.push(vertex(k, i), vertex(k, (i + 1) % columns));
      if (k === rows) continue;
      const shift = k % 2 ? 1 : -1;
      points.push(vertex(k, i), vertex(k + 1, i));
      points.push(vertex(k, i), vertex(k + 1, (i + shift + columns) % columns));
    }
  }
  return new THREE.BufferGeometry().setFromPoints(points);
}

const underShell = (x, z) => (ktsRoofHeight(x, z) ?? KTS_ROOF.crownY) - 0.7;

// Top and bottom chord heights of an east-west main truss at z: the bottom
// chord runs level 20 m below the crown and only sweeps up to the top chord
// over the last stretch to the cores, clear of the back rows.
export function ktsMainTrussChords(z) {
  const { trussX, trussHalfSpan, trussDepth, crownY } = KTS_ROOF;
  const top = underShell(trussX, z);
  const edge = Math.min(1, Math.max(0, (Math.abs(z) / trussHalfSpan - 0.8) / 0.2));
  const sweep = edge * edge * (3 - 2 * edge);
  return { top, bottom: mix(crownY - 0.7 - trussDepth, top - TRUSS_END_DEPTH, sweep) };
}

// Each sliding panel spans the opening north-south and covers half of it
// east-west, lapping the fixed roof when closed.
const PANEL_WIDTH = KTS_ROOF.opening.b + 0.5;
const ROOF_TRAVEL_SECONDS = 4;

function railY(z) {
  const { opening, crownY, base } = KTS_ROOF;
  const local = Math.abs(z) <= opening.b + 0.7 ? crownY : ktsRoofHeight(0, z) ?? base.y;
  return local + 0.9;
}

// Centre height, z and tilt of the east (side 1) or west (side -1) panel for
// an openness from 0 (closed, meeting over the centre line) to 1 (parked
// over the stands).
export function ktsRoofPanelPose(side, openness) {
  const inner = side * mix(0, KTS_ROOF.opening.b + 0.2, openness);
  const outer = inner + side * PANEL_WIDTH;
  const yIn = railY(inner) + 0.25;
  const yOut = railY(outer) + 0.25;
  return {
    z: (inner + outer) / 2,
    y: (yIn + yOut) / 2,
    tilt: side * Math.atan2(yIn - yOut, PANEL_WIDTH),
    inner,
    outer,
  };
}

// North-south trusses along the long edges of the opening, deepest mid-span.
function edgeTrussChords(x, z, t) {
  const top = underShell(x, z);
  return { top, bottom: top - 3.2 - 2.2 * Math.sin(Math.PI * t) };
}

// One planar truss of round tubes: a heavy bottom chord, twin top chords
// tucked under the cladding and V-bracing between them.
function trussTubes(start, end, panels, chordsAt, halfWidth, chord = 0.42) {
  const tubes = [];
  const along = [end[0] - start[0], end[1] - start[1]];
  const length = Math.hypot(...along);
  const side = [-along[1] / length * halfWidth, along[0] / length * halfWidth];
  const node = (i) => {
    const t = i / panels;
    const x = mix(start[0], end[0], t);
    const z = mix(start[1], end[1], t);
    return { x, z, ...chordsAt(x, z, t) };
  };
  for (let i = 0; i < panels; i++) {
    const p = node(i);
    const q = node(i + 1);
    tubes.push({ a: [p.x, p.bottom, p.z], b: [q.x, q.bottom, q.z], r: chord });
    for (const s of [-1, 1]) {
      const pt = [p.x + side[0] * s, p.top, p.z + side[1] * s];
      const qt = [q.x + side[0] * s, q.top, q.z + side[1] * s];
      tubes.push({ a: pt, b: qt, r: chord * 0.6 });
      tubes.push({ a: [p.x, p.bottom, p.z], b: pt, r: chord * 0.45 });
      tubes.push({ a: [p.x, p.bottom, p.z], b: qt, r: chord * 0.38 });
    }
  }
  return tubes;
}

function addRoof(scene) {
  const { base, opening, trussX, trussHalfSpan } = KTS_ROOF;
  const group = new THREE.Group();

  const shellMaterial = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    emissive: 0x1d1848,
    metalness: 0.12,
    roughness: 0.38,
    iridescence: 1,
    iridescenceIOR: 1.5,
    iridescenceThicknessRange: [200, 600],
    clearcoat: 0.5,
    clearcoatRoughness: 0.2,
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    // A single outward-facing surface: both sides must reach the shadow map.
    shadowSide: THREE.DoubleSide,
  });
  const shell = new THREE.Mesh(shellGeometry(shellRings(64), { colors: pearlColor }), shellMaterial);
  shell.name = 'roof-shell';
  shell.castShadow = true;
  group.add(shell);

  // Dark acoustic soffit seen from the stands.
  const soffitMaterial = new THREE.MeshStandardMaterial({
    color: 0x3a3f4a, roughness: 0.95, side: THREE.BackSide, transparent: true,
  });
  group.add(new THREE.Mesh(shell.geometry, soffitMaterial));

  const latticeMaterial = new THREE.LineBasicMaterial({ color: 0xf2eeff, transparent: true });
  group.add(new THREE.LineSegments(panelLattice(26, 180), latticeMaterial));
  const latticeFade = [latticeMaterial, 0.14];
  const fades = [
    [shellMaterial, 1],
    [soffitMaterial, 1],
    latticeFade,
  ];
  shell.onBeforeRender = (_renderer, _scene, camera) => {
    const opacity = ktsRoofOpacity(camera.position);
    for (const [material, full] of fades) material.opacity = full * opacity;
    for (const [material] of fades) material.depthWrite = opacity > 0.98;
  };

  // 30 m glazed wall behind the South Stand, with the saw-tooth edge where
  // the triangular panels give way to glass.
  const glassLow = roofFractionAt(base.y + 26 * METRE);
  const glassHigh = roofFractionAt(base.y + 30 * METRE);
  const glassMaterial = new THREE.MeshStandardMaterial({
    color: 0x4a7f97, emissive: 0x10283a, metalness: 0.55, roughness: 0.12, transparent: true,
  });
  fades.push([glassMaterial, 0.92]);
  group.add(new THREE.Mesh(
    shellGeometry((k, i) => (k < 6 ? (k / 6) * glassLow : i % 2 ? glassHigh : glassLow), {
      rows: 6, segments: 24, theta0: Math.PI - 0.3, theta1: Math.PI + 0.3, push: 0.25,
    }),
    glassMaterial,
  ));

  // Glazed podium colonnade the shell sits on.
  const podiumPositions = [];
  const podiumIndex = [];
  const podiumSegments = 240;
  for (let i = 0; i <= podiumSegments; i++) {
    const theta = (i / podiumSegments) * Math.PI * 2;
    const radius = ringRadius(theta, ktsRoofRing(0)) - 0.4;
    podiumPositions.push(radius * Math.cos(theta), 0, radius * Math.sin(theta));
    podiumPositions.push(radius * Math.cos(theta), base.y, radius * Math.sin(theta));
    if (i < podiumSegments) podiumIndex.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const podiumGeometry = new THREE.BufferGeometry();
  podiumGeometry.setAttribute('position', new THREE.Float32BufferAttribute(podiumPositions, 3));
  podiumGeometry.setIndex(podiumIndex);
  podiumGeometry.computeVertexNormals();
  const podiumMaterial = new THREE.MeshStandardMaterial({
    color: 0x141b27, emissive: 0x111a2a, roughness: 0.3, metalness: 0.4, side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(podiumGeometry, podiumMaterial));

  // Main trusses: the east-west pair at the north and south ends of the
  // opening, the north-south pair along its long edges.
  const steel = new THREE.MeshStandardMaterial({ color: 0xeef1f5, roughness: 0.45, metalness: 0.2 });
  const tubes = [];
  for (const sx of [-1, 1]) {
    tubes.push(...trussTubes(
      [sx * trussX, -trussHalfSpan], [sx * trussX, trussHalfSpan], 26,
      (_x, z) => ktsMainTrussChords(z),
      0.9,
    ));
  }
  for (const sz of [-1, 1]) {
    const z = sz * (opening.b + 0.7);
    tubes.push(...trussTubes(
      [-trussX, z], [trussX, z], 16,
      (x, _z, t) => edgeTrussChords(x, z, t),
      0.7,
      0.32,
    ));
  }
  const trusses = createTubeInstances(tubes, steel);
  trusses.castShadow = true;
  group.add(trusses);

  // Floodlight rows slung under the bottom chords.
  const lamps = [];
  for (let z = -trussHalfSpan * 0.8; z <= trussHalfSpan * 0.8; z += 1.6) {
    for (const sx of [-1, 1]) {
      lamps.push({ x: sx * trussX, y: ktsMainTrussChords(z).bottom - 0.55, z, w: 0.5, h: 0.22, d: 0.5 });
    }
  }
  for (let x = -trussX + 1.6; x < trussX - 1; x += 1.6) {
    for (const sz of [-1, 1]) {
      const z = sz * (opening.b + 0.7);
      const y = edgeTrussChords(x, z, (x + trussX) / (2 * trussX)).bottom - 0.5;
      lamps.push({ x, y, z, w: 0.5, h: 0.22, d: 0.5 });
    }
  }
  const lampMaterial = new THREE.MeshBasicMaterial({ color: 0xfff4dc });
  group.add(createBoxInstances(lamps, lampMaterial));
  // Glare round each lamp face when the floodlights are on.
  const halo = new THREE.Points(
    new THREE.BufferGeometry().setFromPoints(lamps.map(({ x, y, z }) => new THREE.Vector3(x, y - 0.2, z))),
    new THREE.PointsMaterial({
      color: 0xfff6e4, size: 2.4, map: glowTexture(), transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  halo.name = 'floodlight-halos';
  group.add(halo);

  // Rails on top of the east-west trusses for the two sliding panels.
  const railMaterial = new THREE.MeshStandardMaterial({ color: 0xc4c8d4, roughness: 0.4, metalness: 0.5 });
  const rails = [];
  const railEnd = opening.b + 0.2 + PANEL_WIDTH + 0.6;
  for (const sx of [-1, 1]) {
    for (let i = 0; i <= 30; i++) {
      const z0 = mix(-railEnd, railEnd, i / 30);
      const x = sx * trussX;
      if (i < 30) {
        const z1 = mix(-railEnd, railEnd, (i + 1) / 30);
        rails.push({ a: [x, railY(z0) - 0.35, z0], b: [x, railY(z1) - 0.35, z1], r: 0.35 });
      }
      const shellY = ktsRoofHeight(x, z0);
      if (i % 2 === 0 && shellY !== null && railY(z0) - shellY > 0.8) {
        rails.push({ a: [x, shellY, z0], b: [x, railY(z0) - 0.35, z0], r: 0.22 });
      }
    }
  }
  group.add(createTubeInstances(rails, railMaterial, 6));

  const panelMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xd8d4ee, emissive: 0x1d1848, metalness: 0.15, roughness: 0.35,
    iridescence: 0.7, iridescenceIOR: 1.45, transparent: true,
  });
  const seamMaterial = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true });
  fades.push([panelMaterial, 1], [seamMaterial, 0.22]);
  const panelLength = 2 * trussX + 1.4;
  const seams = [];
  for (let x = -panelLength / 2 + 2.4; x < panelLength / 2; x += 2.4) {
    seams.push(new THREE.Vector3(x, 0.36, -PANEL_WIDTH / 2), new THREE.Vector3(x, 0.36, PANEL_WIDTH / 2));
  }
  const seamGeometry = new THREE.BufferGeometry().setFromPoints(seams);
  // Lit from below by the floodlights, so it reads light grey from the stands.
  const panelUnderside = new THREE.MeshStandardMaterial({
    color: 0xa3a7af, emissive: 0x5c6068, roughness: 0.85, transparent: true,
  });
  fades.push([panelUnderside, 1]);
  // BoxGeometry face groups run +x, -x, +y, -y, +z, -z.
  const panelFaces = [panelMaterial, panelMaterial, panelMaterial, panelUnderside, panelMaterial, panelMaterial];
  const panels = [-1, 1].map((side) => {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(panelLength, 0.7, PANEL_WIDTH), panelFaces);
    panel.name = `roof-panel-${side < 0 ? 'west' : 'east'}`;
    panel.castShadow = true;
    panel.add(new THREE.LineSegments(seamGeometry, seamMaterial));
    // Perimeter seal skirts that close the gap down to the fixed roof.
    const skirts = [
      [panelLength, 1.4, 0.2, 0, side * (PANEL_WIDTH / 2 - 0.1)],
      [0.2, 1.4, PANEL_WIDTH, panelLength / 2 - 0.1, 0],
      [0.2, 1.4, PANEL_WIDTH, -panelLength / 2 + 0.1, 0],
    ];
    for (const [w, h, d, x, z] of skirts) {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), panelMaterial);
      skirt.position.set(x, -0.35 - h / 2 + 0.35, z);
      panel.add(skirt);
    }
    group.add(panel);
    return { side, panel };
  });

  let openness = 1;
  let target = 1;
  let lastTime = null;
  const pose = () => {
    const eased = openness * openness * (3 - 2 * openness);
    for (const { side, panel } of panels) {
      const { z, y, tilt } = ktsRoofPanelPose(side, eased);
      panel.position.set(0, y, z);
      panel.rotation.x = tilt;
    }
  };
  pose();
  // The real roof takes about 30 minutes; the viewer plays it in seconds.
  addFrameHook(group, () => {
    const now = performance.now();
    const dt = lastTime === null ? 0 : Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    if (openness === target) return;
    const step = dt / ROOF_TRAVEL_SECONDS;
    openness = target > openness ? Math.min(target, openness + step) : Math.max(target, openness - step);
    pose();
  });
  const setOpen = (open, { instant = false } = {}) => {
    target = open ? 1 : 0;
    if (instant) {
      openness = target;
      pose();
    }
  };

  scene.add(group);
  return {
    group,
    setOpen,
    openness: () => openness * openness * (3 - 2 * openness),
    materials: {
      shell: shellMaterial, soffit: soffitMaterial, latticeFade, glass: glassMaterial, podium: podiumMaterial,
      lamps: lampMaterial, halo: halo.material, panel: panelMaterial, panelUnderside,
    },
  };
}

function glowTexture() {
  return canvasTexture(64, 64, (x, w, h) => {
    const halo = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    halo.addColorStop(0, 'rgba(255,255,255,1)');
    halo.addColorStop(0.3, 'rgba(255,255,255,0.5)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = halo; x.fillRect(0, 0, w, h);
  });
}

// Day and night looks from photos of the stadium. By day the pearl cladding
// shifts blue → violet → silver under the Kowloon Bay sky and the sun stands
// to the south (-x) over the harbour; at night the facade LEDs wash the
// shell, the floodlights ring the roof opening and the glazed podium
// concourse glows warm under the Kowloon and Island skylines.
export const KTS_TIMES_OF_DAY = {
  day: {
    sky: ['#3f7fc6', '#d3e4ef'],
    fog: { color: '#c3d5e1', range: [260, 620] },
    hemisphere: { sky: '#e4f0ff', ground: '#6a6556', intensity: 1.1 },
    sun: { color: '#fff2de', intensity: 1.8, position: [-85, 125, 40], shadow: 80 },
    fill: { color: '#b4ccff', intensity: 0.3 },
    ground: '#7a7f84',
    land: '#59605a',
    water: '#2c6e92',
    facade: { color: '#1d1848', intensity: 0.35, lattice: 0.14 },
    podium: { color: '#2a3a52', intensity: 0.4 },
    windows: 0,
  },
  night: {
    sky: ['#02050d', '#1e2850'],
    fog: { color: '#0c1226', range: [240, 560] },
    hemisphere: { sky: '#43548a', ground: '#140f0a', intensity: 0.5 },
    // Moonlight: too faint to cast useful shadows.
    sun: { color: '#bccbff', intensity: 0.3, position: [55, 100, -60] },
    fill: { color: '#5a6fb0', intensity: 0.12 },
    ground: '#10141b',
    land: '#0b0e13',
    water: '#0b1a2e',
    facade: { color: '#4a2fb0', intensity: 0.45, lattice: 0.4 },
    podium: { color: '#ffbe73', intensity: 0.8 },
    windows: 1,
  },
};

export const KTS_DEFAULT_TIME = 'night';

// Resolved lighting levels for a time of day, the show-effects switch and
// the roof openness (0 closed → 1 open).
export function ktsAtmosphere(time, { show = false, openness = 1 } = {}) {
  const night = time === 'night';
  const preset = KTS_TIMES_OF_DAY[night ? 'night' : 'day'];
  const covered = 1 - openness;
  let floodlights;
  // Sports lighting runs full for a night event and dims to working light
  // under the show rig; by day it only makes up for a closed roof.
  if (night) floodlights = show ? 0.12 : 1;
  else floodlights = show ? 0 : 0.6 * covered;
  return {
    time: night ? 'night' : 'day',
    preset,
    // Skylight into the bowl falls as the panels close over the opening.
    hemisphere: preset.hemisphere.intensity * (0.65 + 0.35 * openness),
    sunShadows: Boolean(preset.sun.shadow),
    floodlights,
    concourse: night ? 1 : 0,
    house: show ? 0.2 : night ? 0.35 : 0.6,
    facade: night ? (show ? 'show' : 'glow') : 'daylight',
  };
}

// Distant context: Kowloon Bay south of the glass wall, Kowloon blocks round
// the other sides with Lion Rock behind, and the Island skyline across the water.
export const KTS_HARBOUR = { x0: -400, x1: -112 };

function addSurroundings(scene) {
  const group = new THREE.Group();
  const landMaterial = new THREE.MeshStandardMaterial({ color: 0x59605a, roughness: 1 });
  const land = new THREE.Mesh(new THREE.CircleGeometry(560, 64), landMaterial);
  land.rotation.x = -Math.PI / 2;
  land.position.y = -0.2;
  const waterMaterial = new THREE.MeshStandardMaterial({ color: 0x2c6e92, roughness: 0.18, metalness: 0.35 });
  const { x0, x1 } = KTS_HARBOUR;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 1000), waterMaterial);
  water.rotation.x = -Math.PI / 2;
  water.position.set((x0 + x1) / 2, -0.12, 0);
  group.add(land, water);

  const blocks = [];
  for (let i = 0; i < 150; i++) {
    const theta = hashUnit(`kts-block-a${i}`) * Math.PI * 2;
    if (Math.cos(theta) < -0.45) continue;
    const r = 190 + hashUnit(`kts-block-r${i}`) * 190;
    const h = 8 + Math.pow(hashUnit(`kts-block-h${i}`), 2.5) * 40;
    blocks.push({
      x: r * Math.cos(theta), y: h / 2, z: r * Math.sin(theta), yaw: theta,
      w: 7 + hashUnit(`kts-block-w${i}`) * 9, h, d: 7 + hashUnit(`kts-block-d${i}`) * 9,
    });
  }
  for (let z = -320; z <= 320; z += 11) {
    const h = 18 + Math.pow(hashUnit(`kts-island-h${z}`), 1.6) * 80;
    blocks.push({ x: x0 - 14 - hashUnit(`kts-island-x${z}`) * 40, y: h / 2, z, w: 9, h, d: 8 });
  }
  const windows = canvasTexture(64, 128, (x, w, h) => {
    x.fillStyle = '#000000'; x.fillRect(0, 0, w, h);
    for (let row = 0; row < 32; row++) {
      for (let col = 0; col < 8; col++) {
        if (hashUnit(`kts-window${row}-${col}`) < 0.45) continue;
        x.fillStyle = hashUnit(`kts-warm${row}-${col}`) < 0.7 ? '#ffd9a0' : '#cfe4ff';
        x.fillRect(col * 8 + 2, row * 4 + 1, 4, 2);
      }
    }
  });
  const buildingMaterial = new THREE.MeshStandardMaterial({
    color: 0xa7aeb6, roughness: 0.8, emissive: 0xffffff, emissiveMap: windows, emissiveIntensity: 0,
  });
  group.add(createBoxInstances(blocks, buildingMaterial));

  const hillMaterial = new THREE.MeshStandardMaterial({ color: 0x4f6b4f, roughness: 1, flatShading: true });
  // Lion Rock rises north of Kai Tak (+x); the Island's peaks back its skyline.
  for (const [x, z, radius, height] of [[430, -60, 110, 70], [400, 120, 90, 48], [-520, -140, 120, 62], [-500, 160, 110, 55]]) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 9), hillMaterial);
    hill.position.set(x, height / 2 - 0.2, z);
    group.add(hill);
  }
  scene.add(group);
  return { land: landMaterial, water: waterMaterial, buildings: buildingMaterial, hills: hillMaterial };
}

// Warm spill on the plaza from the lit podium concourse.
function addConcourseGlow(scene) {
  const positions = [];
  const colors = [];
  const indices = [];
  const segments = 200;
  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const radius = ringRadius(theta, ktsRoofRing(0));
    for (const [offset, level] of [[-0.3, 1], [10, 0]]) {
      positions.push((radius + offset) * Math.cos(theta), 0.02, (radius + offset) * Math.sin(theta));
      colors.push(level, level * 0.74, level * 0.45);
    }
    if (i < segments) indices.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const glow = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  }));
  glow.name = 'concourse-glow';
  scene.add(glow);
  return glow;
}

function planBox(scene, material, [left, top, right, bottom], y, height) {
  const a = ktsScenePoint(left, top);
  const b = ktsScenePoint(right, bottom);
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(b.x - a.x, height, b.z - a.z),
    material,
  );
  box.position.set((a.x + b.x) / 2, y, (a.z + b.z) / 2);
  scene.add(box);
  return box;
}

function addHospitality(scene) {
  const material = new THREE.MeshStandardMaterial({ color: 0x6f245f, roughness: 0.72 });
  const media = new THREE.MeshStandardMaterial({ color: 0x3b4658, roughness: 0.8 });
  // Two rows of 16 loge boxes behind the inset 1xx blocks.
  for (let i = 0; i < 16; i++) {
    const left = 358 + i * 20.2;
    planBox(scene, material, [left + 1, 186, left + 19, 197], 5.9, 0.9);
    planBox(scene, material, [left + 1, 198, left + 19, 204], 5.5, 0.7);
  }
  planBox(scene, material, [450, 208, 588, 226], 3.9, 0.9);
  planBox(scene, media, [410, 145, 629, 164], 9.9, 0.5);
}

function spriteLabel(texture, point, width, height) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  }));
  sprite.position.copy(point);
  sprite.scale.set(width, height, 1);
  return sprite;
}

// Upper-gate letters positioned around the drawing's outer concourse.
const GATE_POINTS = [
  ['A', 150, 720], ['B', 70, 425], ['C', 150, 130], ['D', 380, 55], ['E', 660, 55],
  ['F', 890, 130], ['G', 1000, 425], ['H', 890, 720], ['J', 660, 795], ['K', 380, 795],
];

function addLabels(scene, placements) {
  const group = new THREE.Group();
  const centres = new Map();
  for (const placement of placements) {
    if (placement.accessible) continue;
    const entry = centres.get(placement.sec) || { x: 0, z: 0, y: 0, count: 0 };
    entry.x += placement.x;
    entry.z += placement.z;
    entry.y = Math.max(entry.y, placement.y);
    entry.count++;
    centres.set(placement.sec, entry);
  }
  for (const [id, entry] of centres) {
    const tier = tierFor(id);
    group.add(spriteLabel(
      labelTexture(String(id), '', tier.color, SECTION_LABEL),
      new THREE.Vector3(entry.x / entry.count, entry.y + 1.4, entry.z / entry.count),
      3.2,
      1.6,
    ));
  }
  for (const [gate, x, y] of GATE_POINTS) {
    const point = ktsScenePoint(x, y);
    group.add(spriteLabel(
      labelTexture(gate, 'UPPER GATE', '#f0334f', GATE_LABEL),
      new THREE.Vector3(point.x, 19, point.z),
      7,
      3.5,
    ));
  }
  const ground = ktsScenePoint(270, 45);
  group.add(spriteLabel(
    labelTexture('X', 'GROUND GATE', '#3f57bc', GATE_LABEL),
    new THREE.Vector3(ground.x, 21, ground.z),
    6.6,
    3.3,
  ));
  scene.add(group);
  return group;
}

export const kts = {
  id: 'kts',
  name: 'Kai Tak Stadium',
  zh: '啟德主場館',
  subtitle: 'Fixed stadium seating plan',
  seatPlan: {
    status: 'verified',
    note: 'Section, row and seat numbers come from the printed Kai Tak Stadium seating plan and match its gate seat totals.',
    noteZh: '區域、行及座位號碼取自啟德主場館座位表，並與各閘口座位總數相符。',
  },
  dims: '47,459 bowl seats · 512 companion + 512 wheelchair positions · sections 101-110, 201-203, 212-240 and 501-539',
  roofLabel: 'Retractable roof structure',
  showEffects: true,
  sightlines: ktsSightlines,
  retractableRoof: true,
  dayNight: true,
  defaultCamera: { position: [58, 56, 66], target: [0, 3, 0] },
  defaultLayout: 'stadium',
  layouts: [{ id: 'stadium', label: 'Stadium', zh: '主場館' }],
  sides: [
    { color: KTS_SEAT_MOSAIC[0].color, name: 'Crimson seats' },
    { color: KTS_SEAT_MOSAIC[2].color, name: 'Navy seats' },
    { color: KTS_SEAT_MOSAIC[3].color, name: 'Purple seats' },
    { color: KTS_SEAT_MOSAIC[4].color, name: 'Magenta seats' },
    { color: ACCESSIBLE.color, name: 'Accessible seating (row WX)' },
    { color: '#ec3978', name: 'Hospitality' },
  ],

  build(ctx) {
    const { scene, environment } = ctx;
    const shell = KTS_SHELL;
    const { bins } = shell;

    const ground = addGround(scene, 120, 0x070c10, -0.04);
    ground.receiveShadow = true;
    const surroundings = addSurroundings(scene);
    const concourseGlow = addConcourseGlow(scene);
    const stage = addField(scene);
    addHospitality(scene);

    const placements = ktsPlacements();
    const profile = ktsBowlProfile(placements);
    const strip = (rings, material) => {
      const mesh = new THREE.Mesh(profileStripGeo(rings), material);
      scene.add(mesh);
      return mesh;
    };
    const where = (radii, mask) => radii.map((r, b) => (Number.isFinite(mask[b]) ? r : NaN));
    const unless = (radii, mask) => radii.map((r, b) => (Number.isFinite(mask[b]) ? NaN : r));

    /* stepped light-grey concrete terraces under every tier */
    const terraceMat = new THREE.MeshStandardMaterial({ color: 0x6a6d73, roughness: 0.95, side: THREE.DoubleSide });
    for (const group of ktsTerraceRows(placements)) {
      if (group.rows.length) strip(terraceRings(group.rows, group.base), terraceMat).receiveShadow = true;
    }

    /* the L3 corporate-suite glazing between the tiers, the Level 5 front
       fascia and the pink LED ribbon boards on both */
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 1, side: THREE.DoubleSide });
    const [suiteY0, suiteY1] = shell.suitesY;
    const [fasciaY0, fasciaY1] = shell.upperFasciaY;
    strip([{ r: profile.lowerBack, y: 0 }, { r: profile.lowerBack, y: suiteY0 }], wallMat);
    const suites = canvasTexture(1024, 96, (x, w, h) => {
      x.fillStyle = '#16181c'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < w / 32; i++) {
        const lit = hashUnit(`kts-suite${i}`) > 0.2;
        x.fillStyle = lit ? '#f4d29a' : '#3c4048';
        x.fillRect(i * 32 + 3, 10, 26, h - 20);
      }
    });
    suites.wrapS = THREE.RepeatWrapping; suites.repeat.set(48, 1);
    const hasUpper = profile.upperFront;
    strip([{ r: where(profile.lowerBack, hasUpper), y: suiteY0 }, { r: where(profile.lowerBack, hasUpper), y: suiteY1 }],
      new THREE.MeshBasicMaterial({ map: suites, side: THREE.DoubleSide }));
    const fasciaMat = new THREE.MeshStandardMaterial({ color: 0xd9dbde, roughness: 0.7, side: THREE.DoubleSide });
    strip([{ r: profile.upperFront, y: shell.upperBaseY }, { r: profile.upperFront, y: fasciaY1 }], fasciaMat);
    const ribbonLabels = ['啟德主場館 KAI TAK STADIUM', '啟德體育園 KAI TAK SPORTS PARK'];
    const ribbonMats = [
      new THREE.MeshBasicMaterial({ map: ribbonTexture(ribbonLabels, '#e8287a', 40), side: THREE.DoubleSide }),
      new THREE.MeshBasicMaterial({ map: ribbonTexture(ribbonLabels, '#e8287a', 44), side: THREE.DoubleSide }),
    ];
    const inset = (radii, d) => radii.map((r) => r - d);
    strip([{ r: inset(profile.lowerBack, 0.03), y: suiteY0 - 0.42 }, { r: inset(profile.lowerBack, 0.03), y: suiteY0 }], ribbonMats[0]);
    strip([{ r: inset(profile.upperFront, 0.03), y: fasciaY0 + 0.1 }, { r: inset(profile.upperFront, 0.03), y: fasciaY1 - 0.08 }], ribbonMats[1]);

    /* outer walls up to the roof edge: concrete behind Level 5, and the
       glass curtain wall over the south stand facing the harbour */
    strip([{ r: profile.upperBack, y: shell.upperBaseY }, { r: profile.upperBack, y: shell.roofEdgeY }], wallMat);
    const southGlass = unless(profile.lowerBack, hasUpper);
    strip([{ r: southGlass, y: suiteY0 }, { r: southGlass, y: shell.roofEdgeY }], new THREE.MeshStandardMaterial({
      color: 0x9cc7e6, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false,
    }));
    {
      const mullions = [];
      southGlass.forEach((r, b) => {
        if (!Number.isFinite(r) || b % 2) return;
        const t = (b / bins) * Math.PI * 2;
        mullions.push(new THREE.Vector3(r * Math.cos(t), suiteY0, r * Math.sin(t)), new THREE.Vector3(r * Math.cos(t), shell.roofEdgeY, r * Math.sin(t)));
      });
      for (const y of [11.5, 14.5]) {
        southGlass.forEach((r, b) => {
          const r1 = southGlass[(b + 1) % bins];
          if (!Number.isFinite(r) || !Number.isFinite(r1)) return;
          const t0 = (b / bins) * Math.PI * 2, t1 = ((b + 1) / bins) * Math.PI * 2;
          mullions.push(new THREE.Vector3(r * Math.cos(t0), y, r * Math.sin(t0)), new THREE.Vector3(r1 * Math.cos(t1), y, r1 * Math.sin(t1)));
        });
      }
      scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(mullions),
        new THREE.LineBasicMaterial({ color: 0x8b95a1 })));
    }

    /* seats: the five-colour mosaic */
    const { seats, baseColors, seatIndex } = createSeatInstances(placements, {
      boxes: [
        { size: [0.19, 0.05, 0.15], pos: [0, 0.1, 0.02] },
        { size: [0.19, 0.17, 0.035], pos: [0, 0.18, -0.065] },
      ],
      shade: () => 1,
      altShade: 0.02,
      roughness: 0.6,
    });
    seats.receiveShadow = true;
    scene.add(seats);

    /* the two 27.84 m × 12.48 m videoboards hung at the ends of the bowl */
    const houseScreen = canvasTexture(1024, 460, (x, w, h) => {
      const grad = x.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#1d0f3d'); grad.addColorStop(1, '#0d2a5a');
      x.fillStyle = grad; x.fillRect(0, 0, w, h);
      x.textAlign = 'center'; x.fillStyle = '#ffffff';
      x.font = '800 120px system-ui, "PingFang HK", "Noto Sans TC", sans-serif'; x.fillText('啟德主場館', w / 2, 220);
      x.font = '700 58px system-ui'; x.fillStyle = '#ff6fb1'; x.fillText('KAI TAK STADIUM', w / 2, 320);
    });
    const liveScreen = canvasTexture(1024, 460, (x, w, h) => {
      const grad = x.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#3a0d5c'); grad.addColorStop(0.55, '#b0136b'); grad.addColorStop(1, '#ff7a3d');
      x.fillStyle = grad; x.fillRect(0, 0, w, h);
      x.textAlign = 'center'; x.fillStyle = '#ffffff';
      x.font = '900 150px system-ui, sans-serif'; x.fillText('LIVE', w / 2, 230);
      x.font = '800 60px system-ui, "PingFang HK", sans-serif'; x.fillText('啟德演唱會 2026', w / 2, 330);
    });
    const boardMat = new THREE.MeshBasicMaterial({ map: houseScreen });
    const boardBack = new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.7 });
    for (const side of [-1, 1]) {
      const { w, h, x, y } = shell.screen;
      const board = createScreen(w, h, boardMat, boardBack);
      board.position.set(side * x, y, 0);
      board.rotation.y = -side * Math.PI / 2;
      scene.add(board);
    }

    const roof = addRoof(scene);
    const { group: roofGroup, setOpen: setRoofOpen } = roof;

    const houseLight = new THREE.HemisphereLight(0xf4f2ee, 0x26302a, 0.6);
    scene.add(houseLight);
    // The roof-perimeter sports lighting, aimed down into the bowl.
    const floodlight = new THREE.DirectionalLight(0xf2f5ff, 0);
    floodlight.position.set(0, 80, 0);
    scene.add(floodlight);

    /* concert show: a stage in the south stage pocket with its LED wall,
       lighting trusses and moving heads, colour-chasing ribbon boards and
       light-sticks round the bowl */
    const showGroup = new THREE.Group();
    const showTick = [];
    {
      const BEAM_COLORS = [0xff3bd4, 0x2fd8ff, 0xffb347, 0x8a5cff, 0xfff4e0];
      const { x0, x1, z0, z1, top } = KTS_SHOW_STAGE;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, top, z1 - z0),
        new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.6 }));
      deck.position.set((x0 + x1) / 2, top / 2, (z0 + z1) / 2);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, z1 - z0),
        new THREE.MeshStandardMaterial({ color: 0x1a0d16, emissive: 0xff2d8a, emissiveIntensity: 0.9 }));
      edge.position.set(x1 + 0.1, top - 0.05, (z0 + z1) / 2);
      showGroup.add(deck, edge);

      const rig = ktsShowRig();
      showGroup.add(createTrusses(rig.trusses, shell.rigY));
      const heads = createMovingHeads(rig.fixtures, { colors: BEAM_COLORS, length: 30, radius: 2.4 });
      showGroup.add(heads.group);
      showTick.push(heads.tick);

      const liveMat = new THREE.MeshBasicMaterial({ map: liveScreen });
      const panelMat = new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.7 });
      for (const { x: px, y: py, z: pz, w, h, yaw } of rig.screens) {
        const screen = createScreen(w, h, liveMat, panelMat);
        screen.position.set(px, py, pz); screen.rotation.y = yaw;
        showGroup.add(screen);
      }
      showGroup.add(createBoxInstances(rig.speakers, new THREE.MeshStandardMaterial({ color: 0x111215, roughness: 0.8 })));
      showTick.push((t) => liveMat.color.setScalar(0.82 + 0.18 * Math.sin(t * 2.1)));

      const chase = new THREE.Color();
      showTick.push((t) => {
        chase.setHSL((t * 0.08) % 1, 0.9, 0.62);
        for (const mat of ribbonMats) mat.color.copy(chase);
      });

      const sticks = createLightsticks(placements, { fraction: 0.25, seed: 2025, colors: BEAM_COLORS.slice(0, 3), lift: 0.42, size: 0.14 });
      showGroup.add(sticks.points);
      showTick.push(sticks.tick);
    }
    scene.add(showGroup);

    /* day / night: sky, sun or moon, floodlights, the facade LEDs and the
       lit concourse, re-resolved whenever the time, show or roof changes */
    let time = KTS_DEFAULT_TIME;
    let lookKey = '';
    const skies = {};
    const mats = roof.materials;
    const lampOff = new THREE.Color(0x6f737b);
    const lampOn = new THREE.Color(0xfff4dc);
    const applyLook = (showOn) => {
      const openness = roof.openness();
      const key = `${time}|${showOn}|${openness.toFixed(3)}`;
      if (key === lookKey) return;
      lookKey = key;
      const look = ktsAtmosphere(time, { show: showOn, openness });
      const { preset } = look;
      if (environment) {
        skies[time] ??= skyTexture(...preset.sky);
        applyAtmosphere(environment, {
          background: skies[time],
          fog: preset.fog,
          hemisphere: { ...preset.hemisphere, intensity: look.hemisphere },
          sun: preset.sun,
          fill: preset.fill,
        });
      }
      houseLight.intensity = look.house;
      floodlight.intensity = 1.6 * look.floodlights;
      mats.lamps.color.copy(lampOff).lerp(lampOn, Math.min(1, look.floodlights * 1.5));
      mats.halo.opacity = look.floodlights * (look.time === 'night' ? 0.9 : 0.4);
      mats.panelUnderside.emissiveIntensity = look.time === 'night' ? 0.15 + 0.85 * look.floodlights : 1;
      mats.soffit.emissive.setHex(0x2a2f3a).multiplyScalar(look.time === 'night' ? look.floodlights : 0.4);
      mats.shell.emissive.set(preset.facade.color);
      mats.shell.emissiveIntensity = preset.facade.intensity;
      mats.latticeFade[0].color.set(look.time === 'night' ? '#d9ccff' : '#f2eeff');
      mats.latticeFade[1] = preset.facade.lattice;
      mats.podium.emissive.set(preset.podium.color);
      mats.podium.emissiveIntensity = preset.podium.intensity;
      mats.glass.emissive.setHex(look.time === 'night' ? 0x1d2a4a : 0x10283a);
      concourseGlow.material.opacity = 0.55 * look.concourse;
      concourseGlow.visible = look.concourse > 0;
      ground.material.color.set(preset.ground);
      surroundings.land.color.set(preset.land);
      surroundings.water.color.set(preset.water);
      surroundings.buildings.emissiveIntensity = preset.windows;
      surroundings.hills.color.set(look.time === 'night' ? '#141a18' : '#4f6b4f');
    };
    // At night the facade LEDs run a colour show while the concert is on.
    const facadeHue = new THREE.Color();
    showTick.push((t) => {
      if (time !== 'night') return;
      facadeHue.setHSL((0.8 + 0.14 * Math.sin(t * 0.35)) % 1, 0.9, 0.32);
      mats.shell.emissive.copy(facadeHue);
      mats.latticeFade[0].color.copy(facadeHue).lerp(lampOn, 0.5);
    });
    driveShow(scene, showGroup, showTick, (on) => {
      applyLook(on);
      boardMat.map = on ? liveScreen : houseScreen;
      if (!on) for (const mat of ribbonMats) mat.color.setRGB(1, 1, 1);
    });
    const setTimeOfDay = (mode) => {
      time = mode === 'day' ? 'day' : 'night';
      lookKey = '';
      applyLook(showGroup.visible);
    };
    setTimeOfDay(time);

    const labelGroup = addLabels(scene, placements);

    const describe = (placement) => ({
      main: `Sec ${placement.sec} · Row ${placement.row} · Seat ${placement.seat}`,
      sub: placement.accessible
        ? `${ACCESSIBLE.name} — ${placement.tier}, Kai Tak Stadium`
        : `${placement.tier} — Kai Tak Stadium`,
    });

    return {
      placements, seats, baseColors, seatIndex, wpMeshes: [], stage, roofGroup, labelGroup, showGroup, setRoofOpen,
      setTimeOfDay, describe, crowd: ktsCrowdPlan(),
    };
  },
};
