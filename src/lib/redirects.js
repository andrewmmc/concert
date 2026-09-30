const RETIRED_PAGES = ['/guide', '/concerts', '/venues', '/terms', '/privacy'];

export function legacyRedirects(venues) {
  return {
    ...Object.fromEntries(RETIRED_PAGES.map((page) => [page, '/'])),
    ...Object.fromEntries(venues.map((venue) => [
      `/venues/${venue.id}`,
      `/viewer/${venue.id}/${venue.defaultLayout}/`,
    ])),
  };
}
