// AsiaWorld Expo (Hall 1 Arena) (亞洲國際博覽館 Arena Hall 1) — AWA-ES-16 Draft 02.
// The official plan names blocks only. Rows and seats follow the promoter
// ticket-map convention (misc/awe_hall1 EDAN LUI 2023 map): stand rows A-M in
// the lower tier and N-Z in the upper tier from the arena outward, floor rows
// A-V from the stage, no I or O. Seats count consecutively along each row
// across aisles, starting at the end nearest the previous block number; floor
// seats start on the Blocks 1-7 side.
import * as THREE from 'three';
import { addGround, createSeatInstances, labelTexture } from '../scene.js';
import { AWE_PDF_ROWS, AWE_PDF_SEAT_TOTAL } from './awe-seat-data.js';

export const AWE_STAND_ROWS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M',
  'N', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
];
export const AWE_FLOOR_ROWS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K',
  'L', 'M', 'N', 'P', 'Q', 'R', 'S', 'T', 'U', 'V',
];
const LOWER_TIER_ROWS = 12;

const SEATING = { name: 'Seating', color: '#ff999a' };
const LOWER_TIER = 'Lower Tier';
const UPPER_TIER = 'Upper Tier';
const ARENA_FLOOR = 'Arena Floor';

// Blocks 1-7 run down one long side from the stage end, 8-10 wrap the rear
// and 11-17 return along the other side. Yaw turns each seat to face the arena.
export const AWE_STAND_BLOCKS = [
  { id: 1, yaw: 0 },
  { id: 2, yaw: 0 },
  { id: 3, yaw: 0 },
  { id: 4, yaw: 0 },
  { id: 5, yaw: 0 },
  { id: 6, yaw: 0 },
  { id: 7, yaw: 0 },
  { id: 8, yaw: Math.PI / 2, cornerYaw: Math.PI / 4 },
  { id: 9, yaw: Math.PI / 2 },
  { id: 10, yaw: Math.PI / 2, cornerYaw: Math.PI * 0.75 },
  { id: 11, yaw: Math.PI },
  { id: 12, yaw: Math.PI },
  { id: 13, yaw: Math.PI },
  { id: 14, yaw: Math.PI },
  { id: 15, yaw: Math.PI },
  { id: 16, yaw: Math.PI },
  { id: 17, yaw: Math.PI },
];

export const AWE_FLOOR_BLOCKS = [
  { id: 'A', rows: AWE_FLOOR_ROWS },
  { id: 'B', rows: AWE_FLOOR_ROWS },
  { id: 'C', rows: AWE_FLOOR_ROWS },
  { id: 'D', rows: AWE_FLOOR_ROWS.slice(0, 12) },
];

const STAND_BY_ID = new Map(AWE_STAND_BLOCKS.map((block) => [String(block.id), block]));
const FLOOR_BY_ID = new Map(AWE_FLOOR_BLOCKS.map((block) => [block.id, block]));

// One uniform page-to-world scale keeps the 45-degree corners and aisle
// widths true to the drawing. The stage (page bottom) is +x and the Blocks 1-7
// side (page right) is -z.
const PDF_CENTER_X = 1193;
const PDF_CENTER_Y = 1700;
const PDF_SCALE = 0.03;
const STAGE_PDF = { x0: 933, y0: 2888, x1: 1453, y1: 3208 };
const HALL_PDF = { x0: 216, y0: 182, x1: 2170, y1: 3275 };

function pdfPoint([pdfX, pdfY]) {
  return {
    x: (pdfY - PDF_CENTER_Y) * PDF_SCALE,
    z: (PDF_CENTER_X - pdfX) * PDF_SCALE,
  };
}

function pdfRect({ x0, y0, x1, y1 }) {
  const a = pdfPoint([x0, y0]);
  const b = pdfPoint([x1, y1]);
  return {
    x: (a.x + b.x) / 2,
    z: (a.z + b.z) / 2,
    depth: Math.abs(b.x - a.x),
    width: Math.abs(b.z - a.z),
  };
}

export const AWE_STAGE = pdfRect(STAGE_PDF);

function blockRows(id) {
  return AWE_PDF_ROWS[String(id)] || [];
}

export function aweRowLabels(id) {
  const key = String(id).toUpperCase();
  if (STAND_BY_ID.has(key)) return AWE_STAND_ROWS.slice();
  return FLOOR_BY_ID.get(key)?.rows.slice() || [];
}

export function aweSeatNumbers(id, row) {
  const key = String(id).toUpperCase();
  const rowIndex = aweRowLabels(key).indexOf(String(row).toUpperCase());
  const count = rowIndex < 0 ? 0 : blockRows(key)[rowIndex]?.length || 0;
  return Array.from({ length: count }, (_, index) => index + 1);
}

export function aweSeatExists(id, row, seat) {
  return aweSeatNumbers(id, row).includes(Number(seat));
}

export function aweBlockTotal(id) {
  return blockRows(String(id).toUpperCase())
    .reduce((total, seats) => total + seats.length, 0);
}

export function aweSeatTotal() {
  return Object.keys(AWE_PDF_ROWS).reduce((total, id) => total + aweBlockTotal(id), 0);
}

export function awePlacements() {
  const placements = [];

  for (const block of AWE_STAND_BLOCKS) {
    blockRows(block.id).forEach((points, rowIndex) => {
      const upperTier = rowIndex >= LOWER_TIER_ROWS;
      const y = 0.55 + rowIndex * 0.29 + (upperTier ? 0.75 : 0);
      points.forEach((point, seatIndex) => {
        placements.push({
          ...pdfPoint(point),
          y,
          yaw: point[2] ? block.cornerYaw : block.yaw,
          sec: block.id,
          row: AWE_STAND_ROWS[rowIndex],
          seat: seatIndex + 1,
          tier: upperTier ? UPPER_TIER : LOWER_TIER,
          color: SEATING.color,
          alt: rowIndex % 2,
          widthScale: 0.72,
        });
      });
    });
  }

  for (const block of AWE_FLOOR_BLOCKS) {
    blockRows(block.id).forEach((points, rowIndex) => {
      points.forEach((point, seatIndex) => {
        placements.push({
          ...pdfPoint(point),
          y: 0.05,
          yaw: Math.PI / 2,
          sec: block.id,
          row: block.rows[rowIndex],
          seat: seatIndex + 1,
          tier: ARENA_FLOOR,
          color: SEATING.color,
          alt: rowIndex % 2,
          widthScale: 0.72,
        });
      });
    });
  }

  return placements;
}

function addStage(scene) {
  const stage = new THREE.Mesh(
    new THREE.BoxGeometry(AWE_STAGE.depth, 0.9, AWE_STAGE.width),
    new THREE.MeshStandardMaterial({ color: 0xc9005c, roughness: 0.72 }),
  );
  stage.position.set(AWE_STAGE.x, 0.47, AWE_STAGE.z);
  stage.userData.label = 'End Stage 舞台';
  scene.add(stage);
  return stage;
}

function addLabels(scene, placements) {
  const group = new THREE.Group();
  for (const block of [...AWE_STAND_BLOCKS, ...AWE_FLOOR_BLOCKS]) {
    const seats = placements.filter((placement) => placement.sec === block.id);
    const x = seats.reduce((sum, seat) => sum + seat.x, 0) / seats.length;
    const z = seats.reduce((sum, seat) => sum + seat.z, 0) / seats.length;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: labelTexture(
        `BLOCK ${block.id}`,
        STAND_BY_ID.has(String(block.id)) ? 'STAND' : 'FLOOR',
        SEATING.color,
      ),
      transparent: true,
      depthTest: false,
    }));
    sprite.position.set(x, STAND_BY_ID.has(String(block.id)) ? 10.2 : 2.8, z);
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
  subtitle: 'Hall 1 AWA-ES-16 Draft 02 end-stage seating plan',
  dims: `Stands 1-17 and floor Blocks A-D · ${AWE_PDF_SEAT_TOTAL.toLocaleString()} PDF seats`,
  roofLabel: 'Arena roof structure',
  defaultCamera: { position: [0, 132, 48], target: [0, 3, 0] },
  defaultLayout: 'end-stage',
  layouts: [{ id: 'end-stage', label: 'End Stage', zh: '正面舞台' }],
  sides: [{ color: SEATING.color, name: SEATING.name }],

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
    scene.add(seats);

    const stage = addStage(scene);
    const labelGroup = addLabels(scene, placements);
    const roofGroup = new THREE.Group();
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(hall.depth + 4, 0.3, hall.width + 4),
      new THREE.MeshBasicMaterial({
        color: 0x315b73,
        transparent: true,
        opacity: 0.055,
        depthWrite: false,
      }),
    );
    roof.position.set(hall.x, 26, hall.z);
    roofGroup.add(roof);
    scene.add(roofGroup);

    const describe = (placement) => ({
      main: `Block ${placement.sec} · Row ${placement.row} · Seat ${placement.seat}`,
      sub: `${placement.tier} — AsiaWorld Expo (Hall 1 Arena)`,
    });

    return {
      placements,
      seats,
      baseColors,
      seatIndex,
      wpMeshes: [],
      stage,
      roofGroup,
      labelGroup,
      describe,
    };
  },
};
