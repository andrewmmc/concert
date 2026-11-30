// Registry of available venues. Add new venue modules here.
//
// Seat-plan provenance (src/lib/seat-plan.js). Set `seatPlan` on a venue, or
// on one of its layouts to replace the venue's value for that layout:
//
//   seatPlan: {
//     status: 'verified' | 'partial' | 'estimated',
//     note: 'Where the numbers come from and what is estimated.',  // optional
//     noteZh: '繁體中文說明。',                                    // optional
//     sections: { 9: 'estimated' },                                // optional
//   }
//
// - 'verified': every section / row / seat number comes from an official or
//   ticketing seat map. No badge is shown.
// - 'partial': some numbers are estimated. Shows "Partly estimated seating
//   plan / 部分座位圖為估算".
// - 'estimated': the numbering is estimated. Shows "Estimated seating plan /
//   座位圖為估算".
// - A venue and layout without `seatPlan` counts as 'estimated'.
// - `sections` keys are section ids as typed in seat search (`placement.sec`,
//   case-insensitive). A selected seat warns when its section is 'estimated'
//   or 'partial'. Unlisted sections take `status`, except under 'partial',
//   where they count as verified, so list only the estimated sections.
// - A placement with `estimated: true` always warns, for row- or seat-level
//   estimates inside an otherwise verified section.
import { awe } from './awe.js';
import { aweHalls } from './awe-halls.js';
import { cotaiArena } from './cotai-arena.js';
import { galaxyArena } from './galaxy-arena.js';
import { hkc } from './hkc.js';
import { hkcec } from './hkcec.js';
import { hks } from './hks.js';
import { kta } from './kta.js';
import { kts } from './kts.js';
import { qes } from './qes.js';
import { studioCity } from './studio-city.js';
import { macaoForum } from './macao-forum.js';

export const venues = [hkc, qes, kta, kts, hks, awe, aweHalls, hkcec, galaxyArena, cotaiArena, studioCity, macaoForum];
export const defaultVenue = hkc;

export function getVenue(id) {
  return venues.find((v) => v.id === id) || defaultVenue;
}

/* Resolve a layout id for a venue: exact match, else the venue default. */
export function resolveLayout(venue, layoutId) {
  if (!venue.layouts || !venue.layouts.length) return null;
  return venue.layouts.find((l) => l.id === layoutId) ||
         venue.layouts.find((l) => l.id === venue.defaultLayout) ||
         venue.layouts[0];
}
