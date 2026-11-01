// AsiaWorld Expo VIVA TH8400 and TH5600 end-stage plans. Seat rows, bank
// positions, the stage and the Hall 10 riser platforms are traced from the
// vector drawings in misc/awe_halls. The drawings print no row or seat labels,
// so rows are numbered from the stage within each block and seats run from
// plan-left to plan-right across the whole row.
//
// The interior follows AsiaWorld-Expo's concert photos of the joined halls:
// red-cushioned stacking chairs on the polished concrete floor, black drapes
// round the walls, a column-free roof of deep light-grey steel trusses under
// the corrugated deck with long silver air ducts, and the Hall 10 seats on a
// black scaffold riser with silver handrails.
import * as THREE from 'three';
import {
  addGround, canvasTexture, ceilingFade, concreteTexture, createBoxInstances, createLightsticks, createMovingHeads,
  createScreen, createSeatInstances, createTrusses, driveShow, hangTruss, labelTexture,
} from '../scene.js';
import { rigBoxes } from '../lib/sightlines.js';

// Red-cushioned stacking chairs on the floor; charcoal tip-up riser seats.
export const AWE_HALLS_SEAT_COLORS = { floor: '#b8262e', riser: '#3f424a' };
const FLOOR = { name: 'Hall 8 floor', color: AWE_HALLS_SEAT_COLORS.floor };
const RISER = { name: 'Hall 10 riser', color: AWE_HALLS_SEAT_COLORS.riser };
const SIGN_AMBER = '#f4b544';
const SEAT_WIDTH_METRES = 0.5;
const RISER_STEP_INCHES = 8;
const INCH = 0.0254;

// Row groups: [[row centre y, ...stage side first], [first-seat x, seats, ...]]
// in drawing points. Every row in a group shares the bank layout.
const TH8400_ROWS = {
  '8A': [
    [[2977.9], [1031.8, 14, 1227.9, 14]],
    [[2956.3, 2934.8, 2913.2, 2891.6], [858.4, 12, 1031.8, 14, 1227.9, 14, 1424.4, 12]],
    [[2870.0], [777.5, 4, 858.4, 12, 1031.8, 14, 1227.9, 14, 1424.4, 12, 1597.8, 4]],
    [[2848.4, 2826.9, 2805.3], [754.4, 6, 858.4, 12, 1031.8, 14, 1227.9, 14, 1424.4, 12, 1597.8, 6]],
    [[
      2759.2, 2737.7, 2716.1, 2694.5, 2672.9, 2651.3, 2629.8, 2608.2, 2586.6, 2565.1,
      2519.0, 2497.4, 2475.8, 2454.2, 2432.7, 2411.1, 2389.6, 2368.0, 2346.4, 2324.8,
    ], [685.0, 12, 858.4, 12, 1031.8, 14, 1227.9, 14, 1424.4, 12, 1597.8, 12]],
  ],
  '8B': [
    [[
      2278.4, 2256.8, 2235.2, 2213.6, 2192.1, 2170.5, 2148.9, 2127.4, 2105.8, 2084.2,
      2040.5, 2018.9, 1997.3, 1975.7, 1954.1, 1932.6, 1911.0, 1889.4, 1867.9, 1846.3,
    ], [685.0, 12, 858.4, 12, 1424.4, 12, 1597.8, 12]],
  ],
  '8C': [
    [[1800.2], [581.0, 6, 685.0, 12, 858.4, 12, 1424.4, 12, 1597.8, 12, 1771.2, 6]],
    [[
      1778.7, 1757.1, 1735.6, 1713.9, 1692.4, 1670.7, 1649.2, 1627.6, 1606.0,
      1559.9, 1538.3, 1516.7, 1495.2, 1473.5, 1452.0, 1430.3, 1408.8, 1387.2, 1365.6,
      1319.5, 1298.0, 1276.4, 1254.8, 1233.2, 1211.6, 1190.0, 1168.4, 1146.8, 1125.2,
      1079.2, 1057.7,
    ], [581.0, 6, 685.0, 12, 858.4, 12, 1031.8, 14, 1227.9, 14, 1424.4, 12, 1597.8, 12, 1771.2, 6]],
    [[1036.1, 1014.5], [604.1, 4, 685.0, 12, 858.4, 12, 1031.8, 14, 1227.9, 14, 1424.4, 12, 1597.8, 12, 1771.2, 4]],
    [[992.9], [685.0, 12, 858.4, 12, 1031.8, 14, 1227.9, 14, 1424.4, 12, 1597.8, 12]],
  ],
  '10C': [
    [[875.2, 856.4, 837.4], [713.8, 4, 795.4, 12, 969.7, 12, 1313.1, 12, 1487.3, 12, 1661.5, 4]],
    [[
      811.1, 792.1, 773.3, 754.3, 728.0, 709.0, 690.2, 671.2,
      622.4, 603.7, 584.6, 561.7, 542.7, 523.9, 504.9,
    ], [713.8, 4, 795.4, 12, 969.7, 12, 1142.5, 12, 1313.1, 12, 1487.3, 12, 1661.5, 4]],
  ],
  '10D': [
    [[
      482.3, 463.3, 440.8, 421.8, 357.7, 338.6, 316.1,
      297.1, 274.5, 255.5, 233.0, 214.0, 191.4, 172.4,
    ], [621.3, 12, 795.4, 12, 969.7, 12, 1142.5, 12, 1313.1, 12, 1487.3, 12, 1661.5, 12]],
  ],
};

const TH5600_ROWS = {
  '8A': [
    [[2788.5], [944.6, 14, 1212.5, 14]],
    [[2759.0, 2729.5], [707.5, 12, 944.6, 14, 1212.5, 14, 1481.2, 12]],
    [[2700.0], [596.9, 4, 707.5, 12, 944.6, 14, 1212.5, 14, 1481.2, 12, 1718.3, 4]],
    [[2670.5, 2641.0], [581.1, 5, 707.5, 12, 944.6, 14, 1212.5, 14, 1481.2, 12, 1718.3, 5]],
    [[2611.5, 2582.0, 2552.5], [565.3, 6, 707.5, 12, 944.6, 14, 1212.5, 14, 1481.2, 12, 1718.3, 6]],
    [[2489.6, 2460.1, 2430.5, 2401.1], [470.4, 12, 707.5, 12, 944.6, 14, 1212.5, 14, 1481.2, 12, 1718.3, 12]],
    [[2371.6], [359.8, 4, 470.4, 12, 707.5, 12, 944.6, 14, 1212.5, 14, 1481.2, 12, 1718.3, 12, 1955.4, 4]],
    [[
      2342.0, 2312.6, 2283.1, 2253.6, 2224.1, 2161.1, 2131.6, 2102.1,
      2072.6, 2043.1, 2013.7, 1984.1, 1954.6, 1925.2, 1895.6,
    ], [328.2, 6, 470.4, 12, 707.5, 12, 944.6, 14, 1212.5, 14, 1481.2, 12, 1718.3, 12, 1955.4, 6]],
  ],
  '8B': [
    [[
      1832.7, 1803.2, 1773.7, 1744.2, 1714.7, 1685.2, 1655.7, 1626.2, 1596.7,
      1567.2, 1504.3, 1474.7, 1445.3, 1415.8, 1386.2, 1356.8, 1327.3,
    ], [328.2, 6, 470.4, 12, 707.5, 12, 1481.2, 12, 1718.3, 12, 1955.4, 6]],
  ],
  '10C': [
    [[1202.5, 1176.8, 1150.8], [509.9, 4, 621.5, 12, 859.6, 12, 1329.1, 12, 1567.3, 12, 1805.4, 4]],
    [[
      1114.9, 1088.9, 1063.1, 1037.2, 1001.2, 975.2, 949.5, 923.6,
      857.0, 831.2, 805.3, 773.9, 748.0, 722.2, 696.3,
    ], [509.9, 4, 621.5, 12, 859.6, 12, 1096.0, 12, 1329.1, 12, 1567.3, 12, 1805.4, 4]],
  ],
  '10D': [
    [[
      665.4, 639.5, 608.6, 582.7, 494.9, 469.0, 438.1,
      412.2, 381.3, 355.4, 324.5, 298.6, 267.7, 241.7,
    ], [383.3, 12, 621.5, 12, 859.6, 12, 1096.0, 12, 1329.1, 12, 1567.3, 12, 1805.4, 12]],
  ],
};

function expandRows(groups) {
  return groups.flatMap(([ys, banks]) => ys.map((y) => {
    const pairs = [];
    for (let index = 0; index < banks.length; index += 2) pairs.push([banks[index], banks[index + 1]]);
    return { y, banks: pairs };
  }));
}

function sections(rows) {
  return [
    { id: '8A', hall: 8, block: 'A', tier: FLOOR },
    { id: '8B', hall: 8, block: 'B', tier: FLOOR },
    { id: '8C', hall: 8, block: 'C', tier: FLOOR },
    { id: '10C', hall: 10, block: 'C', tier: RISER },
    { id: '10D', hall: 10, block: 'D', tier: RISER },
  ].filter((section) => rows[section.id])
    .map((section) => ({ ...section, rows: expandRows(rows[section.id]) }));
}

export const AWE_HALL_SECTIONS = sections(TH8400_ROWS);
export const AWE_HALL_5600_SECTIONS = sections(TH5600_ROWS);

// `riser.edges` are the platform edges from the front (8"h) to the back
// (104"h); the outline widens from `narrow` to `wide` behind edge `wideFrom`,
// which is also the Block C / Block D line.
export const AWE_HALL_LAYOUTS = {
  th8400: {
    sections: AWE_HALL_SECTIONS,
    seatPitch: 11.6,
    center: [1205, 1734],
    stageHall: 6,
    stage: [1012, 3079, 1401, 3301],
    riser: {
      edges: [915.5, 832.4, 749.3, 666.2, 583.1, 499.9, 458.4, 416.8, 375.2, 333.7, 292.1, 250.6, 209.0, 167.4],
      narrow: [706.3, 1703.8],
      wide: [581.6, 1828.4],
      wideFrom: 5,
    },
  },
  th5600: {
    sections: AWE_HALL_5600_SECTIONS,
    seatPitch: 15.8,
    center: [1181, 1732],
    stageHall: 8,
    stage: [917, 2927, 1449, 3230],
    riser: {
      edges: [1257.7, 1144.0, 1030.4, 916.7, 803.1, 689.5, 632.6, 575.8, 519.0, 462.2, 405.4, 348.5, 291.7, 234.9],
      narrow: [499.5, 1863.2],
      wide: [329.0, 2033.6],
      wideFrom: 5,
    },
  },
};

function layoutDefinition(layoutId = 'th8400') {
  return AWE_HALL_LAYOUTS[layoutId] || AWE_HALL_LAYOUTS.th8400;
}

function sectionById(sectionId, layoutId) {
  return layoutDefinition(layoutId).sections
    .find((section) => section.id === String(sectionId).toUpperCase());
}

function rowSeatCount(row) {
  return row.banks.reduce((total, [, count]) => total + count, 0);
}

export function aweHallsRowLabels(sectionId, layoutId = 'th8400') {
  const section = sectionById(sectionId, layoutId);
  return section ? section.rows.map((_, index) => String(index + 1)) : [];
}

export function aweHallsSeatNumbers(sectionId, row, layoutId = 'th8400') {
  const section = sectionById(sectionId, layoutId);
  const rowIndex = Number(row) - 1;
  const drawnRow = Number.isInteger(rowIndex) ? section?.rows[rowIndex] : undefined;
  const count = drawnRow ? rowSeatCount(drawnRow) : 0;
  return Array.from({ length: count }, (_, index) => index + 1);
}

export function aweHallsSeatExists(sectionId, row, seat, layoutId = 'th8400') {
  return aweHallsSeatNumbers(sectionId, row, layoutId).includes(Number(seat));
}

export function aweHallsSectionTotal(sectionId, layoutId = 'th8400') {
  const section = sectionById(sectionId, layoutId);
  return section?.rows.reduce((total, row) => total + rowSeatCount(row), 0) || 0;
}

export function aweHallsSeatTotal(layoutId = 'th8400') {
  return layoutDefinition(layoutId).sections.reduce((total, section) =>
    total + aweHallsSectionTotal(section.id, layoutId), 0);
}

/* Printed riser platform height (inches) under a drawing row, 0 off the riser. */
export function aweHallsPlatformInches(definition, y) {
  const { edges } = definition.riser;
  for (let index = 0; index < edges.length - 1; index++) {
    if (y < edges[index] && y > edges[index + 1]) return (index + 1) * RISER_STEP_INCHES;
  }
  return 0;
}

function projector(definition) {
  const scale = SEAT_WIDTH_METRES / definition.seatPitch;
  const [centerX, centerY] = definition.center;
  return {
    x: (pdfX) => (pdfX - centerX) * scale,
    z: (pdfY) => (centerY - pdfY) * scale,
    length: (points) => points * scale,
  };
}

export function aweHallsPlacements(layoutId = 'th8400') {
  const definition = layoutDefinition(layoutId);
  const project = projector(definition);
  const placements = [];
  for (const section of definition.sections) {
    section.rows.forEach((row, rowIndex) => {
      const platform = section.hall === 10 ? aweHallsPlatformInches(definition, row.y) : 0;
      let seatNumber = 1;
      for (const [firstX, count] of row.banks) {
        for (let index = 0; index < count; index++) {
          placements.push({
            x: project.x(firstX + index * definition.seatPitch),
            y: 0.05 + platform * INCH,
            z: project.z(row.y),
            yaw: Math.PI,
            sec: section.id,
            hall: section.hall,
            block: section.block,
            row: rowIndex + 1,
            seat: seatNumber++,
            platform,
            tier: section.tier.name,
            color: section.tier.color,
            alt: rowIndex % 2,
            widthScale: 0.9,
          });
        }
      }
    });
  }
  return placements;
}

/* Hall shell in metres for a layout: side walls 6 m outside the widest
   riser, the back wall behind Hall 10, and the narrower draped stage end
   through the partition opening.  The column-free roof trusses have their
   bottom chords at the halls' 10 m clear height. */
export function aweHallsShell(layoutId = 'th8400') {
  const definition = layoutDefinition(layoutId);
  const project = projector(definition);
  const [left, right] = definition.riser.wide;
  const [sx0, , sx1] = definition.stage;
  const stageFront = project.z(definition.stage[1]);
  const stageBack = project.z(definition.stage[3]);
  return {
    west: project.x(left) - 6,
    east: project.x(right) + 6,
    back: project.z(definition.riser.edges.at(-1)) + 3,
    partition: stageFront + 0.8,
    stageEnd: stageBack - 3,
    openingHalf: project.length(sx1 - sx0) / 2 + 6,
    chordY: 10,
    topChordY: 11.8,
    deckY: 12.2,
    bay: 9,
  };
}

/* FOH mix riser (at most 8 × 6 m) centred in the gap the drawing leaves in
   the middle of Block B. */
export function aweHallsFoh(layoutId = 'th8400') {
  const definition = layoutDefinition(layoutId);
  const project = projector(definition);
  const block = definition.sections.find((section) => section.id === '8B');
  let gap = [0, 0];
  for (const { banks } of block.rows) {
    for (let i = 0; i < banks.length - 1; i++) {
      const start = banks[i][0] + banks[i][1] * definition.seatPitch;
      const end = banks[i + 1][0];
      if (end - start > gap[1] - gap[0]) gap = [start, end];
    }
  }
  const ys = block.rows.map((row) => row.y);
  const x0 = project.x(gap[0]) + 1.5, x1 = project.x(gap[1]) - 1.5;
  const z0 = project.z(Math.max(...ys)) + 1, z1 = project.z(Math.min(...ys)) - 1;
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: Math.min(x1 - x0, 8), d: Math.min(z1 - z0, 6) };
}

/* The FOH riser deck and the mixing desk on it. */
export function aweHallsFohBoxes(layoutId = 'th8400') {
  const foh = aweHallsFoh(layoutId);
  return [
    { x: foh.x, y: 0.3, z: foh.z, w: foh.w, h: 0.6, d: foh.d },
    { x: foh.x, y: 1.05, z: foh.z - foh.d / 4, w: Math.min(foh.w - 1, 6), h: 0.9, d: 1.1 },
  ];
}

/* Stage deck in metres: centre, size and the z of its two long edges. */
export function aweHallsStage(layoutId = 'th8400') {
  const definition = layoutDefinition(layoutId);
  const project = projector(definition);
  const [x0, y0, x1, y1] = definition.stage;
  return {
    x: project.x((x0 + x1) / 2), z: project.z((y0 + y1) / 2),
    w: project.length(x1 - x0), d: project.length(y1 - y0),
    front: project.z(y0), back: project.z(y1), top: 1.05,
  };
}

/* Boxes for the Hall 10 scaffold riser: black decks stepping up to the back
   with white edge nosing, and silver handrails along the back and sides. */
export function aweHallsRiserBoxes(layoutId = 'th8400') {
  const definition = layoutDefinition(layoutId);
  const project = projector(definition);
  const { edges, narrow, wide, wideFrom } = definition.riser;
  const out = { decks: [], nosings: [], rails: [] };
  for (let index = 0; index < edges.length - 1; index++) {
    const height = (index + 1) * RISER_STEP_INCHES * INCH;
    const [left, right] = index >= wideFrom ? wide : narrow;
    const x0 = project.x(left), x1 = project.x(right);
    const zFront = project.z(edges[index]), zBack = project.z(edges[index + 1]);
    const x = (x0 + x1) / 2, w = x1 - x0;
    out.decks.push({ x, y: height / 2, z: (zFront + zBack) / 2, w, h: height, d: zBack - zFront });
    out.nosings.push({ x, y: height + 0.006, z: zFront + 0.04, w, h: 0.012, d: 0.08 });
    for (const side of [x0, x1]) {
      out.rails.push({ x: side, y: height + 1.0, z: (zFront + zBack) / 2, w: 0.05, h: 0.05, d: zBack - zFront });
      out.rails.push({ x: side, y: height + 0.5, z: zBack - 0.03, w: 0.05, h: 1.0, d: 0.05 });
    }
    if (index === edges.length - 2) out.rails.push({ x, y: height + 1.0, z: zBack - 0.03, w, h: 0.05, d: 0.05 });
  }
  return out;
}

/* Concert rig: three trusses across the stage aimed out over the floor and
   a delay truss over Block B with moving heads sweeping the crowd, the LED
   backdrop and portrait IMAG screens (facing +Z, towards the audience), and
   the main PA and delay hangs. */
export function aweHallsShowRig(layoutId = 'th8400') {
  const definition = layoutDefinition(layoutId);
  const project = projector(definition);
  const [sx0, sy0, sx1, sy1] = definition.stage;
  const half = project.length(sx1 - sx0) / 2 + 1.5;
  const cx = project.x((sx0 + sx1) / 2);
  const front = project.z(sy0), back = project.z(sy1);
  const rig = { trusses: [], fixtures: [], screens: [], speakers: [] };
  for (const [z, y] of [[front + 0.6, 8.8], [(front + back) / 2, 9.2], [back + 1.2, 9.4]]) {
    hangTruss(rig, cx - half, z, cx + half, z, y, 2.4, (x) => [(x - cx) * 0.04, 1]);
  }
  const foh = aweHallsFoh(layoutId);
  const delayZ = foh.z - foh.d / 2 - 4;
  hangTruss(rig, cx - 18, delayZ, cx + 18, delayZ, 8.8, 4, (x) => [(x - cx) * 0.03, -1]);
  const stage = aweHallsStage(layoutId);
  rig.screens.push({ x: stage.x, y: stage.top + 3.3, z: stage.back + 0.6, w: stage.w - 2, h: 6, yaw: 0 });
  for (const side of [-1, 1]) {
    rig.screens.push({ x: stage.x + side * (stage.w / 2 + 3.6), y: 4.9, z: stage.front - 1, w: 4.2, h: 7.2, yaw: 0, imag: true });
  }
  for (const side of [-1, 1]) rig.speakers.push({ x: stage.x + side * (stage.w / 2 + 1.2), y: 6.6, z: stage.front + 0.6, w: 0.9, h: 4.4, d: 0.9 });
  for (const side of [-1, 1]) rig.speakers.push({ x: stage.x + side * 10, y: 7.3, z: delayZ + 0.8, w: 0.8, h: 2.4, d: 0.8 });
  return rig;
}

/* Concert crowd data (metres): seated figures on the Hall 8 chairs and the
   Hall 10 riser, and the singer at the front of the Hall 6 / 8 stage facing
   the halls. */
export function aweHallsCrowdPlan(layoutId = 'th8400') {
  const definition = layoutDefinition(layoutId);
  const project = projector(definition);
  const [x0, y0, x1] = definition.stage;
  return {
    scale: 1, seatY: 0.26, seed: 810,
    performer: { x: project.x((x0 + x1) / 2), y: 1.075, z: project.z(y0) - 1.5, yaw: 0 },
  };
}

// Sight-line model of the show set-up (see src/lib/sightlines.js), including
// the FOH riser and mixing desk on the floor.
export function aweHallsSightlines(layoutId = 'th8400') {
  const rig = aweHallsShowRig(layoutId);
  return {
    stage: aweHallsStage(layoutId),
    screens: rig.screens,
    obstructions: [
      ...rigBoxes(rig),
      ...rig.speakers.map((box) => ({ kind: 'speaker', ...box })),
      ...aweHallsFohBoxes(layoutId).map((box) => ({ kind: 'mixDesk', ...box })),
    ],
  };
}

function addStage(scene, definition, layoutId) {
  const { x, z, w, d, front, back } = aweHallsStage(layoutId);
  const stage = new THREE.Mesh(
    new THREE.BoxGeometry(w, 1.05, d),
    new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.6 }),
  );
  stage.position.set(x, 0.55, z);
  stage.userData.label = `Hall ${definition.stageHall} Stage 舞台`;
  scene.add(stage);
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0d1418, emissive: 0x9fdcff, emissiveIntensity: 0.7 });
  const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.05, d + 0.1), trimMat);
  trim.position.set(x, 1.0, z);
  scene.add(trim);
  return { stage, trimMat, x, z, w, d, front, back };
}

function addLabels(scene, placements, sections) {
  const group = new THREE.Group();
  for (const section of sections) {
    const sectionSeats = placements.filter((placement) => placement.sec === section.id);
    const z = sectionSeats.reduce((total, seat) => total + seat.z, 0) / sectionSeats.length;
    const y = Math.max(...sectionSeats.map((seat) => seat.y)) + 3;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: labelTexture(`BLOCK ${section.block}`, `HALL ${section.hall}`, section.hall === 10 ? SIGN_AMBER : '#f2f4f7'),
      transparent: true,
      depthTest: false,
    }));
    sprite.position.set(0, y, z);
    sprite.scale.set(7, 3.5, 1);
    group.add(sprite);
  }
  scene.add(group);
  return group;
}

function drapeTexture() {
  const tex = canvasTexture(256, 64, (x, w, h) => {
    const grad = x.createLinearGradient(0, 0, w, 0);
    for (let i = 0; i <= 8; i++) grad.addColorStop(i / 8, i % 2 ? '#141417' : '#060607');
    x.fillStyle = grad; x.fillRect(0, 0, w, h);
  });
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function hallSignTexture(text) {
  return canvasTexture(512, 192, (x, w, h) => {
    x.fillStyle = '#f2f3f5'; x.fillRect(0, 0, w, h);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#1d2a5c';
    x.font = '800 104px system-ui, sans-serif'; x.fillText(text, w / 2, h / 2 + 4);
  });
}

export const aweHalls = {
  id: 'awe-halls',
  name: 'AsiaWorld Expo (Halls 6, 8 & 10)',
  zh: '亞洲國際博覽館',
  subtitle: 'VIVA TH8400 and TH5600 end-stage seating plans',
  seatPlan: {
    status: 'estimated',
    note: 'The VIVA drawings show each seat but print no row or seat labels, so rows are numbered from the stage within each block and seats left to right.',
    noteZh: 'VIVA 圖則只繪出座位而沒有行號及座位號碼，因此各區由舞台起編排行號，座位由左至右編號。',
  },
  dims: 'VIVA end-stage seating in Halls 6, 8 & 10',
  roofLabel: 'Halls 8 & 10 roof structure',
  showEffects: true,
  sightlines: aweHallsSightlines,
  defaultCamera: { position: [80, 125, 90], target: [0, 2, 10] },
  defaultLayout: 'th8400',
  layouts: [
    {
      id: 'th8400',
      label: 'Halls 6, 8 & 10',
      zh: '正面舞台',
      dims: `Hall 8 floor Blocks A-C and Hall 10 riser Blocks C-D · ${aweHallsSeatTotal('th8400').toLocaleString()} drawn seats`,
    },
    {
      id: 'th5600',
      label: 'Halls 8 & 10',
      zh: '正面舞台',
      dims: `Hall 8 floor Blocks A-B and Hall 10 riser Blocks C-D · ${aweHallsSeatTotal('th5600').toLocaleString()} drawn seats`,
    },
  ],
  sides: [FLOOR, RISER],

  build({ scene }, { layout = 'th8400' } = {}) {
    const definition = layoutDefinition(layout);
    const project = projector(definition);
    const shell = aweHallsShell(layout);
    const hallW = shell.east - shell.west, midX = (shell.west + shell.east) / 2;
    const mainLen = shell.back - shell.partition, mainZ = (shell.back + shell.partition) / 2;
    addGround(scene, 160, 0x070b11, -0.16);

    /* polished concrete hall floor, including the backstage bay */
    {
      const tex = concreteTexture('#5a5e65');
      tex.repeat.set(hallW / 6, (shell.back - shell.stageEnd) / 6);
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(hallW, shell.back - shell.stageEnd),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.05 }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(midX, 0, (shell.back + shell.stageEnd) / 2);
      scene.add(floor);
    }

    const placements = aweHallsPlacements(layout);

    /* Hall 10 scaffold riser */
    {
      const r = aweHallsRiserBoxes(layout);
      scene.add(createBoxInstances(r.decks, new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.9 })));
      scene.add(createBoxInstances(r.nosings, new THREE.MeshBasicMaterial({ color: 0xd9dde2 })));
      scene.add(createBoxInstances(r.rails, new THREE.MeshStandardMaterial({ color: 0xc9ced4, roughness: 0.35, metalness: 0.7 })));
    }

    const { seats, baseColors, seatIndex } = createSeatInstances(placements, {
      boxes: [
        { size: [0.46, 0.10, 0.32], pos: [0, 0.21, 0.03] },
        { size: [0.46, 0.38, 0.08], pos: [0, 0.40, -0.14] },
      ],
      shade: () => 1,
      altShade: 0.02,
      roughness: 0.62,
    });
    scene.add(seats);

    const stageInfo = addStage(scene, definition, layout);
    const { stage, trimMat } = stageInfo;

    /* silver crowd barrier across the pit and the FOH mix riser */
    {
      const frontRow = Math.min(...placements.filter((p) => p.sec === '8A').map((p) => p.z));
      const pitZ = (stageInfo.front + frontRow) / 2;
      const span = stageInfo.w + 6;
      const barrierMat = new THREE.MeshStandardMaterial({ color: 0xc7ccd2, roughness: 0.35, metalness: 0.75 });
      scene.add(createBoxInstances([
        { x: stageInfo.x, y: 1.1, z: pitZ, w: span, h: 0.08, d: 0.12 },
        { x: stageInfo.x, y: 0.55, z: pitZ - 0.25, w: span, h: 1.0, d: 0.04 },
      ], barrierMat));
      scene.add(createBoxInstances(aweHallsFohBoxes(layout), new THREE.MeshStandardMaterial({ color: 0x0f1012, roughness: 0.7 })));
    }

    /* walls: black drapes to 8 m under a light-grey band, the partition
       with its stage opening and the backstage masking */
    {
      const drape = drapeTexture();
      const drapeMat = (length) => {
        const map = drape.clone(); map.needsUpdate = true; map.repeat.set(length / 3, 1);
        return new THREE.MeshStandardMaterial({ map, roughness: 1 });
      };
      const bandMat = new THREE.MeshStandardMaterial({ color: 0x8b9097, roughness: 0.85 });
      const DRAPE = 8;
      const wall = (length, x, z, rotY) => {
        const lower = new THREE.Mesh(new THREE.PlaneGeometry(length, DRAPE), drapeMat(length));
        const upper = new THREE.Mesh(new THREE.PlaneGeometry(length, shell.deckY - DRAPE), bandMat);
        lower.position.set(x, DRAPE / 2, z); upper.position.set(x, (DRAPE + shell.deckY) / 2, z);
        lower.rotation.y = upper.rotation.y = rotY;
        scene.add(lower, upper);
      };
      wall(mainLen, shell.west, mainZ, Math.PI / 2);
      wall(mainLen, shell.east, mainZ, -Math.PI / 2);
      wall(hallW, midX, shell.back, Math.PI);
      const sideLen = (hallW / 2) - shell.openingHalf;
      for (const side of [-1, 1]) {
        wall(sideLen, stageInfo.x + side * (shell.openingHalf + sideLen / 2), shell.partition, 0);
        wall(shell.partition - shell.stageEnd, stageInfo.x + side * shell.openingHalf, (shell.partition + shell.stageEnd) / 2, -side * Math.PI / 2);
      }
      wall(shell.openingHalf * 2, stageInfo.x, shell.stageEnd, 0);

      const meanZ = (hall) => {
        const seats = placements.filter((p) => p.hall === hall);
        return seats.reduce((sum, p) => sum + p.z, 0) / seats.length;
      };
      for (const [hall, x, rotY] of [[8, shell.west + 0.06, Math.PI / 2], [10, shell.east - 0.06, -Math.PI / 2]]) {
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.6), new THREE.MeshBasicMaterial({ map: hallSignTexture(`HALL ${hall}`) }));
        sign.rotation.y = rotY;
        sign.position.set(x, 9.1, meanZ(hall));
        scene.add(sign);
      }
    }

    const labelGroup = addLabels(scene, placements, definition.sections);

    /* column-free roof: deep steel trusses across the hall every bay under
       the corrugated deck, the long silver air ducts and downlights; it
       fades out as the camera rises so overhead views see into the hall */
    const roofGroup = new THREE.Group();
    {
      const { chordY, topChordY, deckY, bay } = shell;
      const fadeMats = [];
      const fading = (material) => { material.transparent = true; fadeMats.push(material); return material; };
      const deckMat = fading(new THREE.MeshBasicMaterial({ color: 0x1a1c20, side: THREE.DoubleSide }));
      const deck = new THREE.Mesh(new THREE.PlaneGeometry(hallW, shell.back - shell.stageEnd), deckMat);
      deck.rotation.x = Math.PI / 2;
      deck.position.set(midX, deckY, (shell.back + shell.stageEnd) / 2);

      const steel = [], lamps = [];
      const depth = topChordY - chordY;
      const panel = 3;
      for (let z = shell.back - bay / 2; z > shell.stageEnd; z -= bay) {
        steel.push({ x: midX, y: chordY, z, w: hallW, h: 0.22, d: 0.3 });
        steel.push({ x: midX, y: topChordY, z, w: hallW, h: 0.22, d: 0.3 });
        for (let x = shell.west + panel / 2; x < shell.east; x += panel) {
          const lean = Math.atan2(panel, depth) * (Math.round((x - shell.west) / panel) % 2 ? 1 : -1);
          steel.push({ x, y: (chordY + topChordY) / 2, z, w: 0.12, h: Math.hypot(panel, depth), d: 0.12, roll: lean });
        }
        for (let x = shell.west + 4; x < shell.east - 2; x += 6) lamps.push({ x, y: chordY - 0.15, z, w: 0.4, h: 0.12, d: 0.4 });
      }
      for (let x = shell.west + 4.5; x < shell.east; x += 9) {
        steel.push({ x, y: deckY - 0.25, z: (shell.back + shell.stageEnd) / 2, w: 0.25, h: 0.4, d: shell.back - shell.stageEnd });
      }
      const chords = createBoxInstances(steel.filter((b) => !b.roll), fading(new THREE.MeshStandardMaterial({ color: 0xc3c8ce, roughness: 0.5, metalness: 0.5 })));
      const webs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
        fading(new THREE.MeshStandardMaterial({ color: 0xc3c8ce, roughness: 0.5, metalness: 0.5 })), steel.filter((b) => b.roll).length);
      {
        const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
        steel.filter((b) => b.roll).forEach((b, i) => {
          E.set(0, 0, b.roll); Q.setFromEuler(E);
          webs.setMatrixAt(i, M.compose(V.set(b.x, b.y, b.z), Q, S.set(b.w, b.h, b.d)));
        });
      }
      const ductMat = fading(new THREE.MeshStandardMaterial({ color: 0xd5d9de, roughness: 0.35, metalness: 0.8 }));
      const ducts = [-1, 1].map((side) => {
        const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, shell.back - shell.stageEnd, 20), ductMat);
        duct.rotation.x = Math.PI / 2;
        duct.position.set(midX + side * hallW * 0.28, chordY + 0.9, (shell.back + shell.stageEnd) / 2);
        return duct;
      });
      const lampMesh = createBoxInstances(lamps, fading(new THREE.MeshBasicMaterial({ color: 0xfff3d9 })));
      deck.frustumCulled = false;
      deck.onBeforeRender = (_renderer, _scene, camera) => {
        const k = ceilingFade(camera.position.y, chordY - 1, deckY + 6);
        for (const m of fadeMats) m.opacity = k;
        deckMat.depthWrite = k > 0.98;
        chords.visible = webs.visible = k > 0.02;
        for (const duct of ducts) duct.visible = k > 0.02;
        lampMesh.visible = k > 0.6;
      };
      roofGroup.add(deck, chords, webs, ...ducts, lampMesh);
    }
    scene.add(roofGroup);

    // Cool exhibition-hall house lighting, dimmed for the show.
    const houseLight = new THREE.HemisphereLight(0xf4f6ff, 0x26241f, 0.75);
    scene.add(houseLight);

    /* concert show: stage and delay trusses with moving heads, the LED
       backdrop and portrait IMAG screens, PA and delay hangs, light-sticks */
    const showGroup = new THREE.Group();
    const showTick = [];
    {
      const BEAM_COLORS = [0xfff4e0, 0x2fd8ff, 0xff3bd4, 0x8a5cff, 0xffb347];
      const rig = aweHallsShowRig(layout);
      showGroup.add(createTrusses(rig.trusses, shell.chordY));
      const heads = createMovingHeads(rig.fixtures, { colors: BEAM_COLORS, length: 11, radius: 1.3 });
      showGroup.add(heads.group);
      showTick.push(heads.tick);

      const liveTex = canvasTexture(1024, 384, (x, w, h) => {
        const grad = x.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#071a3a'); grad.addColorStop(0.5, '#3b2a8c'); grad.addColorStop(1, '#ff6f61');
        x.fillStyle = grad; x.fillRect(0, 0, w, h);
        x.textAlign = 'center'; x.fillStyle = '#ffffff';
        x.font = '900 92px system-ui, sans-serif'; x.fillText('LIVE IN HONG KONG', w / 2, 200);
        x.font = '700 42px system-ui, "PingFang HK", sans-serif'; x.fillStyle = '#e4dcff';
        x.fillText('亞洲國際博覽館 ASIAWORLD-EXPO', w / 2, 290);
      });
      const imagTex = canvasTexture(288, 512, (x, w, h) => {
        const grad = x.createRadialGradient(w / 2, h * 0.4, 10, w / 2, h / 2, h * 0.6);
        grad.addColorStop(0, '#f6d7c4'); grad.addColorStop(0.35, '#7a6a9c'); grad.addColorStop(1, '#0c0c18');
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

      const sticks = createLightsticks(placements, { fraction: 0.32, seed: 810, colors: BEAM_COLORS.slice(1, 4), lift: 0.75, size: 0.18 });
      showGroup.add(sticks.points);
      showTick.push(sticks.tick);
    }
    scene.add(showGroup);
    driveShow(scene, showGroup, showTick, (on) => {
      houseLight.intensity = on ? 0.22 : 0.75;
      if (!on) trimMat.emissive.setHex(0x9fdcff);
    });

    const describe = (placement) => ({
      main: `Hall ${placement.hall} · Block ${placement.block} · Row ${placement.row} · Seat ${placement.seat}`,
      sub: placement.platform
        ? `${placement.tier} · ${placement.platform}" platform — AsiaWorld Expo`
        : `${placement.tier} — AsiaWorld Expo`,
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
      showGroup,
      describe,
      crowd: aweHallsCrowdPlan(layout),
    };
  },
};
