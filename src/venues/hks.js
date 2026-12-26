// Hong Kong Stadium (香港大球場), So Kon Po — the 40,000-seat LCSD stadium in the
// valley below Mount Butler. The fixed seats are traced from LCSD's seating
// layout (./hks-seat-data.js): Main Level 101-139 round the pitch, the Suite
// Level seats 201-216 / 220-232 in front of the 50 executive suites and the
// Upper Level 301-315 / 320-334 of the East and West stands. The look follows
// LCSD and press photos: dark green seats, the white fabric roofs over the East
// and West stands hung from two lattice steel arches with floodlights along
// their front trusses, the open South Stand with its video screen and
// scoreboard against the wooded hillside, and the low North Stand by the main
// entrance on Eastern Hospital Road.
//
// Concert layout: stadium concerts here are rare and no ticketing seat map for
// one was found, so the end-stage set-up is estimated from earlier stadium
// shows: the stage in front of the North Stand (closed behind it) and about
// 6,000 seats in blocks on turf protection.
import * as THREE from 'three';
import {
  addGround, applyAtmosphere, canvasTexture, createBoxInstances, createLightsticks, createMovingHeads, createScreen,
  createSeatInstances, createTrusses, createTubeInstances, driveShow, fillProfileGaps, hangTruss, hashUnit,
  labelTexture, mosaicColor, profileStripGeo, radialBins, skyTexture, terraceRings,
} from '../scene.js';
import { heightGrid, rigBoxes } from '../lib/sightlines.js';
import { HKS_BOWL_FRONT, HKS_LCSD_CAPACITY, HKS_PITCH_AREA, HKS_SEAT_RUNS } from './hks-seat-data.js';

export { HKS_BOWL_FRONT, HKS_LCSD_CAPACITY, HKS_PITCH_AREA };

// Scene units per metre (a 0.5 m seat becomes 0.22 units, as at Kai Tak).
export const HKS_METRE = 0.44;
const M = HKS_METRE;

export const HKS_PLAN_URL = 'https://www.lcsd.gov.hk/en/stadium/hks/common/images/HKS_seating_layout.jpg';

const LEVELS = {
  main: { name: 'Main Level', color: '#1d6a46', base: 0.9, riser: 0.37 },
  suite: { name: 'Suite Level', color: '#2f8a5c', base: 10.4, riser: 0.42 },
  upper: { name: 'Upper Level', color: '#58a978', base: 16.6, riser: 0.5 },
};
const FLOOR = { name: 'Pitch Floor', color: '#e3a33b' };

// Dark green bucket seats, slightly weathered.
export const HKS_SEAT_MOSAIC = [
  { color: '#1c5a3c', weight: 0.55 },
  { color: '#1f6544', weight: 0.3 },
  { color: '#2a7350', weight: 0.15 },
];

export function hksLevel(sectionId) {
  const id = Number(sectionId);
  if (id >= 300) return 'upper';
  if (id >= 200) return 'suite';
  return 'main';
}

export function hksStand(sectionId) {
  const id = Number(sectionId);
  const n = id % 100;
  if (id >= 200) return n <= 16 ? 'East Stand' : 'West Stand';
  if (id === 101 || id >= 133) return 'North Stand';
  if (n <= 12) return 'East Stand';
  if (n <= 20) return 'South Stand';
  return 'West Stand';
}

export const HKS_SECTION_IDS = Object.keys(HKS_SEAT_RUNS).map(Number).sort((a, b) => a - b);

// The North Stand faces the back of the end stage and is not sold.
export const HKS_CLOSED_FOR_END_STAGE = [134, 135, 136, 137, 138, 139];

// End stage in front of the North Stand on the north in-goal area (metres).
export const HKS_STAGE = { x0: 50, x1: 64, z0: -24, z1: 24, top: 1.8 };

// Pitch-floor blocks: three bands of five blocks, 18 rows × 22 seats each,
// facing the stage; A1-A5 nearest the stage, block 1 on the west.
const FLOOR_BLOCK = { seats: 22, rows: 18, seatPitch: 0.5, rowPitch: 0.9, aisle: 2.5 };
const FLOOR_BANDS = [{ id: 'A', front: 44 }, { id: 'B', front: 24.8 }, { id: 'C', front: 5.6 }];

export const HKS_FLOOR_BLOCKS = FLOOR_BANDS.flatMap((band) => Array.from({ length: 5 }, (_, i) => {
  const width = FLOOR_BLOCK.seats * FLOOR_BLOCK.seatPitch;
  const z0 = -(5 * width + 4 * FLOOR_BLOCK.aisle) / 2 + i * (width + FLOOR_BLOCK.aisle);
  return { id: `${band.id}${i + 1}`, front: band.front, z0, z1: z0 + width };
}));

export const HKS_LAYOUTS = [
  { id: 'end-stage', label: 'End stage', zh: '正面舞台', planUrl: HKS_PLAN_URL },
  { id: 'stadium', label: 'Stadium', zh: '大球場', planUrl: HKS_PLAN_URL },
];

export function hksRowHeight(sectionId, row) {
  const level = LEVELS[hksLevel(sectionId)];
  return level.base + (Number(row) - 1) * level.riser;
}

function sectionRuns(sectionId, row) {
  return HKS_SEAT_RUNS[Number(sectionId)]?.[Number(row)] || [];
}

export function hksRows(sectionId) {
  return Object.keys(HKS_SEAT_RUNS[Number(sectionId)] || {}).map(Number).sort((a, b) => a - b);
}

export function hksSeatCount(sectionId, row) {
  return sectionRuns(sectionId, row).reduce((sum, [first, last]) => sum + last - first + 1, 0);
}

export function hksSectionTotal(sectionId) {
  return hksRows(sectionId).reduce((sum, row) => sum + hksSeatCount(sectionId, row), 0);
}

export function hksLevelTotals() {
  const totals = { main: 0, suite: 0, upper: 0 };
  for (const id of HKS_SECTION_IDS) totals[hksLevel(id)] += hksSectionTotal(id);
  return { ...totals, total: totals.main + totals.suite + totals.upper };
}

// Seats face the nearest point of the main bowl front, so straight stands sit
// square to the pitch and corner seats turn toward the corner flag.
function facingYaw(x, z) {
  const { south, north, west, east } = HKS_BOWL_FRONT;
  const fx = Math.min(Math.max(x, south), north);
  const fz = Math.min(Math.max(z, west), east);
  let dx = fx - x;
  let dz = fz - z;
  if (dx === 0 && dz === 0) { dx = -x; dz = -z; }
  return Math.atan2(dx, dz);
}

function fixedPlacements(closed = []) {
  const placements = [];
  for (const id of HKS_SECTION_IDS) {
    if (closed.includes(id)) continue;
    const levelKey = hksLevel(id);
    const level = LEVELS[levelKey];
    const stand = hksStand(id);
    for (const row of hksRows(id)) {
      const y = hksRowHeight(id, row) * M;
      for (const [first, last, x0, z0, x1, z1] of sectionRuns(id, row)) {
        for (let seat = first; seat <= last; seat++) {
          const t = last === first ? 0 : (seat - first) / (last - first);
          const x = x0 + (x1 - x0) * t;
          const z = z0 + (z1 - z0) * t;
          placements.push({
            x: x * M, y, z: z * M, yaw: facingYaw(x, z),
            sec: id, row, seat, tier: level.name, zone: stand, level: levelKey,
            color: mosaicColor(HKS_SEAT_MOSAIC, `${id}-${row}-${seat}`),
            alt: row % 2,
          });
        }
      }
    }
  }
  return placements;
}

function floorPlacements() {
  const placements = [];
  const { seats, rows, seatPitch, rowPitch } = FLOOR_BLOCK;
  for (const block of HKS_FLOOR_BLOCKS) {
    for (let row = 1; row <= rows; row++) {
      const x = block.front - (row - 1) * rowPitch;
      for (let seat = 1; seat <= seats; seat++) {
        // Seat 1 at the east end of each row, on the right facing the stage.
        const z = block.z1 - seatPitch / 2 - (seat - 1) * seatPitch;
        placements.push({
          x: x * M, y: 0.05, z: z * M, yaw: Math.PI / 2,
          sec: block.id, row, seat, tier: FLOOR.name, zone: FLOOR.name, level: 'floor', floor: true,
          color: FLOOR.color, alt: row % 2,
        });
      }
    }
  }
  return placements;
}

export function hksPlacements(layoutId = 'end-stage') {
  if (layoutId === 'stadium') return fixedPlacements();
  return [...fixedPlacements(HKS_CLOSED_FOR_END_STAGE), ...floorPlacements()];
}

export function hksTotals(layoutId = 'end-stage') {
  const placements = hksPlacements(layoutId);
  const floor = placements.filter((p) => p.floor).length;
  return { seats: placements.length, fixed: placements.length - floor, floor };
}

/* ---------------------------------------------------------------- roof */

// Each of the East and West roofs is a fabric sheet from a front truss over
// the upper-tier front to the back of the stand, hung from a lattice arch
// that springs from the north and south ends of the stand (metres).
export const HKS_ROOF = {
  halfLength: 88,
  front: { z: 58, y: 44 },
  back: { z: 98, y: 39 },
  arch: { z: 79, span: 106, rise: 62, foot: 3 },
};

// House PA clusters hung under each roof's front truss (metres).
export const HKS_HOUSE_PA = [-60, -20, 20, 60].flatMap((x) => [-1, 1].map((side) => ({
  x, y: HKS_ROOF.front.y - 2.2, z: side * (HKS_ROOF.front.z + 0.8), w: 1.2, h: 2.4, d: 1.2,
})));

// Height of the underside of the fabric roof above (x, z) in metres, or null.
export function hksRoofHeight(x, z) {
  const { halfLength, front, back } = HKS_ROOF;
  const az = Math.abs(z);
  if (Math.abs(x) > halfLength || az < front.z || az > back.z) return null;
  const t = (az - front.z) / (back.z - front.z);
  // The fabric sags between the cross trusses every 11 m.
  const sag = 1.2 * Math.sin(Math.PI * t) * Math.abs(Math.sin((x / 11) * Math.PI));
  return front.y + (back.y - front.y) * t - sag;
}

function archY(x) {
  const { span, rise, foot } = HKS_ROOF.arch;
  return foot + (rise - foot) * (1 - (x / span) ** 2);
}

/* ---------------------------------------------------------------- show */

export function hksShowRig() {
  const rig = { trusses: [], fixtures: [], screens: [], speakers: [] };
  const { x0, x1, z0, z1, top } = HKS_STAGE;
  const half = (z1 - z0) / 2;
  const y = 17 * M;
  for (const x of [x0 + 1.5, (x0 + x1) / 2, x1 - 1.5]) {
    hangTruss(rig, x * M, (z0 + 2) * M, x * M, (z1 - 2) * M, y, 2.2, (_x, z) => [-1, (z / (half * M)) * 0.6]);
  }
  const yaw = -Math.PI / 2;
  rig.screens.push({ x: (x1 - 0.6) * M, y: (top + 7.5) * M, z: 0, w: (z1 - z0 - 6) * M, h: 13 * M, yaw });
  for (const side of [-1, 1]) {
    rig.screens.push({ x: (x0 + 3) * M, y: 10 * M, z: side * (z1 + 7) * M, w: 11 * M, h: 7 * M, yaw });
    rig.speakers.push({ x: (x0 + 0.8) * M, y: 12 * M, z: side * (z1 + 1.2) * M, w: 1.2 * M, h: 9 * M, d: 1.4 * M });
  }
  return rig;
}

function stageBox() {
  const { x0, x1, z0, z1, top } = HKS_STAGE;
  return { x0: x0 * M, x1: x1 * M, z0: z0 * M, z1: z1 * M, top: top * M };
}

export function hksCrowdPlan(layoutId = 'end-stage') {
  if (layoutId === 'stadium') {
    // A pitch-side mic for the half-time show, in front of the West Stand.
    return {
      scale: M, seatY: 0.125, seed: 1994,
      performer: { x: 0, y: 0.05, z: -(HKS_PITCH_AREA.width / 2 - 3) * M, yaw: 0 },
    };
  }
  const deck = stageBox();
  return {
    scale: M, seatY: 0.125, seed: 1994,
    performer: { x: deck.x0 + 1.5 * M, y: deck.top, z: 0, yaw: -Math.PI / 2, deck },
  };
}

const hksRoofGrid = heightGrid((x, z) => {
  const h = hksRoofHeight(x / M, z / M);
  return h === null ? null : h * M;
}, { x0: -90 * M, x1: 90 * M, z0: -100 * M, z1: 100 * M, step: 2 });

// Sight-line model: the stage, its LED wall and IMAG screens, the stage roof
// trusses, hung PA, and the fabric roofs over the East and West upper tiers.
export function hksSightlines(layoutId = 'end-stage') {
  const ceilings = [{ kind: 'roof', height: hksRoofGrid }];
  if (layoutId === 'stadium') {
    const pitch = HKS_PITCH_AREA;
    return {
      stage: { x: 0, z: 0, w: pitch.length * M, d: pitch.width * M, top: 0.05 },
      screens: [HKS_SOUTH_SCREEN].map(screenSpec),
      obstructions: HKS_HOUSE_PA.map(({ x, y, z, w, h, d }) => ({
        kind: 'speaker', x: x * M, y: y * M, z: z * M, w: w * M, h: h * M, d: d * M,
      })),
      ceilings,
    };
  }
  const rig = hksShowRig();
  const { x0, x1, z0, z1, top } = stageBox();
  return {
    stage: { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, top },
    screens: rig.screens,
    obstructions: [...rigBoxes(rig), ...rig.speakers.map((box) => ({ kind: 'speaker', ...box }))],
    ceilings,
  };
}

// The 12.8 m × 7.68 m video screen and 9.6 m × 6.72 m scoreboard on the
// South Stand (LCSD facilities list), facing north up the pitch.
const SOUTH_BACK = -116.5;
export const HKS_SOUTH_SCREEN = { x: SOUTH_BACK + 1, y: 25.5, z: -10, w: 12.8, h: 7.68 };
export const HKS_SCOREBOARD = { x: SOUTH_BACK + 1, y: 25.3, z: 10, w: 9.6, h: 6.72 };

function screenSpec({ x, y, z, w, h }) {
  return { x: x * M, y: y * M, z: z * M, w: w * M, h: h * M, yaw: Math.PI / 2 };
}

/* ------------------------------------------------------------ the look */

export const HKS_TIMES_OF_DAY = {
  day: {
    sky: ['#4f8fd0', '#dbe8f0'],
    fog: { color: '#c9d9e3', range: [220, 560] },
    hemisphere: { sky: '#e8f2ff', ground: '#5d6a52', intensity: 1.1 },
    sun: { color: '#fff3df', intensity: 1.8, position: [-70, 120, 55], shadow: 80 },
    fill: { color: '#b6ccff', intensity: 0.3 },
    ground: '#6f756f',
    hills: '#3f6a40',
    windows: 0,
    fabric: 0.08,
  },
  night: {
    sky: ['#03060f', '#1d2a4c'],
    fog: { color: '#0c1325', range: [220, 520] },
    hemisphere: { sky: '#42548a', ground: '#120f0a', intensity: 0.5 },
    sun: { color: '#bccbff', intensity: 0.3, position: [55, 100, -60] },
    fill: { color: '#5a6fb0', intensity: 0.12 },
    ground: '#10141a',
    hills: '#0f1712',
    windows: 1,
    fabric: 0.55,
  },
};

export const HKS_DEFAULT_TIME = 'night';

// Lighting levels for a time of day and the show-effects switch.
export function hksAtmosphere(time, { show = false } = {}) {
  const night = time === 'night';
  return {
    time: night ? 'night' : 'day',
    preset: HKS_TIMES_OF_DAY[night ? 'night' : 'day'],
    floodlights: night ? (show ? 0.15 : 1) : 0,
    house: show ? 0.2 : night ? 0.35 : 0.6,
  };
}

function pitchTexture(withCover) {
  // 130 m × 74 m pitch area at 12 px per metre with a 105 m × 68 m pitch.
  const s = 12;
  return canvasTexture(130 * s, 74 * s, (x, w, h) => {
    for (let i = 0; i < 20; i++) {
      x.fillStyle = i % 2 ? '#3d873c' : '#489444';
      x.fillRect((i * w) / 20, 0, w / 20 + 1, h);
    }
    const m = (v) => v * s;
    const left = (w - m(105)) / 2;
    const top = (h - m(68)) / 2;
    x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 0.12 * s;
    x.strokeRect(left, top, m(105), m(68));
    x.beginPath(); x.moveTo(w / 2, top); x.lineTo(w / 2, top + m(68)); x.stroke();
    x.beginPath(); x.arc(w / 2, h / 2, m(9.15), 0, Math.PI * 2); x.stroke();
    for (const side of [0, 1]) {
      const edge = side ? left + m(105) : left;
      const dir = side ? -1 : 1;
      x.strokeRect(Math.min(edge, edge + dir * m(16.5)), h / 2 - m(20.15), m(16.5), m(40.3));
      x.strokeRect(Math.min(edge, edge + dir * m(5.5)), h / 2 - m(9.15), m(5.5), m(18.3));
    }
    if (withCover) {
      // Grey turf-protection tiles under the concert floor (south edge 14 m
      // south of halfway, north edge at the in-goal line behind the stage).
      x.fillStyle = '#8d9196';
      const x0 = w / 2 - m(14);
      x.fillRect(x0, m(1.5), w - x0 - m(0.5), h - m(3));
      x.strokeStyle = 'rgba(40,44,50,0.5)'; x.lineWidth = 1;
      for (let gx = x0; gx < w; gx += m(2)) { x.beginPath(); x.moveTo(gx, m(1.5)); x.lineTo(gx, h - m(1.5)); x.stroke(); }
      for (let gy = m(1.5); gy < h - m(1.5); gy += m(2)) { x.beginPath(); x.moveTo(x0, gy); x.lineTo(w - m(0.5), gy); x.stroke(); }
    }
  });
}

function addField(scene, withCover) {
  const { south, north, west, east } = HKS_BOWL_FRONT;
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry((north - south) * M, (east - west) * M),
    new THREE.MeshStandardMaterial({ color: 0x2f6a35, roughness: 0.95 }),
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(((north + south) / 2) * M, 0.01, ((east + west) / 2) * M);
  apron.receiveShadow = true;
  scene.add(apron);
  const field = new THREE.Mesh(
    new THREE.PlaneGeometry(HKS_PITCH_AREA.length * M, HKS_PITCH_AREA.width * M),
    new THREE.MeshStandardMaterial({ map: pitchTexture(withCover), roughness: 0.92 }),
  );
  field.rotation.x = -Math.PI / 2;
  field.position.y = 0.025;
  field.receiveShadow = true;
  field.userData.label = 'Pitch 球場';
  scene.add(field);
  return field;
}

const TERRACE_GROUPS = [
  { name: 'main', base: 0 },
  { name: 'suite', base: LEVELS.suite.base - 0.9 },
  { name: 'upper', base: LEVELS.upper.base - 1.1 },
];

// Per-sector row radii for each level, front to back, for the stepped terraces.
export function hksTerraceRows(placements, bins = 240) {
  return TERRACE_GROUPS.map((group) => {
    const rows = new Map();
    for (const p of placements) {
      if (p.level !== group.name) continue;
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

function addTerraces(scene, placements) {
  const material = new THREE.MeshStandardMaterial({ color: 0x8b8d8f, roughness: 0.95, side: THREE.DoubleSide });
  for (const group of hksTerraceRows(placements)) {
    if (!group.rows.length) continue;
    const mesh = new THREE.Mesh(profileStripGeo(terraceRings(group.rows, group.base * M)), material);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  // Back walls of each level, the suite glazing and the upper-tier fascia.
  const bins = 240;
  const lowerBack = fillProfileGaps(radialBins(placements.filter((p) => p.level === 'main'), bins).max, 4).map((r) => r + 0.3);
  const suite = radialBins(placements.filter((p) => p.level === 'suite'), bins);
  const upper = radialBins(placements.filter((p) => p.level === 'upper'), bins);
  const strip = (rings, mat) => scene.add(new THREE.Mesh(profileStripGeo(rings), mat));
  const wall = new THREE.MeshStandardMaterial({ color: 0x9a9c9c, roughness: 0.9, side: THREE.DoubleSide });
  const underSuite = lowerBack.map((r, b) => (Number.isFinite(suite.max[b]) ? r : NaN));
  strip([{ r: underSuite, y: 0 }, { r: underSuite, y: (LEVELS.suite.base - 0.9) * M }], wall);
  // Open South / North stands: a parapet behind the back row.
  const openBack = lowerBack.map((r, b) => (Number.isFinite(suite.max[b]) ? NaN : r));
  const topRow = placements.filter((p) => p.level === 'main').reduce((y, p) => Math.max(y, p.y), 0);
  strip([{ r: openBack, y: 0 }, { r: openBack, y: topRow + 0.5 }], wall);

  const suiteBack = fillProfileGaps(suite.max, 3).map((r) => r + 0.35);
  const glass = canvasTexture(1024, 96, (x, w, h) => {
    x.fillStyle = '#1b2024'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < w / 32; i++) {
      x.fillStyle = hashUnit(`hks-suite${i}`) > 0.25 ? '#f1d6a0' : '#3a4048';
      x.fillRect(i * 32 + 3, 12, 26, h - 24);
    }
  });
  glass.wrapS = THREE.RepeatWrapping; glass.repeat.set(40, 1);
  strip([{ r: suiteBack, y: (LEVELS.suite.base - 0.9) * M }, { r: suiteBack, y: (LEVELS.upper.base - 1.1) * M }],
    new THREE.MeshBasicMaterial({ map: glass, side: THREE.DoubleSide }));
  const upperFront = fillProfileGaps(upper.min, 3).map((r) => r - 0.35);
  const upperBack = fillProfileGaps(upper.max, 3).map((r) => r + 0.35);
  const fascia = new THREE.MeshStandardMaterial({ color: 0xe6e8e8, roughness: 0.7, side: THREE.DoubleSide });
  strip([{ r: upperFront, y: (LEVELS.upper.base - 2.2) * M }, { r: upperFront, y: (LEVELS.upper.base - 0.4) * M }], fascia);
  strip([{ r: upperBack, y: (LEVELS.upper.base - 1.1) * M }, { r: upperBack, y: (HKS_ROOF.back.y - 0.5) * M }], wall);
  return { topRow };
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

// Triangular lattice arch: three chords along the parabola with zig-zag web.
function archTubes(side) {
  const { span, z } = HKS_ROOF.arch;
  const tubes = [];
  const n = 44;
  const zc = side * z;
  const node = (i) => {
    const x = -span + (2 * span * i) / n;
    return { x, y: archY(x) };
  };
  const off = [[0, -1.6, 0], [0, 1.1, -1.4], [0, 1.1, 1.4]];
  for (let i = 0; i < n; i++) {
    const a = node(i), b = node(i + 1);
    for (const [, dy, dz] of off) {
      tubes.push({ a: [a.x * M, (a.y + dy) * M, (zc + dz) * M], b: [b.x * M, (b.y + dy) * M, (zc + dz) * M], r: 0.32 * M });
    }
    const [p, q] = i % 2 ? [off[1], off[2]] : [off[2], off[1]];
    tubes.push({ a: [a.x * M, (a.y + off[0][1]) * M, zc * M], b: [b.x * M, (b.y + p[1]) * M, (zc + p[2]) * M], r: 0.14 * M });
    tubes.push({ a: [a.x * M, (a.y + q[1]) * M, (zc + q[2]) * M], b: [b.x * M, (b.y + off[0][1]) * M, zc * M], r: 0.14 * M });
  }
  return tubes;
}

function addRoof(scene) {
  const group = new THREE.Group();
  const { halfLength, front, back } = HKS_ROOF;
  const fabric = new THREE.MeshStandardMaterial({
    color: 0xf4f3ef, emissive: 0xfff8ea, emissiveIntensity: 0.08, roughness: 0.85, side: THREE.DoubleSide,
    transparent: true, opacity: 0.94,
  });
  const steel = new THREE.MeshStandardMaterial({ color: 0xeef0f2, roughness: 0.45, metalness: 0.25 });
  const tubes = [];
  for (const side of [-1, 1]) {
    // Fabric panels between cross trusses, sagging between them.
    const nx = 64, nz = 12;
    const positions = [], index = [];
    for (let j = 0; j <= nz; j++) {
      const az = front.z + ((back.z - front.z) * j) / nz;
      for (let i = 0; i <= nx; i++) {
        const x = -halfLength + (2 * halfLength * i) / nx;
        positions.push(x * M, (hksRoofHeight(x, side * az) ?? front.y) * M + 0.02, side * az * M);
      }
    }
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i, b = a + nx + 1;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const sheet = new THREE.Mesh(geometry, fabric);
    sheet.castShadow = true;
    sheet.name = `roof-${side < 0 ? 'west' : 'east'}`;
    group.add(sheet);

    // Front and back trusses, cross trusses every 11 m, the arch and its hangers.
    const fz = side * front.z, bz = side * back.z;
    tubes.push({ a: [-halfLength * M, front.y * M, fz * M], b: [halfLength * M, front.y * M, fz * M], r: 0.4 * M });
    tubes.push({ a: [-halfLength * M, (front.y + 2.2) * M, fz * M], b: [halfLength * M, (front.y + 2.2) * M, fz * M], r: 0.3 * M });
    tubes.push({ a: [-halfLength * M, back.y * M, bz * M], b: [halfLength * M, back.y * M, bz * M], r: 0.35 * M });
    for (let x = -halfLength; x <= halfLength + 0.1; x += 11) {
      tubes.push({ a: [x * M, (front.y + 2.2) * M, fz * M], b: [x * M, (back.y + 1.5) * M, bz * M], r: 0.22 * M });
      tubes.push({ a: [x * M, front.y * M, fz * M], b: [x * M, back.y * M, bz * M], r: 0.2 * M });
      tubes.push({ a: [x * M, front.y * M, fz * M], b: [x * M, (front.y + 2.2) * M, fz * M], r: 0.12 * M });
      const y = archY(x);
      if (y > front.y + 2) {
        tubes.push({ a: [x * M, (y - 1.6) * M, side * HKS_ROOF.arch.z * M], b: [x * M, (front.y + 2.2) * M, fz * M], r: 0.06 * M });
        tubes.push({ a: [x * M, (y - 1.6) * M, side * HKS_ROOF.arch.z * M], b: [x * M, (back.y + 1.5) * M, bz * M], r: 0.06 * M });
      }
    }
    tubes.push(...archTubes(side));
    // Columns at the back of the stand.
    for (let x = -halfLength; x <= halfLength + 0.1; x += 22) {
      tubes.push({ a: [x * M, 0, (bz + side * 0.5) * M], b: [x * M, back.y * M, bz * M], r: 0.5 * M });
    }
  }
  const steelwork = createTubeInstances(tubes, steel, 6);
  steelwork.castShadow = true;
  group.add(steelwork);

  // Floodlights in a row on top of each front truss.
  const lamps = [];
  for (const side of [-1, 1]) {
    for (let x = -halfLength + 4; x <= halfLength - 4; x += 3.2) {
      lamps.push({ x: x * M, y: (front.y + 3.1) * M, z: side * (front.z - 0.6) * M, w: 0.9 * M, h: 0.9 * M, d: 0.5 * M, yaw: 0 });
    }
  }
  const lampMaterial = new THREE.MeshBasicMaterial({ color: 0xfff4dc });
  group.add(createBoxInstances(lamps, lampMaterial));
  group.add(createBoxInstances(HKS_HOUSE_PA.map(({ x, y, z, w, h, d }) => ({ x: x * M, y: y * M, z: z * M, w: w * M, h: h * M, d: d * M })),
    new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.8 })));
  const halo = new THREE.Points(
    new THREE.BufferGeometry().setFromPoints(lamps.map(({ x, y, z }) => new THREE.Vector3(x, y, z))),
    new THREE.PointsMaterial({
      color: 0xfff6e4, size: 2.2, map: glowTexture(), transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  halo.name = 'floodlight-halos';
  group.add(halo);
  scene.add(group);
  return { group, materials: { fabric, lamps: lampMaterial, halo: halo.material } };
}

function addSouthBoards(scene, screenMaterial) {
  const back = new THREE.MeshStandardMaterial({ color: 0xc9cdd0, roughness: 0.6 });
  for (const [spec, face] of [[HKS_SOUTH_SCREEN, screenMaterial], [HKS_SCOREBOARD, new THREE.MeshBasicMaterial({ map: scoreTexture() })]]) {
    const s = screenSpec(spec);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.6 * M, s.h + 1.6 * M, s.w + 1.6 * M), back);
    frame.position.set(s.x - 0.9 * M, s.y, s.z);
    const screen = createScreen(s.w, s.h, face, back);
    screen.position.set(s.x, s.y, s.z);
    screen.rotation.y = s.yaw;
    const legs = new THREE.Mesh(new THREE.BoxGeometry(1.2 * M, s.y - s.h / 2, 1.2 * M), back);
    legs.position.set(s.x - 1.2 * M, (s.y - s.h / 2) / 2, s.z);
    scene.add(frame, screen, legs);
  }
}

function scoreTexture() {
  return canvasTexture(640, 448, (x, w, h) => {
    x.fillStyle = '#0b1220'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#0e6f5b'; x.fillRect(0, 0, w, 70);
    x.fillStyle = '#ffffff'; x.textAlign = 'center';
    x.font = '800 44px system-ui, "PingFang HK", "Noto Sans TC", sans-serif';
    x.fillText('香港大球場', w / 2, 52);
    x.font = '900 150px system-ui'; x.fillStyle = '#ffd34d';
    x.fillText('19:30', w / 2, 260);
    x.font = '700 46px system-ui'; x.fillStyle = '#9fe3c8';
    x.fillText('HONG KONG STADIUM', w / 2, 360);
  });
}

// So Kon Po: Mount Butler's wooded slopes rise behind the South Stand, Happy
// Valley and Causeway Bay towers stand to the west and north.
function addSurroundings(scene) {
  const group = new THREE.Group();
  const hillMaterial = new THREE.MeshStandardMaterial({ color: 0x3f6a40, roughness: 1, flatShading: true });
  for (const [x, z, radius, height] of [
    [-190, -40, 120, 85], [-230, 120, 140, 110], [-200, -190, 120, 70], [-90, 210, 90, 60], [10, 260, 120, 90],
  ]) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 10), hillMaterial);
    hill.position.set(x, height / 2 - 0.2, z);
    group.add(hill);
  }
  const blocks = [];
  for (let i = 0; i < 170; i++) {
    const theta = hashUnit(`hks-block-a${i}`) * Math.PI * 2;
    // Hillside to the south and south-east.
    if (Math.cos(theta) < -0.35 || (Math.sin(theta) > 0.5 && Math.cos(theta) < 0.3)) continue;
    const r = 130 + hashUnit(`hks-block-r${i}`) * 200;
    const tall = Math.cos(theta) > 0.3 ? 1.8 : 1;
    const h = (14 + Math.pow(hashUnit(`hks-block-h${i}`), 2) * 50) * tall;
    blocks.push({
      x: r * Math.cos(theta), y: h / 2, z: r * Math.sin(theta), yaw: theta,
      w: 8 + hashUnit(`hks-block-w${i}`) * 10, h, d: 8 + hashUnit(`hks-block-d${i}`) * 10,
    });
  }
  const windows = canvasTexture(64, 128, (x, w, h) => {
    x.fillStyle = '#000000'; x.fillRect(0, 0, w, h);
    for (let row = 0; row < 32; row++) {
      for (let col = 0; col < 8; col++) {
        if (hashUnit(`hks-window${row}-${col}`) < 0.42) continue;
        x.fillStyle = hashUnit(`hks-warm${row}-${col}`) < 0.7 ? '#ffd9a0' : '#cfe4ff';
        x.fillRect(col * 8 + 2, row * 4 + 1, 4, 2);
      }
    }
  });
  const buildings = new THREE.MeshStandardMaterial({
    color: 0xb3b8bd, roughness: 0.8, emissive: 0xffffff, emissiveMap: windows, emissiveIntensity: 0,
  });
  group.add(createBoxInstances(blocks, buildings));
  scene.add(group);
  return { hills: hillMaterial, buildings };
}

function spriteLabel(texture, point, width, height) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.position.copy(point);
  sprite.scale.set(width, height, 1);
  return sprite;
}

const SECTION_LABEL = { width: 256, height: 128, font: '900 76px system-ui', textY: 90, subY: 124 };
const STAND_LABEL = { font: '900 96px system-ui', subFont: '700 40px system-ui, "PingFang HK", sans-serif', textY: 120 };

function addLabels(scene, placements) {
  const group = new THREE.Group();
  const centres = new Map();
  for (const p of placements) {
    const entry = centres.get(p.sec) || { x: 0, z: 0, y: 0, count: 0, color: p.floor ? FLOOR.color : LEVELS[p.level].color };
    entry.x += p.x; entry.z += p.z; entry.y = Math.max(entry.y, p.y); entry.count++;
    centres.set(p.sec, entry);
  }
  for (const [id, e] of centres) {
    group.add(spriteLabel(labelTexture(String(id), '', e.color, SECTION_LABEL),
      new THREE.Vector3(e.x / e.count, e.y + 1.2, e.z / e.count), 2.8, 1.4));
  }
  for (const [name, zh, x, z, y] of [
    ['NORTH', '北看台', 92, 0, 10], ['SOUTH', '南看台', -122, 0, 24], ['WEST', '西看台', 0, -104, 22], ['EAST', '東看台', 0, 104, 22],
  ]) {
    group.add(spriteLabel(labelTexture(name, zh, '#0e6f5b', STAND_LABEL), new THREE.Vector3(x * M, y, z * M), 7, 3.5));
  }
  scene.add(group);
  return group;
}

export const HKS_SEAT_PLAN = {
  status: 'estimated',
  note: 'Section positions and the seat cells come from the LCSD Hong Kong Stadium seating layout: 39,635 traced seats against LCSD’s 39,916 (Main 18,256, Suite 3,153, Upper 18,507). Row and seat numbers are estimated from each seat’s place on the plan, wheelchair spaces are not shown, and the end-stage pitch blocks and closed North Stand are estimated — no ticketing seat map for a concert here was found.',
  noteZh: '區域位置及座位格取自康文署香港大球場座位平面圖：共描繪 39,635 個座位，康文署數字為 39,916 個（主層 18,256、廂房層 3,153、高層 18,507）。行號及座位號碼按座位在平面圖上的位置估算，未標示輪椅位；正面舞台的草地座位區及關閉的北看台亦屬估算，因未能找到此場地演唱會的售票座位表。',
};

export const hks = {
  id: 'hks',
  name: 'Hong Kong Stadium',
  zh: '香港大球場',
  subtitle: 'So Kon Po · outdoor stadium with East / West roofs',
  seatPlan: HKS_SEAT_PLAN,
  dims: '39,635 drawn seats · Main 101–139, Suite 201–232 and Upper 301–334 · 130 m × 74 m pitch area',
  planUrl: HKS_PLAN_URL,
  roofLabel: 'East / West fabric roofs and arches',
  showEffects: true,
  sightlines: hksSightlines,
  dayNight: true,
  defaultCamera: { position: [-80, 62, 26], target: [6, 2, 0] },
  defaultLayout: 'end-stage',
  layouts: HKS_LAYOUTS.map((layout) => {
    const totals = hksTotals(layout.id);
    const dims = layout.id === 'stadium'
      ? `${totals.seats.toLocaleString('en-US')} drawn seats · Main, Suite and Upper levels`
      : `${totals.seats.toLocaleString('en-US')} modelled seats · ${totals.floor.toLocaleString('en-US')} on the pitch · North Stand closed behind the stage`;
    return { ...layout, dims };
  }),
  sides: [
    { color: LEVELS.main.color, name: 'Main Level 101–139' },
    { color: LEVELS.suite.color, name: 'Suite Level 201–232' },
    { color: LEVELS.upper.color, name: 'Upper Level 301–334' },
    { color: FLOOR.color, name: 'Pitch floor blocks (end stage)' },
  ],

  build({ scene, environment }, { layout: layoutId = 'end-stage' } = {}) {
    const layout = layoutId === 'stadium' ? 'stadium' : 'end-stage';
    const endStage = layout === 'end-stage';

    const ground = addGround(scene, 160, 0x070c10, -0.04);
    ground.receiveShadow = true;
    const surroundings = addSurroundings(scene);
    const field = addField(scene, endStage);

    const placements = hksPlacements(layout);
    addTerraces(scene, hksPlacements('stadium'));

    const { seats, baseColors, seatIndex } = createSeatInstances(placements, {
      boxes: [
        { size: [0.19, 0.05, 0.15], pos: [0, 0.1, 0.02] },
        { size: [0.19, 0.17, 0.035], pos: [0, 0.18, -0.065] },
      ],
      shade: () => 1,
      altShade: 0.03,
      roughness: 0.6,
    });
    seats.receiveShadow = true;
    scene.add(seats);

    const houseScreen = canvasTexture(1024, 614, (x, w, h) => {
      const grad = x.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#0d3b2e'); grad.addColorStop(1, '#0b2442');
      x.fillStyle = grad; x.fillRect(0, 0, w, h);
      x.textAlign = 'center'; x.fillStyle = '#ffffff';
      x.font = '800 150px system-ui, "PingFang HK", "Noto Sans TC", sans-serif'; x.fillText('香港大球場', w / 2, 290);
      x.font = '700 70px system-ui'; x.fillStyle = '#7fe0b5'; x.fillText('HONG KONG STADIUM', w / 2, 420);
    });
    const liveScreen = canvasTexture(1024, 460, (x, w, h) => {
      const grad = x.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#0b3d5c'); grad.addColorStop(0.55, '#16a36b'); grad.addColorStop(1, '#ffd34d');
      x.fillStyle = grad; x.fillRect(0, 0, w, h);
      x.textAlign = 'center'; x.fillStyle = '#ffffff';
      x.font = '900 150px system-ui, sans-serif'; x.fillText('LIVE', w / 2, 230);
      x.font = '800 60px system-ui, "PingFang HK", sans-serif'; x.fillText('大球場演唱會', w / 2, 330);
    });
    const boardMat = new THREE.MeshBasicMaterial({ map: houseScreen });
    addSouthBoards(scene, boardMat);

    const roof = addRoof(scene);
    const houseLight = new THREE.HemisphereLight(0xf4f2ee, 0x26302a, 0.6);
    scene.add(houseLight);
    const floodlight = new THREE.DirectionalLight(0xf2f5ff, 0);
    floodlight.position.set(0, 80, 0);
    scene.add(floodlight);

    /* concert show: the end stage with its LED wall, roof trusses, moving
       heads, IMAG screens and PA, and light-sticks round the stands */
    const showGroup = new THREE.Group();
    const showTick = [];
    const BEAM_COLORS = [0x2fffb0, 0x2fd8ff, 0xffc247, 0xff4fc8, 0xfff4e0];
    let stage = field;
    if (endStage) {
      const { x0, x1, z0, z1, top } = stageBox();
      const deckMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.6 });
      stage = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, top, z1 - z0), deckMat);
      stage.position.set((x0 + x1) / 2, top / 2, (z0 + z1) / 2);
      stage.userData.label = 'Stage 舞台';
      scene.add(stage);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, z1 - z0),
        new THREE.MeshStandardMaterial({ color: 0x0d1a14, emissive: 0x2fffb0, emissiveIntensity: 0.9 }));
      edge.position.set(x0 - 0.08, top - 0.04, 0);
      showGroup.add(edge);

      const rig = hksShowRig();
      const roofY = 19 * M;
      showGroup.add(createTrusses(rig.trusses, roofY));
      // Ground-supported stage roof: four towers and a black canopy.
      const towers = [];
      for (const x of [x0 + 0.3, x1 - 0.3]) for (const z of [z0 + 0.3, z1 - 0.3]) towers.push({ x, y: roofY / 2, z, w: 0.5, h: roofY, d: 0.5 });
      towers.push({ x: (x0 + x1) / 2, y: roofY + 0.2, z: 0, w: x1 - x0 + 0.6, h: 0.25, d: z1 - z0 + 0.6 });
      showGroup.add(createBoxInstances(towers, new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.7, metalness: 0.3 })));
      const heads = createMovingHeads(rig.fixtures, { colors: BEAM_COLORS, length: 32, radius: 2.6 });
      showGroup.add(heads.group);
      showTick.push(heads.tick);
      const liveMat = new THREE.MeshBasicMaterial({ map: liveScreen });
      const panelMat = new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.7 });
      for (const { x, y, z, w, h, yaw } of rig.screens) {
        const screen = createScreen(w, h, liveMat, panelMat);
        screen.position.set(x, y, z); screen.rotation.y = yaw;
        showGroup.add(screen);
      }
      showGroup.add(createBoxInstances(rig.speakers, new THREE.MeshStandardMaterial({ color: 0x111215, roughness: 0.8 })));
      showTick.push((t) => liveMat.color.setScalar(0.82 + 0.18 * Math.sin(t * 2.1)));
    }
    const sticks = createLightsticks(placements, { fraction: 0.25, seed: 1994, colors: BEAM_COLORS.slice(0, 3), lift: 0.42, size: 0.14 });
    showGroup.add(sticks.points);
    showTick.push(sticks.tick);
    scene.add(showGroup);

    /* day / night: sky, sun or moon, floodlights, the city lights and the
       floodlit fabric, re-resolved when the time or the show changes */
    let time = HKS_DEFAULT_TIME;
    const skies = {};
    const lampOff = new THREE.Color(0x6f737b);
    const lampOn = new THREE.Color(0xfff4dc);
    const mats = roof.materials;
    const applyLook = (showOn) => {
      const look = hksAtmosphere(time, { show: showOn });
      const { preset } = look;
      if (environment) {
        skies[time] ??= skyTexture(...preset.sky);
        applyAtmosphere(environment, {
          background: skies[time], fog: preset.fog, hemisphere: preset.hemisphere, sun: preset.sun, fill: preset.fill,
        });
      }
      houseLight.intensity = look.house;
      floodlight.intensity = 1.6 * look.floodlights;
      mats.lamps.color.copy(lampOff).lerp(lampOn, Math.min(1, look.floodlights * 1.5 + (look.time === 'day' ? 0.2 : 0)));
      mats.halo.opacity = look.floodlights * 0.9;
      mats.fabric.emissiveIntensity = preset.fabric * (look.time === 'night' ? 0.3 + 0.7 * look.floodlights : 1);
      ground.material.color.set(preset.ground);
      surroundings.hills.color.set(preset.hills);
      surroundings.buildings.emissiveIntensity = preset.windows;
    };
    driveShow(scene, showGroup, showTick, (on) => {
      applyLook(on);
      boardMat.map = on ? liveScreen : houseScreen;
    });
    const setTimeOfDay = (mode) => {
      time = mode === 'day' ? 'day' : 'night';
      applyLook(showGroup.visible);
    };
    setTimeOfDay(time);

    const labelGroup = addLabels(scene, placements);

    const describe = (p) => ({
      main: p.floor ? `Block ${p.sec} · Row ${p.row} · Seat ${p.seat}` : `Sec ${p.sec} · Row ${p.row} · Seat ${p.seat}`,
      sub: p.floor ? `${FLOOR.name}, Hong Kong Stadium` : `${p.zone} — ${p.tier}, Hong Kong Stadium`,
    });

    return {
      placements, seats, baseColors, seatIndex, wpMeshes: [], stage, roofGroup: roof.group, labelGroup, showGroup,
      setTimeOfDay, describe, crowd: hksCrowdPlan(layout),
    };
  },
};
