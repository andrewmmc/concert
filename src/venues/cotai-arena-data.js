// Cotai Arena (威尼斯人綜藝館), The Venetian Macao — seat data.
//
// The arena opened in 2007 as the Cotai Arena (金光綜藝館) and reopened in 2024
// as The Venetian Arena after a Populous-designed renovation that added
// retractable (telescopic) seating, VIP boxes and a 360° LED ribbon.
//
// Sources (fetched 1 Nov 2026):
//   · Sands Resorts Macao, "The Venetian Arena" venue page — capacity "up to
//     14,000 pax", settings Auditorium / Conference 360 / End Stage / Side Stage
//     https://en.sandsresortsmacao.com/meetings/venues/venetian/venetian-arena.html
//   · Official Level 1 floor plan with the seat count of every section, the
//     26 m × 61 m arena floor and "Auditorium 14,000"
//     https://assets.sandsresortsmacao.cn/content/meetings/venues/venetian/venetian-arena/vm_venetian-arena_floor-plan.jpg
//   · Cotai Ticketing concert seat maps (row letters, seat-number direction,
//     open / closed sections, wheelchair row Y, restricted view):
//       end stage, seated floor — "Return of Singer", 28 Nov 2026
//         https://assets.sandsresortsmacao.cn/cotaiticketing/varityshow2026a/PCAT-map_Return-of-Singer_Master.jpg
//       centre stage (360°) — "GRASSHOPPER THREE IN LOVE", 24–25 Oct 2026, and
//       "WM! GO!", 2 Aug 2025
//         https://assets.sandsresortsmacao.cn/cotaiticketing/grasshopper2026/PCAT-map_Grasshopper_Master.jpg
//         https://assets.sandsresortsmacao.cn/cotaiticketing/wmgo2025/PCAT_map_WMGO_Master.jpg
//       end stage, standing floor (telescopic rows) — "Superstar Wave Fever",
//       8 Feb 2025, and PP Krit "AFTERGLOW", 29–30 Nov 2025
//         https://assets.sandsresortsmacao.cn/cotaiticketing/Superstar2025/pcat_map_Superstar_Master.jpg
//         https://assets.sandsresortsmacao.cn/cotaiticketing/ppkrit2025/PCAT_map_PPKrit_Master.jpg
//   · Fan seat-view posts confirming section / row labels: 120 row P, 112
//     row D, 116 row R, 125 rows L and O, 217 row E (twconcertview.com,
//     aviewfrommyseat.com).
//   · Interior photos on the venue page and Populous showcase
//     (https://populous.com/showcases/the-venetian-arena).
//
// What is exact and what is estimated:
//   EXACT  — every section's seat total below is read off the official floor
//            plan, except T119; the section names, which sections close behind
//            an end stage, the row-letter ranges at the ends of each block, the
//            seat-1 end of each side block and the restricted-view sections
//            follow the Cotai Ticketing maps.
//   DERIVED — the telescopic / fixed row split from the published totals and
//            the printed seat ranges (see COTAI_LOWER_SECTIONS).  One
//            conflict: the Superstar 2025 map starts fixed 112 / 115 at row
//            L, one row before the M that 12 rows × 16 seats implies; the
//            arithmetic is used.
//   ESTIMATED — T119 (its count is missing from the plan; 44, mirroring T121);
//            seats per row except the rows pinned by tests (side blocks
//            spread evenly, the rest in proportion to row length); the
//            two-row layout of the VIP boxes; four wheelchair spaces in row Y
//            of 103, 111, 116 and 124, which are extra to the plan totals; and
//            the concert floor blocks, which no map gives seat counts for.
//   Per-section confidence is in COTAI_SECTION_SOURCES below.

export const COTAI_PUBLISHED_CAPACITY = 14000;

// Seat-number verification (1 Nov 2026).  No per-seat source is public: Cotai
// Ticketing allocates seats at purchase (no seat-selection map), its booking
// engine sits behind a CAPTCHA, and resellers (Fantopia, Trip.com, Live
// Nation) state "no seat selection".  What can be checked per section is what
// the Cotai Ticketing seat maps print — row letters at the block edges, the
// seat-1 end and, for a few blocks, a seat-number range — plus fan posts.
// Source keys (all Cotai Ticketing maps under
// https://assets.sandsresortsmacao.cn/cotaiticketing/<show>/…):
//   PLAN — official Level 1 floor plan (section totals)
//   NBA  — NBA China Games, 9 & 11 Oct 2026 (nba2026/MAPMain-Game_TC.jpg):
//          every telescopic row out; 107 rows A–T with row A numbered 1→17,
//          120 rows B–R with row B numbered 22←1, side blocks numbered 1–16
//   ROS  — Return of Singer, 28 Nov 2026     GH — Grasshopper, 24–25 Oct 2026
//   BM   — BABYMONSTER, 11–12 Sep 2026       WM — WM! GO!, 2 Aug 2025
//   SS   — Superstar Wave Fever, 8 Feb 2025  PK — PP Krit, 29–30 Nov 2025
//   CL   — Crowd Lu, 4–6 Dec 2026            PC — Pakho Chau, 7 Nov 2026
//   SM   — Supper Moment, 21 Nov 2026
//   FAN  — seat-view posts on twconcertview.com / aviewfrommyseat.com
// `rows`: maps printing this section's row letters; `seats`: maps printing a
// seat-number range (block width and seat-1 end); `fan`: posted seats.
export const COTAI_SECTION_SOURCES = {
  101: { rows: ['ROS', 'NBA'], seats: ['NBA', 'SS'] },
  102: { rows: ['SS', 'ROS', 'BM'], seats: ['SS', 'NBA', 'BM'] },
  103: { rows: ['WM', 'GH', 'NBA'] },
  107: { rows: ['NBA', 'WM', 'GH'], seats: ['NBA'] },
  111: { rows: ['WM', 'GH', 'NBA'] },
  112: { rows: ['SS', 'BM', 'NBA'], seats: ['PK', 'NBA', 'BM'], fan: ['112-D-11'] },
  113: { rows: ['ROS', 'PK', 'BM'] },
  114: { rows: ['NBA', 'WM'] },
  115: { rows: ['SS', 'NBA'], seats: ['SS', 'PK', 'BM', 'NBA'] },
  116: { rows: ['WM', 'PK', 'BM', 'NBA'], fan: ['116-R-13'] },
  120: { rows: ['NBA', 'WM', 'GH', 'PK'], seats: ['NBA'], fan: ['120-P-13'] },
  124: { rows: ['WM', 'PK', 'BM', 'NBA'] },
  125: { rows: ['SS', 'PK', 'BM'], seats: ['SS', 'PK', 'BM', 'NBA'], fan: ['125-J-7', '125-L-2', '125-O-16'] },
  126: { rows: ['WM', 'NBA'], seats: ['NBA'] },
  201: { rows: ['SS'] },
  203: { rows: ['WM', 'GH', 'NBA'] },
  206: { rows: ['WM', 'GH', 'NBA'] },
  209: { rows: ['WM', 'GH', 'NBA'] },
  211: { rows: ['WM', 'GH', 'NBA'] },
  214: { rows: ['WM', 'GH', 'NBA'] },
  216: { rows: ['SS'] },
  217: { fan: ['217-E-6'] },
  219: { rows: ['SS', 'PK', 'BM', 'ROS'] },
  221: { rows: ['SS', 'PK', 'BM', 'ROS'] },
  224: { rows: ['SS', 'PK', 'BM', 'ROS', 'NBA'], fan: ['224-G-5'] },
  227: { fan: ['227-C'] },
  228: { rows: ['SS', 'PK', 'BM', 'ROS'] },
  230: { rows: ['SS', 'PK', 'BM', 'ROS'] },
};

/* Confidence of a section's seat numbers: 'seats' (a ticketing map prints
   its row letters and seat-number range), 'rows' (row letters only),
   'fan' (fan posts only) or 'estimated'. */
export function cotaiSectionConfidence(id) {
  const src = COTAI_SECTION_SOURCES[id];
  if (src?.seats && src.rows) return 'seats';
  if (src?.rows) return 'rows';
  if (src?.fan) return 'fan';
  return 'estimated';
}

// Letters run A–Z (I and O included: fans report row O), then doubled AA–SS
// on the end-stage floor.
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
export function rowLetters(first, last) {
  return LETTERS.slice(LETTERS.indexOf(first), LETTERS.indexOf(last) + 1);
}

// Lower bowl ticket sections.  A ticket section such as 112 combines the
// telescopic block (T112, rows nearest the floor) with the fixed block (112)
// behind it.  `side` indexes the octagon sides in src/venues/cotai-arena.js.
// `tel` / `fixed` are [first row, last row, published seats].  `even` marks
// the straight blocks the maps draw as rectangles, whose seats are spread
// evenly over their rows.  Telescopic depth follows the published totals:
// T107 187 = 11 rows × 17 (NBA map: row A numbered 1–17) and T120 242 = 11 ×
// 22 (row B numbered 1–22), so the ends telescope rows A–K; T112–T115 192 =
// 12 × 16 (blocks numbered 1–16), so the west side telescopes rows A–L; T125
// and T102 144 = 9 × 16, so the east side telescopes rows A–I.
export const COTAI_LOWER_SECTIONS = [
  // north end (120 end): telescopic A–K, fixed L–R
  { id: 119, side: 0, tel: ['A', 'K', 44], fixed: ['L', 'R', 39], estimated: ['tel'] },
  { id: 120, side: 0, tel: ['A', 'K', 242], fixed: ['L', 'R', 142], even: true },
  { id: 121, side: 0, tel: ['A', 'K', 44], fixed: ['L', 'R', 39] },
  // north-east corner
  { id: 122, side: 1, tel: null, fixed: ['L', 'R', 32] },
  { id: 123, side: 1, tel: ['A', 'K', 92], fixed: ['L', 'R', 95] },
  // east side: telescopic A–I, fixed J–S (125 / 102 maps: J–S)
  { id: 124, side: 2, tel: ['A', 'I', 72], fixed: ['J', 'S', 209], wheelchair: 'start' },
  { id: 125, side: 2, tel: ['A', 'I', 144], fixed: ['J', 'S', 162], even: true },
  { id: 126, side: 2, tel: ['A', 'I', 156], fixed: ['J', 'S', 141], even: true },
  { id: 101, side: 2, tel: ['A', 'I', 156], fixed: ['J', 'S', 141], even: true },
  { id: 102, side: 2, tel: ['A', 'I', 144], fixed: ['J', 'S', 162], even: true },
  { id: 103, side: 2, tel: ['A', 'I', 89], fixed: ['J', 'S', 212], wheelchair: 'end' },
  // south-east corner
  { id: 104, side: 3, tel: ['A', 'K', 92], fixed: ['L', 'T', 181] },
  { id: 105, side: 3, tel: ['A', 'K', 90], fixed: ['L', 'T', 108] },
  // south end (107 end, the end-stage end): telescopic A–K, fixed L–T
  { id: 106, side: 4, tel: ['A', 'K', 74], fixed: ['L', 'T', 119] },
  { id: 107, side: 4, tel: ['A', 'K', 187], fixed: ['L', 'T', 152], even: true },
  { id: 108, side: 4, tel: ['A', 'K', 75], fixed: ['L', 'T', 119] },
  // south-west corner
  { id: 109, side: 5, tel: ['A', 'K', 94], fixed: ['L', 'T', 108] },
  { id: 110, side: 5, tel: ['A', 'K', 48], fixed: ['L', 'T', 181] },
  // west side: telescopic A–L, fixed M–S
  { id: 111, side: 6, tel: ['A', 'L', 126], fixed: ['M', 'S', 175], wheelchair: 'start' },
  { id: 112, side: 6, tel: ['A', 'L', 192], fixed: ['M', 'S', 108], even: true },
  { id: 113, side: 6, tel: ['A', 'L', 192], fixed: ['M', 'S', 108], even: true },
  { id: 114, side: 6, tel: ['A', 'L', 192], fixed: ['M', 'S', 108], even: true },
  { id: 115, side: 6, tel: ['A', 'L', 192], fixed: ['M', 'S', 108], even: true },
  { id: 116, side: 6, tel: ['A', 'L', 108], fixed: ['M', 'S', 172], wheelchair: 'end' },
  // north-west corner
  { id: 117, side: 7, tel: ['A', 'K', 78], fixed: ['L', 'R', 114] },
  { id: 118, side: 7, tel: ['A', 'K', 62], fixed: ['L', 'R', 73] },
];

// VIP boxes (V…) on the plan, at the back of the lower bowl behind their
// parent section.  Each is modelled as two rows A–B (estimated).
export const COTAI_VIP_BOXES = [
  { id: 'V119', parent: 119, seats: 18 }, { id: 'V120', parent: 120, seats: 26 }, { id: 'V121', parent: 121, seats: 18 },
  { id: 'V125A', parent: 125, seats: 6, part: 0 }, { id: 'V125B', parent: 125, seats: 6, part: 1 },
  { id: 'V126', parent: 126, seats: 12 }, { id: 'V101', parent: 101, seats: 12 },
  { id: 'V102A', parent: 102, seats: 6, part: 0 }, { id: 'V102B', parent: 102, seats: 6, part: 1 },
  { id: 'V112A', parent: 112, seats: 6, part: 0 }, { id: 'V112B', parent: 112, seats: 6, part: 1 },
  { id: 'V113', parent: 113, seats: 12 }, { id: 'V114', parent: 114, seats: 12 },
  { id: 'V115A', parent: 115, seats: 6, part: 0 }, { id: 'V115B', parent: 115, seats: 6, part: 1 },
];

// Upper bowl: rows A–K on the long sides, A–M in the four big corners and
// A–J at the ends (Cotai Ticketing maps); totals from the floor plan.
const UPPER = (ids, side, last, totals) => ids.map((id, i) => ({ id, side, rows: ['A', last], total: totals[i] }));
export const COTAI_UPPER_SECTIONS = [
  ...UPPER([223, 224, 225, 226], 0, 'J', [125, 167, 167, 125]),
  ...UPPER([227, 228], 1, 'M', [204, 201]),
  ...UPPER([229, 230, 231, 232, 201, 202, 203, 204], 2, 'K', [79, 167, 108, 169, 169, 108, 167, 79]),
  ...UPPER([205, 206], 3, 'M', [201, 204]),
  ...UPPER([207, 208, 209, 210], 4, 'J', [125, 168, 168, 125]),
  ...UPPER([211, 212], 5, 'M', [204, 201]),
  ...UPPER([213, 214, 215, 216, 217, 218, 219, 220], 6, 'K', [79, 167, 108, 169, 169, 108, 167, 79]),
  ...UPPER([221, 222], 7, 'M', [201, 204]),
];

// Wheelchair spaces in row Y at the back corner of 103, 111, 116 and 124
// (marked "Y" on the 2025–26 maps; the count per bay is estimated).
export const COTAI_WHEELCHAIR_PER_BAY = 4;

// Layouts.  `telFrom` is the first telescopic row left extended (rows before
// it are retracted into the floor); `closed` lists ticket sections hidden
// behind an end stage; `restricted` the sections the map greys out.
export const COTAI_LAYOUTS = [
  {
    id: 'end-stage', label: 'End Stage', zh: '正面舞台',
    source: 'Return of Singer, 28 Nov 2026',
    telFrom: 'A', closed: [104, 105, 106, 107, 108, 109, 110], restricted: [203, 214],
    stage: 'end',
    // Seated floor: VIP rows A–BB and A Reserve rows CC–SS (map), 44 seats per
    // row in two halves of 22 (estimated).
    floor: [
      { id: 'VIP', rows: [...LETTERS, 'AA', 'BB'], halves: 22 },
      { id: 'AR', rows: ['CC', 'DD', 'EE', 'FF', 'GG', 'HH', 'II', 'JJ', 'KK', 'LL', 'MM', 'NN', 'OO', 'PP', 'QQ', 'RR', 'SS'], halves: 22 },
    ],
  },
  {
    id: 'centre-stage', label: 'Centre Stage (360°)', zh: '四面台',
    source: 'GRASSHOPPER THREE IN LOVE, 24–25 Oct 2026',
    telFrom: 'D', closed: [], restricted: [],
    stage: 'centre',
    // FN (107 side) rows A–S and FS (120 side) rows A–R, A nearest the stage;
    // 40 seats per row in two halves of 20 (estimated).
    floor: [
      { id: 'FN', rows: rowLetters('A', 'S'), halves: 20 },
      { id: 'FS', rows: rowLetters('A', 'R'), halves: 20 },
    ],
  },
];

export function cotaiLayout(id) {
  return COTAI_LAYOUTS.find((l) => l.id === id) || COTAI_LAYOUTS[0];
}

/* Published seats of every lower, VIP and upper section on the floor plan
   (T119 estimated) — the bowl with every telescopic row extended. */
export function cotaiBowlPlanTotal() {
  const lower = COTAI_LOWER_SECTIONS.reduce((sum, s) => sum + (s.tel?.[2] ?? 0) + s.fixed[2], 0);
  const vip = COTAI_VIP_BOXES.reduce((sum, b) => sum + b.seats, 0);
  const upper = COTAI_UPPER_SECTIONS.reduce((sum, s) => sum + s.total, 0);
  return { lower, vip, upper, total: lower + vip + upper };
}
