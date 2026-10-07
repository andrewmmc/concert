// AsiaWorld Expo Hall 1 — MIRROR 2023, AWA-ES-22297-23 Rev4.
// Seat identities and row labels are printed on the source drawing. Grey
// unsold cells are excluded; accessible positions are separate from net seats.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addGround, createSeatInstances, labelTexture } from '../scene.js';
import { AWE_PDF_ROWS, AWE_PDF_SEAT_TOTAL, AWE_PDF_GROSS_TOTAL } from './awe-seat-data.js';

export const AWE_STAND_ROWS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M',
  'N', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
];
export const AWE_FLOOR_ROWS = ['AA', 'AB', 'AC', ...AWE_STAND_ROWS];
const LOWER_TIER_ROWS = 12;
const SEATING = { name: 'Seating', color: '#ff999a' };
const ACCESSIBLE = { name: 'Wheelchair / companion position', color: '#79c96b' };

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

// The plan shows two Level 1 platforms on the right, each raised 275 mm.
// 02/03/08/09 are wheelchair bays; 01/04/07/10 are the smaller helper seats.
const ACCESSIBLE_Y = 0.55 + 23 * 0.29 + 0.75 + 0.275;
export const AWE_ACCESSIBLE_POSITIONS = [
  { seat: 1, point: [1415.4, 1140.9], wheelchair: false },
  { seat: 2, point: [1416.42, 1131.66], wheelchair: true },
  { seat: 3, point: [1416.42, 1119.72], wheelchair: true },
  { seat: 4, point: [1415.4, 1110.42], wheelchair: false },
  { seat: 7, point: [1415.4, 924.24], wheelchair: false },
  { seat: 8, point: [1416.42, 914.94], wheelchair: true },
  { seat: 9, point: [1416.42, 903.06], wheelchair: true },
  { seat: 10, point: [1415.4, 893.82], wheelchair: false },
];
export const AWE_ACCESSIBLE_PLATFORMS = [
  pdfRect({ x0: 1406.76, y0: 1062.96, x1: 1442.4, y1: 1146.12 }),
  pdfRect({ x0: 1406.76, y0: 846.36, x1: 1442.4, y1: 929.52 }),
];

function blockRows(id) {
  return AWE_PDF_ROWS[String(id).toUpperCase()] || {};
}

export function aweRowLabels(id) {
  return String(id).toUpperCase() === 'WC' ? ['L1'] : Object.keys(blockRows(id));
}

export function aweSeatNumbers(id, row) {
  const label = String(row).toUpperCase();
  if (String(id).toUpperCase() === 'WC') {
    return label === 'L1' ? AWE_ACCESSIBLE_POSITIONS.map(({ seat }) => seat) : [];
  }
  return (blockRows(id)[label] || []).map(([seat]) => seat);
}

export function aweSeatExists(id, row, seat) {
  return aweSeatNumbers(id, row).includes(Number(seat));
}

export function aweBlockTotal(id) {
  if (String(id).toUpperCase() === 'WC') return AWE_ACCESSIBLE_POSITIONS.length;
  return Object.values(blockRows(id)).reduce((total, seats) => total + seats.length, 0);
}

// Net capacity by default, matching the capacity table; optionally include WC.
export function aweSeatTotal({ includeAccessible = false } = {}) {
  const net = Object.keys(AWE_PDF_ROWS).reduce((total, id) => total + aweBlockTotal(id), 0);
  return net + (includeAccessible ? AWE_ACCESSIBLE_POSITIONS.length : 0);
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
          tier: stand ? (upper ? 'Upper Tier' : 'Lower Tier') : 'Arena Floor',
          color: SEATING.color, alt: rowIndex % 2, widthScale: 0.72,
        });
      }
    });
  }
  for (const { seat, point, wheelchair } of AWE_ACCESSIBLE_POSITIONS) {
    placements.push({
      ...pdfPoint(point), y: ACCESSIBLE_Y, yaw: 0,
      sec: 'WC', row: 'L1', seat, wheelchair,
      tier: wheelchair ? 'Wheelchair position' : 'Companion position',
      color: ACCESSIBLE.color, alt: 0, widthScale: wheelchair ? 1.4 : 0.72,
    });
  }
  return placements;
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
    new THREE.MeshStandardMaterial({ color: 0xc9005c, roughness: 0.72 }),
  );
  geometries.forEach((geometry) => geometry.dispose());
  stage.userData.label = 'End Stage 舞台';
  scene.add(stage);
  return stage;
}

function addPlatforms(scene) {
  return AWE_ACCESSIBLE_PLATFORMS.map((rect, index) => {
    const platform = new THREE.Mesh(
      new THREE.BoxGeometry(rect.depth, 0.275, rect.width),
      new THREE.MeshStandardMaterial({ color: 0x426b43, roughness: 0.85 }),
    );
    platform.position.set(rect.x, ACCESSIBLE_Y - 0.275 / 2, rect.z);
    platform.userData = {
      wp: index + 1,
      main: 'Wheelchair / companion position',
      sub: 'Level 1 · 2 wheelchair bays and 2 helper seats · raised platform',
    };
    scene.add(platform);
    return platform;
  });
}

function addLabels(scene, placements) {
  const group = new THREE.Group();
  for (const block of [...AWE_STAND_BLOCKS, ...AWE_FLOOR_BLOCKS, { id: 'WC' }]) {
    const seats = placements.filter((placement) => placement.sec === block.id);
    if (!seats.length) continue;
    const stand = typeof block.id === 'number';
    const accessible = block.id === 'WC';
    const x = seats.reduce((sum, seat) => sum + seat.x, 0) / seats.length;
    const z = seats.reduce((sum, seat) => sum + seat.z, 0) / seats.length;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: labelTexture(accessible ? 'WC' : `BLOCK ${block.id}`,
        accessible ? 'LEVEL 1' : stand ? 'STAND' : 'FLOOR',
        accessible ? ACCESSIBLE.color : SEATING.color),
      transparent: true, depthTest: false,
    }));
    sprite.position.set(x, stand || accessible ? 10.2 : 2.8, z);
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
  dims: `${AWE_PDF_SEAT_TOTAL.toLocaleString()} seats + 8 wheelchair/helper spaces · ${AWE_PDF_GROSS_TOTAL.toLocaleString()} total`,
  roofLabel: 'Arena roof structure',
  defaultCamera: { position: [0, 132, 48], target: [0, 3, 0] },
  defaultLayout: 'end-stage',
  layouts: [{ id: 'end-stage', label: 'End Stage', zh: '正面舞台' }],
  sides: [SEATING, ACCESSIBLE],

  build({ scene }) {
    const hall = pdfRect(HALL_PDF);
    addGround(scene, 150, 0x070b11, -0.04);
    const arenaFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(hall.depth, hall.width),
      new THREE.MeshStandardMaterial({ color: 0x111823, roughness: 0.94 }),
    );
    arenaFloor.rotation.x = -Math.PI / 2;
    arenaFloor.position.set(hall.x, 0, hall.z);
    scene.add(arenaFloor);

    const placements = awePlacements();
    const { seats, baseColors, seatIndex } = createSeatInstances(placements, {
      boxes: [
        { size: [0.45, 0.10, 0.32], pos: [0, 0.21, 0.03] },
        { size: [0.45, 0.37, 0.08], pos: [0, 0.39, -0.14] },
      ],
      shade: (placement) => (placement.y < 0.2 ? 0.92 : 0.8),
    });
    // Flatten wheelchair instances into bay markers, preserving search/picking
    // and highlighting through the same instance index as all other positions.
    const matrix = new THREE.Matrix4();
    placements.forEach((placement, index) => {
      if (!placement.wheelchair) return;
      seats.getMatrixAt(index, matrix);
      matrix.scale(new THREE.Vector3(1, 0.04, 2.8));
      seats.setMatrixAt(index, matrix);
    });
    seats.instanceMatrix.needsUpdate = true;
    scene.add(seats);

    const stage = addStage(scene);
    const wpMeshes = addPlatforms(scene);
    const labelGroup = addLabels(scene, placements);
    const roofGroup = new THREE.Group();
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(hall.depth + 4, 0.3, hall.width + 4),
      new THREE.MeshBasicMaterial({ color: 0x315b73, transparent: true, opacity: 0.055, depthWrite: false }),
    );
    roof.position.set(hall.x, 26, hall.z);
    roofGroup.add(roof);
    scene.add(roofGroup);

    const describe = (placement) => ({
      main: `Block ${placement.sec} · Row ${placement.row} · Seat ${placement.seat}`,
      sub: `${placement.tier} — AsiaWorld Expo (Hall 1 Arena)`,
    });
    return { placements, seats, baseColors, seatIndex, wpMeshes, stage, roofGroup, labelGroup, describe };
  },
};
