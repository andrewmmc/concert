// Galaxy Arena (銀河綜藝館), Galaxy Macau — fixed-bowl seat data.
//
// Sources (researched November 2026):
//  · Galaxy Macau, "Galaxy Arena" venue page — 16,000 maximum (boxing),
//    15,000 centre stage, 12,500 end stage, 12,600 sports; 3,250 m², 28 m
//    high, 73 m × 35 m event floor; 8 hospitality suites; 300+ digital screens.
//    https://www.galaxymacau.com/mice/gicc/concerts/arena/
//    https://www.galaxymacau.com/ticketing/
//  · Galaxy Macau venue guidelines — accessible / wheelchair seating is on
//    Level 1 only, reached by the lift at Door B.
//    https://www.galaxymacau.com/ticketing-and-venue-venue-guidelines/
//  · Official seat maps (sections, restricted-view zones, wheelchair bays
//    and the notches vomitories cut into sections; no row or seat numbers):
//    GALAXY_ARENA_OFFICIAL_PLANS below.
//  · twconcertview.com Galaxy Arena 3D seat-view simulator (fan-built,
//    calibrated with venue drawings and fan photos, "not 100% accurate"):
//    the per-row seat ranges below.
//    https://twconcertview.com/3d/galaxy-arena-macau
//  · Fan seat-view posts that name a section, row and seat:
//    GALAXY_ARENA_FAN_SEATS below.
//
// Seat-number verification (November 2026). No per-seat official source
// could be read:
//  · Galaxy Ticketing (galaxyticketing.com, the Maizuo platform) sells most
//    Galaxy Arena shows without seat choice ("seat assigned automatically by
//    the system 7 days prior"), and its event API refuses non-browser and
//    cloud clients (anti-bot "deny"), so no seat-selection JSON is
//    available. Cotai Ticketing sells the Sands venues, not Galaxy Arena.
//    Damai and Cityline seat selection needs a logged-in account on a live
//    sale.
//  · Every official per-show map found (Baekhyun 2024, Wu Bai 2026,
//    LE SSERAFIM 2026) shows sections only.
// So every seat range below is ESTIMATED from the fan model; 20 sections are
// cross-checked by at least one fan-posted seat, and all of those seats
// exist in the ranges. Level 1 rows A–D appear on no plan and in no fan post
// (every Level 1 post is row J or later), so Level 1 still starts at row E.
//
// Rows skip I and O. Level 2 runs A–K and Level 3 A–M. Seat numbers rise
// anticlockwise seen from above (left to right for a fan facing the arena
// floor from the far end).
//
// Each entry is [section, [from°, to°], rows]: the polar angle span of the
// section about the lower-bowl centre (0° = far end, ±180° = stage end,
// negative = west / audience-left of an end stage) and "E1-9 F1-10 …" row
// ranges, with commas where a vomitory or camera platform breaks the row.
// The Level 3 notches in 303/305/308/310/313/315 and the Level 2 notches in
// 204/206/214/216 match the official maps; the 209/211 rows F–K gaps do not
// show on any official map. One correction: the model leaves seats 4–13 out
// of row K in 204 and 216, but a fan seat-view post from 216 row K seat 6
// shows the row runs through, so row K of both is kept whole (1–16).
//
// GALAXY_ARENA_SECTION_SOURCES records how each section was checked:
//   'fan-posts' — at least one named fan seat exists in the modelled range
//   'official-plan' — the section appears on an official map; seats estimated
//   'estimated' — fan model only (typically closed on end-stage plans)

function range(first, last) {
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

// Official per-show seat maps and the bowl sections each one sells.
export const GALAXY_ARENA_OFFICIAL_PLANS = [
  {
    id: 'baekhyun-2024',
    title: 'BAEKHYUN Asia Tour "Lonsdaleite" in Macau, 29 Jun 2024 (end stage, standing floor)',
    url: 'https://img.galaxymacau.com/2024-06/Baekhyun%20Seatmap%20(2).pdf',
    sections: [...range(103, 113), ...range(204, 216), ...range(303, 315)],
    wheelchair: [103, 106, 110, 113],
  },
  {
    id: 'wubai-2026',
    title: 'Wu Bai & China Blue Rock Star 2 in Macau, 6–7 Jun 2026 (end stage, all seated, Cityline)',
    url: 'https://shows.cityline.com/images/2026/202602251721965.jpg',
    sections: [...range(102, 114), ...range(203, 217), ...range(302, 316)],
    restricted: [102, 114, 302, 316],
    wheelchair: [103, 106, 110, 113],
  },
  {
    id: 'le-sserafim-2026',
    title: '2026 LE SSERAFIM TOUR "PUREFLOW" in Macau, 7–8 Nov 2026 (end stage, Galaxy Ticketing)',
    url: 'https://g-assets.maitix.com/160/b68d7169-8025-417d-b382-c1f97071cdc8.jpg',
    sections: [...range(102, 114), ...range(203, 217), ...range(302, 316)],
    restricted: [302, 316],
    wheelchair: [106, 110],
  },
];

// Seats named in fan seat-view posts: [section, row, seat, show]. Sources:
// twconcertview.com/venue/galaxy-arena-macau (photo posts) and Douban
// groups 296760984, 472803301, 473237841. Posts that give a numeric row
// ("103 / 306 row 2", "205 / 209 row 16") are left out: they do not match the
// lettered rows of any plan and may be typing slips.
export const GALAXY_ARENA_FAN_SEATS = [
  [107, 'N', 10, 'G.E.M. I Am Gloria'],
  [108, 'N', 10, 'G.E.M. I Am Gloria'],
  [108, 'P', 1, 'ZEROBASEONE Timeless World 2024'],
  [111, 'Q', 6, 'aespa SYNK: aeXIS LINE 2025'],
  [112, 'J', 15, 'Douban 473237841'],
  [112, 'U', 12, 'DAY6 The DECADE'],
  [112, 'U', 19, 'NCT 127 Neo City: The Momentum'],
  [112, 'W', 13, '(G)I-DLE iDOL'],
  [113, 'Q', 23, 'DAY6 The DECADE'],
  [113, 'V', 5, 'DAY6 The DECADE ("second-to-last row")'],
  [114, 'T', 19, 'SUPER SHOW 10 ("half the main screen hidden")'],
  [203, 'F', 25, 'twconcertview photo'],
  [204, 'A', null, '16fan post (seat number not given)'],
  [205, 'A', null, 'Douban 473237841 (seat number not given)'],
  [208, 'C', null, 'ZEROBASEONE (seat number not given)'],
  [210, 'C', 19, 'ENHYPEN Blood Saga'],
  [213, 'K', 4, 'i-dle Syncopation 2026'],
  [214, 'C', 8, 'ZEROBASEONE Timeless World 2024'],
  [215, 'D', 12, 'i-dle world tour 2026'],
  [216, 'C', null, 'Douban 472803301 (seat number not given)'],
  [216, 'K', 6, 'ATEEZ'],
  [217, 'A', null, 'Douban 473237841 (seat number not given)'],
  [217, 'B', 12, 'DAY6 The DECADE'],
  [305, 'B', 14, 'RIIZE RIIZING LOUD'],
  [305, 'E', 6, 'i-dle ("glass balustrade blocks the view")'],
  [310, 'F', 21, 'ZEROBASEONE Timeless World 2024'],
  [313, 'J', 16, 'ENHYPEN Blood Saga'],
  [315, 'H', 14, 'NCT 127 Neo City: The Momentum'],
];

export const GALAXY_ARENA_SECTION_DATA = [
  ['101', [-150.0, -141.2], 'M1-9 N1-10 P1-11 Q2-12 R2-13 S2-13 T2-14 U2-14 V1-14'],
  ['102', [-138.9, -121.5], 'E1-9 F1-10 G1-11 H1-9 J1-10 K1-11 L1-12 M1-13 N1-16 P1-17 Q1-18 R1-19 S1-20 T1-21 U1-22 V1-23 W12-23'],
  ['103', [-126.6, -91.8], 'E1-19 F1-20 G1-20 H1-20 J1-21 K1-21 L1-21 M1-27 N1-28 P1-28 Q1-28 R1-27 S1-29 T1-29 U1-23 V1-24 W1-24'],
  ['104', [-88.2, -58.6], 'E1-22 F1-22 G1-23 H1-23 J1-23 K1-23 L1-24 M1-24 N1-24 P1-24 Q1-25 R1-25'],
  ['105', [-61.5, -44.5], 'E1-12 F1-13 G1-14 H1-12 J1-13 K1-14 L1-16 M1-15 N1-16 P1-16 Q1-17 R1-17'],
  ['106', [-45.4, -30.6], 'M1-13 N1-14 P1-16 Q1-17 R1-18 S1-19 T1-20 U7-21 V1-4,7-22 W7-21'],
  ['107', [-28.6, -14.3], 'E1-14 F1-15 G1-16 H1-14 J1-15 K1-16 L1-17 M1-16 N1-17 P1-17 Q1-18'],
  ['108', [-12.9, 12.9], 'E1-22 F1-23 G1-23 H1-24 J1-24 K1-25 L1-25 M1-26 N1-26 P1-27 Q1-27 R1-28'],
  ['109', [14.3, 28.6], 'E1-14 F1-15 G1-16 H1-14 J1-15 K1-16 L1-17 M1-16 N1-17 P1-17 Q1-18'],
  ['110', [30.6, 44.8], 'M1-13 N1-14 P1-16 Q1-17 R1-18 S1-19 T1-20 U1-15 V1-20 W1-15'],
  ['111', [44.5, 63.5], 'E1-12 F1-13 G1-14 H1-12 J1-13 K1-14 L1-16 M1-15 N1-16 P1-16 Q1-17 R1-17 S1-18 T1-18 U1-19 V1-19 W1-17'],
  ['112', [58.6, 88.3], 'E1-22 F1-22 G1-23 H1-23 J1-23 K1-23 L1-24 M1-24 N1-24 P1-24 Q1-25 R1-25 S1-25 T1-25 U1-26 V1-26 W1-23'],
  ['113', [91.8, 126.6], 'E1-19 F1-20 G1-20 H1-20 J1-21 K1-21 L1-21 M1-27 N1-28 P1-28 Q1-28 R1-27 S1-29 T1-29 U1-23 V1-24 W1-24'],
  ['114', [121.5, 138.9], 'E1-9 F1-10 G1-11 H1-9 J1-10 K1-11 L1-12 M1-13 N1-16 P1-17 Q1-18 R1-19 S1-20 T1-21 U1-22 V1-23 W1-11'],
  ['115', [141.2, 149.8], 'M1-9 N1-10 P1-11 Q1-11 R1-12 S1-12 T1-10 U1-8 V1-6'],
  ['201', [-144.6, -136.3], 'A1-9 B1-11 C1-7,10-12 D1-7,11-12'],
  ['202', [-134.0, -112.6], 'A1-24 B1-25 C1-26 D1-27 F21-27 G21-27 H21-26 J21-25'],
  ['203', [-113.0, -92.3], 'A1-23 B1-23 C1-23 D1-24 E1-24 F1-25 G1-25 H1-25 J1-25 K1-26'],
  ['204', [-89.8, -76.4], 'A1-16 B1-16 C1-16 D1-16 F1-4,13-16 G1-4,13-16 H1-4,13-16 J1-4,13-16 K1-16'],
  ['205', [-75.9, -60.7], 'A1-16 B1-16 C1-16 D1-16 E1-17 F1-17 G1-17 H1-17 J1-17 K1-18'],
  ['206', [-62.0, -47.9], 'A1-15 B1-15 C1-16 D1-16 F1-5,12-16 G1-5,12-16 H1-5,12-16 J1-5,12-16 K1-4,13-16'],
  ['207', [-49.1, -37.4], 'A1-11 B1-12 C1-13 D1-13 F1-15 G1-16 H1-17 J1-17 K1-18'],
  ['208', [-36.6, -26.4], 'A1-11 B1-12 C1-13 D1-13 E1-14 F1-15 G1-16 H1-17 J1-17 K1-18'],
  ['209', [-25.1, -9.6], 'A1-21 B1-21 C1-22 D1-22 F1-8,15-22 G1-8,15-22 H1-8,15-22 J1-8,15-22 K1-8,15-22'],
  ['210', [-8.2, 8.2], 'A1-21 B1-22 C1-22 D1-22 E1-23 F1-23 G1-24 H1-24 J1-25 K1-25'],
  ['211', [9.6, 25.0], 'A1-21 B1-21 C1-22 D1-22 F1-8,15-22 G1-8,15-22 H1-8,15-22 J1-8,15-22 K1-8,15-22'],
  ['212', [26.4, 36.6], 'A1-11 B1-12 C1-13 D1-13 E1-14 F1-15 G1-16 H1-17 J1-17 K1-18'],
  ['213', [37.4, 49.1], 'A1-11 B1-12 C1-13 D1-13 F1-15 G1-16 H1-17 J1-17 K1-18'],
  ['214', [47.9, 62.0], 'A1-15 B1-15 C1-16 D1-16 F1-5,12-16 G1-5,12-16 H1-5,12-16 J1-5,12-16 K1-4,13-16'],
  ['215', [60.7, 75.9], 'A1-16 B1-16 C1-16 D1-16 E1-17 F1-17 G1-17 H1-17 J1-17 K1-18'],
  ['216', [76.4, 89.8], 'A1-16 B1-16 C1-16 D1-16 F1-4,13-16 G1-4,13-16 H1-4,13-16 J1-4,13-16 K1-16'],
  ['217', [92.3, 113.0], 'A1-23 B1-23 C1-23 D1-24 E1-24 F1-25 G1-25 H1-25 J1-25 K1-26'],
  ['218', [112.6, 134.0], 'A1-24 B1-25 C1-26 D1-27 F1-7 G1-7 H1-6 J1-5'],
  ['219', [136.2, 141.8], 'A1-7 B1-7 C1-7 D1-7'],
  ['301', [-127.1, -111.8], 'A1-16 B1-16 C6-12 D6-12 E6-12 F6-12 G6-12 H1-12 J1-12 K1-11 L1-11 M1-11'],
  ['302', [-113.0, -93.4], 'A1-24 B1-25 C1-25 D1-26 E1-26 F1-26 G1-27 H1-27 J1-27 K1-28 L1-28 M1-2,7-28'],
  ['303', [-92.5, -77.5], 'A1-20 B1-20 C1-4,13-16 D1-4,12-16 E1-4,12-16 F1-4,12-16 G1-4,12-16 H1-16 J1-16 K1-16 L1-4,10-16 M1-4,10-16'],
  ['304', [-79.3, -66.4], 'C1-18 D1-18 E1-18 F1-18 G1-18 H1-19 J1-19 K1-19 L1-19 M1-18'],
  ['305', [-73.0, -52.7], 'A1-25 B1-25 C1-6,15-20 D1-6,15-20 E1-6,15-20 F1-6,15-20 G1-6,14-20 H1-20 J1-20 K1-21 L1-21 M1-22'],
  ['306', [-54.0, -38.2], 'A1-24 B1-25 C1-18 D1-18 E1-19 F1-20 G1-20 H1-21 J1-22 K1-23 L1-5,10-23 M1-5,9-23'],
  ['307', [-38.6, -23.3], 'A1-20 B1-21 C1-18 D1-18 E1-19 F1-20 G1-20 H1-21 J1-22 K1-10,15-22 L1-10,15-23 M1-11,15-23'],
  ['308', [-25.2, -3.9], 'A1-27 B1-27 C1-9,18-26 D1-9,18-26 E1-9,18-26 F1-9,18-26 G1-10,18-27 H1-27 J1-27 K1-28 L1-16,21-28 M1-16,21-28'],
  ['309', [-7.9, 7.9], 'C1-25 D1-25 E1-26 F1-26 G1-27 H1-27 J1-27 K1-28 L1-3,8-22,26-28 M1-3,26-28'],
  ['310', [3.9, 25.2], 'A1-27 B1-27 C1-9,18-26 D1-9,18-26 E1-9,18-26 F1-9,18-26 G1-10,18-27 H1-27 J1-27 K1-28 L1-8,13-28 M1-8,13-28'],
  ['311', [23.2, 38.5], 'A1-20 B1-21 C1-18 D1-18 E1-19 F1-20 G1-20 H1-21 J1-22 K1-8,13-22 L1-9,13-22 M1-9,13-22'],
  ['312', [38.1, 53.9], 'A1-24 B1-25 C1-18 D1-18 E1-19 F1-20 G1-20 H1-21 J1-22 K1-23 L1-14,19-23 M1-15,19-23'],
  ['313', [52.7, 73.1], 'A1-25 B1-25 C1-6,15-20 D1-6,15-20 E1-6,15-20 F1-6,15-20 G1-7,15-20 H1-20 J1-20 K1-21 L1-19 M1-19'],
  ['314', [66.3, 79.1], 'C1-18 D1-18 E1-18 F1-18 G1-18 H1-19 J1-19 K1-19 L1-14'],
  ['315', [77.4, 92.5], 'A1-20 B1-20 C1-4,13-16 D1-5,13-16 E1-5,13-16 F1-5,13-16 G1-5,13-16 H1-16 J1-16 K1-7,13-16'],
  ['316', [93.4, 112.9], 'A1-24 B1-25 C1-25 D1-26 E1-26 F1-26 G1-27 H1-27 J1-27 K1-27'],
  ['317', [112.9, 127.1], 'A1-16 B1-16 C1-4 D1-4 E1-5 F1-4 G1-2'],
];

const FAN_SECTIONS = new Set(GALAXY_ARENA_FAN_SEATS.map(([sec]) => String(sec)));
const OFFICIAL_SECTIONS = new Set(GALAXY_ARENA_OFFICIAL_PLANS.flatMap((plan) => plan.sections.map(String)));

// Per-section source for seat numbers. Official maps never print a seat.
export const GALAXY_ARENA_SECTION_SOURCES = Object.fromEntries(
  GALAXY_ARENA_SECTION_DATA.map(([id]) => [
    id,
    FAN_SECTIONS.has(id) ? 'fan-posts' : OFFICIAL_SECTIONS.has(id) ? 'official-plan' : 'estimated',
  ]),
);
