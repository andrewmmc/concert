// Hong Kong Convention and Exhibition Centre, Hall 5BC, in its concert
// end-stage set-up: the stage at the harbour-road end, a runway to a B-stage
// among the floor blocks, and the hall's two banks of yellow and green
// retractable seating across the back. Seat data and its sources are in
// hkcec-seat-data.js.
import * as THREE from 'three';
import {
  addGround,
  canvasTexture,
  ceilingFade,
  concreteTexture,
  createBoxInstances,
  createLightsticks,
  createMovingHeads,
  createScreen,
  createSeatInstances,
  createTrusses,
  createTubeInstances,
  driveShow,
  hangTruss,
  labelTexture,
} from '../scene.js';
import { rigBoxes } from '../lib/sightlines.js';
import {
  HKCEC_BSTAGE,
  HKCEC_FOH,
  HKCEC_HALL,
  HKCEC_RUNWAY,
  HKCEC_SEAT_COLORS,
  HKCEC_SECTIONS,
  HKCEC_STAGE,
  HKCEC_STAND,
  HKCEC_STAND_ROWS,
  hkcecPlacements,
  hkcecSlotY,
  hkcecSlotZ,
  hkcecStandRowX,
  hkcecStandSlot,
  hkcecTotals,
} from './hkcec-seat-data.js';

export const HKCEC_LAYOUT_ID = 'end-stage';

// Height of the arched ceiling above x: 10.5 m clear at the side walls,
// rising to the ridge down the middle of the hall.
export function hkcecCeilingY(x) {
  const { east, ceiling, ridge } = HKCEC_HALL;
  return ceiling + (ridge - ceiling) * (1 - (x / east) ** 2);
}

/* ---------- retractable stands ---------- */

const LANDING_SLOTS = [HKCEC_STAND_ROWS.length, HKCEC_STAND_ROWS.length + 1];
const LAST_SLOT = hkcecStandSlot(2, HKCEC_STAND_ROWS.length - 1);

// Aisle centre lines between the nine sections of each stand.
export function hkcecStandAisles() {
  const rows = hkcecStandRowX();
  return rows.slice(1).map((seats, i) => (rows[i].at(-1) + seats[0]) / 2);
}

// Decks under every stand row and the cross-aisle landing, white nosings on
// the aisle steps, black hoop handrails down the aisles every second row and
// the guard rails along the landing and behind the top row.
export function hkcecStandBoxes() {
  const rows = hkcecStandRowX();
  const halfW = (rows[0][0] - rows.at(-1).at(-1)) / 2 + 0.6;
  const { pitch } = HKCEC_STAND;
  const landingY = hkcecSlotY(LANDING_SLOTS[0]);
  const deckY = (slot) => (LANDING_SLOTS.includes(slot) ? landingY : hkcecSlotY(slot));
  const decks = [], nosings = [], hoops = [], rails = [];
  for (let slot = 0; slot <= LAST_SLOT; slot++) {
    const y = deckY(slot), z = hkcecSlotZ(slot);
    decks.push({ x: 0, y: y / 2, z, w: halfW * 2, h: y, d: pitch });
    if (LANDING_SLOTS.includes(slot)) continue;
    for (const ax of hkcecStandAisles()) {
      nosings.push({ x: ax, y: y + 0.005, z: z - pitch / 2 + 0.04, w: 1.1, h: 0.012, d: 0.08 });
      if (slot % 2) continue;
      hoops.push(
        { x: ax, y: y + 0.45, z: z - 0.3, w: 0.05, h: 0.9, d: 0.05 },
        { x: ax, y: y + 0.45, z: z + 0.3, w: 0.05, h: 0.9, d: 0.05 },
        { x: ax, y: y + 0.9, z, w: 0.05, h: 0.05, d: 0.65 },
      );
    }
  }
  const guard = (z, y) => {
    rails.push({ x: 0, y: y + 1.05, z, w: halfW * 2, h: 0.06, d: 0.06 });
    rails.push({ x: 0, y: y + 0.55, z, w: halfW * 2, h: 0.04, d: 0.04 });
    for (let x = -halfW; x <= halfW + 0.01; x += 2) rails.push({ x, y: y + 0.525, z, w: 0.05, h: 1.05, d: 0.05 });
  };
  guard(hkcecSlotZ(LANDING_SLOTS[0]) - pitch / 2 + 0.05, landingY);
  guard(hkcecSlotZ(LAST_SLOT) + pitch / 2 - 0.05, hkcecSlotY(LAST_SLOT));
  return { decks, nosings, hoops, rails, halfW, back: hkcecSlotZ(LAST_SLOT) + pitch / 2 };
}

/* ---------- show set-up ---------- */

// Concert rig hung under the 10.5 m ceiling: three trusses over the stage
// aimed down the hall, a delay truss over the B-stage, the LED backdrop,
// portrait IMAG screens either side, PA hangs off the stage corners and delay
// hangs beside the B-stage.
export function hkcecShowRig() {
  const stage = HKCEC_STAGE;
  const rig = { trusses: [], fixtures: [], screens: [], speakers: [] };
  const x0 = stage.x - stage.w / 2 + 1, x1 = stage.x + stage.w / 2 - 1;
  const half = (x1 - x0) / 2;
  for (const z of [stage.z - stage.d / 2 + 1.5, stage.z, stage.z + stage.d / 2 - 0.5]) {
    hangTruss(rig, x0, z, x1, z, 9.6, 2.4, (x) => [x / half * 0.5, 1]);
  }
  const delayZ = HKCEC_BSTAGE.z - HKCEC_BSTAGE.d / 2 - 1;
  hangTruss(rig, -16, delayZ, 16, delayZ, 9.6, 4, (x) => [x / 16 * 0.8, 1]);
  rig.screens.push({ x: stage.x, y: stage.top + 3.9, z: stage.z - stage.d / 2 + 0.4, w: 22, h: 6.6, yaw: 0 });
  for (const side of [-1, 1]) {
    rig.screens.push({ x: side * (stage.w / 2 + 4.2), y: 5.4, z: stage.z + stage.d / 2 - 1.5, w: 4.2, h: 6.4, yaw: 0, imag: true });
    rig.speakers.push({ x: side * (stage.w / 2 + 1.2), y: 6.9, z: stage.z + stage.d / 2 + 0.3, w: 1.1, h: 4.8, d: 1.1 });
    rig.speakers.push({ x: side * 17, y: 7.4, z: delayZ, w: 1, h: 3.4, d: 1 });
  }
  return rig;
}

export function hkcecFohBoxes() {
  const foh = HKCEC_FOH;
  return [
    { x: foh.x, y: 0.3, z: foh.z, w: foh.w, h: 0.6, d: foh.d },
    { x: foh.x, y: 1.05, z: foh.z, w: foh.w - 1.2, h: 0.9, d: 1.1 },
  ];
}

// Sight-line model of the show set-up (see src/lib/sightlines.js).
export function hkcecSightlines() {
  const rig = hkcecShowRig();
  const { x, z, w, d, top } = HKCEC_STAGE;
  return {
    stage: { x, z, w, d, top },
    screens: rig.screens,
    obstructions: [
      ...rigBoxes(rig),
      ...rig.speakers.map((box) => ({ kind: 'speaker', ...box })),
      ...hkcecFohBoxes().map((box) => ({ kind: 'mixDesk', ...box })),
    ],
  };
}

// Concert crowd: every seat filled bar a few gaps, and the singer at the
// front of the main stage facing the hall.
export function hkcecCrowdPlan() {
  const stage = HKCEC_STAGE;
  return {
    scale: 1,
    seatY: 0.26,
    seed: 2009,
    performer: { x: stage.x, y: stage.top + 0.01, z: stage.z + stage.d / 2 - 1.6, yaw: 0 },
  };
}

/* ---------- textures ---------- */

// Light-grey acoustic wall panels on a square grid, as on the hall's long walls.
function sidePanelTexture() {
  const tex = canvasTexture(256, 256, (x, w, h) => {
    x.fillStyle = '#b9bec4'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#a3a9b0';
    x.fillRect(0, 0, w, 3); x.fillRect(0, 0, 3, h);
    x.fillStyle = 'rgba(255,255,255,0.18)';
    x.fillRect(3, 3, w - 6, 40);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// Dark blue-grey acoustic panels behind the stage.
function stagePanelTexture() {
  const tex = canvasTexture(256, 256, (x, w, h) => {
    x.fillStyle = '#272c35'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#1b1f26';
    x.fillRect(0, 0, w, 4); x.fillRect(0, 0, 4, h);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function hallSignTexture() {
  return canvasTexture(512, 160, (x, w, h) => {
    x.fillStyle = '#1d2a4a'; x.fillRect(0, 0, w, h);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#ffffff';
    x.font = '800 64px system-ui, sans-serif'; x.fillText('HALL 5BC', w / 2, 58);
    x.font = '700 40px system-ui, "PingFang HK", "Noto Sans TC", sans-serif';
    x.fillText('展覽廳 5BC', w / 2, 118);
  });
}

function exitSignTexture() {
  return canvasTexture(128, 48, (x, w, h) => {
    x.fillStyle = '#14a750'; x.fillRect(0, 0, w, h);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffffff';
    x.font = '800 22px system-ui, "PingFang HK", sans-serif'; x.fillText('出口 EXIT', w / 2, h / 2 + 1);
  });
}

/* ---------- builders ---------- */

// Wall across the hall at z whose top follows the arched ceiling.
function gableGeometry() {
  const { west, east } = HKCEC_HALL;
  const shape = new THREE.Shape();
  shape.moveTo(west, 0);
  shape.lineTo(east, 0);
  for (let i = 24; i >= 0; i--) {
    const x = west + (east - west) * i / 24;
    shape.lineTo(x, hkcecCeilingY(x));
  }
  const geometry = new THREE.ShapeGeometry(shape);
  const uv = geometry.getAttribute('uv'), pos = geometry.getAttribute('position');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 3, pos.getY(i) / 3);
  return geometry;
}

function archedCeilingGeometry() {
  const { west, east, stageWall, back } = HKCEC_HALL;
  const geometry = new THREE.PlaneGeometry(east - west, back - stageWall, 26, 1);
  geometry.rotateX(Math.PI / 2);
  const pos = geometry.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, hkcecCeilingY(pos.getX(i)));
    pos.setZ(i, pos.getZ(i) + (back + stageWall) / 2);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function addLabels(scene, placements) {
  const group = new THREE.Group();
  for (const section of HKCEC_SECTIONS) {
    const seats = placements.filter((p) => p.sec === section.id);
    const x = seats.reduce((sum, p) => sum + p.x, 0) / seats.length;
    const z = seats.reduce((sum, p) => sum + p.z, 0) / seats.length;
    const stand = section.kind === 'stand';
    const color = stand ? (section.bank === 1 ? '#ffd84a' : '#5fe39a') : '#f2f4f7';
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: labelTexture(section.id, stand ? 'STAND' : 'FLOOR', color),
      transparent: true,
      depthTest: false,
    }));
    sprite.position.set(x, Math.max(...seats.map((p) => p.y)) + (stand ? 2.6 : 2.4), z);
    sprite.scale.set(stand ? 4.4 : 3.6, stand ? 2.2 : 1.8, 1);
    group.add(sprite);
  }
  scene.add(group);
  return group;
}

const SIDES = [
  { name: 'Floor S2–S19 (blue chairs)', color: HKCEC_SEAT_COLORS.floorFront },
  { name: 'Floor S21–S49 (red chairs)', color: HKCEC_SEAT_COLORS.floorRear },
  { name: 'Stand S101–S109 (yellow)', color: HKCEC_SEAT_COLORS.lower },
  { name: 'Stand S201–S209 (green)', color: HKCEC_SEAT_COLORS.upper },
];

const totals = hkcecTotals();
const layoutDims = `Floor S2–S49 · stands S101–S109 and S201–S209 · ${totals.seats.toLocaleString('en-US')} modelled seats`;

export const hkcec = {
  id: 'hkcec',
  name: 'Hong Kong Convention and Exhibition Centre',
  zh: '香港會議展覽中心',
  // The 2023 and 2024 seat maps name every section, but no published map
  // prints rows or seat numbers; see hkcec-seat-data.js.
  seatPlan: {
    status: 'estimated',
    note: 'Section names and positions follow the Hong Kong Ticketing seat maps for MIRROR Jer Lau (2023) and Nogizaka46 (2024) in Hall 5BC. No published map shows rows or seat numbers, so floor rows A–K, stand rows A–N and every seat number are estimated, and floor blocks move with each show’s stage.',
    noteZh: '區域名稱及位置按 2023 年 MIRROR Jer 柳應廷及 2024 年乃木坂46 於 5BC 展覽廳演出的 HK Ticketing 座位圖編排。公開座位圖均未列出行數及座位號碼，因此場地 A–K 行、看台 A–N 行及所有座位號碼均為估算，場地座位區亦會隨每場演出的舞台設計而改動。',
  },
  subtitle: 'Hall 5BC (former Hall 3), Wan Chai · end stage with runway and B-stage',
  dims: `Hall 5BC · 78 m × 104 m · 10.5 m clear height · ${totals.seats.toLocaleString('en-US')} modelled seats`,
  roofLabel: 'Arched hall ceiling',
  showEffects: true,
  sightlines: hkcecSightlines,
  defaultCamera: { position: [62, 62, 98], target: [0, 2, -4] },
  defaultLayout: HKCEC_LAYOUT_ID,
  layouts: [{ id: HKCEC_LAYOUT_ID, label: 'Hall 5BC End Stage', zh: '5BC 展覽廳 · 正面舞台', dims: layoutDims }],
  sides: SIDES,

  build({ scene }) {
    const hall = HKCEC_HALL;
    const hallW = hall.east - hall.west, hallL = hall.back - hall.stageWall, midZ = (hall.back + hall.stageWall) / 2;
    addGround(scene, 170, 0x070b11, -0.06);

    /* grey concrete exhibition floor */
    {
      const tex = concreteTexture('#6a6e74');
      tex.repeat.set(hallW / 6, hallL / 6);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(hallW, hallL),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65, metalness: 0.04 }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(0, 0, midZ);
      scene.add(floor);
    }

    const placements = hkcecPlacements();

    /* retractable stands */
    const standBoxes = hkcecStandBoxes();
    scene.add(createBoxInstances(standBoxes.decks, new THREE.MeshStandardMaterial({ color: 0x45484e, roughness: 0.9 })));
    scene.add(createBoxInstances(standBoxes.nosings, new THREE.MeshBasicMaterial({ color: 0xe9ecef })));
    const blackSteel = new THREE.MeshStandardMaterial({ color: 0x111215, roughness: 0.45, metalness: 0.6 });
    scene.add(createBoxInstances([...standBoxes.hoops, ...standBoxes.rails], blackSteel));

    /* tip-up stand seats and loose floor chairs */
    const { seats, baseColors, seatIndex } = createSeatInstances(placements, {
      boxes: [
        { size: [0.46, 0.10, 0.34], pos: [0, 0.22, 0.03] },
        { size: [0.46, 0.40, 0.07], pos: [0, 0.42, -0.15] },
      ],
      shade: () => 1,
      altShade: 0.025,
      roughness: 0.6,
    });
    scene.add(seats);
    // Ticket maps write "S105"; the plain number finds the same seat.
    for (const [key, index] of [...seatIndex]) seatIndex.set(key.slice(1), index);

    /* main stage, runway and B-stage with a glowing trim */
    const stageMat = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.6 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x0d1418, emissive: 0xffd9a0, emissiveIntensity: 0.7 });
    const deck = (x, z, w, d, top) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, top, d), stageMat);
      mesh.position.set(x, top / 2, z);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.05, d + 0.1), trimMat);
      trim.position.set(x, top - 0.08, z);
      scene.add(mesh, trim);
      return mesh;
    };
    const s = HKCEC_STAGE, r = HKCEC_RUNWAY, b = HKCEC_BSTAGE;
    const stage = deck(s.x, s.z, s.w, s.d, s.top);
    stage.userData.label = 'Hall 5BC Stage 舞台';
    deck(r.x, (r.z0 + r.z1) / 2, r.w, r.z1 - r.z0, r.top);
    deck(b.x, b.z, b.w, b.d, b.top);

    /* silver pit barrier, the runway barriers and the FOH mix riser */
    {
      const barrierMat = new THREE.MeshStandardMaterial({ color: 0xc7ccd2, roughness: 0.35, metalness: 0.75 });
      const pitZ = s.z + s.d / 2 + 1.4, span = s.w + 4;
      const boxes = [
        { x: s.x, y: 1.1, z: pitZ, w: span, h: 0.08, d: 0.12 },
        { x: s.x, y: 0.55, z: pitZ - 0.25, w: span, h: 1.0, d: 0.04 },
      ];
      for (const side of [-1, 1]) {
        const x = r.x + side * (r.w / 2 + 0.9), len = r.z1 - pitZ;
        boxes.push({ x, y: 1.1, z: (pitZ + r.z1) / 2, w: 0.12, h: 0.08, d: len });
        boxes.push({ x: x - side * 0.25, y: 0.55, z: (pitZ + r.z1) / 2, w: 0.04, h: 1.0, d: len });
      }
      scene.add(createBoxInstances(boxes, barrierMat));
      scene.add(createBoxInstances(hkcecFohBoxes(), new THREE.MeshStandardMaterial({ color: 0x0f1012, roughness: 0.7 })));
    }

    /* walls: dark acoustic panels behind the stage, light-grey panelled
       long walls with exit signs and hall signs, and the back wall */
    {
      const panelMat = (texture, repeatX, repeatY) => {
        const map = texture.clone(); map.needsUpdate = true; map.repeat.set(repeatX, repeatY);
        return new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide });
      };
      const side = sidePanelTexture();
      for (const [x, rotY] of [[hall.west, Math.PI / 2], [hall.east, -Math.PI / 2]]) {
        const wall = new THREE.Mesh(new THREE.PlaneGeometry(hallL, hall.ceiling), panelMat(side, hallL / 3, hall.ceiling / 3));
        wall.rotation.y = rotY;
        wall.position.set(x, hall.ceiling / 2, midZ);
        scene.add(wall);
        const inward = Math.sign(-x) * 0.06;
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.3), new THREE.MeshBasicMaterial({ map: hallSignTexture() }));
        sign.rotation.y = rotY;
        sign.position.set(x + inward, 8.2, -6);
        scene.add(sign);
        for (const z of [-30, 6, 40]) {
          const exit = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.42), new THREE.MeshBasicMaterial({ map: exitSignTexture() }));
          exit.rotation.y = rotY;
          exit.position.set(x + inward, 3, z);
          scene.add(exit);
        }
      }
      const stageWall = new THREE.Mesh(gableGeometry(), new THREE.MeshStandardMaterial({ map: stagePanelTexture(), roughness: 0.95, side: THREE.DoubleSide }));
      stageWall.position.z = hall.stageWall;
      const backWall = new THREE.Mesh(gableGeometry(), new THREE.MeshStandardMaterial({ map: sidePanelTexture(), roughness: 0.9, side: THREE.DoubleSide }));
      backWall.position.z = hall.back;
      scene.add(stageWall, backWall);
      const standBack = new THREE.Mesh(new THREE.PlaneGeometry(standBoxes.halfW * 2, hkcecSlotY(LAST_SLOT)),
        new THREE.MeshStandardMaterial({ color: 0x1a1b1f, roughness: 1, side: THREE.DoubleSide }));
      standBack.position.set(0, hkcecSlotY(LAST_SLOT) / 2, standBoxes.back);
      scene.add(standBack);
    }

    const labelGroup = addLabels(scene, placements);

    /* arched light-grey ceiling with curved ribs and downlights; it fades out
       as the camera rises so overhead views see into the hall */
    const roofGroup = new THREE.Group();
    {
      const fadeMats = [];
      const fading = (material) => { material.transparent = true; fadeMats.push(material); return material; };
      const ceilingMat = fading(new THREE.MeshStandardMaterial({ color: 0xc9cdd2, roughness: 0.85, side: THREE.DoubleSide }));
      const ceiling = new THREE.Mesh(archedCeilingGeometry(), ceilingMat);
      const ribs = [], lamps = [];
      const steps = 20;
      for (let z = hall.stageWall + 4; z < hall.back; z += 6) {
        for (let i = 0; i < steps; i++) {
          const xa = hall.west + hallW * i / steps, xb = hall.west + hallW * (i + 1) / steps;
          ribs.push({ a: [xa, hkcecCeilingY(xa) - 0.35, z], b: [xb, hkcecCeilingY(xb) - 0.35, z], r: 0.28 });
        }
        for (let x = hall.west + 6.5; x < hall.east - 3; x += 6.5) {
          lamps.push({ x, y: hkcecCeilingY(x) - 0.08, z: z + 3, w: 0.5, h: 0.06, d: 0.5 });
        }
      }
      const ribMesh = createTubeInstances(ribs, fading(new THREE.MeshStandardMaterial({ color: 0xaeb3b9, roughness: 0.6, metalness: 0.2 })));
      const lampMesh = createBoxInstances(lamps, fading(new THREE.MeshBasicMaterial({ color: 0xfff3d9 })));
      ceiling.frustumCulled = false;
      ceiling.onBeforeRender = (_renderer, _scene, camera) => {
        const k = ceilingFade(camera.position.y, hall.ceiling - 1, hall.ridge + 6);
        for (const m of fadeMats) m.opacity = k;
        ceilingMat.depthWrite = k > 0.98;
        ribMesh.visible = k > 0.02;
        lampMesh.visible = k > 0.6;
      };
      roofGroup.add(ceiling, ribMesh, lampMesh);
    }
    scene.add(roofGroup);

    const houseLight = new THREE.HemisphereLight(0xf6f7ff, 0x2a2824, 0.8);
    scene.add(houseLight);

    /* concert show: stage and delay trusses with moving heads, the LED
       backdrop and IMAG screens, PA and delay hangs, light-sticks */
    const showGroup = new THREE.Group();
    const showTick = [];
    {
      const BEAM_COLORS = [0xfff4e0, 0x2fd8ff, 0xff3bd4, 0x8a5cff, 0xffb347];
      const rig = hkcecShowRig();
      showGroup.add(createTrusses(rig.trusses, hall.ceiling));
      const heads = createMovingHeads(rig.fixtures, { colors: BEAM_COLORS, length: 11, radius: 1.3 });
      showGroup.add(heads.group);
      showTick.push(heads.tick);

      const liveTex = canvasTexture(1024, 320, (x, w, h) => {
        const grad = x.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#091637'); grad.addColorStop(0.5, '#6a1f7c'); grad.addColorStop(1, '#ff8a4c');
        x.fillStyle = grad; x.fillRect(0, 0, w, h);
        x.textAlign = 'center'; x.fillStyle = '#ffffff';
        x.font = '900 88px system-ui, sans-serif'; x.fillText('LIVE IN HONG KONG', w / 2, 160);
        x.font = '700 40px system-ui, "PingFang HK", sans-serif'; x.fillStyle = '#ffe2cf';
        x.fillText('香港會議展覽中心 HKCEC', w / 2, 240);
      });
      const imagTex = canvasTexture(288, 448, (x, w, h) => {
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

      const sticks = createLightsticks(placements, { fraction: 0.32, seed: 509, colors: BEAM_COLORS.slice(1, 4), lift: 0.75, size: 0.18 });
      showGroup.add(sticks.points);
      showTick.push(sticks.tick);
    }
    scene.add(showGroup);
    driveShow(scene, showGroup, showTick, (on) => {
      houseLight.intensity = on ? 0.22 : 0.8;
      if (!on) trimMat.emissive.setHex(0xffd9a0);
    });

    const describe = (placement) => ({
      main: `Section ${placement.sec} · Row ${placement.row} · Seat ${placement.seat}`,
      sub: `${placement.tier} — HKCEC Hall 5BC`,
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
      crowd: hkcecCrowdPlan(),
    };
  },
};
