// Studio City Event Center (新濠影滙綜藝館), Studio City Macau.  Sources,
// what is official and what is estimated: ./studio-city-data.js.
//
// Geometry (scene units = metres, x right and z down on the official plan,
// stage end at +z): the front row of the bowl runs round a rectangle with
// rounded far corners — 30.4 m across and open at the stage end — and every
// later row is set back from it.  Rows 1–6 are the Hussey MXP telescopic
// front rows, then a cross-aisle, then the fixed back rows 7–16 (far end),
// 7–17 (sides) and 7–18 (corners).  Sections follow the plan clockwise from
// the west side by the stage (102) round to the east side (113), and seats
// are numbered clockwise within each section.  Club Seats 306–309 and the 16
// VIP suites sit on the L2M mezzanine above the back of the bowl.
//
// The interior follows the venue photos: crimson upholstered seats on black
// frames, charcoal terraces with grey aisle stairs, red stacking chairs on a
// grey carpeted floor, black concourse walls, the dark mezzanine fascia with
// glazed, warm-lit suites under a champagne cove light, and an open black
// roof of steel trusses and catwalks.
import * as THREE from 'three';
import {
  addGround, addOutline, canvasTexture, ceilingFade, createBoxInstances, createLightsticks, createMovingHeads,
  createScreen, createSeatInstances, createTrusses, driveShow, hangTruss, hashUnit, labelTexture, mosaicColor,
} from '../scene.js';
import { rigBoxes } from '../lib/sightlines.js';
import {
  STUDIO_CITY_CAPACITY, STUDIO_CITY_FLOOR_ROW_PITCH, STUDIO_CITY_LAYOUTS, STUDIO_CITY_OFFICIAL_PLANS,
  STUDIO_CITY_SECTION_DEFS, STUDIO_CITY_SUITE_COUNT, floorRowLetter, studioCityLayout,
} from './studio-city-data.js';

export { STUDIO_CITY_LAYOUTS, studioCityLayout };

// Front-row outline: half-width, far-end reach, corner radius and the end of
// the side rows at the stage end.
export const STUDIO_CITY_FRONT = { a: 15.2, far: 16.2, r: 4, zEnd: 18.6 };
export const STUDIO_CITY_HALL = {
  backWall: 23.2, concourse: 16.0, mezzanineY: 9.8, outerWall: 21.2, trussY: 20, deckY: 23,
};
export const STUDIO_CITY_SEAT_PITCH = 0.55;
export const STUDIO_CITY_AISLE = 1.1;
const FLOOR_SEAT = 0.5;

export const STUDIO_CITY_COLORS = {
  seats: ['#c0222f', '#a01b27'],
  club: '#6d1c27',
  floor: '#cf2b33',
  suites: '#e8c58f',
  cove: '#f1dcb0',
};
const SEAT_MOSAIC = [{ color: STUDIO_CITY_COLORS.seats[0], weight: 0.7 }, { color: STUDIO_CITY_COLORS.seats[1], weight: 0.3 }];

/* ---------- front-row path ---------- */

const { a: A, far: F, r: R, zEnd: Z_END } = STUDIO_CITY_FRONT;
const XC = A - R, ZC = -(F - R);
const LW = Z_END - ZC, LA = R * Math.PI / 2, LN = 2 * XC;
export const STUDIO_CITY_PATH_LENGTH = 2 * LW + 2 * LA + LN;
const L = STUDIO_CITY_PATH_LENGTH;

// Point and outward normal at clockwise arc length u along the front row,
// from the west side at the stage end (u = 0) round to the east side (u = L).
// Beyond either end the side runs on towards the stage-end wall.
export function frontPoint(u) {
  if (u <= LW) return { x: -A, z: Z_END - u, nx: -1, nz: 0 };
  if (u <= LW + LA) {
    const t = Math.PI + (u - LW) / R;
    return { x: -XC + R * Math.cos(t), z: ZC + R * Math.sin(t), nx: Math.cos(t), nz: Math.sin(t) };
  }
  if (u <= LW + LA + LN) return { x: -XC + (u - LW - LA), z: -F, nx: 0, nz: -1 };
  if (u <= LW + 2 * LA + LN) {
    const t = 1.5 * Math.PI + (u - LW - LA - LN) / R;
    return { x: XC + R * Math.cos(t), z: ZC + R * Math.sin(t), nx: Math.cos(t), nz: Math.sin(t) };
  }
  return { x: A, z: ZC + (u - LW - 2 * LA - LN), nx: 1, nz: 0 };
}

// Arc length of a plan position: { z } on the west side, { deg } round the
// north-west corner or { x } along the far end.
function stationOf(at) {
  if (at.z !== undefined) return Z_END - at.z;
  if (at.deg !== undefined) return LW + R * (at.deg - 180) * Math.PI / 180;
  return LW + LA + (at.x + XC);
}

// Signed distance (m) from the front-row outline: negative on the floor.
export function frontDistance(x, z) {
  if (z >= ZC) return Math.abs(x) - A;
  const qx = Math.abs(x) - XC, qz = ZC - z;
  if (qx <= 0) return qz - R;
  return Math.hypot(qx, qz) - R;
}

// The outline `d` metres behind the front row between two arc lengths,
// sampled with cumulative length so seats can be spaced along it.
const pathCache = new Map();
export function offsetPath(u0, u1, d) {
  const key = `${u0.toFixed(3)}:${u1.toFixed(3)}:${d.toFixed(3)}`;
  if (pathCache.has(key)) return pathCache.get(key);
  const steps = Math.max(2, Math.ceil((u1 - u0) / 0.1));
  const points = [];
  let s = 0;
  for (let i = 0; i <= steps; i++) {
    const b = frontPoint(u0 + (u1 - u0) * i / steps);
    const p = { x: b.x + b.nx * d, z: b.z + b.nz * d, nx: b.nx, nz: b.nz };
    if (points.length) s += Math.hypot(p.x - points.at(-1).x, p.z - points.at(-1).z);
    points.push({ ...p, s });
  }
  const path = { points, length: s };
  pathCache.set(key, path);
  return path;
}

export function pathPointAt(path, s) {
  const pts = path.points;
  let lo = 0, hi = pts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (pts[mid].s <= s) lo = mid; else hi = mid;
  }
  const a = pts[lo], b = pts[hi];
  const f = Math.max(0, Math.min(1, (s - a.s) / ((b.s - a.s) || 1)));
  const nx = a.nx + (b.nx - a.nx) * f, nz = a.nz + (b.nz - a.nz) * f;
  return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, yaw: Math.atan2(-nx, -nz) };
}

/* ---------- rows and sections ---------- */

const FRONT_PITCH = 0.85, CROSS_AISLE = 1.4;
export function rowDepth(row) {
  return row <= 6 ? (row - 1) * FRONT_PITCH : 5 * FRONT_PITCH + CROSS_AISLE + (row - 7) * FRONT_PITCH;
}
export function rowHeight(row) {
  return row <= 6 ? 0.5 + (row - 1) * 0.36 : 3.2 + (row - 7) * 0.5;
}
const CLUB = { d0: 16.6, pitch: 0.95, y0: 10.4, rise: 0.55 };
const clubDepth = (row) => CLUB.d0 + (row - 1) * CLUB.pitch;
const clubHeight = (row) => CLUB.y0 + (row - 1) * CLUB.rise;

const range = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i);

export const STUDIO_CITY_SECTIONS = STUDIO_CITY_SECTION_DEFS.map((def) => {
  const [w0, w1] = def.at.map(stationOf);
  const span = def.side === 'east' ? [L - w1, L - w0] : [w0, w1];
  return { ...def, span, rowList: range(def.rows[0], def.rows[1]) };
});
const SECTION_BY_ID = new Map(STUDIO_CITY_SECTIONS.map((s) => [s.id, s]));

const depthOf = (section, row) => (section.club ? clubDepth(row) : rowDepth(row));
const heightOf = (section, row) => (section.club ? clubHeight(row) : rowHeight(row));

// Seats of one section row: pinned counts where a source gives them, else as
// many as fit at the seat pitch, leaving half an aisle at each end.
export function studioCityRowSeats(sectionId, row) {
  const section = SECTION_BY_ID.get(Number(sectionId));
  if (!section || !section.rowList.includes(Number(row))) return [];
  const path = offsetPath(section.span[0], section.span[1], depthOf(section, Number(row)));
  const usable = path.length - STUDIO_CITY_AISLE;
  const n = section.seats ? section.seats(Number(row)) : Math.max(0, Math.floor(usable / STUDIO_CITY_SEAT_PITCH + 1e-3));
  const pitch = Math.min(STUDIO_CITY_SEAT_PITCH, usable / n);
  return range(1, n).map((seat) => ({ seat, ...pathPointAt(path, path.length / 2 + (seat - 1 - (n - 1) / 2) * pitch) }));
}

export function studioCitySeatNumbers(sectionId, row) {
  return studioCityRowSeats(sectionId, row).map((p) => p.seat);
}

export function studioCityRowLabels(sectionId) {
  return SECTION_BY_ID.get(Number(sectionId))?.rowList ?? [];
}

// Rows a layout opens in a section: the runway floor retracts the side
// sections' telescopic rows 1–6.
export function studioCityOpenRows(layoutId, sectionId) {
  const layout = studioCityLayout(layoutId);
  const section = SECTION_BY_ID.get(Number(sectionId));
  if (!section) return [];
  return layout.retracted.includes(section.id) ? section.rowList.filter((row) => row >= 7) : section.rowList;
}

export function studioCityIsRestrictedView(layoutId, sectionId) {
  return studioCityLayout(layoutId).restricted.includes(Number(sectionId));
}

/* ---------- floor ---------- */

function stageRects(layout) {
  return [layout.stage, ...layout.runway];
}
const insideRect = (x, z, rect, margin) => Math.abs(x - rect.x) < rect.w / 2 + margin && Math.abs(z - rect.z) < rect.d / 2 + margin;

// Floor seats of a block: rows run away from the stage, seat 1 at the west
// (plan-left) end, as the fan guide gives for the 2015 floor.  Seats within
// 0.9 m of the bowl front or 0.8 m of the stage or runway are left out.
export function studioCityFloorSeats(block, layout) {
  const [x0, x1] = block.x;
  const count = Math.floor((x1 - x0) / FLOOR_SEAT + 1e-9);
  const pitch = (x1 - x0) / count;
  const seats = [];
  for (let i = block.rows[0]; i <= block.rows[1]; i++) {
    const z = block.z - (i - block.rows[0]) * STUDIO_CITY_FLOOR_ROW_PITCH;
    for (let k = 1; k <= count; k++) {
      const x = x0 + (k - 0.5) * pitch;
      if (frontDistance(x, z) > -0.9) continue;
      if (stageRects(layout).some((rect) => insideRect(x, z, rect, 0.8))) continue;
      seats.push({ x, z, row: floorRowLetter(i), seat: k, rowIndex: i });
    }
  }
  return seats;
}

/* ---------- placements and totals ---------- */

export function studioCityPlacements(layoutId = 'end-stage') {
  const layout = studioCityLayout(layoutId);
  const placements = [];
  for (const section of STUDIO_CITY_SECTIONS) {
    const restricted = layout.restricted.includes(section.id);
    for (const row of studioCityOpenRows(layout.id, section.id)) {
      const stand = section.club ? 'club' : row <= 6 ? 'front' : 'back';
      const tier = section.club ? 'Club Seats' : 'Lower Bowl';
      for (const p of studioCityRowSeats(section.id, row)) {
        placements.push({
          x: p.x, y: heightOf(section, row), z: p.z, yaw: p.yaw,
          sec: section.id, row, seat: p.seat, stand, tier, restricted, depth: depthOf(section, row),
          zone: restricted ? 'Restricted view' : section.club ? 'Club Seats' : row <= 6 ? 'Telescopic seats' : 'Fixed seats',
          color: section.club ? STUDIO_CITY_COLORS.club : mosaicColor(SEAT_MOSAIC, `${section.id}-${row}-${p.seat}`),
          alt: row % 2, widthScale: 0.95,
        });
      }
    }
  }
  for (const block of layout.floor) {
    for (const seat of studioCityFloorSeats(block, layout)) {
      placements.push({
        x: seat.x, y: 0.05, z: seat.z, yaw: 0, sec: block.id, row: seat.row, seat: seat.seat,
        stand: 'floor', tier: 'Arena Floor', zone: 'Arena Floor', restricted: false,
        color: STUDIO_CITY_COLORS.floor, alt: seat.rowIndex % 2, widthScale: 0.85,
      });
    }
  }
  return placements;
}

export function studioCityTotals(layoutId = 'end-stage') {
  const totals = { front: 0, back: 0, club: 0, floor: 0 };
  for (const p of studioCityPlacements(layoutId)) totals[p.stand]++;
  return { ...totals, bowl: totals.front + totals.back, seats: totals.front + totals.back + totals.club + totals.floor, published: STUDIO_CITY_CAPACITY };
}

export function studioCityOpenSections(layoutId) {
  return [...new Set(studioCityPlacements(layoutId).filter((p) => typeof p.sec === 'number').map((p) => p.sec))].sort((a, b) => a - b);
}

/* ---------- show set-up, sight lines, crowd ---------- */

const stageFront = (stage) => stage.z - stage.d / 2;

// Concert rig: three trusses over the stage aimed down the hall, one over the
// front of the floor (and two along a runway), the LED backdrop, an IMAG
// screen and a PA hang each side of the stage front.
export function studioCityShowRig(layoutId = 'end-stage') {
  const layout = studioCityLayout(layoutId);
  const { stage } = layout;
  const rig = { trusses: [], fixtures: [], screens: [], speakers: [] };
  const half = stage.w / 2 - 1;
  for (const z of [stageFront(stage) + 1.2, stage.z, stage.z + stage.d / 2 - 1]) {
    hangTruss(rig, -half, z, half, z, 12.5, 2.6, (x) => [x / half * 0.4, -1]);
  }
  hangTruss(rig, -12, stageFront(stage) - 6, 12, stageFront(stage) - 6, 11.5, 4, (x) => [x / 12 * 0.6, -1]);
  for (const side of layout.runway.length ? [-1, 1] : []) {
    hangTruss(rig, side * 3.2, 2, side * 3.2, stageFront(stage) - 0.5, 11, 3.2, () => [-side * 0.8, -0.5]);
  }
  rig.screens.push({ x: stage.x, y: stage.top + 4.4, z: stage.z + stage.d / 2 - 0.4, w: Math.min(18, stage.w - 4), h: 7.6, yaw: Math.PI });
  const imag = stage.w / 2 + 2.6;
  for (const side of [-1, 1]) {
    rig.screens.push({ x: side * imag, y: 8, z: stageFront(stage) + 1, w: 4.4, h: 5.8, yaw: Math.PI });
    rig.speakers.push({ x: side * (stage.w / 2 + 0.6), y: 9.6, z: stageFront(stage) + 0.6, w: 1.1, h: 5.2, d: 1.1 });
  }
  return rig;
}

export function studioCitySightlines(layoutId = 'end-stage') {
  const layout = studioCityLayout(layoutId);
  const rig = studioCityShowRig(layout.id);
  const { stage } = layout;
  return {
    stage: { x: stage.x, z: stage.z, w: stage.w, d: stage.d, top: stage.top },
    screens: rig.screens,
    obstructions: [...rigBoxes(rig), ...rig.speakers.map((box) => ({ kind: 'speaker', ...box }))],
  };
}

// Seated crowd everywhere, and the singer at the front of the stage facing
// the hall.
export function studioCityCrowdPlan(layoutId = 'end-stage') {
  const { stage } = studioCityLayout(layoutId);
  return { scale: 1, seatY: 0.26, seed: 2015, performer: { x: stage.x, y: stage.top + 0.01, z: stageFront(stage) + 1.4, yaw: Math.PI } };
}

/* ---------- textures ---------- */

function suitesTexture() {
  const tex = canvasTexture(1024, 128, (x, w, h) => {
    x.fillStyle = '#121310'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      const lit = hashUnit(`scec-suite${i}`) > 0.25;
      const grad = x.createLinearGradient(0, 12, 0, h - 12);
      grad.addColorStop(0, lit ? '#f6dcaa' : '#4a4436');
      grad.addColorStop(1, lit ? '#a87c4c' : '#24221c');
      x.fillStyle = grad; x.fillRect(i * 256 + 10, 12, 236, h - 28);
      x.fillStyle = 'rgba(18,17,14,0.55)';
      for (let m = 1; m < 4; m++) x.fillRect(i * 256 + 10 + m * 59, 12, 3, h - 28);
    }
    x.fillStyle = '#b9b39f'; x.fillRect(0, h - 8, w, 8);
  });
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function coveTexture() {
  const tex = canvasTexture(512, 64, (x, w, h) => {
    const grad = x.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#fff3d6'); grad.addColorStop(0.6, '#e7c991'); grad.addColorStop(1, '#8c7249');
    x.fillStyle = grad; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 8; i++) x.fillRect(i * 64 + 28, 8, 8, 8);
  });
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function carpetTexture() {
  const tex = canvasTexture(512, 512, (x, w, h) => {
    x.fillStyle = '#5d625f'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      const t = hashUnit(`scec-carpet${i}`);
      x.fillStyle = `rgba(${t > 0.5 ? '255,255,255' : '0,0,0'},${0.03 + t * 0.03})`;
      x.fillRect(hashUnit(`scx${i}`) * w, hashUnit(`scy${i}`) * h, 2 + t * 6, 2 + t * 6);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/* ---------- builders ---------- */

// A vertical strip following the outline `d` behind the front row between
// two arc lengths; u runs along the strip in `repeat`-metre tiles.
function curtain(d, u0, u1, y0, y1, material, repeat = 8) {
  const path = offsetPath(u0, u1, d);
  const positions = [], uvs = [], index = [];
  path.points.forEach((p, k) => {
    positions.push(p.x, y0, p.z, p.x, y1, p.z);
    uvs.push(p.s / repeat, 0, p.s / repeat, 1);
    if (k > 0) index.push(2 * k - 2, 2 * k - 1, 2 * k, 2 * k - 1, 2 * k + 1, 2 * k);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

// Boxes laid along the outline between depths d0 and d1, from y0 to y1.
function bandBoxes(u0, u1, d0, d1, y0, y1, step = 1) {
  const path = offsetPath(u0, u1, (d0 + d1) / 2);
  const n = Math.max(1, Math.ceil(path.length / step));
  const len = path.length / n;
  return Array.from({ length: n }, (_, i) => {
    const p = pathPointAt(path, (i + 0.5) * len);
    return { x: p.x, y: (y0 + y1) / 2, z: p.z, w: len + 0.06, h: y1 - y0, d: d1 - d0, yaw: p.yaw };
  });
}

// Charcoal treads under every open section row and grey aisle stairs at the
// section ends; retracted telescopic rows fold into a dark stack.
function terraceBoxes(layoutId) {
  const layout = studioCityLayout(layoutId);
  const treads = [], stairs = [], stacks = [];
  for (const section of STUDIO_CITY_SECTIONS.filter((s) => !s.club)) {
    const [u0, u1] = section.span;
    const open = new Set(studioCityOpenRows(layout.id, section.id));
    for (const row of section.rowList) {
      const d = rowDepth(row), y = rowHeight(row);
      if (!open.has(row)) continue;
      treads.push(...bandBoxes(u0 - 0.5, u1 + 0.5, d - FRONT_PITCH / 2, d + FRONT_PITCH / 2, 0, y));
      for (const u of [u0, u1]) stairs.push(...bandBoxes(u - 0.5, u + 0.5, d - FRONT_PITCH / 2, d + FRONT_PITCH / 2, 0, y - 0.1, 1));
    }
    if (layout.retracted.includes(section.id)) stacks.push(...bandBoxes(u0, u1, rowDepth(6) - 0.9, rowDepth(6) + 0.6, 0, 2.4));
  }
  // Cross-aisle between rows 6 and 7, all round.
  const walk = bandBoxes(-2, L + 2, rowDepth(6) + FRONT_PITCH / 2, rowDepth(7) - FRONT_PITCH / 2, 0, rowHeight(6) + 0.3);
  return { treads: [...treads, ...walk], stairs, stacks };
}

function addLabels(scene, placements) {
  const group = new THREE.Group();
  const centres = new Map();
  for (const p of placements) {
    const e = centres.get(p.sec) || { x: 0, z: 0, y: 0, n: 0, stand: p.stand };
    e.x += p.x; e.z += p.z; e.y = Math.max(e.y, p.y); e.n++;
    centres.set(p.sec, e);
  }
  for (const [id, e] of centres) {
    const sub = e.stand === 'floor' ? 'FLOOR' : e.stand === 'club' ? 'CLUB' : 'LEVEL 1';
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: labelTexture(String(id), sub, e.stand === 'floor' ? '#f2f4f7' : '#f1d39a'), transparent: true, depthTest: false,
    }));
    sprite.position.set(e.x / e.n, e.stand === 'floor' ? 3 : e.y + 2.2, e.z / e.n);
    sprite.scale.set(4.6, 2.3, 1);
    group.add(sprite);
  }
  scene.add(group);
  return group;
}

const layoutDims = (layoutId) => {
  const totals = studioCityTotals(layoutId);
  return `${totals.seats.toLocaleString('en-US')} modelled seats · ${STUDIO_CITY_SUITE_COUNT} VIP suites · published up to ${STUDIO_CITY_CAPACITY.toLocaleString('en-US')}`;
};

// Sections, rows, restricted views and Club Seats come from the official
// maps; seats per row are estimated almost everywhere.
export const STUDIO_CITY_SEAT_PLAN = {
  status: 'estimated',
  note: 'Sections, front rows 1–6 and back rows 7–18, the 102 / 113 restricted views, Club Seats 306–309 rows 1–5 and the runway floor rows A–FF follow official 2026 Studio City seat maps. Seats per row are estimated, except 207 / 208 and 307 / 308 from a fan seat guide; no public map lists every seat.',
  noteZh: '區域、第 1 至 6 行前排及第 7 至 18 行後排、102 及 113 區視線受阻區、306 至 309 區貴賓席第 1 至 5 行，以及伸展台配置的場地 A 至 FF 行，均按 2026 年新濠影滙官方座位圖編排。每行座位數為估算，只有 207、208、307 及 308 區取自網民座位攻略；並無公開資料列出每個座位。',
};

export const studioCity = {
  id: 'studio-city',
  name: 'Studio City Event Center',
  zh: '新濠影滙綜藝館',
  region: { name: 'Macau', zh: '澳門', country: 'MO' },
  seatPlan: STUDIO_CITY_SEAT_PLAN,
  subtitle: 'Studio City Macau · end-stage and runway concert plans',
  dims: `Lower bowl 102–113 and 205–210 · Club Seats 306–309 · ${STUDIO_CITY_SUITE_COUNT} VIP suites · up to ${STUDIO_CITY_CAPACITY.toLocaleString('en-US')}`,
  planUrl: STUDIO_CITY_OFFICIAL_PLANS[0].url,
  roofLabel: 'Roof trusses and catwalks',
  showEffects: true,
  sightlines: studioCitySightlines,
  defaultCamera: { position: [40, 46, -58], target: [0, 2, 3] },
  defaultLayout: 'end-stage',
  layouts: STUDIO_CITY_LAYOUTS.map((layout) => ({
    id: layout.id,
    label: layout.label,
    zh: layout.zh,
    dims: layoutDims(layout.id),
    planUrl: STUDIO_CITY_OFFICIAL_PLANS.find((plan) => plan.id === layout.plans[0]).url,
  })),
  sides: [
    { color: SEAT_MOSAIC[0].color, name: 'Crimson bowl seats' },
    { color: STUDIO_CITY_COLORS.club, name: 'Club Seats 306–309' },
    { color: STUDIO_CITY_COLORS.floor, name: 'Red floor chairs' },
    { color: STUDIO_CITY_COLORS.suites, name: 'VIP suites' },
  ],

  build({ scene }, opts = {}) {
    const layout = studioCityLayout(opts.layout);
    const hall = STUDIO_CITY_HALL;
    const { stage } = layout;
    addGround(scene, 150, 0x08090c, -0.05);

    /* grey carpeted floor with the floor-block outlines */
    {
      const tex = carpetTexture(); tex.repeat.set(8, 8);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * (A + 22), hall.backWall + F + 24),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(0, 0, (hall.backWall - F - 24) / 2);
      scene.add(floor);
      for (const block of layout.floor) {
        const z1 = block.z, z0 = block.z - (block.rows[1] - block.rows[0]) * STUDIO_CITY_FLOOR_ROW_PITCH;
        addOutline(scene, (block.x[0] + block.x[1]) / 2, (z0 + z1) / 2, block.x[1] - block.x[0] + 0.4, z1 - z0 + 0.8, 0x8a7550, 0.01);
      }
    }

    const placements = studioCityPlacements(layout.id);

    /* charcoal terraces, grey aisle stairs and folded telescopic stacks */
    {
      const t = terraceBoxes(layout.id);
      scene.add(createBoxInstances(t.treads, new THREE.MeshStandardMaterial({ color: 0x2e3034, roughness: 0.95 })));
      scene.add(createBoxInstances(t.stairs, new THREE.MeshStandardMaterial({ color: 0x8f9296, roughness: 0.85 })));
      if (t.stacks.length) scene.add(createBoxInstances(t.stacks, new THREE.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.8 })));
    }

    /* black concourse wall, mezzanine slab and fascia, suites, club terrace,
       champagne cove light and the upper walls */
    const coveMats = [];
    {
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x111215, roughness: 1, side: THREE.DoubleSide });
      const fasciaMat = new THREE.MeshStandardMaterial({ color: 0x1f2522, roughness: 0.8, side: THREE.DoubleSide });
      const ends = [-(hall.backWall - Z_END), L + (hall.backWall - Z_END)];
      scene.add(curtain(hall.concourse, ...ends, 0, hall.mezzanineY, wallMat));
      scene.add(createBoxInstances(bandBoxes(...ends, hall.concourse - 0.6, hall.outerWall, hall.mezzanineY - 0.5, hall.mezzanineY, 1.2),
        new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.9 })));
      scene.add(curtain(hall.concourse - 0.62, ...ends, hall.mezzanineY - 1.1, hall.mezzanineY + 0.9, fasciaMat));
      scene.add(curtain(hall.outerWall, ...ends, hall.mezzanineY, hall.deckY, wallMat));

      // Suites line both sides; the club terrace fills the far end.
      const suites = new THREE.MeshBasicMaterial({ map: suitesTexture(), side: THREE.DoubleSide });
      const suiteSpan = [stationOf({ z: 17.2 }), stationOf({ z: -11.2 })];
      scene.add(curtain(CLUB.d0 + 0.2, suiteSpan[0], suiteSpan[1], hall.mezzanineY + 0.9, hall.mezzanineY + 3.4, suites, 7));
      scene.add(curtain(CLUB.d0 + 0.2, L - suiteSpan[1], L - suiteSpan[0], hall.mezzanineY + 0.9, hall.mezzanineY + 3.4, suites, 7));
      const club = STUDIO_CITY_SECTIONS.filter((s) => s.club);
      const clubBoxes = club.flatMap((s) => s.rowList.flatMap((row) => bandBoxes(s.span[0] - 0.5, s.span[1] + 0.5,
        clubDepth(row) - CLUB.pitch / 2, clubDepth(row) + CLUB.pitch / 2, hall.mezzanineY, clubHeight(row))));
      scene.add(createBoxInstances(clubBoxes, new THREE.MeshStandardMaterial({ color: 0x2a2b2f, roughness: 0.9 })));

      const coveMat = new THREE.MeshBasicMaterial({ map: coveTexture(), side: THREE.DoubleSide });
      coveMat.map.repeat.set(1, 1);
      scene.add(curtain(hall.outerWall - 0.3, ...ends, hall.mezzanineY + 4.2, hall.mezzanineY + 5.2, coveMat, 6));
      coveMats.push(coveMat);
    }

    /* seats */
    const { seats, baseColors, seatIndex } = createSeatInstances(placements, {
      boxes: [
        { size: [0.5, 0.12, 0.44], pos: [0, 0.24, 0.04] },
        { size: [0.5, 0.5, 0.09], pos: [0, 0.48, -0.17] },
      ],
      shade: (p) => (p.stand === 'club' ? 1.05 : 1), altShade: 0.03, roughness: 0.82,
    });
    scene.add(seats);

    /* stage deck (and runway) with a warm LED edge */
    const stageMat = new THREE.MeshStandardMaterial({ color: 0x15161b, roughness: 0.6 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1a140a, emissive: 0xf1c27a, emissiveIntensity: 0.75 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(stage.w, stage.top, stage.d), stageMat);
    deck.position.set(stage.x, stage.top / 2, stage.z);
    deck.name = 'stage';
    deck.userData.label = `${layout.label} ${layout.zh}`;
    scene.add(deck);
    for (const part of [stage, ...layout.runway]) {
      if (part !== stage) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(part.w, stage.top, part.d), stageMat);
        mesh.position.set(part.x, stage.top / 2, part.z);
        scene.add(mesh);
      }
      const trim = new THREE.Mesh(new THREE.BoxGeometry(part.w + 0.12, 0.06, part.d + 0.12), trimMat);
      trim.position.set(part.x, stage.top - 0.1, part.z);
      scene.add(trim);
    }
    {
      const tex = canvasTexture(1024, 512, (x, w, h) => {
        x.fillStyle = '#1b1d23'; x.fillRect(0, 0, w, h);
        x.textAlign = 'center'; x.fillStyle = '#f1d39a'; x.font = '800 150px system-ui';
        x.fillText('STAGE', w / 2, h / 2 + 10);
        x.fillStyle = '#a0a6b4'; x.font = '600 80px system-ui, "PingFang HK", sans-serif';
        x.fillText('舞台', w / 2, h / 2 + 120);
      });
      const top = new THREE.Mesh(new THREE.PlaneGeometry(stage.w - 1, stage.d - 1), new THREE.MeshBasicMaterial({ map: tex }));
      top.rotation.x = -Math.PI / 2;
      top.rotation.z = Math.PI;
      top.position.set(stage.x, stage.top + 0.01, stage.z);
      scene.add(top);
    }

    /* stage-end wall and the open black roof: truss grid and catwalks with
       house lights, fading out for overhead views */
    {
      const back = new THREE.Mesh(new THREE.PlaneGeometry(2 * (A + hall.outerWall), hall.deckY),
        new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 1, side: THREE.DoubleSide }));
      back.position.set(0, hall.deckY / 2, hall.backWall);
      scene.add(back);
    }
    const roofGroup = new THREE.Group();
    {
      const { trussY, deckY } = hall;
      const x0 = -(A + hall.outerWall), x1 = A + hall.outerWall, z0 = -(F + hall.outerWall), z1 = hall.backWall;
      const fadeMats = [];
      const fading = (material) => { material.transparent = true; fadeMats.push(material); return material; };
      const deckMat = fading(new THREE.MeshStandardMaterial({ color: 0x07080a, roughness: 1, side: THREE.DoubleSide }));
      const roofDeck = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), deckMat);
      roofDeck.rotation.x = Math.PI / 2;
      roofDeck.position.set(0, deckY, (z0 + z1) / 2);
      const chords = [], lamps = [];
      for (let x = x0 + 4; x < x1; x += 6) chords.push({ x, y: trussY, z: (z0 + z1) / 2, w: 0.45, h: 0.7, d: z1 - z0 });
      for (let z = z0 + 4; z < z1; z += 6) {
        chords.push({ x: 0, y: trussY + 1.4, z, w: x1 - x0, h: 0.4, d: 0.4 });
        for (let x = x0 + 7; x < x1 - 3; x += 6) lamps.push({ x, y: trussY - 0.4, z, w: 0.5, h: 0.2, d: 0.5 });
      }
      const chordMesh = createBoxInstances(chords, fading(new THREE.MeshStandardMaterial({ color: 0x25272c, roughness: 0.6, metalness: 0.45 })));
      const lampMesh = createBoxInstances(lamps, fading(new THREE.MeshBasicMaterial({ color: 0xf4ecdc })));
      roofDeck.frustumCulled = false;
      roofDeck.onBeforeRender = (_r, _s, camera) => {
        const k = ceilingFade(camera.position.y, trussY + 1, deckY + 7);
        for (const m of fadeMats) m.opacity = k;
        deckMat.depthWrite = k > 0.98;
        chordMesh.visible = k > 0.02;
        lampMesh.visible = k > 0.5;
      };
      roofGroup.add(roofDeck, chordMesh, lampMesh);
    }
    scene.add(roofGroup);

    const houseLight = new THREE.HemisphereLight(0xfbf1e2, 0x2a2220, 0.78);
    scene.add(houseLight);

    /* concert show: trusses with moving heads, LED backdrop and IMAG
       screens, PA hangs, the colour-chasing cove and light-sticks */
    const showGroup = new THREE.Group();
    const showTick = [];
    {
      const BEAM_COLORS = [0xff3b5c, 0xf1c27a, 0x38d9ff, 0xb46bff, 0xfff4e0];
      const rig = studioCityShowRig(layout.id);
      showGroup.add(createTrusses(rig.trusses, hall.trussY));
      const heads = createMovingHeads(rig.fixtures, { colors: BEAM_COLORS, length: 22 });
      showGroup.add(heads.group);
      showTick.push(heads.tick);

      const liveTex = canvasTexture(1024, 576, (x, w, h) => {
        const grad = x.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#14070a'); grad.addColorStop(0.5, '#a3122a'); grad.addColorStop(1, '#f1c27a');
        x.fillStyle = grad; x.fillRect(0, 0, w, h);
        x.textAlign = 'center'; x.fillStyle = '#ffffff';
        x.font = '900 120px system-ui, sans-serif'; x.fillText('LIVE', w / 2, 270);
        x.font = '800 54px system-ui, "PingFang HK", sans-serif'; x.fillText('新濠影滙綜藝館', w / 2, 360);
        x.font = '600 34px system-ui, sans-serif'; x.fillStyle = '#ffe9bf'; x.fillText('STUDIO CITY EVENT CENTER · MACAU', w / 2, 420);
      });
      const screenMat = new THREE.MeshBasicMaterial({ map: liveTex });
      const panelMat = new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.7 });
      for (const { x: px, y: py, z: pz, w, h, yaw } of rig.screens) {
        const screen = createScreen(w, h, screenMat, panelMat);
        screen.position.set(px, py, pz); screen.rotation.y = yaw;
        showGroup.add(screen);
      }
      showGroup.add(createBoxInstances(rig.speakers, new THREE.MeshStandardMaterial({ color: 0x111215, roughness: 0.8 })));
      showTick.push((t) => screenMat.color.setScalar(0.82 + 0.18 * Math.sin(t * 2.1)));

      const chase = new THREE.Color();
      showTick.push((t) => {
        chase.setHSL((t * 0.07) % 1, 0.85, 0.6);
        for (const m of coveMats) m.color.copy(chase);
        trimMat.emissive.copy(chase);
      });

      const sticks = createLightsticks(placements, { fraction: 0.32, seed: 2015, colors: BEAM_COLORS.slice(0, 4), lift: 0.85, size: 0.2 });
      showGroup.add(sticks.points);
      showTick.push(sticks.tick);
    }
    scene.add(showGroup);
    driveShow(scene, showGroup, showTick, (on) => {
      houseLight.intensity = on ? 0.26 : 0.78;
      if (!on) {
        for (const m of coveMats) m.color.setRGB(1, 1, 1);
        trimMat.emissive.setHex(0xf1c27a);
      }
    });

    const labelGroup = addLabels(scene, placements);

    const describe = (p) => ({
      main: `${p.stand === 'floor' ? 'Block' : 'Sec'} ${p.sec} · Row ${p.row} · Seat ${p.seat}`,
      sub: `${p.zone === p.tier ? p.tier : `${p.zone} — ${p.tier}`}, Studio City Event Center`,
    });

    return {
      placements, seats, baseColors, seatIndex, wpMeshes: [], stage: deck, roofGroup, labelGroup, showGroup, describe,
      crowd: studioCityCrowdPlan(layout.id),
    };
  },
};
