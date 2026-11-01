// AsiaWorld Expo Hall 1 — MIRROR 2023, AWA-ES-22297-23 Rev4.
// Seat identities follow the source drawing, with estimated Block 9 rows A-H
// restored at the user's request. Wheelchair/helper positions are omitted.
// The interior follows photos of AsiaWorld-Arena since its 2021 retractable
// seat-riser refit: purple tip-up seats on dark risers with amber-lit aisle
// steps, black steel picket balustrades, grey hoop grab handles on the aisle
// seats, white crowd barriers, black walls carrying the lit
// amber block numbers, black floor chairs on the concrete hall floor and a
// black 19 m ceiling hung from a deep square grid of steel girders.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  addGround, balustradeBoxes, canvasTexture, ceilingFade, concreteTexture, createBoxInstances, createLightsticks,
  createMovingHeads, createScreen, createSeatInstances, createTrusses, driveShow, hangTruss, labelTexture,
} from '../scene.js';
import { rigBoxes } from '../lib/sightlines.js';
import { AWE_PDF_ROWS } from './awe-seat-data.js';

export const AWE_STAND_ROWS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M',
  'N', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
];
export const AWE_FLOOR_ROWS = ['AA', 'AB', 'AC', ...AWE_STAND_ROWS];
const LOWER_TIER_ROWS = 12;
// Purple tip-up seats on the retractable risers, sampled from the lit seat
// faces in AWE's own Hall 1 photos; black folding floor chairs.
export const AWE_SEAT_COLORS = { stand: '#694e7a', floor: '#26282d' };
const STAND_SEATS = { name: 'Stand seats', color: AWE_SEAT_COLORS.stand };
const FLOOR_CHAIRS = { name: 'Floor chairs', color: AWE_SEAT_COLORS.floor };
const SIGN_AMBER = '#f4b544';
// Extend row J toward the arena at the lower tier's 11.33 pt row pitch.
// Keep its 34 seats (2-35), three banks, and aisle gaps. These eight rows are
// estimates, kept separate from the unchanged extraction of numbered PDF seats.
const BLOCK_9_ROWS = {
  ...Object.fromEntries(AWE_STAND_ROWS.slice(0, 8).map((row, index) => [
    row,
    AWE_PDF_ROWS['9'].J.map(([seat, x, y, yaw]) => [
      seat, x, Number((y + (8 - index) * 11.33).toFixed(1)), yaw,
    ]),
  ])),
  ...AWE_PDF_ROWS['9'],
};

export const AWE_STAND_BLOCKS = Array.from({ length: 17 }, (_, index) => ({
  id: index + 1,
  yaw: index < 7 ? 0 : index < 10 ? Math.PI / 2 : Math.PI,
}));
export const AWE_FLOOR_BLOCKS = ['A', 'B', 'C', 'D'].map((id) => ({
  id, rows: Object.keys(AWE_PDF_ROWS[id]),
}));

// One uniform scale preserves the drawing's aisle widths and 45-degree bends.
// Page bottom (stage) is world +x; page right (Blocks 2-7) is world -z.
const PDF_CENTER_X = 859;
const PDF_CENTER_Y = 1015;
const PDF_SCALE = 0.053;
const HALL_PDF = { x0: 260, y0: 110, x1: 1450, y1: 1915 };

function pdfPoint([pdfX, pdfY]) {
  return { x: (pdfY - PDF_CENTER_Y) * PDF_SCALE, z: (PDF_CENTER_X - pdfX) * PDF_SCALE };
}

function pdfRect({ x0, y0, x1, y1 }) {
  const a = pdfPoint([x0, y0]);
  const b = pdfPoint([x1, y1]);
  return {
    x: (a.x + b.x) / 2, z: (a.z + b.z) / 2,
    depth: Math.abs(b.x - a.x), width: Math.abs(b.z - a.z),
  };
}

// Black vector outlines of the performance surfaces, inside the monitor pits.
export const AWE_STAGE = pdfRect({ x0: 505.56, y0: 1692.6, x1: 1212.6, y1: 1877.52 });
export const AWE_SUBSTAGE = pdfRect({ x0: 699.36, y0: 1062.36, x1: 1018.8, y1: 1136.64 });
export const AWE_CATWALK = pdfRect({ x0: 842.28, y0: 1136.64, x1: 876, y1: 1692.6 });

function blockRows(id) {
  const key = String(id).toUpperCase();
  return key === '9' ? BLOCK_9_ROWS : AWE_PDF_ROWS[key] || {};
}

export function aweRowLabels(id) {
  return Object.keys(blockRows(id));
}

export function aweSeatNumbers(id, row) {
  const label = String(row).toUpperCase();
  return (blockRows(id)[label] || []).map(([seat]) => seat);
}

export function aweSeatExists(id, row, seat) {
  return aweSeatNumbers(id, row).includes(Number(seat));
}

export function aweBlockTotal(id) {
  return Object.values(blockRows(id)).reduce((total, seats) => total + seats.length, 0);
}

// Model total includes the 272 estimated Block 9 seats.
export function aweSeatTotal() {
  return Object.keys(AWE_PDF_ROWS).reduce((total, id) => total + aweBlockTotal(id), 0);
}

export function awePlacements() {
  const placements = [];
  for (const block of [...AWE_STAND_BLOCKS, ...AWE_FLOOR_BLOCKS]) {
    const stand = typeof block.id === 'number';
    Object.entries(blockRows(block.id)).forEach(([row, points], floorRowIndex) => {
      const rowIndex = stand ? AWE_STAND_ROWS.indexOf(row) : floorRowIndex;
      const upper = stand && rowIndex >= LOWER_TIER_ROWS;
      const y = stand ? 0.55 + rowIndex * 0.29 + (upper ? 0.75 : 0) : 0.05;
      for (const [seat, px, py, direction] of points) {
        placements.push({
          ...pdfPoint([px, py]), y, yaw: direction * Math.PI / 4,
          sec: block.id, row, seat,
          estimated: block.id === 9 && rowIndex < 8,
          tier: stand ? (upper ? 'Upper Tier' : 'Lower Tier') : 'Arena Floor',
          color: stand ? STAND_SEATS.color : FLOOR_CHAIRS.color, alt: rowIndex % 2, widthScale: 0.72,
        });
      }
    });
  }
  return placements;
}

// Hall shell in scene units (≈1.35 m each, from the 0.5 m seat pitch): the
// walls follow the drawing's hall outline and the girder grid hangs below the
// black roof deck at the venue's 19 m clear height.
export const AWE_HALL = (() => {
  const rect = pdfRect(HALL_PDF);
  return {
    west: rect.x - rect.depth / 2,
    east: rect.x + rect.depth / 2,
    south: rect.z - rect.width / 2,
    north: rect.z + rect.width / 2,
    girderY: 13.2,
    deckY: 14.6,
    gridStep: 9,
    signY: 10.8,
  };
})();

// Riser geometry along each seat's facing: a row's tread runs from
// TREAD_FRONT ahead of the seat to TREAD_BACK behind it.
const ROW_PITCH = 11.33 * PDF_SCALE;
const TREAD_FRONT = 0.22;
const TREAD_BACK = ROW_PITCH - TREAD_FRONT;
const ROW_RISE = 0.29;
const TIER_STEP = 0.75;
const SEAT_SPAN = 0.37;
const AISLE_MAX = 2;
// Rows M and N sit 33.2 pt apart on the drawing: one row pitch plus the
// cross-aisle between the lower and upper tiers.
export const AWE_CROSS_AISLE = (33.2 - 11.33) * PDF_SCALE;
// Unglazed black steel picket balustrades where the venue's Seat Riser
// Protective Barrier Location plan marks them: 0.8 m along the stand fronts
// and 1.1 m round each vomitory cut into rows N-S below row T. The
// cross-aisle in front of row N has none.
export const AWE_FRONT_RAIL_HEIGHT = 0.8 / 1.35;
export const AWE_VOM_RAIL_HEIGHT = 1.1 / 1.35;
export const AWE_VOM_TOP_ROW = LOWER_TIER_ROWS + 5;

function facing(yaw) {
  return { fx: Math.sin(yaw), fz: Math.cos(yaw) };
}

function meanYaw(a, b) {
  return Math.atan2(Math.sin(a) + Math.sin(b), Math.cos(a) + Math.cos(b));
}

// Each stand row as segments along its seats: one per seat, plus the aisle
// stairs (`aisle`) or riser infill (`fill`) across gaps between seats.
export function aweStandRows(placements) {
  const rows = new Map();
  for (const p of placements) {
    if (typeof p.sec !== 'number') continue;
    const key = `${p.sec}|${p.row}`;
    if (!rows.has(key)) rows.set(key, []);
    rows.get(key).push(p);
  }
  return [...rows.values()].map((seats) => {
    seats.sort((a, b) => a.seat - b.seat);
    const segments = [];
    seats.forEach((p, i) => {
      segments.push({ kind: 'seat', x: p.x, z: p.z, yaw: p.yaw, w: SEAT_SPAN });
      const q = seats[i + 1];
      if (!q) return;
      const gap = Math.hypot(q.x - p.x, q.z - p.z);
      if (gap <= SEAT_SPAN * 1.6) return;
      segments.push({
        kind: gap <= AISLE_MAX ? 'aisle' : 'fill',
        x: (p.x + q.x) / 2, z: (p.z + q.z) / 2,
        yaw: p.yaw === q.yaw ? p.yaw : meanYaw(p.yaw, q.yaw),
        w: gap - SEAT_SPAN,
      });
    });
    const { sec, row, y } = seats[0];
    return { sec, row, rowIndex: AWE_STAND_ROWS.indexOf(row), y, segments };
  });
}

// Distance from (x, z) back along -facing to the nearest hall wall.
function wallDistance(x, z, yaw) {
  const { fx, fz } = facing(yaw);
  const bx = -fx, bz = -fz;
  const hits = [];
  if (bx < -1e-6) hits.push((AWE_HALL.west - x) / bx);
  if (bx > 1e-6) hits.push((AWE_HALL.east - x) / bx);
  if (bz < -1e-6) hits.push((AWE_HALL.south - z) / bz);
  if (bz > 1e-6) hits.push((AWE_HALL.north - z) / bz);
  return Math.min(...hits);
}

// Boxes for the retractable risers: concrete-grey treads under every seat
// row, aisle stairs at two steps per row with amber nosing lights, the
// cross-aisle in front of row N, solid infill behind each block's back row
// to the wall, black stand-front fascias and the picket balustrades. `hoops`
// places the grab handles on both aisle seats of each stepped row.
export function aweRiserBoxes(placements) {
  const out = { treads: [], stairs: [], nosings: [], walkways: [], panels: [], rails: [], hoops: [] };
  const byBlock = new Map();
  const rows = aweStandRows(placements);
  for (const row of rows) {
    const list = byBlock.get(row.sec) || [];
    list.push(row);
    byBlock.set(row.sec, list);
  }
  // A box spanning [s0, s1] along a segment's facing (0 at the seat).
  const box = (seg, s0, s1, y0, y1, w = seg.w + 0.02) => {
    const { fx, fz } = facing(seg.yaw);
    const s = (s0 + s1) / 2;
    return { x: seg.x + fx * s, z: seg.z + fz * s, y: (y0 + y1) / 2, yaw: seg.yaw, w, h: y1 - y0, d: s1 - s0 };
  };
  // The point `s` along a segment's facing and `l` across it.
  const at = (seg, s, l = 0) => {
    const { fx, fz } = facing(seg.yaw);
    return { x: seg.x + fx * s + Math.cos(seg.yaw) * l, z: seg.z + fz * s - Math.sin(seg.yaw) * l };
  };
  const across = (seg, p) => (p.x - seg.x) * Math.cos(seg.yaw) - (p.z - seg.z) * Math.sin(seg.yaw);
  const inVom = (row) => row.rowIndex >= LOWER_TIER_ROWS && row.rowIndex < AWE_VOM_TOP_ROW;
  // Gaps in rows N-S wider than an aisle are vomitories (1.5 in Blocks 8 and 10).
  const vomGap = (row, seg) => inVom(row) && (seg?.kind === 'fill' || (seg?.kind === 'aisle' && seg.w > 1.35));
  // Whether `row` has a riser under (x, z) outside a vomitory.
  const covers = (row, p) => Boolean(row) && row.segments.some((seg) => {
    if (vomGap(row, seg)) return false;
    const { fx, fz } = facing(seg.yaw);
    const s = (p.x - seg.x) * fx + (p.z - seg.z) * fz;
    return Math.abs(across(seg, p)) <= seg.w / 2 + 0.08 && Math.abs(s) <= ROW_PITCH * 0.6;
  });
  const frontRail = (seg, y, h, w = seg.w + 0.02) => {
    out.rails.push(...balustradeBoxes({ ...at(seg, TREAD_FRONT - 0.03), yaw: seg.yaw, w, y, h }));
  };
  for (const blockRows of byBlock.values()) {
    const first = Math.min(...blockRows.map((r) => r.rowIndex));
    const last = Math.max(...blockRows.map((r) => r.rowIndex));
    const byIndex = new Map(blockRows.map((r) => [r.rowIndex, r]));
    for (const row of blockRows) {
      row.segments.forEach((seg, i) => {
        if (seg.kind === 'aisle') {
          const halfY = row.y - ROW_RISE / 2;
          const mid = (TREAD_FRONT - TREAD_BACK) / 2;
          out.stairs.push(box(seg, -TREAD_BACK, mid, 0, row.y), box(seg, mid, TREAD_FRONT, 0, halfY));
          out.nosings.push(box(seg, mid - 0.06, mid, row.y, row.y + 0.025), box(seg, TREAD_FRONT - 0.06, TREAD_FRONT, halfY, halfY + 0.025));
        } else {
          out.treads.push(box(seg, -TREAD_BACK, TREAD_FRONT, 0, row.y));
        }
        if (row.rowIndex === last) {
          const depth = Math.min(8, wallDistance(seg.x, seg.z, seg.yaw));
          if (depth > TREAD_BACK) out.treads.push(box(seg, -depth, -TREAD_BACK, 0, row.y));
        }
        if (row.rowIndex === LOWER_TIER_ROWS) {
          const walkY = row.y - ROW_RISE - TIER_STEP;
          const edge = TREAD_FRONT + AWE_CROSS_AISLE;
          out.walkways.push(box(seg, TREAD_FRONT, edge, 0, walkY));
        }
        if (row.rowIndex === first) {
          // The front rail runs on across the aisle foot as a gate.
          const base = seg.kind === 'aisle' ? row.y - ROW_RISE / 2 : row.y;
          if (seg.kind !== 'aisle') out.panels.push(box(seg, TREAD_FRONT, TREAD_FRONT + 0.06, 0, row.y + 0.03));
          frontRail(seg, base, row.y + AWE_FRONT_RAIL_HEIGHT - base);
        } else if (seg.kind === 'seat' && row.rowIndex !== LOWER_TIER_ROWS && !covers(byIndex.get(row.rowIndex - 1), at(seg, ROW_PITCH))) {
          frontRail(seg, row.y, row.rowIndex === AWE_VOM_TOP_ROW ? AWE_VOM_RAIL_HEIGHT : AWE_FRONT_RAIL_HEIGHT, SEAT_SPAN + 0.14);
        }
        // Side rails along the seats flanking a vomitory, stepping with the rows.
        if (seg.kind === 'seat' && inVom(row)) {
          for (const step of [-1, 1]) {
            const next = row.segments[i + step];
            const prev = row.segments[i - step];
            let side;
            if (vomGap(row, next)) side = Math.sign(across(seg, next));
            else if (!next && prev) {
              side = -Math.sign(across(seg, prev));
              const beyond = at(seg, -(AWE_VOM_TOP_ROW - row.rowIndex) * ROW_PITCH, side * (SEAT_SPAN / 2 + 0.3));
              if (!covers(byIndex.get(AWE_VOM_TOP_ROW), beyond)) side = 0;
            }
            if (!side) continue;
            out.rails.push(...balustradeBoxes({
              ...at(seg, (TREAD_FRONT - TREAD_BACK) / 2, side * (SEAT_SPAN / 2 + 0.03)),
              yaw: seg.yaw + Math.PI / 2, w: ROW_PITCH, y: row.y, h: AWE_VOM_RAIL_HEIGHT,
            }));
          }
        }
        if (seg.kind === 'aisle' && seg.w >= 0.8 && !vomGap(row, seg)) {
          for (const side of [-1, 1]) {
            out.hoops.push({ ...at(seg, -0.05, side * (seg.w / 2 - 0.02)), y: row.y + 0.5, yaw: seg.yaw + Math.PI / 2 });
          }
        }
      });
    }
  }
  return out;
}

// Lit amber block numbers high on the wall behind each sold stand block.
export function aweBlockSigns(placements) {
  const signs = [];
  for (const block of AWE_STAND_BLOCKS) {
    const seats = placements.filter((p) => p.sec === block.id);
    if (!seats.length) continue;
    const x = seats.reduce((sum, p) => sum + p.x, 0) / seats.length;
    const z = seats.reduce((sum, p) => sum + p.z, 0) / seats.length;
    const y = AWE_HALL.signY;
    if (block.id <= 7) signs.push({ id: block.id, x, y, z: AWE_HALL.south + 0.06, rotY: 0 });
    else if (block.id <= 10) signs.push({ id: block.id, x: AWE_HALL.west + 0.06, y, z, rotY: Math.PI / 2 });
    else signs.push({ id: block.id, x, y, z: AWE_HALL.north - 0.06, rotY: Math.PI });
  }
  return signs;
}

// White crowd-barrier runs [x0, z0, x1, z1] round the substage pit, both
// sides of the catwalk and the front of the main stage.
export const AWE_BARRIER_HEIGHT = 0.82;
const PIT = { subBack: 0.2, subFront: 7.9, subSide: 9.6, catwalk: 2.5, stageFront: 33.4, stageSide: 19.2 };
export const AWE_BARRIERS = [
  [PIT.subBack, -PIT.subSide, PIT.subBack, PIT.subSide],
  [PIT.subBack, -PIT.subSide, PIT.subFront, -PIT.subSide],
  [PIT.subBack, PIT.subSide, PIT.subFront, PIT.subSide],
  [PIT.subFront, -PIT.subSide, PIT.subFront, -PIT.catwalk],
  [PIT.subFront, PIT.catwalk, PIT.subFront, PIT.subSide],
  [PIT.subFront, -PIT.catwalk, PIT.stageFront, -PIT.catwalk],
  [PIT.subFront, PIT.catwalk, PIT.stageFront, PIT.catwalk],
  [PIT.stageFront, -PIT.stageSide, PIT.stageFront, -PIT.catwalk],
  [PIT.stageFront, PIT.catwalk, PIT.stageFront, PIT.stageSide],
];

// Concert rig: three trusses across the main stage aimed back down the hall
// and a square truss over the substage aimed out at the floor and stands.
// The LED backdrop and IMAG screens face the floor, flanked by PA hangs.
export function aweShowRig() {
  const rig = { trusses: [], fixtures: [], screens: [], speakers: [] };
  const half = AWE_STAGE.width / 2 - 1;
  const front = AWE_STAGE.x - AWE_STAGE.depth / 2 + 1;
  for (const x of [front, AWE_STAGE.x, AWE_STAGE.x + AWE_STAGE.depth / 2 - 1]) {
    hangTruss(rig, x, -half, x, half, 11.6, 2.8, (_x, z) => [-1, (z / half) * 0.55]);
  }
  const cx = AWE_SUBSTAGE.x, hx = 4, hz = AWE_SUBSTAGE.width / 2;
  const corners = [[cx - hx, -hz], [cx + hx, -hz], [cx + hx, hz], [cx - hx, hz]];
  corners.forEach(([x0, z0], i) => {
    const [x1, z1] = corners[(i + 1) % 4];
    hangTruss(rig, x0, z0, x1, z1, 10.4, 3, (x, z) => [x - cx, z], true);
  });
  const yaw = -Math.PI / 2;
  rig.screens.push({ x: AWE_STAGE.x + AWE_STAGE.depth / 2 - 0.5, y: 0.9 + 4.6, z: AWE_STAGE.z, w: AWE_STAGE.width - 6, h: 8.4, yaw });
  for (const side of [-1, 1]) {
    rig.screens.push({ x: AWE_STAGE.x - 1, y: 7.4, z: side * (AWE_STAGE.width / 2 + 4.4), w: 7.2, h: 4.1, yaw, imag: true });
    rig.speakers.push({ x: AWE_STAGE.x - AWE_STAGE.depth / 2 + 0.6, y: 8.6, z: side * (AWE_STAGE.width / 2 + 1.2), w: 0.9, h: 5.2, d: 0.9 });
  }
  return rig;
}

// Concert crowd data (scene units ≈ 1.35 m): seated figures on the stand
// seats and floor chairs, and the singer at the front of the main stage
// facing down the catwalk.
export function aweCrowdPlan() {
  return {
    scale: 1 / 1.35, seatY: 0.26, seed: 2023,
    performer: { x: AWE_STAGE.x - AWE_STAGE.depth / 2 + 1, y: 0.92, z: AWE_STAGE.z, yaw: -Math.PI / 2 },
  };
}

// Sight-line model of the show set-up (see src/lib/sightlines.js).
export function aweSightlines() {
  const rig = aweShowRig();
  return {
    stage: { x: AWE_STAGE.x, z: AWE_STAGE.z, w: AWE_STAGE.depth, d: AWE_STAGE.width, top: 0.9 },
    screens: rig.screens,
    obstructions: [...rigBoxes(rig), ...rig.speakers.map((box) => ({ kind: 'speaker', ...box }))],
  };
}

function signTexture(text) {
  return canvasTexture(256, 192, (x, w, h) => {
    x.fillStyle = '#0b0b0d'; x.fillRect(0, 0, w, h);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = SIGN_AMBER; x.font = '600 132px Georgia, "Times New Roman", serif';
    x.fillText(text, w / 2, h / 2 + 6);
  });
}

function addStage(scene) {
  // A single mesh keeps the whole T-shaped performance area pickable.
  const parts = [[AWE_STAGE, 0.9], [AWE_CATWALK, 0.6], [AWE_SUBSTAGE, 0.6]];
  const geometries = parts.map(([rect, height]) => {
    const geometry = new THREE.BoxGeometry(rect.depth, height, rect.width);
    geometry.translate(rect.x, height / 2 + 0.02, rect.z);
    return geometry;
  });
  const stage = new THREE.Mesh(
    mergeGeometries(geometries),
    new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.55 }),
  );
  geometries.forEach((geometry) => geometry.dispose());
  stage.userData.label = 'End Stage 舞台';
  scene.add(stage);

  // Cool-white LED edge lip just below each deck surface.
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0d1418, emissive: 0x9fdcff, emissiveIntensity: 0.7 });
  for (const [rect, height] of parts) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(rect.depth + 0.1, 0.05, rect.width + 0.1), trimMat);
    trim.position.set(rect.x, height - 0.06, rect.z);
    scene.add(trim);
  }
  const tex = canvasTexture(1024, 256, (x, w, h) => {
    x.fillStyle = '#1b1d22'; x.fillRect(0, 0, w, h);
    x.textAlign = 'center'; x.fillStyle = '#9fdcff'; x.font = '800 120px system-ui';
    x.fillText('STAGE', w / 2 - 110, 170);
    x.fillStyle = '#9aa3b5'; x.font = '600 96px system-ui, "PingFang HK", sans-serif'; x.fillText('舞台', w / 2 + 200, 168);
  });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(AWE_STAGE.width - 6, AWE_STAGE.depth - 2), new THREE.MeshBasicMaterial({ map: tex }));
  top.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
  top.position.set(AWE_STAGE.x, 0.93, AWE_STAGE.z);
  scene.add(top);
  return { stage, trimMat };
}

function addLabels(scene, placements) {
  const group = new THREE.Group();
  for (const block of [...AWE_STAND_BLOCKS, ...AWE_FLOOR_BLOCKS]) {
    const seats = placements.filter((placement) => placement.sec === block.id);
    if (!seats.length) continue;
    const stand = typeof block.id === 'number';
    const x = seats.reduce((sum, seat) => sum + seat.x, 0) / seats.length;
    const z = seats.reduce((sum, seat) => sum + seat.z, 0) / seats.length;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: labelTexture(`BLOCK ${block.id}`, stand ? 'STAND' : 'FLOOR', stand ? SIGN_AMBER : '#f2f4f7'),
      transparent: true, depthTest: false,
    }));
    sprite.position.set(x, stand ? 10.2 : 2.8, z);
    sprite.scale.set(5.6, 2.8, 1);
    group.add(sprite);
  }
  scene.add(group);
  return group;
}

export const awe = {
  id: 'awe',
  name: 'AsiaWorld Expo (Hall 1 Arena)',
  zh: '亞洲國際博覽館',
  subtitle: 'Hall 1 AWA-ES-22297-23 Rev4 · MIRROR Solo Concert 2023',
  // Block 9 rows A-H carry `estimated: true` on their placements.
  seatPlan: {
    status: 'partial',
    note: 'Seats follow the AWE drawing for MIRROR 2023 (AWA-ES-22297-23 Rev4), except Block 9 rows A-H, which are estimated.',
    noteZh: '座位依照亞博館 MIRROR 2023 圖則（AWA-ES-22297-23 Rev4），惟第 9 區 A 至 H 行為估算。',
  },
  dims: `${aweSeatTotal().toLocaleString()} seats · Block 9 rows A-H estimated`,
  roofLabel: 'Arena roof structure',
  showEffects: true,
  sightlines: aweSightlines,
  defaultCamera: { position: [0, 132, 48], target: [0, 3, 0] },
  defaultLayout: 'end-stage',
  layouts: [{ id: 'end-stage', label: 'End Stage', zh: '正面舞台' }],
  sides: [STAND_SEATS, FLOOR_CHAIRS],

  build({ scene }) {
    const hall = AWE_HALL;
    const hallWidth = hall.north - hall.south, hallLength = hall.east - hall.west;
    const midX = (hall.west + hall.east) / 2, midZ = (hall.south + hall.north) / 2;
    addGround(scene, 150, 0x070b11, -0.04);

    /* polished concrete hall floor */
    {
      const tex = concreteTexture();
      tex.repeat.set(hallLength / 6, hallWidth / 6);
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(hallLength, hallWidth),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0.05 }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(midX, 0, midZ);
      scene.add(floor);
    }

    const placements = awePlacements();

    /* retractable seat risers, aisle stairs, cross-aisle, balustrades and grab hoops */
    {
      const r = aweRiserBoxes(placements);
      scene.add(createBoxInstances(r.treads, new THREE.MeshStandardMaterial({ color: 0x2e3136, roughness: 0.9 })));
      scene.add(createBoxInstances(r.walkways, new THREE.MeshStandardMaterial({ color: 0x34373c, roughness: 0.9 })));
      scene.add(createBoxInstances(r.stairs, new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.85 })));
      scene.add(createBoxInstances(r.nosings, new THREE.MeshBasicMaterial({ color: 0xffb530 })));
      scene.add(createBoxInstances(r.panels, new THREE.MeshStandardMaterial({ color: 0x0f1012, roughness: 0.7 })));
      scene.add(createBoxInstances(r.rails, new THREE.MeshStandardMaterial({ color: 0x3a3d44, roughness: 0.45, metalness: 0.35 })));
      const hoops = new THREE.InstancedMesh(
        new THREE.TorusGeometry(0.11, 0.016, 6, 18),
        new THREE.MeshStandardMaterial({ color: 0x777c84, roughness: 0.4, metalness: 0.6 }),
        r.hoops.length,
      );
      const m = new THREE.Matrix4(), e = new THREE.Euler();
      r.hoops.forEach((hoop, i) => hoops.setMatrixAt(i, m.makeRotationFromEuler(e.set(0, hoop.yaw, 0)).setPosition(hoop.x, hoop.y, hoop.z)));
      hoops.instanceMatrix.needsUpdate = true;
      scene.add(hoops);
    }

    /* white crowd barriers round the pit: a top rail over an open frame */
    {
      const run = (y, h, w) => AWE_BARRIERS.map(([x0, z0, x1, z1]) => ({
        x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, yaw: Math.atan2(x1 - x0, z1 - z0),
        w, h, d: Math.hypot(x1 - x0, z1 - z0) + w,
      }));
      scene.add(createBoxInstances(run(AWE_BARRIER_HEIGHT - 0.04, 0.08, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xf1f2f4, roughness: 0.4, metalness: 0.3 })));
      scene.add(createBoxInstances(run((AWE_BARRIER_HEIGHT - 0.08) / 2, AWE_BARRIER_HEIGHT - 0.08, 0.04),
        new THREE.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.5, transparent: true, opacity: 0.35, depthWrite: false })));
    }

    /* black walls with the lit amber block numbers and AsiaWorld-Expo boards */
    {
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 1 });
      const walls = [
        { length: hallLength, x: midX, z: hall.south, rotY: 0 },
        { length: hallLength, x: midX, z: hall.north, rotY: Math.PI },
        { length: hallWidth, x: hall.west, z: midZ, rotY: Math.PI / 2 },
        { length: hallWidth, x: hall.east, z: midZ, rotY: -Math.PI / 2 },
      ];
      for (const wall of walls) {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wall.length, hall.deckY), wallMat);
        mesh.rotation.y = wall.rotY;
        mesh.position.set(wall.x, hall.deckY / 2, wall.z);
        scene.add(mesh);
      }
      for (const sign of aweBlockSigns(placements)) {
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.4), new THREE.MeshBasicMaterial({ map: signTexture(String(sign.id)) }));
        plate.rotation.y = sign.rotY;
        plate.position.set(sign.x, sign.y, sign.z);
        scene.add(plate);
      }
      const boardTex = canvasTexture(512, 128, (x, w, h) => {
        x.fillStyle = '#f4f5f7'; x.fillRect(0, 0, w, h);
        x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#1d2a5c';
        x.font = '800 58px system-ui, sans-serif'; x.fillText('ASIAWORLD-EXPO', w / 2, h / 2 + 2);
      });
      const boardMat = new THREE.MeshBasicMaterial({ map: boardTex });
      for (const [z, rotY] of [[hall.south + 0.06, 0], [hall.north - 0.06, Math.PI]]) {
        const board = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), boardMat);
        board.rotation.y = rotY;
        board.position.set(31, 8.9, z);
        scene.add(board);
      }
    }

    /* seats: purple stand seats and black floor chairs */
    const { seats, baseColors, seatIndex } = createSeatInstances(placements, {
      boxes: [
        { size: [0.45, 0.10, 0.32], pos: [0, 0.21, 0.03] },
        { size: [0.45, 0.37, 0.08], pos: [0, 0.39, -0.14] },
      ],
      shade: () => 1,
      altShade: 0.02,
      roughness: 0.62,
    });
    scene.add(seats);

    const { stage, trimMat } = addStage(scene);
    const labelGroup = addLabels(scene, placements);

    /* black roof deck over the deep square girder grid with downlights; it
       fades out as the camera rises so overhead views see into the hall */
    const roofGroup = new THREE.Group();
    {
      const { girderY, deckY, gridStep } = hall;
      const fadeMats = [];
      const fading = (material) => { material.transparent = true; fadeMats.push(material); return material; };
      const deckMat = fading(new THREE.MeshBasicMaterial({ color: 0x050506, side: THREE.DoubleSide }));
      const deck = new THREE.Mesh(new THREE.PlaneGeometry(hallLength, hallWidth), deckMat);
      deck.rotation.x = Math.PI / 2;
      deck.position.set(midX, deckY, midZ);

      const girders = [], lamps = [];
      const xs = [], zs = [];
      for (let x = hall.west + gridStep / 2; x < hall.east; x += gridStep) xs.push(x);
      for (let z = midZ - gridStep * 3; z <= midZ + gridStep * 3 + 1e-6; z += gridStep) zs.push(z);
      // Deep primary girders across the hall, secondary beams along it and a
      // light bottom chord under each primary.
      for (const x of xs) {
        girders.push({ x, y: (girderY + deckY) / 2, z: midZ, w: 0.45, h: deckY - girderY, d: hallWidth });
        girders.push({ x, y: girderY + 0.05, z: midZ, w: 0.8, h: 0.1, d: hallWidth });
      }
      for (const z of zs) girders.push({ x: midX, y: deckY - 0.45, z, w: hallLength, h: 0.9, d: 0.35 });
      for (let z = zs[0] + gridStep / 2; z < zs.at(-1); z += gridStep) {
        girders.push({ x: midX, y: deckY - 0.2, z, w: hallLength, h: 0.4, d: 0.2 });
      }
      for (let i = 0; i < xs.length - 1; i++) {
        for (let j = 0; j < zs.length - 1; j++) {
          for (const [fx, fz] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75], [0.5, 0.5]]) {
            lamps.push({ x: xs[i] + gridStep * fx, y: deckY - 0.04, z: zs[j] + gridStep * fz, w: 0.42, h: 0.05, d: 0.42 });
          }
        }
      }
      const girderMesh = createBoxInstances(girders, fading(new THREE.MeshStandardMaterial({ color: 0x6a7079, roughness: 0.5, metalness: 0.5 })));
      const lampMesh = createBoxInstances(lamps, fading(new THREE.MeshBasicMaterial({ color: 0xfff3d9 })));
      deck.frustumCulled = false;
      deck.onBeforeRender = (_renderer, _scene, camera) => {
        const k = ceilingFade(camera.position.y, girderY + 1, deckY + 7);
        for (const m of fadeMats) m.opacity = k;
        deckMat.depthWrite = k > 0.98;
        girderMesh.visible = k > 0.02;
        lampMesh.visible = k > 0.6;
      };
      roofGroup.add(deck, girderMesh, lampMesh);
    }
    scene.add(roofGroup);

    // Warm house lighting from the ceiling downlights, dimmed for the show.
    const houseLight = new THREE.HemisphereLight(0xfff3e0, 0x26241f, 0.75);
    scene.add(houseLight);

    /* concert show: stage and substage trusses with moving heads, a blinder
       bar, the LED backdrop and IMAG screens, PA hangs and light-sticks */
    const showGroup = new THREE.Group();
    const showTick = [];
    {
      const BEAM_COLORS = [0x2fd8ff, 0xff3bd4, 0x8a5cff, 0x7dffb0, 0xfff4e0];
      const rig = aweShowRig();
      showGroup.add(createTrusses(rig.trusses, hall.girderY));
      const heads = createMovingHeads(rig.fixtures, { colors: BEAM_COLORS, length: 20, radius: 1.7 });
      showGroup.add(heads.group);
      showTick.push(heads.tick);

      const frontTruss = rig.trusses[0];
      const blinders = [];
      for (let z = frontTruss.z0 + 0.6; z < frontTruss.z1; z += 1.2) {
        blinders.push({ x: frontTruss.x0 - 0.35, y: frontTruss.y - 0.45, z, w: 0.12, h: 0.42, d: 0.42 });
      }
      const blinderMat = new THREE.MeshBasicMaterial({ color: 0xfff0d2 });
      showGroup.add(createBoxInstances(blinders, blinderMat));
      showTick.push((t) => blinderMat.color.setScalar(0.45 + 0.55 * Math.max(0, Math.sin(t * 1.7))));

      const liveTex = canvasTexture(1024, 288, (x, w, h) => {
        const grad = x.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#0a1440'); grad.addColorStop(0.55, '#5a1d8c'); grad.addColorStop(1, '#ff4f9a');
        x.fillStyle = grad; x.fillRect(0, 0, w, h);
        x.textAlign = 'center'; x.fillStyle = '#ffffff';
        x.font = '900 104px system-ui, sans-serif'; x.fillText('LIVE IN HONG KONG', w / 2, 150);
        x.font = '700 40px system-ui, "PingFang HK", sans-serif'; x.fillStyle = '#e4dcff';
        x.fillText('亞洲國際博覽館 ASIAWORLD-ARENA', w / 2, 225);
      });
      const imagTex = canvasTexture(512, 288, (x, w, h) => {
        const grad = x.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h / 2, w * 0.6);
        grad.addColorStop(0, '#f6d7c4'); grad.addColorStop(0.35, '#8a5a8c'); grad.addColorStop(1, '#120c24');
        x.fillStyle = grad; x.fillRect(0, 0, w, h);
      });
      const screenMat = new THREE.MeshBasicMaterial({ map: liveTex });
      const imagMat = new THREE.MeshBasicMaterial({ map: imagTex });
      const panelMat = new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.7 });
      for (const { x: px, y: py, z: pz, w, h, yaw, imag } of rig.screens) {
        const screen = createScreen(w, h, imag ? imagMat : screenMat, panelMat);
        screen.position.set(px, py, pz); screen.rotation.y = yaw;
        showGroup.add(screen);
      }
      showTick.push((t) => {
        screenMat.color.setScalar(0.8 + 0.2 * Math.sin(t * 2.1));
        imagMat.color.setScalar(0.85 + 0.15 * Math.sin(t * 1.3 + 1));
      });

      showGroup.add(createBoxInstances(rig.speakers, new THREE.MeshStandardMaterial({ color: 0x111215, roughness: 0.8 })));

      const trimColor = new THREE.Color();
      showTick.push((t) => {
        trimColor.setHSL((t * 0.07) % 1, 0.85, 0.6);
        trimMat.emissive.copy(trimColor);
      });

      const sticks = createLightsticks(placements, { fraction: 0.32, seed: 2023, colors: BEAM_COLORS.slice(0, 3), lift: 0.75, size: 0.16 });
      showGroup.add(sticks.points);
      showTick.push(sticks.tick);
    }
    scene.add(showGroup);
    driveShow(scene, showGroup, showTick, (on) => {
      houseLight.intensity = on ? 0.22 : 0.75;
      if (!on) trimMat.emissive.setHex(0x9fdcff);
    });

    const describe = (placement) => ({
      main: `Block ${placement.sec} · Row ${placement.row} · Seat ${placement.seat}`,
      sub: `${placement.tier} — AsiaWorld Expo (Hall 1 Arena)`,
    });
    return {
      placements, seats, baseColors, seatIndex, wpMeshes: [], stage, roofGroup, labelGroup, showGroup, describe,
      crowd: aweCrowdPlan(),
    };
  },
};
