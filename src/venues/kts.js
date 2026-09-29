// Kai Tak Stadium (啟德主場館) — fixed stadium seating bowl built from the seat
// positions printed on misc/kts/stadium_seating_plan.pdf. Level 2 has the inset
// north blocks 101-110 and sections 201-203 and 212-240; Level 5 has 39 blocks
// numbered from 501 at the north-west end, each with lower rows A-M (A-J where a
// vomitory cuts through) and upper rows AA-QQ. Seat numbers run continuously
// around each stand exactly as printed, and WX marks wheelchair/companion places.
import * as THREE from 'three';
import { addGround, createSeatInstances, labelTexture } from '../scene.js';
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
            color: accessible ? ACCESSIBLE.color : tier.color,
            accessible,
            alt: accessible ? 0 : ROW_INDEX.get(row) % 2,
          });
        }
      }
    }
  }
  return placements;
}

function stadiumRadius(theta, a, b, power = 3.6) {
  const c = Math.abs(Math.cos(theta)) / a;
  const s = Math.abs(Math.sin(theta)) / b;
  return Math.pow(Math.pow(c, power) + Math.pow(s, power), -1 / power);
}

function stadiumPoint(theta, a, b, y) {
  const radius = stadiumRadius(theta, a, b);
  return new THREE.Vector3(radius * Math.cos(theta), y, radius * Math.sin(theta));
}

function stadiumStripGeometry(rings, segments = 240) {
  const positions = [];
  const indices = [];
  rings.forEach((ring) => {
    for (let i = 0; i <= segments; i++) {
      const theta = (i / segments) * Math.PI * 2;
      const point = stadiumPoint(theta, ring.a, ring.b, ring.y);
      positions.push(point.x, point.y, point.z);
    }
  });
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let i = 0; i < segments; i++) {
      const a = ring * (segments + 1) + i;
      const b = a + segments + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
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

function addField(scene) {
  const front = ktsScenePoint(KTS_BOWL_FRONT.left, KTS_BOWL_FRONT.top);
  const back = ktsScenePoint(KTS_BOWL_FRONT.right, KTS_BOWL_FRONT.bottom);
  const infield = new THREE.Mesh(
    new THREE.PlaneGeometry(back.x - front.x, back.z - front.z),
    new THREE.MeshStandardMaterial({ color: 0x0f2a21, roughness: 0.95 }),
  );
  infield.rotation.x = -Math.PI / 2;
  infield.position.y = 0.01;
  scene.add(infield);

  // A 105 m × 68 m pitch at the plan's ~0.28 m per point.
  const width = 375 * PLAN_SCALE;
  const depth = 243 * PLAN_SCALE;
  const field = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshStandardMaterial({ color: 0x153b2d, roughness: 0.92 }),
  );
  field.rotation.x = -Math.PI / 2;
  field.position.y = 0.025;
  field.userData.label = 'Playing Field 球場';
  scene.add(field);

  const w = width / 2;
  const d = depth / 2;
  scene.add(new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-w, 0.06, -d), new THREE.Vector3(w, 0.06, -d),
      new THREE.Vector3(w, 0.06, d), new THREE.Vector3(-w, 0.06, d),
    ]),
    new THREE.LineBasicMaterial({ color: 0x8fc9a7 }),
  ));
  scene.add(new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.06, -d), new THREE.Vector3(0, 0.06, d),
    ]),
    new THREE.LineBasicMaterial({ color: 0x5e9978, transparent: true, opacity: 0.65 }),
  ));
  return field;
}

// One thin tread under every printed run gives the bowl its stepped surface.
function addTreads(scene) {
  const runs = [];
  for (const section of KTS_SECTIONS) {
    for (const row of section.rows) {
      for (const [first, last, x0, y0, x1, y1] of sectionRuns(section.id, row)) {
        runs.push({ section: section.id, row, first, last, x0, y0, x1, y1 });
      }
    }
  }
  const treads = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.96 }),
    runs.length,
  );
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  runs.forEach((run, index) => {
    const a = ktsScenePoint(run.x0, run.y0);
    const b = ktsScenePoint(run.x1, run.y1);
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const seats = run.last - run.first;
    const pitch = seats ? length / seats : 0.22;
    const angle = length ? Math.atan2(-(b.z - a.z), b.x - a.x) : facingYaw(run.x0, run.y0);
    quaternion.setFromAxisAngle(up, angle);
    position.set((a.x + b.x) / 2, ktsRowHeight(run.section, run.row) - 0.02, (a.z + b.z) / 2);
    scale.set(length + pitch, 0.05, 0.34);
    matrix.compose(position, quaternion, scale);
    treads.setMatrixAt(index, matrix);
  });
  treads.instanceMatrix.needsUpdate = true;
  scene.add(treads);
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
  dims: '47,459 bowl seats · 512 companion + 512 wheelchair positions · sections 101-110, 201-203, 212-240 and 501-539',
  roofLabel: 'Retractable roof structure',
  defaultCamera: { position: [58, 56, 66], target: [0, 3, 0] },
  defaultLayout: 'stadium',
  layouts: [{ id: 'stadium', label: 'Stadium', zh: '主場館' }],
  sides: [
    { color: TIERS.inner.color, name: 'Inner Bowl 101-110' },
    { color: TIERS.lower.color, name: 'Lower Level 201-240' },
    { color: TIERS.upper.color, name: 'Upper Level 501-539' },
    { color: ACCESSIBLE.color, name: 'Accessible seating (row WX)' },
    { color: '#ec3978', name: 'Hospitality' },
  ],

  build(ctx) {
    const { scene } = ctx;

    addGround(scene, 120, 0x070c10, -0.04);
    const stage = addField(scene);
    addTreads(scene);
    addHospitality(scene);

    const placements = ktsPlacements();
    const { seats, baseColors, seatIndex } = createSeatInstances(placements, {
      boxes: [
        { size: [0.19, 0.05, 0.15], pos: [0, 0.1, 0.02] },
        { size: [0.19, 0.17, 0.035], pos: [0, 0.18, -0.065] },
      ],
      shade: (p) => (p.accessible ? 1 : tierFor(p.sec).shade),
    });
    scene.add(seats);

    const roofGroup = new THREE.Group();
    roofGroup.add(new THREE.Mesh(stadiumStripGeometry([
      { a: 57, b: 46, y: 17.5 },
      { a: 38, b: 27, y: 18.6 },
    ]), new THREE.MeshBasicMaterial({
      color: 0x315b73,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    })));
    const ribs = [];
    for (let i = 0; i < 32; i++) {
      const theta = (i / 32) * Math.PI * 2;
      ribs.push(stadiumPoint(theta, 57, 46, 17.5));
      ribs.push(stadiumPoint(theta, 38, 27, 18.6));
    }
    roofGroup.add(new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(ribs),
      new THREE.LineBasicMaterial({ color: 0x4d86a0, transparent: true, opacity: 0.45 }),
    ));
    scene.add(roofGroup);

    const labelGroup = addLabels(scene, placements);

    const describe = (placement) => ({
      main: `Sec ${placement.sec} · Row ${placement.row} · Seat ${placement.seat}`,
      sub: placement.accessible
        ? `${ACCESSIBLE.name} — ${placement.tier}, Kai Tak Stadium`
        : `${placement.tier} — Kai Tak Stadium`,
    });

    return { placements, seats, baseColors, seatIndex, wpMeshes: [], stage, roofGroup, labelGroup, describe };
  },
};
