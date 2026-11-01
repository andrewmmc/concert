// Shareable seat links: /viewer/<venue>/<layout>/?section=<sec>&row=<row>&seat=<seat>
// Values match the seat search fields: trimmed and case-insensitive, so
// ?section=e&row=a&seat=1 and ?section=E&row=A&seat=1 open the same seat.
export const SEAT_PARAMS = ['section', 'row', 'seat'];

const MAX_VALUE_LENGTH = 8;

export function normalizeSeatValue(value) {
  return String(value ?? '').trim().toUpperCase();
}

/*
 * Reads a seat from a query string. Returns null when no seat parameters are
 * present, otherwise { section, row, seat, complete } where `complete` is
 * false if any part is missing or implausibly long.
 */
export function parseSeatParams(search) {
  const params = new URLSearchParams(search);
  if (!SEAT_PARAMS.some((name) => params.has(name))) return null;
  const [section, row, seat] = SEAT_PARAMS.map((name) => normalizeSeatValue(params.get(name)));
  const complete = [section, row, seat].every((value) => value && value.length <= MAX_VALUE_LENGTH);
  return { section, row, seat, complete };
}

/* Writes (or, for a null seat, removes) the seat parameters, keeping any others. */
export function serializeSeatParams(search, seat) {
  const params = new URLSearchParams(search);
  for (const name of SEAT_PARAMS) params.delete(name);
  if (seat) {
    params.set('section', normalizeSeatValue(seat.section));
    params.set('row', normalizeSeatValue(seat.row));
    params.set('seat', normalizeSeatValue(seat.seat));
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}

export function seatFromPlacement(placement) {
  return { section: placement.sec, row: placement.row, seat: placement.seat };
}

/* Path + query for a seat in a viewer route (no seat → plain viewer route). */
export function seatLinkPath(venueId, layoutId, seat) {
  return `/viewer/${venueId}/${layoutId}/${serializeSeatParams('', seat)}`;
}

/* Index of the linked seat in a built venue model's seatIndex, or -1. */
export function findLinkedSeat(seatIndex, seat) {
  if (!seat?.complete) return -1;
  const index = seatIndex.get(`${seat.section}-${seat.row}-${seat.seat}`);
  return index ?? -1;
}
