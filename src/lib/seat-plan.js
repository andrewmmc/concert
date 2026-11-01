// Seat-plan provenance: whether a layout's section / row / seat numbers come
// from an official or ticketing seat map ('verified'), only partly do
// ('partial'), or are estimated ('estimated'). See `seatPlan` in
// src/venues/index.js for the field shape.
import { normalizeSeatValue } from './seat-link.js';

export const SEAT_PLAN_STATUSES = ['verified', 'partial', 'estimated'];

const UNKNOWN_PLAN = Object.freeze({ status: 'estimated' });

const BADGE_KEYS = {
  partial: { label: 'seatPlanPartial', info: 'seatPlanPartialInfo' },
  estimated: { label: 'seatPlanEstimated', info: 'seatPlanEstimatedInfo' },
};

const SEAT_KEYS = { partial: 'seatPartlyEstimated', estimated: 'seatEstimated' };

/* The plan for a layout: its own seatPlan, else the venue's, else estimated. */
export function getSeatPlan(venue, layout = null) {
  return layout?.seatPlan || venue?.seatPlan || UNKNOWN_PLAN;
}

/*
 * One plan summarising every bookable layout of a venue, for the picker card:
 * all verified → verified, all estimated → estimated, anything else → partial.
 * The venue's own note wins; otherwise a single layout lends its note.
 */
export function getVenueSeatPlan(venue) {
  const layouts = (venue.layouts || []).filter((layout) => !layout.comingSoon);
  const plans = layouts.length ? layouts.map((layout) => getSeatPlan(venue, layout)) : [getSeatPlan(venue)];
  const statuses = new Set(plans.map((plan) => plan.status));
  const status = statuses.size === 1 ? [...statuses][0] : 'partial';
  const source = venue.seatPlan?.note ? venue.seatPlan : plans.length === 1 ? plans[0] : {};
  return { status, note: source.note, noteZh: source.noteZh };
}

/* Look up `sections` by the search-box section id, case-insensitively. */
function listedSectionStatus(sections, sec) {
  if (!sections) return undefined;
  const key = normalizeSeatValue(sec);
  if (Object.hasOwn(sections, key)) return sections[key];
  const match = Object.keys(sections).find((id) => normalizeSeatValue(id) === key);
  return match !== undefined ? sections[match] : undefined;
}

/*
 * Status of one seat. A placement flagged `estimated` is always estimated;
 * otherwise its section's entry in `sections` applies, else the plan status.
 * Unlisted sections of a 'partial' plan count as verified, so a partial plan
 * only needs to list the sections that are estimated.
 */
export function getSeatStatus(plan, placement) {
  if (placement?.estimated) return 'estimated';
  const listed = listedSectionStatus(plan?.sections, placement?.sec);
  if (listed) return listed;
  return plan?.status === 'partial' ? 'verified' : plan?.status || 'estimated';
}

/* Translation keys for a plan-level badge, or null when no badge is needed. */
export function seatPlanBadgeKeys(status) {
  return BADGE_KEYS[status] || null;
}

/* Translation key for a selected seat's warning, or null for verified seats. */
export function seatStatusKey(status) {
  return SEAT_KEYS[status] || null;
}
