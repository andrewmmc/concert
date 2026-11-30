// Hong Kong Convention and Exhibition Centre, Hall 5BC (the former Hall 3,
// renamed in 2009) in its concert end-stage set-up. The section map follows
// the Hong Kong Ticketing plan for MIRROR Jer Lau "Across the Universe"
// (7–10 July 2023) and the organiser's plan for Nogizaka46 Live in Hong Kong
// (28 June 2024), which agree: floor blocks S2–S49 in five block rows round a
// runway, the FOH desk in place of S45, and two banks of retractable seating,
// S101–S109 in front of S201–S209, across the back of the hall. Neither plan
// prints rows or seat numbers, so rows and seats here are estimated: ten floor
// rows A–K and thirteen stand rows A–N (no row I) per section, seats numbered
// from the audience's right. HKCEC publishes 3,200 retractable seats and an
// 8,000 maximum, which the modelled totals stay under.

// Hall interior in metres: x across the hall (audience right is +x), z from
// the stage wall (−z) to the back wall, y up from the hall floor.
export const HKCEC_HALL = Object.freeze({
  west: -39,
  east: 39,
  stageWall: -52,
  back: 52,
  ceiling: 10.5,
  ridge: 13,
});

export const HKCEC_STAGE = Object.freeze({ x: 0, z: -45, w: 26, d: 10, top: 1.5 });
export const HKCEC_BSTAGE = Object.freeze({ x: 0, z: -9.7, w: 13, d: 7, top: 1.5 });
export const HKCEC_RUNWAY = Object.freeze({
  x: 0,
  w: 3,
  z0: HKCEC_STAGE.z + HKCEC_STAGE.d / 2,
  z1: HKCEC_BSTAGE.z - HKCEC_BSTAGE.d / 2,
  top: 1.5,
});
export const HKCEC_FOH = Object.freeze({ x: 0, z: 13.3, w: 6, d: 6 });

export const HKCEC_FLOOR_ROWS = Object.freeze(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K']);
export const HKCEC_STAND_ROWS = Object.freeze(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M', 'N']);

export const HKCEC_SEAT_COLORS = Object.freeze({
  floorFront: '#2c56c6',
  floorRear: '#c0303a',
  lower: '#f0c21a',
  upper: '#2e8a58',
});

const SEAT_WIDTH = 0.5;
const FLOOR_PITCH = 0.95;
const FLOOR_FRONT = -37;
// Row A to row K of one floor block, and the step to the next block row
// across a 2.95 m cross aisle.
const BLOCK_DEPTH = (HKCEC_FLOOR_ROWS.length - 1) * FLOOR_PITCH;
const BLOCK_ROW_STEP = BLOCK_DEPTH + 2.95;

// Floor columns from the audience's right (+x): seats per row, the aisles
// between them and the yaw that fans the outer columns in towards the stage.
const COLUMN_SEATS = [8, 12, 14, 14, 14, 14, 14, 12, 8];
const COLUMN_FAN = [0.3, 0.14, 0, 0, 0, 0, 0, -0.14, -0.3];
const COLUMN_AISLE = [2.4, 1.8, 1.5, 1.5, 1.5, 1.5, 1.8, 2.4];
const COLUMN_X = (() => {
  const right = [0];
  for (let c = 3; c >= 0; c--) {
    right.push(right.at(-1) + (COLUMN_SEATS[c + 1] + COLUMN_SEATS[c]) * SEAT_WIDTH / 2 + COLUMN_AISLE[c]);
  }
  return [...right.slice(1).reverse(), 0, ...right.slice(1).map((x) => -x)];
})();

// Seats per row of a floor section, front row A first. `keep` says which end
// a short row keeps: 'inner' (towards the centre line) or 'outer'.
function floorSection(band, column) {
  const id = `S${band === 0 ? column : band * 10 + column}`;
  const full = COLUMN_SEATS[column - 1];
  let rows = HKCEC_FLOOR_ROWS.map((row) => ({ row, seats: full }));
  let keep = 'inner';
  if (band === 0 && (column === 2 || column === 8)) {
    // The front wedges beside the stage wings start at row E.
    rows = rows.slice(4).map((entry, i) => ({ row: entry.row, seats: Math.min(full, 4 + i * 2) }));
  } else if (band === 0 && (column === 3 || column === 7)) {
    // Chamfered outer-front corner beside the stage.
    rows = rows.map((entry, i) => ({ row: entry.row, seats: Math.min(full, 8 + i * 2) }));
  } else if (band === 2 && (column === 4 || column === 6)) {
    // Narrow blocks either side of the B-stage.
    rows = rows.map((entry) => ({ row: entry.row, seats: 7 }));
    keep = 'outer';
  }
  return { id, kind: 'floor', band, column, rows, keep };
}

const FLOOR_COLUMNS = [
  [2, 3, 4, 6, 7, 8],
  [1, 2, 3, 4, 6, 7, 8, 9],
  [1, 2, 3, 4, 6, 7, 8, 9],
  [1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 6, 7, 8, 9],
];

// Retractable stands: S101–S109 (yellow, lower) and S201–S209 (green, upper),
// nine sections each from the audience's right, 9 + 7 × 15 + 9 seats a row.
const STAND_SEATS = [9, 15, 15, 15, 15, 15, 15, 15, 9];
const STAND_AISLE = 1.2;
export const HKCEC_STAND = Object.freeze({
  front: 22,
  pitch: 0.9,
  rise: 0.28,
  landingSlots: 2,
});

function standSection(bank, column) {
  return {
    id: `S${bank * 100 + column}`,
    kind: 'stand',
    bank,
    column,
    rows: HKCEC_STAND_ROWS.map((row) => ({ row, seats: STAND_SEATS[column - 1] })),
    keep: 'inner',
  };
}

export const HKCEC_SECTIONS = Object.freeze([
  ...FLOOR_COLUMNS.flatMap((columns, band) => columns.map((column) => floorSection(band, column))),
  ...[1, 2].flatMap((bank) => STAND_SEATS.map((_, i) => standSection(bank, i + 1))),
]);

const SECTION_BY_ID = new Map(HKCEC_SECTIONS.map((section) => [section.id, section]));

function sectionFor(id) {
  const key = String(id ?? '').trim().toUpperCase();
  const section = SECTION_BY_ID.get(key.startsWith('S') ? key : `S${key}`);
  if (!section) throw new RangeError(`Unknown HKCEC Hall 5BC section: ${id}`);
  return section;
}

export function hkcecSection(id) {
  return sectionFor(id);
}

export function hkcecRowLabels(sectionId) {
  return sectionFor(sectionId).rows.map((entry) => entry.row);
}

export function hkcecSeatNumbers(sectionId, row) {
  const entry = sectionFor(sectionId).rows.find((candidate) => candidate.row === String(row).toUpperCase());
  if (!entry) throw new RangeError(`Unknown row ${row} in HKCEC Hall 5BC section ${sectionId}`);
  return Array.from({ length: entry.seats }, (_, i) => i + 1);
}

export function hkcecSectionTotal(sectionId) {
  return sectionFor(sectionId).rows.reduce((sum, entry) => sum + entry.seats, 0);
}

export function hkcecTotals() {
  const sum = (kind) => HKCEC_SECTIONS
    .filter((section) => section.kind === kind)
    .reduce((total, section) => total + hkcecSectionTotal(section.id), 0);
  const floor = sum('floor'), stands = sum('stand');
  return { floor, stands, seats: floor + stands, publishedStands: 3200, publishedMaximum: 8000 };
}

/* ---------- seat positions ---------- */

export function hkcecBandFront(band) {
  return FLOOR_FRONT + band * BLOCK_ROW_STEP;
}

export function hkcecColumnX(column) {
  return COLUMN_X[column - 1];
}

// Height of a stand deck slot: slot 0 is S101 row A; S201 row A sits two
// slots behind S101 row N, past the cross-aisle landing.
export function hkcecStandSlot(bank, rowIndex) {
  return bank === 1 ? rowIndex : HKCEC_STAND_ROWS.length + HKCEC_STAND.landingSlots + rowIndex;
}

export function hkcecSlotZ(slot) {
  return HKCEC_STAND.front + slot * HKCEC_STAND.pitch;
}

export function hkcecSlotY(slot) {
  return (slot + 1) * HKCEC_STAND.rise;
}

export function hkcecStandRowX() {
  const total = STAND_SEATS.reduce((sum, n) => sum + n * SEAT_WIDTH, 0) + (STAND_SEATS.length - 1) * STAND_AISLE;
  const xs = [];
  let x = total / 2;
  STAND_SEATS.forEach((n, i) => {
    const seats = [];
    for (let k = 0; k < n; k++) seats.push(x - (k + 0.5) * SEAT_WIDTH);
    xs.push(seats);
    x -= n * SEAT_WIDTH + STAND_AISLE;
  });
  return xs;
}

// Seats of a row from the audience's right; a short row keeps its inner or
// outer end of the column's full width.
function rowOffsets(section, seats) {
  const full = COLUMN_SEATS[section.column - 1];
  const offsets = Array.from({ length: full }, (_, k) => ((full - 1) / 2 - k) * SEAT_WIDTH);
  if (seats === full) return offsets;
  const rightSide = hkcecColumnX(section.column) > 0;
  const keepRightEnd = (section.keep === 'outer') === rightSide;
  return keepRightEnd ? offsets.slice(0, seats) : offsets.slice(full - seats);
}

function floorPlacements(section) {
  const cx = hkcecColumnX(section.column);
  const fan = COLUMN_FAN[section.column - 1];
  const front = hkcecBandFront(section.band);
  const cz = front + BLOCK_DEPTH / 2;
  const c = Math.cos(fan), s = Math.sin(fan);
  const color = section.band < 2 ? HKCEC_SEAT_COLORS.floorFront : HKCEC_SEAT_COLORS.floorRear;
  const placements = [];
  for (const { row, seats } of section.rows) {
    const r = HKCEC_FLOOR_ROWS.indexOf(row);
    const dz = front + r * FLOOR_PITCH - cz;
    rowOffsets(section, seats).forEach((dx, k) => {
      placements.push({
        x: cx + dx * c + dz * s,
        y: 0,
        z: cz - dx * s + dz * c,
        yaw: Math.PI + fan,
        sec: section.id,
        row,
        seat: k + 1,
        tier: 'Hall floor',
        color,
        alt: r % 2,
      });
    });
  }
  return placements;
}

function standPlacements(section) {
  const xs = hkcecStandRowX()[section.column - 1];
  const tier = section.bank === 1 ? 'Lower retractable stand' : 'Upper retractable stand';
  const color = section.bank === 1 ? HKCEC_SEAT_COLORS.lower : HKCEC_SEAT_COLORS.upper;
  const placements = [];
  section.rows.forEach(({ row, seats }, r) => {
    const slot = hkcecStandSlot(section.bank, r);
    xs.slice(0, seats).forEach((x, k) => {
      placements.push({
        x,
        y: hkcecSlotY(slot),
        z: hkcecSlotZ(slot),
        yaw: Math.PI,
        sec: section.id,
        row,
        seat: k + 1,
        tier,
        color,
        alt: r % 2,
      });
    });
  });
  return placements;
}

export function hkcecPlacements() {
  return HKCEC_SECTIONS.flatMap((section) =>
    section.kind === 'floor' ? floorPlacements(section) : standPlacements(section));
}
