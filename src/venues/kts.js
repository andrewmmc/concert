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
  addGround, canvasTexture, ceilingFade, createBoxInstances, createLightsticks, createMovingHeads, createScreen,
  createSeatInstances, createTrusses, driveShow, fillProfileGaps, hangTruss, hashUnit, labelTexture, mosaicColor,
  profileStripGeo, radialBins, terraceRings,
} from '../scene.js';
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

function stadiumRadius(theta, a, b, power = 3.6) {
  const c = Math.abs(Math.cos(theta)) / a;
  const s = Math.abs(Math.sin(theta)) / b;
  return Math.pow(Math.pow(c, power) + Math.pow(s, power), -1 / power);
}

// Stadium shell: the L3 corporate-suite ring between Level 2 and Level 5,
// LED ribbon boards on both fascias, the fixed roof over the stands and the
// retractable roof over the pitch opening.
export const KTS_SHELL = {
  bins: 240,
  suitesY: [8.15, 9.25],
  upperFasciaY: [9.25, 9.85],
  upperBaseY: 8.6,
  roofEdgeY: 17.6,
  opening: { a: 38, b: 27, y: 19 },
  retractableY: 20.2,
  // Hung just inside the roof opening, high enough for the Level 5 rows
  // behind each board to see under it.
  screen: { w: 12, h: 5.4, x: 36, y: 17.1 },
};

// Concert set in the stage pocket in front of the south stand (-X): stage,
// LED backdrop and three lighting trusses aimed up the pitch.
export const KTS_SHOW_STAGE = { x0: -30, x1: -21, z0: -13, z1: 13, top: 0.9 };

export function ktsShowRig() {
  const rig = { trusses: [], fixtures: [] };
  const { x0, x1, z0, z1 } = KTS_SHOW_STAGE;
  const half = (z1 - z0) / 2 - 1;
  for (const x of [x0 + 1.5, (x0 + x1) / 2, x1 - 1]) {
    hangTruss(rig, x, z0 + 1, x, z1 - 1, 11, 2.4, (_x, z) => [1, z / half * 0.6]);
  }
  return rig;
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
  field.userData.label = 'Playing Field 球場';
  scene.add(field);
  return field;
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
  dims: '47,459 bowl seats · 512 companion + 512 wheelchair positions · sections 101-110, 201-203, 212-240 and 501-539',
  roofLabel: 'Retractable roof structure',
  showEffects: true,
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
    const { scene } = ctx;
    const shell = KTS_SHELL;
    const { bins } = shell;

    addGround(scene, 120, 0x070c10, -0.04);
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
      if (group.rows.length) strip(terraceRings(group.rows, group.base), terraceMat);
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

    /* roof: the fixed roof over the stands (dark underside, white rafters
       and floodlights round its inner edge) and the closed retractable roof
       on white trusses over the pitch; it fades out for overhead views */
    const roofGroup = new THREE.Group();
    {
      const { opening, retractableY, roofEdgeY } = shell;
      const fadeMats = [];
      const fading = (material) => { material.transparent = true; fadeMats.push(material); return material; };
      const sectorAngle = (b) => (b / bins) * Math.PI * 2;
      const openingR = Array.from({ length: bins }, (_, b) => stadiumRadius(sectorAngle(b), opening.a, opening.b));
      const outerR = profile.upperBack.map((r, b) => (Number.isFinite(r) ? r : profile.lowerBack[b]));

      const fixedMat = fading(new THREE.MeshStandardMaterial({ color: 0x33363c, roughness: 0.9, side: THREE.DoubleSide }));
      const fixed = new THREE.Mesh(profileStripGeo([{ r: outerR, y: roofEdgeY }, { r: openingR, y: opening.y }]), fixedMat);

      const white = [];
      for (let b = 0; b < bins; b += 6) {
        const t = sectorAngle(b);
        white.push(new THREE.Vector3(outerR[b] * Math.cos(t), roofEdgeY - 0.2, outerR[b] * Math.sin(t)),
          new THREE.Vector3(openingR[b] * Math.cos(t), opening.y - 0.2, openingR[b] * Math.sin(t)));
      }
      const chordY = [opening.y - 0.6, retractableY - 0.15];
      const chords = [];
      for (const z of [-opening.b, -opening.b / 3, opening.b / 3, opening.b]) {
        for (const y of chordY) chords.push({ x: 0, y, z, w: opening.a * 2 + 4, h: 0.35, d: 0.35 });
        for (let x = -opening.a - 2, k = 0; x < opening.a + 2; x += 4, k++) {
          const [ya, yb] = k % 2 ? chordY : [chordY[1], chordY[0]];
          white.push(new THREE.Vector3(x, ya, z), new THREE.Vector3(x + 4, yb, z));
        }
      }
      for (let x = -opening.a + 4; x < opening.a; x += 8) {
        chords.push({ x, y: chordY[0], z: 0, w: 0.3, h: 0.3, d: opening.b * 2 });
      }
      const whiteMat = fading(new THREE.MeshStandardMaterial({ color: 0xf2f3f5, roughness: 0.4, metalness: 0.3 }));
      const chordMesh = createBoxInstances(chords, whiteMat);
      const webMat = fading(new THREE.LineBasicMaterial({ color: 0xe8eaee }));
      const webLines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(white), webMat);

      const panelMat = fading(new THREE.MeshStandardMaterial({ color: 0xc5c8cc, roughness: 0.85, side: THREE.DoubleSide }));
      const panels = new THREE.Mesh(new THREE.PlaneGeometry(opening.a * 2 + 4, opening.b * 2 + 4), panelMat);
      panels.rotation.x = Math.PI / 2;
      panels.position.y = retractableY;

      const lamps = [];
      for (let b = 0; b < bins; b += 2) {
        const t = sectorAngle(b), r = openingR[b] + 1.2;
        lamps.push({ x: r * Math.cos(t), y: opening.y - 0.35, z: r * Math.sin(t), yaw: -t, w: 0.35, h: 0.2, d: 0.35 });
      }
      const lampMat = fading(new THREE.MeshBasicMaterial({ color: 0xfaf8f0 }));
      const lampMesh = createBoxInstances(lamps, lampMat);

      const fadeObjects = [chordMesh, webLines, lampMesh];
      panels.frustumCulled = false;
      panels.onBeforeRender = (_renderer, _scene, camera) => {
        const k = ceilingFade(camera.position.y, opening.y, retractableY + 8);
        for (const m of fadeMats) m.opacity = k;
        panelMat.depthWrite = fixedMat.depthWrite = k > 0.98;
        for (const o of fadeObjects) o.visible = k > 0.02;
      };
      roofGroup.add(fixed, panels, chordMesh, webLines, lampMesh);
    }
    scene.add(roofGroup);

    const houseLight = new THREE.HemisphereLight(0xf4f2ee, 0x26302a, 0.6);
    scene.add(houseLight);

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
      showGroup.add(createTrusses(rig.trusses, shell.opening.y - 0.6));
      const heads = createMovingHeads(rig.fixtures, { colors: BEAM_COLORS, length: 30, radius: 2.4 });
      showGroup.add(heads.group);
      showTick.push(heads.tick);

      const liveMat = new THREE.MeshBasicMaterial({ map: liveScreen });
      const panelMat = new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.7 });
      const addScreen = (w, h, px, py, pz) => {
        const screen = createScreen(w, h, liveMat, panelMat);
        screen.position.set(px, py, pz); screen.rotation.y = Math.PI / 2;
        showGroup.add(screen);
      };
      addScreen(z1 - z0 - 4, 8, x0 + 0.4, top + 4.2, (z0 + z1) / 2);
      for (const side of [-1, 1]) addScreen(5, 7, x0 + 3, 6.5, side * (z1 + 2.8));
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
    driveShow(scene, showGroup, showTick, (on) => {
      houseLight.intensity = on ? 0.2 : 0.6;
      boardMat.map = on ? liveScreen : houseScreen;
      if (!on) for (const mat of ribbonMats) mat.color.setRGB(1, 1, 1);
    });

    const labelGroup = addLabels(scene, placements);

    const describe = (placement) => ({
      main: `Sec ${placement.sec} · Row ${placement.row} · Seat ${placement.seat}`,
      sub: placement.accessible
        ? `${ACCESSIBLE.name} — ${placement.tier}, Kai Tak Stadium`
        : `${placement.tier} — Kai Tak Stadium`,
    });

    return { placements, seats, baseColors, seatIndex, wpMeshes: [], stage, roofGroup, labelGroup, showGroup, describe };
  },
};
