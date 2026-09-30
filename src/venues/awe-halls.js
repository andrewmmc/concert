// AsiaWorld Expo VIVA TH8400 and TH5600 end-stage plans. Seat rows, bank
// positions, the stage and the Hall 10 riser platforms are traced from the
// vector drawings in misc/awe_halls. The drawings print no row or seat labels,
// so rows are numbered from the stage within each block and seats run from
// plan-left to plan-right across the whole row.
import * as THREE from 'three';
import { addGround, addOutline, createSeatInstances, labelTexture } from '../scene.js';

const FLOOR = { name: 'Hall 8 floor', color: '#55c7ef' };
const RISER = { name: 'Hall 10 riser', color: '#f0a45d' };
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

function addStage(scene, definition, project) {
  const [x0, y0, x1, y1] = definition.stage;
  const stage = new THREE.Mesh(
    new THREE.BoxGeometry(project.length(x1 - x0), 1.05, project.length(y1 - y0)),
    new THREE.MeshStandardMaterial({ color: 0xd20b67, roughness: 0.72 }),
  );
  stage.position.set(project.x((x0 + x1) / 2), 0.55, project.z((y0 + y1) / 2));
  stage.userData.label = `Hall ${definition.stageHall} Stage 舞台`;
  scene.add(stage);
  return stage;
}

function addRiser(scene, definition, project) {
  const { edges, narrow, wide, wideFrom } = definition.riser;
  const material = new THREE.MeshStandardMaterial({ color: 0x1d1c26, roughness: 0.92 });
  for (let index = 0; index < edges.length - 1; index++) {
    const height = (index + 1) * RISER_STEP_INCHES * INCH;
    const [left, right] = index >= wideFrom ? wide : narrow;
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(project.length(right - left), height, project.length(edges[index] - edges[index + 1])),
      material,
    );
    step.position.set(
      project.x((left + right) / 2),
      height / 2,
      project.z((edges[index] + edges[index + 1]) / 2),
    );
    scene.add(step);
  }
}

function floorBounds(definition, project) {
  const hall8 = definition.sections.filter((section) => section.hall === 8);
  const ys = hall8.flatMap((section) => section.rows.map((row) => row.y));
  const [left, right] = definition.riser.wide;
  const front = Math.max(...ys) + 3 * definition.seatPitch;
  const back = definition.riser.edges[0];
  return {
    x: project.x((left + right) / 2),
    z: project.z((front + back) / 2),
    width: project.length(right - left),
    depth: project.length(front - back),
  };
}

function addLabels(scene, placements, sections) {
  const group = new THREE.Group();
  for (const section of sections) {
    const sectionSeats = placements.filter((placement) => placement.sec === section.id);
    const z = sectionSeats.reduce((total, seat) => total + seat.z, 0) / sectionSeats.length;
    const y = Math.max(...sectionSeats.map((seat) => seat.y)) + 3;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: labelTexture(`BLOCK ${section.block}`, `HALL ${section.hall}`, section.tier.color),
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

export const aweHalls = {
  id: 'awe-halls',
  name: 'AsiaWorld Expo (Halls 6, 8 & 10)',
  zh: '亞洲國際博覽館',
  subtitle: 'VIVA TH8400 and TH5600 end-stage seating plans',
  dims: 'VIVA end-stage seating in Halls 6, 8 & 10',
  roofLabel: 'Halls 8 & 10 roof structure',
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
    const floor = floorBounds(definition, project);
    addGround(scene, 120, 0x070b11, -0.16);

    const hallFloor = new THREE.Mesh(
      new THREE.BoxGeometry(floor.width, 0.12, floor.depth),
      new THREE.MeshStandardMaterial({ color: 0x111923, roughness: 0.95 }),
    );
    hallFloor.position.set(floor.x, -0.08, floor.z);
    scene.add(hallFloor);
    addOutline(scene, floor.x, floor.z, floor.width, floor.depth, 0x246079, 0.01);
    addRiser(scene, definition, project);

    const placements = aweHallsPlacements(layout);
    const { seats, baseColors, seatIndex } = createSeatInstances(placements, {
      boxes: [
        { size: [0.46, 0.10, 0.32], pos: [0, 0.21, 0.03] },
        { size: [0.46, 0.38, 0.08], pos: [0, 0.40, -0.14] },
      ],
      shade: (placement) => (placement.hall === 10 ? 0.84 : 0.92),
    });
    scene.add(seats);

    const stage = addStage(scene, definition, project);
    const labelGroup = addLabels(scene, placements, definition.sections);
    const roofGroup = new THREE.Group();
    const roofFront = project.z(definition.stage[3]);
    const roofBack = project.z(definition.riser.edges.at(-1));
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(floor.width + 4, 0.3, roofBack - roofFront + 4),
      new THREE.MeshBasicMaterial({
        color: 0x315b73,
        transparent: true,
        opacity: 0.045,
        depthWrite: false,
      }),
    );
    roof.position.set(floor.x, 18, (roofFront + roofBack) / 2);
    roofGroup.add(roof);
    scene.add(roofGroup);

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
      describe,
    };
  },
};
