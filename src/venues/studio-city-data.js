// Studio City Event Center (新濠影滙綜藝館), Studio City Macau — seat data.
//
// Sources (fetched 30 Nov 2026):
//   · Studio City venue page — "up to 5,000 plush seats", 242 Premium Club
//     Seats on the second floor, 16 VIP suites
//     https://www.studiocity-macau.com/en/attractions/studio-city-event-center
//   · Official concert seat maps published on Studio City event pages (see
//     STUDIO_CITY_OFFICIAL_PLANS): section numbers, which sections are sold,
//     the restricted-view sections, the row numbers printed at the block
//     edges, the suite numbers and the floor row letters of the runway layout.
//   · Ghost.R.C, "澳門《新濠影匯綜藝館》現場實況座位攻略" (Pixnet, 18 Oct 2015):
//     Club Seats 306–309 rows 1–5 counted from the front, seats 1–16 left to
//     right on the plan; 207 rows 7–16 with about 16 seats a row (a ticket for
//     207 row 15 seat 17 is quoted); floor blocks named "Floor A"… with rows
//     lettered from the stage.
//     https://ghost816.pixnet.net/blog/posts/12148038256
//   · Interior photos: Hussey Seating project page (crimson upholstered seats
//     on black frames, MXP telescopic front rows, red stacking floor chairs)
//     https://www.husseyseating.com/project/studio-city/
//
// What comes from a map and what is estimated:
//   MAP — section numbers and positions; front rows 1–6 and back rows 7–16
//         (far end), 7–17 (sides) and 7–18 (corners 205 / 210); 102 and 113
//         sold as restricted view; side front rows 1–6 retracted for the
//         runway layout; Club Seats rows 1–5; runway floor rows A–AA in the
//         columns and BB–FF in front of 107 / 108.
//   FAN — 307 / 308 seats 1–16 a row and 207 / 208 at about 16 a row, 17 in
//         rows 15–16 (Pixnet guide).
//   ESTIMATED — the hall dimensions (scaled off the official maps); seats per
//         row elsewhere (fitted to each row's length); seat 1 at the clockwise
//         start of every section on the plan, as the guide gives for 207 and
//         307; the 306 / 309 club split (the 242 total is official); floor
//         block names (FA…), seats per floor row and the end-stage floor row
//         letters.  No public map marks wheelchair positions, so none are
//         modelled.  Sections 101, 105, 110, 114, 201–204 and 211–214 appear on
//         no concert map and are left out.

export const STUDIO_CITY_CAPACITY = 5000;
export const STUDIO_CITY_CLUB_SEATS = 242;
export const STUDIO_CITY_SUITE_COUNT = 16;

const SIDE = [102, 103, 104, 111, 112, 113];
const FAR_FRONT = [106, 107, 108, 109];
const BACK = [205, 206, 207, 208, 209, 210];
const CLUB = [306, 307, 308, 309];

export const STUDIO_CITY_OFFICIAL_PLANS = [
  {
    id: 'suho-2026',
    show: '2026 K-POP Chronicle Live: SUHO Fan-Con in MACAU, 26 Dec 2026',
    url: 'https://dt6bhtsl5ivrb.cloudfront.net/assets/public/2026-11/Suho-Seatmap-TC_version.jpg',
    layout: 'end-stage',
    sections: [...SIDE, ...FAR_FRONT, ...BACK, ...CLUB],
    restricted: [102, 113],
    suites: [1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 14],
  },
  {
    id: 'we-love-live-2026',
    show: '《WE LOVE LIVE》, 31 Dec 2026 and 1 Jan 2027',
    url: 'https://dt6bhtsl5ivrb.cloudfront.net/assets/public/2026-10/Countdown-Seat%20Map_TC.jpeg',
    layout: 'end-stage',
    sections: [...SIDE, ...FAR_FRONT, ...BACK, ...CLUB],
    restricted: [102, 113],
    suites: [1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 14],
  },
  {
    id: 'cnblue-2026',
    show: "2026 CNBLUE LIVE WORLD TOUR '3LOGY' ENCORE IN MACAU, 14–15 Nov 2026",
    url: 'https://hongkongtomacau.com/assets/concert-seating/cnblue-macau-2026.7e4eb00cf73c.webp',
    layout: 'runway',
    sections: [...SIDE, ...FAR_FRONT, ...BACK, ...CLUB],
    restricted: [102, 113],
    suites: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
  },
];

// Fan-guide seats that must exist on every layout.
export const STUDIO_CITY_FAN_SEATS = [
  [207, 15, 17],
  [207, 7, 16],
  [307, 1, 16],
  [307, 5, 1],
];

// Bowl and club sections.  `at` places the section along the plan, west side
// first, clockwise: `{ z: [from, to] }` on the west side, `{ deg: [from, to] }`
// round the north-west corner (180° west → 270° north), `{ x: [from, to] }`
// along the far end; `to` may sit on a later piece.  East-side sections
// mirror their west twin.  `seats` pins seats a row (FAN / official total).
const WEST = [
  { id: 102, rows: [1, 17], at: [{ z: 18.6 }, { z: 11.3 }], restricted: true },
  { id: 103, rows: [1, 17], at: [{ z: 10.8 }, { z: 2.0 }] },
  { id: 104, rows: [1, 17], at: [{ z: 1.5 }, { z: -10.2 }] },
  { id: 205, rows: [7, 18], at: [{ z: -10.6 }, { deg: 214 }] },
  { id: 106, rows: [1, 6], at: [{ deg: 222 }, { x: -7.4 }] },
  { id: 206, rows: [7, 16], at: [{ deg: 218 }, { deg: 268 }] },
  { id: 107, rows: [1, 6], at: [{ x: -7.0 }, { x: -0.75 }] },
  { id: 207, rows: [7, 16], at: [{ x: -10.75 }, { x: -0.75 }], seats: (row) => (row >= 15 ? 17 : 16) },
  { id: 306, rows: [1, 5], at: [{ deg: 226 }, { deg: 262 }], club: true, seats: (row) => (row === 5 ? 9 : 8) },
  { id: 307, rows: [1, 5], at: [{ x: -10.2 }, { x: -0.75 }], club: true, seats: () => 16 },
];
const MIRROR = { 102: 113, 103: 112, 104: 111, 205: 210, 106: 109, 206: 209, 107: 108, 207: 208, 306: 309, 307: 308 };

export const STUDIO_CITY_SECTION_DEFS = [
  ...WEST.map((s) => ({ ...s, side: 'west' })),
  ...WEST.map((s) => ({ ...s, id: MIRROR[s.id], side: 'east', mirrorOf: s.id })),
].sort((a, b) => a.id - b.id);

// Front telescopic rows (1–6) of these sections retract for the runway floor.
export const STUDIO_CITY_SIDE_SECTIONS = SIDE;

// Floor blocks: `x` extent and `rows` letters (first and last letter index,
// A = 0), with the first row's z; rows run away from the stage (−z).  On the
// runway map the floor rows line up across the blocks: the side columns run
// A–AA, the centre column starts at M behind the runway and two small blocks
// in front of 107 / 108 carry BB–FF.
export const STUDIO_CITY_FLOOR_ROW_PITCH = 0.85;
const ROW_A = 11.4;
const runwayRows = (first, last) => ({ rows: [first, last], z: ROW_A - first * STUDIO_CITY_FLOOR_ROW_PITCH });

export const STUDIO_CITY_LAYOUTS = [
  {
    id: 'end-stage',
    label: 'End Stage',
    zh: '正面舞台',
    plans: ['suho-2026', 'we-love-live-2026'],
    retracted: [],
    restricted: [102, 113],
    stage: { x: 0, z: 17.7, w: 20.8, d: 9.6, top: 1.6 },
    runway: [],
    floor: [
      { id: 'FA', x: [-11.4, -0.6], rows: [0, 15], z: 10.6 },
      { id: 'FB', x: [0.6, 11.4], rows: [0, 15], z: 10.6 },
      { id: 'FC', x: [-11.4, -0.6], rows: [0, 12], z: -4.0 },
      { id: 'FD', x: [0.6, 11.4], rows: [0, 12], z: -4.0 },
    ],
  },
  {
    id: 'runway',
    label: 'End Stage + Runway',
    zh: '正面舞台連伸展台',
    plans: ['cnblue-2026'],
    retracted: SIDE,
    restricted: [102, 113],
    stage: { x: 0, z: 17.0, w: 26.4, d: 9.2, top: 1.6 },
    runway: [
      { x: 0, z: 8.5, w: 3, d: 7.8 },
      { x: 0, z: 3.4, w: 8.4, d: 2.4 },
    ],
    floor: [
      { id: 'FA', x: [-14.2, -6.2], ...runwayRows(0, 26) },
      { id: 'FB', x: [-4.4, 4.4], ...runwayRows(12, 26) },
      { id: 'FC', x: [6.2, 14.2], ...runwayRows(0, 26) },
      { id: 'FD', x: [-7.4, -0.6], ...runwayRows(27, 31) },
      { id: 'FE', x: [0.6, 7.4], ...runwayRows(27, 31) },
    ],
  },
];

export function studioCityLayout(layoutId) {
  return STUDIO_CITY_LAYOUTS.find((layout) => layout.id === layoutId) || STUDIO_CITY_LAYOUTS[0];
}

// Floor row letters: A–Z, then doubled AA, BB, … as on the CNBLUE map.
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export function floorRowLetter(index) {
  return index < 26 ? LETTERS[index] : LETTERS[index - 26].repeat(2);
}

// Where each section's seat numbers come from.
export function studioCitySectionSource(id) {
  if ([207, 208, 307, 308].includes(Number(id))) return 'fan-guide';
  return 'official-plan';
}
