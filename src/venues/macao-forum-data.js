// Macao Forum (澳門綜藝館), Forum I — sources and the concert layout.
//
// Official facts (Culture and Sports Bureau venue record, fetched 30 Nov 2026):
// Forum I (綜藝一館) seats 4,055 including 80 movable VIP seats, more movable
// seats can be added, the performance area is 45 m × 25 m and the clear height
// is 12 m.  The 2007 Asian Indoor Games venue sheet splits the bowl into 3,831
// fixed seats, 80 VIP, 144 press and 9 VVIP seats.  Cultural Affairs Bureau
// concert listings price the hall as stands (看台) and floor stalls (池座), so
// concerts here play to an end stage with chairs on the floor.
//
// No promoter seat map with section numbers is public: the section numbers
// 101–120 (clockwise from the south-west corner beside the stage), the 12 rows
// all round, seats per row and the floor blocks F1–F6 are estimated from the
// official photo of the hall and its published totals.  The movable VIP and
// press seats are not modelled separately.

export const MACAO_FORUM_CAPACITY = 4055;
export const MACAO_FORUM_FIXED_SEATS = 3831;
export const MACAO_FORUM_VIP_SEATS = 80;
export const MACAO_FORUM_PRESS_SEATS = 144;
export const MACAO_FORUM_STANDING_CAPACITY = 5000;
export const MACAO_FORUM_PERFORMANCE_AREA = { w: 45, d: 25, clearHeight: 12 };

export const MACAO_FORUM_SOURCES = [
  {
    id: 'dscd-venue',
    label: 'Culture and Sports Bureau venue record — Macao Forum I (seats, performance area, clear height)',
    url: 'https://sport.dscd.gov.mo/api/cms/venue/detail?id=45',
  },
  {
    id: 'aig-2007',
    label: '2007 Asian Indoor Games venue sheet (3,831 fixed + 80 VIP + 144 press + 9 VVIP seats)',
    url: 'https://www.changguan.cn/news_view_3473.html',
  },
  {
    id: 'ic-1996',
    label: 'Cultural Affairs Bureau concert listing priced by stands (看台) and floor stalls (池座)',
    url: 'https://www.icm.gov.mo/cn/events/detail/857',
  },
  {
    id: 'ic-2017',
    label: 'Cultural Affairs Bureau event listing (unreserved A / B zones)',
    url: 'https://www.icm.gov.mo/cn/events/detail/6642',
  },
];

export const MACAO_FORUM_FLOOR_ROW_PITCH = 0.9;

// Stand sections clockwise round the front-row outline, with the straight or
// corner piece each sits on (see `macao-forum.js` for the outline).
const piece = (name, count) => Array.from({ length: count }, (_, i) => ({ piece: name, part: i, parts: count }));
export const MACAO_FORUM_SECTION_DEFS = [
  { piece: 'sw', part: 0, parts: 1 },
  ...piece('west', 5),
  { piece: 'nw', part: 0, parts: 1 },
  ...piece('north', 3),
  { piece: 'ne', part: 0, parts: 1 },
  ...piece('east', 5),
  { piece: 'se', part: 0, parts: 1 },
  ...piece('south', 3),
].map((def, i) => ({ ...def, id: 101 + i, rows: [1, 12] }));

// Floor rows are lettered from the stage, skipping I and O.
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export function floorRowLetter(index) {
  return LETTERS[index] ?? `${LETTERS[Math.floor(index / LETTERS.length) - 1]}${LETTERS[index % LETTERS.length]}`;
}

// End stage against the south stand: 118–120 behind it and the corner
// sections 101 and 117 beside it, which look at the back of the LED wall, are
// draped.  Chairs fill the floor in three columns before and after a
// cross-aisle, with the mixing desk behind.
export const MACAO_FORUM_LAYOUTS = [
  {
    id: 'end-stage',
    label: 'End Stage',
    zh: '正面舞台',
    stage: { x: 0, z: 20.2, w: 20, d: 10, top: 1.5 },
    mixDesk: { x: 0, z: -18.2, w: 6, d: 3.2, h: 1.3 },
    closed: [101, 117, 118, 119, 120],
    floor: [
      { id: 'F1', x: [-13.5, -5.5], z: 12.8, rows: [0, 11] },
      { id: 'F2', x: [-4, 4], z: 12.8, rows: [0, 11] },
      { id: 'F3', x: [5.5, 13.5], z: 12.8, rows: [0, 11] },
      { id: 'F4', x: [-13.5, -5.5], z: 0.9, rows: [0, 11] },
      { id: 'F5', x: [-4, 4], z: 0.9, rows: [0, 11] },
      { id: 'F6', x: [5.5, 13.5], z: 0.9, rows: [0, 11] },
    ],
  },
];

export function macaoForumLayout(layoutId) {
  return MACAO_FORUM_LAYOUTS.find((layout) => layout.id === layoutId) ?? MACAO_FORUM_LAYOUTS[0];
}
