// Macao Forum (澳門綜藝館), Forum I, ZAPE, Macau.  Sources, what is official
// and what is estimated: ./macao-forum-data.js.
//
// Geometry (scene units = metres, x right and z down on plan, stage end at
// +z): the front row of the single bowl runs round a rounded rectangle 31 m ×
// 51 m that holds the official 45 m × 25 m performance area, and every later
// row is set back from it.  Twelve rows climb all round.  Stand sections run
// clockwise from the south-west corner beside the stage (101) up the west
// side (102–106), round the north-west corner (107), across the north end
// (108–110), round the north-east corner (111), down the east side (112–116),
// round the south-east corner (117) and along the south end (118–120); the
// end stage drapes 118–120 and the two corners beside it.  Seats are numbered clockwise within each
// section.
//
// The interior follows the official photo of the hall: yellow seats with
// green front rows and green corner blocks, light-grey aisle stairs, a grey
// sports floor, the glazed control and VIP rooms above the north stand, and a
// black roof with a space frame and a grid of lamps.
import * as THREE from 'three';
import {
  addGround, addOutline, canvasTexture, ceilingFade, createBoxInstances, createLightsticks, createMovingHeads,
  createScreen, createSeatInstances, createTrusses, driveShow, hangTruss, hashUnit, labelTexture,
} from '../scene.js';
import { rigBoxes } from '../lib/sightlines.js';
import {
  MACAO_FORUM_CAPACITY, MACAO_FORUM_FLOOR_ROW_PITCH, MACAO_FORUM_LAYOUTS, MACAO_FORUM_PERFORMANCE_AREA,
  MACAO_FORUM_SECTION_DEFS, floorRowLetter, macaoForumLayout,
} from './macao-forum-data.js';

export { MACAO_FORUM_LAYOUTS, macaoForumLayout };

// Front-row outline: half-width, half-length and corner radius.
export const MACAO_FORUM_FRONT = { a: 15.5, b: 25.5, r: 4 };
export const MACAO_FORUM_HALL = { wall: 9.8, roomY: [6.4, 8.9], trussY: 12.6, deckY: 15 };
export const MACAO_FORUM_SEAT_PITCH = 0.5;
export const MACAO_FORUM_AISLE = 1.1;
const FLOOR_SEAT = 0.5;
export const MACAO_FORUM_FRONT_ROWS = 3;

export const MACAO_FORUM_COLORS = {
  yellow: '#efc21c',
  green: '#2f9a55',
  floor: '#2f5fb3',
  rooms: '#bcd6dd',
};

/* ---------- front-row path ---------- */

const { a: A, b: B, r: R } = MACAO_FORUM_FRONT;
const XC = A - R, ZC = B - R, LA = R * Math.PI / 2;

const arc = (cx, cz, t0) => ({ length: LA, at: (s) => {
  const t = t0 + s / R;
  return { x: cx + R * Math.cos(t), z: cz + R * Math.sin(t), nx: Math.cos(t), nz: Math.sin(t) };
} });
const line = (x0, z0, dx, dz, length, nx, nz) => ({ length, at: (s) => ({ x: x0 + dx * s, z: z0 + dz * s, nx, nz }) });

// Clockwise on plan from the middle of the south (stage) end.
const SEGMENTS = [
  ['south', line(0, B, -1, 0, XC, 0, 1)],
  ['sw', arc(-XC, ZC, Math.PI / 2)],
  ['west', line(-A, ZC, 0, -1, 2 * ZC, -1, 0)],
  ['nw', arc(-XC, -ZC, Math.PI)],
  ['north', line(-XC, -B, 1, 0, 2 * XC, 0, -1)],
  ['ne', arc(XC, -ZC, 1.5 * Math.PI)],
  ['east', line(A, -ZC, 0, 1, 2 * ZC, 1, 0)],
  ['se', arc(XC, ZC, 0)],
  ['south', line(XC, B, -1, 0, XC, 0, 1)],
];
let start = 0;
const STARTS = SEGMENTS.map(([, seg]) => { const s = start; start += seg.length; return s; });
export const MACAO_FORUM_PATH_LENGTH = start;
const L = MACAO_FORUM_PATH_LENGTH;

// Point and outward normal at clockwise arc length u along the front row
// (u = 0 at the middle of the stage end; any u wraps round the loop).
export function frontPoint(u) {
  const w = ((u % L) + L) % L;
  let i = SEGMENTS.length - 1;
  while (i > 0 && STARTS[i] > w) i--;
  return SEGMENTS[i][1].at(Math.min(w - STARTS[i], SEGMENTS[i][1].length));
}

// Arc-length span of each piece; the south end straddles u = 0.
const PIECE_SPANS = {};
SEGMENTS.forEach(([name, seg], i) => {
  if (name !== 'south') PIECE_SPANS[name] = [STARTS[i], STARTS[i] + seg.length];
});
PIECE_SPANS.south = [L - XC, L + XC];

// Signed distance (m) from the front-row outline: negative on the floor.
export function frontDistance(x, z) {
  const qx = Math.abs(x) - XC, qz = Math.abs(z) - ZC;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - R;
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

const ROW_PITCH = 0.8;
export const rowDepth = (row) => (row - 1) * ROW_PITCH;
export const rowHeight = (row) => 1.1 + (row - 1) * 0.42;

const range = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i);

export const MACAO_FORUM_SECTIONS = MACAO_FORUM_SECTION_DEFS.map((def) => {
  const [p0, p1] = PIECE_SPANS[def.piece];
  const step = (p1 - p0) / def.parts;
  return {
    ...def,
    corner: def.piece.length === 2,
    span: [p0 + def.part * step, p0 + (def.part + 1) * step],
    rowList: range(def.rows[0], def.rows[1]),
  };
});
const SECTION_BY_ID = new Map(MACAO_FORUM_SECTIONS.map((s) => [s.id, s]));

// Seats of one section row: as many as fit at the seat pitch, leaving half
// an aisle at each end.
export function macaoForumRowSeats(sectionId, row) {
  const section = SECTION_BY_ID.get(Number(sectionId));
  if (!section || !section.rowList.includes(Number(row))) return [];
  const path = offsetPath(section.span[0], section.span[1], rowDepth(Number(row)));
  const usable = path.length - MACAO_FORUM_AISLE;
  const n = Math.max(0, Math.floor(usable / MACAO_FORUM_SEAT_PITCH + 1e-3));
  const pitch = Math.min(MACAO_FORUM_SEAT_PITCH, usable / n);
  return range(1, n).map((seat) => ({ seat, ...pathPointAt(path, path.length / 2 + (seat - 1 - (n - 1) / 2) * pitch) }));
}

export function macaoForumSeatNumbers(sectionId, row) {
  return macaoForumRowSeats(sectionId, row).map((p) => p.seat);
}

export function macaoForumRowLabels(sectionId) {
  return SECTION_BY_ID.get(Number(sectionId))?.rowList ?? [];
}

export function macaoForumOpenSections(layoutId) {
  const layout = macaoForumLayout(layoutId);
  return MACAO_FORUM_SECTIONS.map((s) => s.id).filter((id) => !layout.closed.includes(id));
}

// Seat colour on the official photo: green corners and front rows, yellow
// behind.
export function macaoForumSeatColor(sectionId, row) {
  const section = SECTION_BY_ID.get(Number(sectionId));
  return section?.corner || Number(row) <= MACAO_FORUM_FRONT_ROWS ? MACAO_FORUM_COLORS.green : MACAO_FORUM_COLORS.yellow;
}

/* ---------- floor ---------- */

const insideRect = (x, z, rect, margin) => Math.abs(x - rect.x) < rect.w / 2 + margin && Math.abs(z - rect.z) < rect.d / 2 + margin;

// Floor seats of a block: rows run away from the stage, seat 1 at the west
// (plan-left) end.  Seats within 0.9 m of the bowl front or 0.8 m of the
// stage are left out.
export function macaoForumFloorSeats(block, layout) {
  const [x0, x1] = block.x;
  const count = Math.floor((x1 - x0) / FLOOR_SEAT + 1e-9);
  const pitch = (x1 - x0) / count;
  const seats = [];
  for (let i = block.rows[0]; i <= block.rows[1]; i++) {
    const z = block.z - (i - block.rows[0]) * MACAO_FORUM_FLOOR_ROW_PITCH;
    for (let k = 1; k <= count; k++) {
      const x = x0 + (k - 0.5) * pitch;
      if (frontDistance(x, z) > -0.9) continue;
      if (insideRect(x, z, layout.stage, 0.8)) continue;
      seats.push({ x, z, row: floorRowLetter(i), seat: k, rowIndex: i });
    }
  }
  return seats;
}

/* ---------- placements and totals ---------- */

export function macaoForumPlacements(layoutId = 'end-stage') {
  const layout = macaoForumLayout(layoutId);
  const placements = [];
  for (const id of macaoForumOpenSections(layout.id)) {
    const section = SECTION_BY_ID.get(id);
    for (const row of section.rowList) {
      for (const p of macaoForumRowSeats(id, row)) {
        placements.push({
          x: p.x, y: rowHeight(row), z: p.z, yaw: p.yaw,
          sec: id, row, seat: p.seat, stand: 'stand', tier: 'Stand', zone: 'Fixed seats', restricted: false,
          depth: rowDepth(row), color: macaoForumSeatColor(id, row), alt: row % 2, widthScale: 0.92,
        });
      }
    }
  }
  for (const block of layout.floor) {
    for (const seat of macaoForumFloorSeats(block, layout)) {
      placements.push({
        x: seat.x, y: 0.05, z: seat.z, yaw: 0, sec: block.id, row: seat.row, seat: seat.seat,
        stand: 'floor', tier: 'Arena Floor', zone: 'Arena Floor', restricted: false,
        color: MACAO_FORUM_COLORS.floor, alt: seat.rowIndex % 2, widthScale: 0.85,
      });
    }
  }
  return placements;
}

// Seats in all twenty stand sections, closed or not, to compare with the
// published fixed-seat count.
export function macaoForumBowlSeats() {
  return MACAO_FORUM_SECTIONS.reduce((total, s) => total + s.rowList.reduce((n, row) => n + macaoForumRowSeats(s.id, row).length, 0), 0);
}

export function macaoForumTotals(layoutId = 'end-stage') {
  const totals = { stand: 0, floor: 0 };
  for (const p of macaoForumPlacements(layoutId)) totals[p.stand]++;
  return { ...totals, seats: totals.stand + totals.floor, bowl: macaoForumBowlSeats(), published: MACAO_FORUM_CAPACITY };
}

/* ---------- show set-up, sight lines, crowd ---------- */

const stageFront = (stage) => stage.z - stage.d / 2;

// Concert rig under the 12 m clear height: three trusses over the stage, one
// over the front of the floor, the LED backdrop, and an IMAG screen and a PA
// hang each side of the stage front.
export function macaoForumShowRig(layoutId = 'end-stage') {
  const { stage } = macaoForumLayout(layoutId);
  const rig = { trusses: [], fixtures: [], screens: [], speakers: [] };
  const half = stage.w / 2 - 1;
  for (const z of [stageFront(stage) + 1.2, stage.z, stage.z + stage.d / 2 - 1]) {
    hangTruss(rig, -half, z, half, z, 10.6, 2.4, (x) => [x / half * 0.4, -1]);
  }
  hangTruss(rig, -12, stageFront(stage) - 6, 12, stageFront(stage) - 6, 10, 4, (x) => [x / 12 * 0.6, -1]);
  rig.screens.push({ x: stage.x, y: stage.top + 4.1, z: stage.z + stage.d / 2 - 0.4, w: Math.min(16, stage.w - 4), h: 6.2, yaw: Math.PI });
  const imag = stage.w / 2 + 2.6;
  for (const side of [-1, 1]) {
    rig.screens.push({ x: side * imag, y: 6.9, z: stageFront(stage) + 1, w: 3.6, h: 4.4, yaw: Math.PI });
    rig.speakers.push({ x: side * (stage.w / 2 + 0.6), y: 7.8, z: stageFront(stage) + 0.6, w: 1, h: 4.4, d: 1 });
  }
  return rig;
}

export function macaoForumSightlines(layoutId = 'end-stage') {
  const layout = macaoForumLayout(layoutId);
  const rig = macaoForumShowRig(layout.id);
  const { stage, mixDesk } = layout;
  return {
    stage: { x: stage.x, z: stage.z, w: stage.w, d: stage.d, top: stage.top },
    screens: rig.screens,
    obstructions: [
      ...rigBoxes(rig),
      ...rig.speakers.map((box) => ({ kind: 'speaker', ...box })),
      { kind: 'mixDesk', x: mixDesk.x, y: mixDesk.h / 2, z: mixDesk.z, w: mixDesk.w, h: mixDesk.h, d: mixDesk.d },
    ],
  };
}

// Seated crowd everywhere, and the singer at the front of the stage facing
// the hall.
export function macaoForumCrowdPlan(layoutId = 'end-stage') {
  const { stage } = macaoForumLayout(layoutId);
  return { scale: 1, seatY: 0.26, seed: 1985, performer: { x: stage.x, y: stage.top + 0.01, z: stageFront(stage) + 1.4, yaw: Math.PI } };
}

/* ---------- textures ---------- */

function roomsTexture() {
  const tex = canvasTexture(1024, 128, (x, w, h) => {
    x.fillStyle = '#d9d7cf'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      const lit = hashUnit(`mf-room${i}`) > 0.3;
      const grad = x.createLinearGradient(0, 14, 0, h - 18);
      grad.addColorStop(0, lit ? '#e8f1ef' : '#5d6a6d');
      grad.addColorStop(1, lit ? '#9fb7ba' : '#2c3335');
      x.fillStyle = grad; x.fillRect(i * 128 + 6, 14, 116, h - 32);
      x.fillStyle = 'rgba(60,66,68,0.6)';
      x.fillRect(i * 128 + 6 + 57, 14, 3, h - 32);
    }
    x.fillStyle = '#8f8d86'; x.fillRect(0, h - 10, w, 10);
  });
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function wallTexture() {
  const tex = canvasTexture(256, 256, (x, w, h) => {
    x.fillStyle = '#5f5d58'; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(30,29,27,0.45)';
    for (let i = 0; i < 4; i++) x.fillRect(i * 64, 0, 3, h);
    x.fillStyle = 'rgba(40,40,40,0.45)'; x.fillRect(0, 0, w, 28);
  });
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function sportFloorTexture() {
  const tex = canvasTexture(512, 512, (x, w, h) => {
    x.fillStyle = '#8a8d90'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 600; i++) {
      const t = hashUnit(`mf-floor${i}`);
      x.fillStyle = `rgba(${t > 0.5 ? '255,255,255' : '0,0,0'},${0.025 + t * 0.03})`;
      x.fillRect(hashUnit(`mfx${i}`) * w, hashUnit(`mfy${i}`) * h, 2 + t * 5, 2 + t * 5);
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

// Concrete treads all round, light aisle stairs between sections, and a
// black drape over the stand behind the stage.
function terraceBoxes(layoutId) {
  const layout = macaoForumLayout(layoutId);
  const treads = [], stairs = [], drapes = [];
  for (const section of MACAO_FORUM_SECTIONS) {
    const [u0, u1] = section.span;
    for (const row of section.rowList) {
      const d = rowDepth(row), y = rowHeight(row);
      treads.push(...bandBoxes(u0 - 0.5, u1 + 0.5, d - ROW_PITCH / 2, d + ROW_PITCH / 2, 0, y));
      stairs.push(...bandBoxes(u0 - 0.5, u0 + 0.5, d - ROW_PITCH / 2, d + ROW_PITCH / 2, 0, y - 0.14, 1));
    }
    if (layout.closed.includes(section.id)) {
      drapes.push(...bandBoxes(u0 - 0.5, u1 + 0.5, -0.5, rowDepth(12) + 0.6, 0, rowHeight(12) + 1, 1.5));
    }
  }
  const top = rowDepth(12) + ROW_PITCH / 2;
  const walk = bandBoxes(0, L, top, MACAO_FORUM_HALL.wall, 0, rowHeight(12) + 0.1, 1.5);
  const front = bandBoxes(0, L, -0.75, -ROW_PITCH / 2, 0, rowHeight(1) + 0.15, 1.5);
  return { treads: [...treads, ...walk], stairs, drapes, front };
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
    const floor = e.stand === 'floor';
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: labelTexture(String(id), floor ? 'FLOOR' : 'STAND', floor ? '#f2f4f7' : '#f4d76a'), transparent: true, depthTest: false,
    }));
    sprite.position.set(e.x / e.n, floor ? 3 : e.y + 2.2, e.z / e.n);
    sprite.scale.set(4.6, 2.3, 1);
    group.add(sprite);
  }
  scene.add(group);
  return group;
}

const formatNumber = (n) => n.toLocaleString('en-US');
const layoutDims = (layoutId) => {
  const totals = macaoForumTotals(layoutId);
  const open = macaoForumOpenSections(layoutId);
  return `${formatNumber(totals.seats)} modelled seats · stands ${open[0]}–${open.at(-1)} · floor F1–F6 · official ${formatNumber(MACAO_FORUM_CAPACITY)} seats`;
};

// No concert seat map with section numbers is public, so every section, row
// and seat is estimated.
export const MACAO_FORUM_SEAT_PLAN = {
  status: 'estimated',
  note: 'Estimated: no public concert seat map lists Macao Forum sections. The official 4,055 seats (3,831 fixed), the 45 m × 25 m performance area, the stand and floor-stall split of past concerts and the hall photo set the shape; section numbers 101–120, 12 rows all round, seats per row and floor blocks F1–F6 are estimates. Movable VIP and press seats are not shown.',
  noteZh: '估算：並無公開的演唱會座位圖列出澳門綜藝館的分區。官方 4,055 個座位（其中 3,831 個固定座位）、45 米 × 25 米表演區、過往演唱會看台及池座的票價分區和場館相片決定了整體形狀；101 至 120 區編號、每區 12 行、每行座位數及場地 F1 至 F6 區均為估算。活動貴賓席及記者席並未顯示。',
};

export const macaoForum = {
  id: 'macao-forum',
  name: 'Macao Forum',
  zh: '澳門綜藝館',
  region: { name: 'Macau', zh: '澳門', country: 'MO' },
  seatPlan: MACAO_FORUM_SEAT_PLAN,
  subtitle: 'Forum I, ZAPE · end-stage concert plan (estimated)',
  dims: `Stands 101–120 · ${MACAO_FORUM_PERFORMANCE_AREA.w} m × ${MACAO_FORUM_PERFORMANCE_AREA.d} m performance area · official ${formatNumber(MACAO_FORUM_CAPACITY)} seats`,
  roofLabel: 'Roof space frame and lamps',
  showEffects: true,
  sightlines: macaoForumSightlines,
  defaultCamera: { position: [36, 48, -46], target: [0, 1, 4] },
  defaultLayout: 'end-stage',
  layouts: MACAO_FORUM_LAYOUTS.map((layout) => ({
    id: layout.id,
    label: layout.label,
    zh: layout.zh,
    dims: layoutDims(layout.id),
  })),
  sides: [
    { color: MACAO_FORUM_COLORS.yellow, name: 'Yellow stand seats' },
    { color: MACAO_FORUM_COLORS.green, name: 'Green front rows and corners' },
    { color: MACAO_FORUM_COLORS.floor, name: 'Floor chairs F1–F6' },
    { color: MACAO_FORUM_COLORS.rooms, name: 'Control and VIP rooms' },
  ],

  build({ scene }, opts = {}) {
    const layout = macaoForumLayout(opts.layout);
    const hall = MACAO_FORUM_HALL;
    const { stage, mixDesk } = layout;
    addGround(scene, 150, 0x08090c, -0.05);

    /* grey sports floor with the floor-block outlines and the mixing desk */
    {
      const tex = sportFloorTexture(); tex.repeat.set(6, 8);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * (A + hall.wall), 2 * (B + hall.wall)),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
      floor.rotation.x = -Math.PI / 2;
      scene.add(floor);
      for (const block of layout.floor) {
        const z1 = block.z, z0 = block.z - (block.rows[1] - block.rows[0]) * MACAO_FORUM_FLOOR_ROW_PITCH;
        addOutline(scene, (block.x[0] + block.x[1]) / 2, (z0 + z1) / 2, block.x[1] - block.x[0] + 0.4, z1 - z0 + 0.8, 0xe8e2c8, 0.01);
      }
      const desk = new THREE.Mesh(new THREE.BoxGeometry(mixDesk.w, mixDesk.h, mixDesk.d),
        new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.7 }));
      desk.position.set(mixDesk.x, mixDesk.h / 2, mixDesk.z);
      scene.add(desk);
    }

    const placements = macaoForumPlacements(layout.id);

    /* concrete treads, light aisle stairs, front wall and the drape behind
       the stage */
    {
      const t = terraceBoxes(layout.id);
      scene.add(createBoxInstances(t.treads, new THREE.MeshStandardMaterial({ color: 0x6c6e70, roughness: 0.95 })));
      scene.add(createBoxInstances(t.stairs, new THREE.MeshStandardMaterial({ color: 0xd8d8d3, roughness: 0.85 })));
      scene.add(createBoxInstances(t.front, new THREE.MeshStandardMaterial({ color: 0x3c3f43, roughness: 0.85 })));
      if (t.drapes.length) scene.add(createBoxInstances(t.drapes, new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 1 })));
    }

    /* walls round the top of the bowl and the glazed rooms over the north
       stand */
    {
      const wallMat = new THREE.MeshStandardMaterial({ map: wallTexture(), roughness: 0.95, side: THREE.DoubleSide });
      scene.add(curtain(hall.wall, 0, L, 0, hall.deckY, wallMat, 6));
      const rooms = new THREE.MeshBasicMaterial({ map: roomsTexture(), side: THREE.DoubleSide });
      const [n0, n1] = PIECE_SPANS.north;
      scene.add(curtain(hall.wall - 0.05, n0 - 2, n1 + 2, ...hall.roomY, rooms, 9));
    }

    /* seats */
    const { seats, baseColors, seatIndex } = createSeatInstances(placements, {
      boxes: [
        { size: [0.46, 0.1, 0.42], pos: [0, 0.24, 0.04] },
        { size: [0.46, 0.42, 0.07], pos: [0, 0.45, -0.17] },
      ],
      shade: (p) => (p.stand === 'floor' ? 0.95 : 1), altShade: 0.03, roughness: 0.6,
    });
    scene.add(seats);

    /* stage deck with an LED edge */
    const stageMat = new THREE.MeshStandardMaterial({ color: 0x15161b, roughness: 0.6 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f1418, emissive: 0x9fd8ff, emissiveIntensity: 0.75 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(stage.w, stage.top, stage.d), stageMat);
    deck.position.set(stage.x, stage.top / 2, stage.z);
    deck.name = 'stage';
    deck.userData.label = `${layout.label} ${layout.zh}`;
    scene.add(deck);
    {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(stage.w + 0.12, 0.06, stage.d + 0.12), trimMat);
      trim.position.set(stage.x, stage.top - 0.1, stage.z);
      scene.add(trim);
      const tex = canvasTexture(1024, 512, (x, w, h) => {
        x.fillStyle = '#1b1d23'; x.fillRect(0, 0, w, h);
        x.textAlign = 'center'; x.fillStyle = '#f4d76a'; x.font = '800 150px system-ui';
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

    /* black roof: space-frame chords and a grid of lamps, fading out for
       overhead views */
    const roofGroup = new THREE.Group();
    {
      const { trussY, deckY } = hall;
      const x0 = -(A + hall.wall), x1 = A + hall.wall, z0 = -(B + hall.wall), z1 = B + hall.wall;
      const fadeMats = [];
      const fading = (material) => { material.transparent = true; fadeMats.push(material); return material; };
      const deckMat = fading(new THREE.MeshStandardMaterial({ color: 0x07080a, roughness: 1, side: THREE.DoubleSide }));
      const roofDeck = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), deckMat);
      roofDeck.rotation.x = Math.PI / 2;
      roofDeck.position.set(0, deckY, 0);
      const chords = [], lamps = [];
      for (let x = x0 + 3; x < x1; x += 4.5) chords.push({ x, y: trussY, z: 0, w: 0.3, h: 0.3, d: z1 - z0 });
      for (let z = z0 + 3; z < z1; z += 4.5) {
        chords.push({ x: 0, y: trussY + 1.2, z, w: x1 - x0, h: 0.3, d: 0.3 });
        for (let x = x0 + 5.25; x < x1 - 2; x += 4.5) lamps.push({ x, y: trussY - 0.25, z, w: 0.6, h: 0.16, d: 0.6 });
      }
      const chordMesh = createBoxInstances(chords, fading(new THREE.MeshStandardMaterial({ color: 0x2a2c31, roughness: 0.6, metalness: 0.45 })));
      const lampMesh = createBoxInstances(lamps, fading(new THREE.MeshBasicMaterial({ color: 0xf7f1df })));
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

    const houseLight = new THREE.HemisphereLight(0xfbf6ea, 0x2c2a24, 0.82);
    scene.add(houseLight);

    /* concert show: trusses with moving heads, LED backdrop and IMAG
       screens, PA hangs, a colour-chasing stage edge and light-sticks */
    const showGroup = new THREE.Group();
    const showTick = [];
    {
      const BEAM_COLORS = [0x38d9ff, 0xffd23f, 0xff4f7b, 0x7cff9b, 0xfff4e0];
      const rig = macaoForumShowRig(layout.id);
      showGroup.add(createTrusses(rig.trusses, hall.trussY));
      const heads = createMovingHeads(rig.fixtures, { colors: BEAM_COLORS, length: 18 });
      showGroup.add(heads.group);
      showTick.push(heads.tick);

      const liveTex = canvasTexture(1024, 576, (x, w, h) => {
        const grad = x.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#061a12'); grad.addColorStop(0.5, '#1f8a4c'); grad.addColorStop(1, '#efc21c');
        x.fillStyle = grad; x.fillRect(0, 0, w, h);
        x.textAlign = 'center'; x.fillStyle = '#ffffff';
        x.font = '900 120px system-ui, sans-serif'; x.fillText('LIVE', w / 2, 270);
        x.font = '800 60px system-ui, "PingFang HK", sans-serif'; x.fillText('澳門綜藝館', w / 2, 360);
        x.font = '600 34px system-ui, sans-serif'; x.fillStyle = '#fff3c4'; x.fillText('MACAO FORUM · MACAU', w / 2, 420);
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
        trimMat.emissive.copy(chase);
      });

      const sticks = createLightsticks(placements, { fraction: 0.32, seed: 1985, colors: BEAM_COLORS.slice(0, 4), lift: 0.85, size: 0.2 });
      showGroup.add(sticks.points);
      showTick.push(sticks.tick);
    }
    scene.add(showGroup);
    driveShow(scene, showGroup, showTick, (on) => {
      houseLight.intensity = on ? 0.26 : 0.82;
      if (!on) trimMat.emissive.setHex(0x9fd8ff);
    });

    const labelGroup = addLabels(scene, placements);

    const describe = (p) => ({
      main: `${p.stand === 'floor' ? 'Block' : 'Sec'} ${p.sec} · Row ${p.row} · Seat ${p.seat}`,
      sub: `${p.zone === p.tier ? p.tier : `${p.zone} — ${p.tier}`}, Macao Forum`,
    });

    return {
      placements, seats, baseColors, seatIndex, wpMeshes: [], stage: deck, roofGroup, labelGroup, showGroup, describe,
      crowd: macaoForumCrowdPlan(layout.id),
    };
  },
};
